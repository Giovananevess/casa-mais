"use server";

import { z } from "zod";

import { dbError, fail, invalid, ok, uuid, withSession, type ActionResult } from "@/lib/actions";
import { isHouseholdMember } from "@/lib/auth/ownership";
import type { SessionContext } from "@/lib/auth/session";
import { addMonths, firstDayOfMonth, lastDayOfMonth, todayISO } from "@/lib/dates";
import { revalidateAreas } from "@/lib/revalidate";
import {
  billAmountSchema,
  billOwnerSchema,
  billSchema,
  invoiceSchema,
  type BillInput,
} from "@/lib/validations/bills";

/**
 * Mantém a parte de cada pessoa (expense_splits) igual ao valor da conta.
 * Com `ownerId`, uma conta de um dono só passa a ser 100% desse dono.
 */
async function syncSplits(
  supabase: SessionContext["supabase"],
  expenseId: string,
  amount: number,
  ownerId?: string,
) {
  const { data: splits, error } = await supabase
    .from("expense_splits")
    .select("id, percentage")
    .eq("expense_id", expenseId)
    .order("id");

  if (error || !splits) {
    console.error("[bills] não foi possível ler a divisão da conta", error);
    return;
  }

  if (ownerId && splits.length === 0) {
    await supabase.from("expense_splits").insert({
      expense_id: expenseId,
      user_id: ownerId,
      percentage: 100,
      amount,
      paid_amount: 0,
      settled: false,
    });
    return;
  }

  if (ownerId && splits.length === 1) {
    await supabase
      .from("expense_splits")
      .update({ user_id: ownerId, percentage: 100, amount })
      .eq("id", splits[0].id);
    return;
  }

  // Divisão entre várias pessoas: reparte pelo percentual, o resto vai para a última.
  let assigned = 0;
  for (const [index, split] of splits.entries()) {
    const share =
      index === splits.length - 1
        ? Math.round((amount - assigned) * 100) / 100
        : Math.round(amount * Number(split.percentage)) / 100;
    assigned += share;
    await supabase.from("expense_splits").update({ amount: share }).eq("id", split.id);
  }
}

/**
 * Cadastro simplificado de conta: só nome, valor, vencimento e dono.
 * Se repetir, vira uma conta fixa (gerada todo mês a partir deste).
 */
export async function createBillAction(input: BillInput): Promise<ActionResult> {
  const parsed = billSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const values = parsed.data;
  const month = values.dueDate.slice(0, 7);

  return withSession(async (context) => {
    const { supabase } = context;

    if (!(await isHouseholdMember(context, values.ownerId))) {
      return fail("Escolha alguém da casa como dono da conta.");
    }

    if (values.repeats) {
      const { error } = await supabase.rpc("create_recurring_expense", {
        p_title: values.title,
        p_description: null,
        p_default_amount: values.amount,
        p_due_day: Number(values.dueDate.slice(8, 10)),
        p_start_date: firstDayOfMonth(month),
        p_end_date: null,
        p_category_id: null,
        p_account_id: null,
        p_paid_by: values.ownerId,
        p_split_type: "individual",
        p_payment_method: null,
        p_notes: null,
      });

      if (error) return dbError(error, "Não foi possível cadastrar a conta fixa.");

      const { error: generateError } = await supabase.rpc("generate_recurring_expenses", {
        p_reference_month: firstDayOfMonth(month),
      });

      if (generateError) {
        console.error("[bills] conta fixa criada, mas o mês não foi gerado", generateError);
      }

      revalidateAreas("expenses");
      return ok(`"${values.title}" vai aparecer todo mês.`);
    }

    const { error } = await supabase.rpc("create_household_expense", {
      p_title: values.title,
      p_description: null,
      p_amount: values.amount,
      p_due_date: values.dueDate,
      p_category_id: null,
      p_account_id: null,
      p_paid_by: values.ownerId,
      p_status: "pending",
      p_split_type: "individual",
      p_expense_type: "variable",
      p_payment_method: null,
      p_notes: null,
    });

    if (error) return dbError(error, "Não foi possível cadastrar a conta.");

    revalidateAreas("expenses");
    return ok(`"${values.title}" cadastrada.`);
  });
}

/**
 * Lança ou corrige o valor da fatura de um cartão no mês.
 * Um lançamento por cartão por mês: se já existe, atualiza o valor.
 */
