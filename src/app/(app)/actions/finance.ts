"use server";

import { dbError, fail, invalid, ok, withSession, type ActionResult } from "@/lib/actions";
import { isHouseholdMember } from "@/lib/auth/ownership";
import { revalidateAreas } from "@/lib/revalidate";
import { accountSchema } from "@/lib/validations/finance";
import { simpleCardSchema, type SimpleCardInput } from "@/lib/validations/income";

const BENEFIT_TYPES = new Set(["meal_voucher", "food_voucher"]);

export async function createFinancialAccountAction(input: unknown): Promise<ActionResult> {
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Revise os dados da conta.");

  const values = parsed.data;
  const isCreditCard = values.accountType === "credit_card";

  if (isCreditCard && (!values.closingDay || !values.dueDay)) {
    return fail("Informe o dia de fechamento e o dia de vencimento do cartão.");
  }

  if (isCreditCard && values.autoPayment && !values.autoPaymentAccountId) {
    return fail("Selecione a conta que fará o pagamento automático do cartão.");
  }

  return withSession(async (context) => {
    const { supabase, householdId } = context;

    if (values.ownerUserId && !(await isHouseholdMember(context, values.ownerUserId))) {
      return fail("O titular precisa ser um membro da casa.");
    }

    if (isCreditCard && values.autoPayment && values.autoPaymentAccountId) {
      const { data: payer, error: payerError } = await supabase
        .from("accounts")
        .select("account_type, is_active")
        .eq("id", values.autoPaymentAccountId)
        .eq("household_id", householdId)
        .maybeSingle();

      if (payerError) return dbError(payerError, "Não foi possível validar a conta pagadora.");
      if (!payer || !payer.is_active) return fail("A conta de pagamento automático é inválida.");
      if (payer.account_type === "credit_card") {
        return fail("A conta pagadora não pode ser outro cartão de crédito.");
      }
    }

    const { error } = await supabase.from("accounts").insert({
      household_id: householdId,
      name: values.name,
      account_type: values.accountType,
      institution: values.institution || null,
      owner_user_id: values.ownerUserId || null,
      initial_balance: values.initialBalance,
      current_balance: values.initialBalance,
      closing_day: isCreditCard ? values.closingDay : null,
      due_day: isCreditCard ? values.dueDay : null,
      auto_payment: isCreditCard ? values.autoPayment : false,
      auto_payment_account_id:
        isCreditCard && values.autoPayment ? values.autoPaymentAccountId || null : null,
      is_benefit: BENEFIT_TYPES.has(values.accountType),
      is_active: true,
    });

    if (error) return dbError(error, "Não foi possível criar a conta financeira.");

    revalidateAreas("finance");
    return ok("Conta financeira criada com sucesso.");
  });
}

/** Cadastro simplificado de cartão: nome, de quem é e dia do vencimento. */
export async function createCardAction(input: SimpleCardInput): Promise<ActionResult> {
  const parsed = simpleCardSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Revise os dados do cartão.");

  const values = parsed.data;

  return withSession(async (context) => {
    const { supabase, householdId } = context;

    if (!(await isHouseholdMember(context, values.ownerId))) {
      return fail("Escolha alguém da casa.", { ownerId: ["Escolha de quem é o cartão."] });
    }

    const { error } = await supabase.from("accounts").insert({
      household_id: householdId,
      name: values.name,
      account_type: "credit_card",
      owner_user_id: values.ownerId,
      initial_balance: 0,
      current_balance: 0,
      closing_day: values.closingDay,
      due_day: values.dueDay,
      auto_payment: false,
      is_benefit: false,
      is_active: true,
    });

    if (error) return dbError(error, "Não foi possível salvar o cartão.");

    revalidateAreas("finance", "expenses");
    return ok(`Cartão ${values.name} cadastrado. Agora é só lançar a fatura.`);
  });
}
