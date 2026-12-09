"use server";

import { z } from "zod";

import { dbError, fail, invalid, ok, uuid, withSession, type ActionResult } from "@/lib/actions";
import { revalidateAreas } from "@/lib/revalidate";
import { updateExpenseSchema } from "@/lib/validations/expense";

export type ExpenseActionResult = ActionResult;

const nullable = (value: string | undefined | null) => value || null;

export async function updateExpenseAction(input: unknown): Promise<ExpenseActionResult> {
  const parsed = updateExpenseSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const values = parsed.data;

  return withSession(async ({ supabase }) => {
    const { error } = await supabase.rpc("update_household_expense", {
      p_expense_id: values.expenseId,
      p_title: values.title,
      p_description: nullable(values.description),
      p_amount: values.amount,
      p_due_date: values.dueDate,
      p_category_id: nullable(values.categoryId),
      p_account_id: nullable(values.accountId),
      p_paid_by: values.paidBy,
      p_split_type: values.splitType,
      p_expense_type: values.expenseType,
      p_payment_method: nullable(values.paymentMethod),
      p_notes: nullable(values.notes),
    });

    if (error) return dbError(error, "Não foi possível atualizar a conta.");

    revalidateAreas("expenses");
    return ok("Conta atualizada com sucesso.");
  });
}

const setStatusSchema = z.object({
  expenseId: uuid,
  status: z.enum(["paid", "pending"]),
  paidBy: uuid.optional(),
});

export async function setExpenseStatusAction(
  expenseId: string,
  status: "paid" | "pending",
  paidBy?: string,
): Promise<ExpenseActionResult> {
  const parsed = setStatusSchema.safeParse({ expenseId, status, paidBy: paidBy || undefined });
  if (!parsed.success) return invalid(parsed.error, "Dados inválidos.");

  return withSession(async ({ supabase }) => {
    const { error } = await supabase.rpc("set_expense_status", {
      p_expense_id: parsed.data.expenseId,
      p_status: parsed.data.status,
      p_paid_by: parsed.data.paidBy ?? null,
    });

    if (error) return dbError(error, "Não foi possível alterar a situação da conta.");

    revalidateAreas("expenses");
    return ok(status === "paid" ? "Conta marcada como paga." : "Conta voltou para pendente.");
  });
}

export async function cancelExpenseAction(
  expenseId: string,
  reason?: string,
): Promise<ExpenseActionResult> {
  const parsed = z
    .object({ expenseId: uuid, reason: z.string().trim().max(300).optional() })
    .safeParse({ expenseId, reason });
  if (!parsed.success) return invalid(parsed.error, "Dados inválidos.");

  return withSession(async ({ supabase }) => {
    const { error } = await supabase.rpc("cancel_household_expense", {
      p_expense_id: parsed.data.expenseId,
      p_reason: nullable(parsed.data.reason),
    });

    if (error) return dbError(error, "Não foi possível cancelar a conta.");

    revalidateAreas("expenses");
    return ok("Conta cancelada.");
  });
}

export async function deleteExpenseAction(expenseId: string): Promise<ExpenseActionResult> {
  if (!uuid.safeParse(expenseId).success) return fail("Conta inválida.");

  return withSession(async ({ supabase }) => {
    const { error } = await supabase.rpc("delete_household_expense", {
      p_expense_id: expenseId,
    });

    if (error) return dbError(error, "Não foi possível excluir a conta.");

    revalidateAreas("expenses");
    return ok("Conta excluída definitivamente.");
  });
}
