import { z } from "zod";

import { isIsoDate, isIsoMonth } from "@/lib/dates";

export const INCOME_KINDS = ["salary", "meal_voucher", "food_voucher", "other"] as const;
export type IncomeKind = (typeof INCOME_KINDS)[number];

/** Vale-refeição e vale-alimentação contam como benefício, não dinheiro. */
/** Reconhece o tipo pelo nome, inclusive "Vale-refeição Giovana" ou "VA Renato". */
export function incomeKindFromName(name: string): IncomeKind {
  const text = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/refei|\bvr\b/.test(text)) return "meal_voucher";
  if (/alimenta|\bva\b/.test(text)) return "food_voucher";
  if (/salario/.test(text)) return "salary";
  return "other";
}

export const BENEFIT_KINDS: ReadonlySet<string> = new Set(["meal_voucher", "food_voucher"]);

const amount = z
  .number("Informe o valor.")
  .positive("O valor deve ser maior que zero.")
  .max(99_999_999, "O valor informado é muito alto.");

export const simpleIncomeSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da receita.").max(100, "Nome muito longo."),
  kind: z.enum(INCOME_KINDS),
  amount,
  date: z.string().refine(isIsoDate, "Informe a data em que cai."),
  ownerId: z.uuid("Escolha quem recebe."),
  repeats: z.boolean(),
});

export type SimpleIncomeInput = z.input<typeof simpleIncomeSchema>;

export const incomeAmountSchema = z.object({
  incomeId: z.uuid(),
  amount,
});

const day = (message: string) => z.number(message).int(message).min(1, message).max(31, message);

export const simpleCardSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao cartão, ex.: Nubank.").max(60, "Nome muito longo."),
  ownerId: z.uuid("Escolha de quem é o cartão."),
  dueDay: day("Informe o dia do vencimento (1 a 31)."),
  closingDay: day("Dia de fechamento inválido (1 a 31).").nullable(),
});

export type SimpleCardInput = z.input<typeof simpleCardSchema>;

export const openingBalanceSchema = z.object({
  amount: z
    .number("Informe quanto sobrou.")
    .min(-99_999_999, "Valor inválido.")
    .max(99_999_999, "O valor informado é muito alto."),
  month: z.string().refine(isIsoMonth, "Mês inválido."),
});

export type OpeningBalanceInput = z.input<typeof openingBalanceSchema>;
