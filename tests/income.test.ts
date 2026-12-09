import { describe, expect, it } from "vitest";

import { incomeKindFromName, simpleCardSchema, simpleIncomeSchema } from "@/lib/validations/income";
import { computeCarryIn } from "@/services/carryover";
import { summarizeIncome, toMonthIncome } from "@/services/income";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const members = [
  { user_id: A, name: "Giovana" },
  { user_id: B, name: "Renato" },
];

const row = (overrides: Record<string, unknown> = {}) => ({
  id: "i1",
  title: "Salário",
  description: "Salário",
  amount: "5100.00",
  received_date: "2026-12-05",
  income_date: "2026-12-05",
  income_type: "salary",
  is_benefit: false,
  recurring_income_id: null,
  user_id: A,
  received_by: A,
  profile: { name: "Giovana" },
  ...overrides,
});

describe("toMonthIncome", () => {
  it("converte valor, nome e pessoa", () => {
    const item = toMonthIncome(row());
    expect(item).toMatchObject({
      name: "Salário",
      amount: 5100,
      owner_id: A,
      owner_name: "Giovana",
    });
  });

  it("usa o título quando não há descrição e received_by quando não há user_id", () => {
    const item = toMonthIncome(row({ description: null, user_id: null, received_by: B }));
    expect(item.name).toBe("Salário");
    expect(item.owner_id).toBe(B);
  });
});

describe("summarizeIncome", () => {
  it("separa dinheiro e vales e soma por pessoa", () => {
    const items = [
      toMonthIncome(row()),
      toMonthIncome(row({ id: "i2", amount: 800, is_benefit: true, user_id: B, received_by: B })),
    ];
    const { owners, totals } = summarizeIncome(items, members);
    expect(totals).toEqual({ total: 5900, cash: 5100, benefits: 800 });
    expect(owners).toEqual([
      { owner_id: A, name: "Giovana", total: 5100 },
      { owner_id: B, name: "Renato", total: 800 },
    ]);
  });
});

describe("validações simples", () => {
  it("cartão precisa do dia de vencimento; fechamento é opcional", () => {
    const base = { name: "Nubank", ownerId: A, closingDay: null };
    expect(simpleCardSchema.safeParse({ ...base, dueDay: 5 }).success).toBe(true);
    expect(simpleCardSchema.safeParse({ ...base, dueDay: 0 }).success).toBe(false);
    expect(simpleCardSchema.safeParse({ ...base, dueDay: 32 }).success).toBe(false);
  });

  it("receita exige nome, valor positivo e data", () => {
    const ok = {
      name: "Salário",
      kind: "salary",
      amount: 10,
      date: "2026-12-05",
      ownerId: A,
      repeats: true,
    };
    expect(simpleIncomeSchema.safeParse(ok).success).toBe(true);
    expect(simpleIncomeSchema.safeParse({ ...ok, amount: 0 }).success).toBe(false);
    expect(simpleIncomeSchema.safeParse({ ...ok, date: "" }).success).toBe(false);
    expect(simpleIncomeSchema.safeParse({ ...ok, name: "a" }).success).toBe(false);
  });
});

describe("incomeKindFromName", () => {
  it("reconhece vales mesmo com o nome da pessoa", () => {
    expect(incomeKindFromName("Vale-refeição Giovana")).toBe("meal_voucher");
    expect(incomeKindFromName("VR")).toBe("meal_voucher");
    expect(incomeKindFromName("Vale-alimentação Renato")).toBe("food_voucher");
    expect(incomeKindFromName("VA Renato")).toBe("food_voucher");
    expect(incomeKindFromName("Salário")).toBe("salary");
    expect(incomeKindFromName("Freelance")).toBe("other");
    expect(incomeKindFromName("Valéria pagou")).toBe("other");
  });
});

describe("computeCarryIn", () => {
  it("soma saldo inicial e salários e desconta contas", () => {
    expect(
      computeCarryIn(3000, [{ amount: "9400.00" }], [{ amount: 8000 }, { amount: "2500.50" }]),
    ).toBe(1899.5);
  });

  it("pode ficar negativo quando as contas passam de tudo", () => {
    expect(computeCarryIn(500, [{ amount: 1000 }], [{ amount: 2000 }])).toBe(-500);
  });
});