export async function saveInvoiceAction(
  input: z.input<typeof invoiceSchema>,
): Promise<ActionResult> {
  const parsed = invoiceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Revise o valor da fatura.");

  const { cardId, month, amount } = parsed.data;
  // A fatura paga em `month` é a do mês anterior: o banco calcula o vencimento
  // sempre no mês seguinte ao de referência.
  const referenceMonth = firstDayOfMonth(addMonths(month, -1));

  return withSession(async (context) => {
    const { supabase, householdId } = context;

    const { data: card, error: cardError } = await supabase
      .from("accounts")
      .select("id, name, owner_user_id, owner_id")
      .eq("id", cardId)
      .eq("household_id", householdId)
      .eq("account_type", "credit_card")
      .maybeSingle();

    if (cardError) return dbError(cardError, "Não foi possível localizar o cartão.");
    if (!card) return fail("Cartão não encontrado.");

    const { data: existing, error: findError } = await supabase
      .from("expenses")
      .select("id, status")
      .eq("household_id", householdId)
      .eq("credit_card_id", cardId)
      .eq("is_credit_card_invoice", true)
      .eq("reference_month", referenceMonth)
      .neq("status", "cancelled")
      .limit(1)
      .maybeSingle();

    if (findError) return dbError(findError, "Não foi possível localizar a fatura.");

    if (existing) {
      if (existing.status === "paid") {
        return fail("Essa fatura já foi paga. Desfaça o pagamento para alterar o valor.");
      }

      const { error } = await supabase
        .from("expenses")
        .update({ amount, updated_at: new Date().toISOString() })
        .eq("id", existing.id)
        .eq("household_id", householdId);

      if (error) return dbError(error, "Não foi possível atualizar a fatura.");
      await syncSplits(supabase, existing.id, amount);

      revalidateAreas("expenses");
      return ok(`Fatura do ${card.name} atualizada.`);
    }

    const { data: invoiceId, error } = await supabase.rpc("create_credit_card_invoice", {
      p_credit_card_id: cardId,
      p_reference_month: referenceMonth,
      p_amount: amount,
    });

    if (error) return dbError(error, "Não foi possível lançar a fatura.");

    // A função do banco cria a fatura sem dono: ela fica com quem tem o cartão.
    const ownerId = card.owner_user_id ?? card.owner_id ?? context.user.id;
    if (invoiceId) {
      await supabase
        .from("expenses")
        .update({ paid_by: ownerId })
        .eq("id", invoiceId as string)
        .eq("household_id", householdId);
      await syncSplits(supabase, invoiceId as string, amount, ownerId);
    }

    revalidateAreas("expenses");
    return ok(`Fatura do ${card.name} lançada.`);
  });
}

/** Ajusta o valor de uma conta só neste mês (ex.: a energia veio diferente). */
export async function updateBillAmountAction(
  input: z.input<typeof billAmountSchema>,
): Promise<ActionResult> {
  const parsed = billAmountSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Valor inválido.");

  const { expenseId, amount } = parsed.data;

  return withSession(async ({ supabase, householdId }) => {
    const { data, error } = await supabase
      .from("expenses")
      .update({ amount, updated_at: new Date().toISOString() })
      .eq("id", expenseId)
      .eq("household_id", householdId)
      .neq("status", "paid")
      .neq("status", "cancelled")
      .select("id");

    if (error) return dbError(error, "Não foi possível alterar o valor.");
    if (!data?.length) {
      return fail("Conta não encontrada ou já paga. Desfaça o pagamento para alterar o valor.");
    }

    await syncSplits(supabase, expenseId, amount);

    revalidateAreas("expenses");
    return ok("Valor atualizado.");
  });
}

/**
 * Troca o dono da conta. Em contas fixas, vale também para os próximos meses.
 */
export async function updateBillOwnerAction(
  input: z.input<typeof billOwnerSchema>,
): Promise<ActionResult> {
  const parsed = billOwnerSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Dados inválidos.");

  const { expenseId, ownerId } = parsed.data;

  return withSession(async (context) => {
    const { supabase, householdId } = context;

    if (!(await isHouseholdMember(context, ownerId))) {
      return fail("Escolha alguém da casa como dono da conta.");
    }

    const { data, error } = await supabase
      .from("expenses")
      .update({ paid_by: ownerId, updated_at: new Date().toISOString() })
      .eq("id", expenseId)
      .eq("household_id", householdId)
      .select("id, amount, split_type, recurring_expense_id");

    if (error) return dbError(error, "Não foi possível trocar o dono.");
    if (!data?.length) return fail("Conta não encontrada.");

    if (data[0].split_type !== "equal") {
      await syncSplits(supabase, expenseId, Number(data[0].amount), ownerId);
    }

    const recurringId = data[0].recurring_expense_id as string | null;

    if (recurringId) {
      const { error: templateError } = await supabase
        .from("recurring_expenses")
        .update({ paid_by: ownerId, updated_at: new Date().toISOString() })
        .eq("id", recurringId)
        .eq("household_id", householdId);

      if (templateError) {
        console.error("[bills] dono do mês trocado, mas não o da conta fixa", templateError);
      }
    }

    revalidateAreas("expenses");
    return ok(recurringId ? "Dono atualizado a partir deste mês." : "Dono atualizado.");
  });
}

/** Para de gerar uma conta fixa a partir do próximo mês. */
export async function stopRecurringBillAction(recurringId: string): Promise<ActionResult> {
  if (!uuid.safeParse(recurringId).success) return fail("Conta fixa inválida.");

  return withSession(async ({ supabase, householdId }) => {
    const { data, error } = await supabase
      .from("recurring_expenses")
      .update({
        is_active: false,
        end_date: lastDayOfMonth(todayISO().slice(0, 7)),
        updated_at: new Date().toISOString(),
      })
      .eq("id", recurringId)
      .eq("household_id", householdId)
      .select("title");

    if (error) return dbError(error, "Não foi possível encerrar a conta fixa.");
    if (!data?.length) return fail("Conta fixa não encontrada.");

    revalidateAreas("expenses");
    return ok(`"${data[0].title}" não vai mais aparecer nos próximos meses.`);
  });
}
