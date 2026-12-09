import { z } from "zod";

import { isIsoDate, isIsoMonth } from "@/lib/dates";

const amount = z
  .number("Informe o valor.")
  .positive("O valor deve ser maior que zero.")
  .max(99_999_999, "O valor informado é muito alto.");

/** Cadastro simplificado: nome, valor, vencimento, dono e se repete. */
export const billSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Informe o nome da conta.")
    .max(100, "Use no máximo 100 caracteres."),
  amount,
  dueDate: z.string().refine(isIsoDate, "Informe o vencimento."),
  ownerId: z.uuid("Escolha de quem é a conta."),
  repeats: z.boolean(),
});

export type BillInput = z.input<typeof billSchema>;

export const invoiceSchema = z.object({
  cardId: z.uuid("Cartão inválido."),
  month: z.string().refine(isIsoMonth, "Mês inválido."),
  amount,
});

export const billAmountSchema = z.object({
  expenseId: z.uuid(),
  amount,
});

export const billOwnerSchema = z.object({
  expenseId: z.uuid(),
  ownerId: z.uuid("Escolha de quem é a conta."),
});
