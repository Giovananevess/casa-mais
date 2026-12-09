"use server";

import type { z } from "zod";

import { dbError, fail, invalid, ok, uuid, withSession, type ActionResult } from "@/lib/actions";
import { isHouseholdMember } from "@/lib/auth/ownership";
import type { SessionContext } from "@/lib/auth/session";
import { firstDayOfMonth, lastDayOfMonth, todayISO } from "@/lib/dates";
import { revalidateAreas } from "@/lib/revalidate";
import {
  BENEFIT_KINDS,
  incomeAmountSchema,
  simpleIncomeSchema,
  type SimpleIncomeInput,
} from "@/lib/validations/income";

/**
 * Cadastro simplificado de receita: nome, valor, dia, quem recebe.
 * Se repetir, vira uma receita fixa (gerada todo mês a partir deste).
 */
export async function createSimpleIncomeAction(input: SimpleIncomeInput): Promise<ActionResult> {
  const parsed = simpleIncomeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const values = parsed.data;
  const month = values.date.slice(0, 7);
  const isBenefit = BENEFIT_KINDS.has(values.kind);

  return withSession(async (context) => {
    const { supabase } = context;

    if (!(await isHouseholdMember(context, values.ownerId))) {
      return fail("Escolha alguém da casa.", { ownerId: ["Escolha quem recebe."] });
    }

    if (values.repeats) {
      const { error } = await supabase.rpc("create_recurring_income", {
        p_user_id: values.ownerId,
        p_account_id: null,
        p_income_type: values.kind,
        p_description: values.name,
        p_amount: values.amount,
        p_day_of_month: Number(values.date.slice(8, 10)),
        p_is_benefit: isBenefit,
        p_start_date: firstDayOfMonth(month),
        p_end_date: null,
      });

      if (error?.code === "23505") {
        return fail(`"${values.name}" já está cadastrada como receita fixa dessa pessoa.`, {
          name: ["Já existe uma receita fixa com esse nome."],
        });
      }
      if (error) return dbError(error, "Não foi possível salvar a receita.");

      // Lança já a receita deste mês; os próximos meses vêm sozinhos.
      const { error: generateError } = await supabase.rpc("generate_recurring_incomes", {
        p_reference_month: firstDayOfMonth(month),
      });
      if (generateError) {
        console.error("[income] receita fixa criada, mas o mês não foi gerado", generateError);
      }

      revalidateAreas("finance");
      return ok(`"${values.name}" vai entrar todo mês.`);
    }

    const { error } = await supabase.rpc("create_household_income", {
      p_user_id: values.ownerId,
      p_account_id: null,
      p_income_type: values.kind,
      p_description: values.name,
      p_amount: values.amount,
      p_received_date: values.date,
      p_is_benefit: isBenefit,
      p_recurring_income_id: null,
    });

    if (error) return dbError(error, "Não foi possível salvar a receita.");

    revalidateAreas("finance");
    return ok(`"${values.name}" cadastrada.`);
  });
}

/**
 * Corrige o valor de uma receita do mês. Em receitas fixas, o novo valor vale
 * também para os próximos meses (salário que mudou, por exemplo).
 */
export async function updateIncomeAmountAction(
  input: z.input<typeof incomeAmountSchema>,
): Promise<ActionResult> {
  const parsed = incomeAmountSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Valor inválido.");

  const { incomeId, amount } = parsed.data;

  return withSession(async ({ supabase, householdId }) => {
    const { data: current, error: findError } = await supabase
      .from("income")
      .select("id, amount, account_id, recurring_income_id")
      .eq("id", incomeId)
      .eq("household_id", householdId)
      .maybeSingle();

    if (findError) return dbError(findError, "Não foi possível localizar a receita.");
    if (!current) return fail("Receita não encontrada.");

    const now = new Date().toISOString();
    const { error } = await supabase
      .from("income")
      .update({ amount, updated_at: now })
      .eq("id", incomeId)
      .eq("household_id", householdId);

    if (error) return dbError(error, "Não foi possível alterar o valor.");

    await adjustAccountBalance(
      supabase,
      householdId,
      current.account_id,
      amount - Number(current.amount),
    );

    if (current.recurring_income_id) {
      const { error: ruleError } = await supabase
        .from("recurring_income")
        .update({ amount, updated_at: now })
        .eq("id", current.recurring_income_id)
        .eq("household_id", householdId);

      if (ruleError)
        console.error("[income] valor do mês alterado, mas não o da receita fixa", ruleError);
    }

    revalidateAreas("finance");
    return ok(
      current.recurring_income_id ? "Valor atualizado a partir deste mês." : "Valor atualizado.",
    );
  });
}

/** Para de lançar uma receita fixa a partir do próximo mês. */
export async function stopRecurringIncomeAction(recurringId: string): Promise<ActionResult> {
  if (!uuid.safeParse(recurringId).success) return fail("Receita fixa inválida.");

  return withSession(async ({ supabase, householdId }) => {
    const { data, error } = await supabase
      .from("recurring_income")
      .update({
        is_active: false,
        end_date: lastDayOfMonth(todayISO().slice(0, 7)),
        updated_at: new Date().toISOString(),
      })
      .eq("id", recurringId)
      .eq("household_id", householdId)
      .select("description");

    if (error) return dbError(error, "Não foi possível encerrar a receita fixa.");
    if (!data?.length) return fail("Receita fixa não encontrada.");

    revalidateAreas("finance");
    return ok(`"${data[0].description}" não vai mais entrar nos próximos meses.`);
  });
}

/** Exclui uma receita avulsa. */
export async function deleteIncomeAction(incomeId: string): Promise<ActionResult> {
  if (!uuid.safeParse(incomeId).success) return fail("Receita inválida.");

  return withSession(async ({ supabase, householdId }) => {
    const { data, error } = await supabase
      .from("income")
      .delete()
      .eq("id", incomeId)
      .eq("household_id", householdId)
      .select("description, amount, account_id");

    if (error) return dbError(error, "Não foi possível excluir a receita.");
    if (!data?.length) return fail("Receita não encontrada.");

    await adjustAccountBalance(supabase, householdId, data[0].account_id, -Number(data[0].amount));

    revalidateAreas("finance");
    return ok(`"${data[0].description}" excluída.`);
  });
}

/** Receitas antigas podem estar ligadas a uma conta com saldo: mantém o saldo certo. */
async function adjustAccountBalance(
  supabase: SessionContext["supabase"],
  householdId: string,
  accountId: string | null,
  delta: number,
) {
  if (!accountId || delta === 0) return;

  const { data: account } = await supabase
    .from("accounts")
    .select("current_balance")
    .eq("id", accountId)
    .eq("household_id", householdId)
    .maybeSingle();

  if (!account) return;

  const { error } = await supabase
    .from("accounts")
    .update({
      current_balance: Math.round((Number(account.current_balance) + delta) * 100) / 100,
      updated_at: new Date().toISOString(),
    })
    .eq("id", accountId)
    .eq("household_id", householdId);

  if (error) console.error("[income] não foi possível ajustar o saldo da conta", error);
}
