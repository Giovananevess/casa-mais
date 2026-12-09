import { describe, expect, it } from "vitest";

import { summarizeByOwner, toMonthBill } from "@/services/bills";

const ANA = "4f9c2b1e-8a3d-4c6f-9b2e-1d5a7c3e9f00";
const RENATO = "5a1d3c2b-9e4f-4a7b-8c6d-2e5f7a9b1c00";

const row = (overrides: Record<string, unknown> = {}) => ({
  id: "x",
  title: "Energia",
  amount: "180.50",
  due_date: "2026-12-10",
  status: "pending",
  paid_by: ANA,
  reference_month: "2026-12-01",
  recurring_expense_id: null,
  credit_card_id: null,
  is_credit_card_invoice: false,
  is_recurring: false,
  category: null,
  owner: { name: "Ana" },
  ...overrides,
});

describe("toMonthBill", () => {
  it("classifica fatura, fixa e avulsa", () => {
    expect(toMonthBill(row({ is_credit_card_invoice: true }), "2026-12", "2026-12-01")?.kind).toBe(
      "card",
    );
    expect(toMonthBill(row({ recurring_expense_id: "r" }), "2026-12", "2026-12-01")?.kind).toBe(
      "fixed",
    );
    expect(toMonthBill(row(), "2026-12", "2026-12-01")?.kind).toBe("other");
  });

  it("fatura aparece no mês dos gastos, mesmo vencendo no mês seguinte", () => {
    const invoice = row({
      is_credit_card_invoice: true,
      reference_month: "2026-12-01",
      due_date: "2027-01-05",
    });
    expect(toMonthBill(invoice, "2026-12", "2026-12-01")).not.toBeNull();
    expect(toMonthBill(invoice, "2027-01", "2026-12-01")).toBeNull();
  });

  it("conta comum pertence ao mês do vencimento", () => {
    const bill = row({ reference_month: "2026-11-01", due_date: "2026-12-10" });
    expect(toMonthBill(bill, "2026-12", "2026-12-01")).not.toBeNull();
    expect(toMonthBill(bill, "2026-11", "2026-12-01")).toBeNull();
  });

  it("marca como atrasada quando o vencimento passou", () => {
    expect(toMonthBill(row(), "2026-12", "2026-12-11")?.status).toBe("overdue");
    expect(toMonthBill(row(), "2026-12", "2026-12-10")?.status).toBe("pending");
    expect(toMonthBill(row({ status: "paid" }), "2026-12", "2026-12-20")?.status).toBe("paid");
  });

  it("converte valor e pega o nome do dono", () => {
    const bill = toMonthBill(row({ owner: [{ name: "Ana" }] }), "2026-12", "2026-12-01");
    expect(bill?.amount).toBe(180.5);
    expect(bill?.owner_name).toBe("Ana");
  });
});

describe("summarizeByOwner", () => {
  const members = [
    { user_id: ANA, name: "Ana" },
    { user_id: RENATO, name: "Renato" },
  ];

  it("soma total, pago e em aberto por pessoa", () => {
    const bills = [
      toMonthBill(row({ amount: 100 }), "2026-12", "2026-12-01")!,
      toMonthBill(row({ amount: 50, status: "paid" }), "2026-12", "2026-12-01")!,
      toMonthBill(row({ amount: 30, paid_by: RENATO }), "2026-12", "2026-12-01")!,
    ];

    expect(summarizeByOwner(bills, members)).toEqual([
      { owner_id: ANA, name: "Ana", total: 150, paid: 50, open: 100 },
      { owner_id: RENATO, name: "Renato", total: 30, paid: 0, open: 30 },
    ]);
  });

  it("agrupa contas sem dono e mostra membros sem contas", () => {
    const bills = [toMonthBill(row({ paid_by: null, amount: 20 }), "2026-12", "2026-12-01")!];
    const result = summarizeByOwner(bills, members);

    expect(result.find((owner) => owner.owner_id === RENATO)?.total).toBe(0);
    expect(result.find((owner) => owner.name === "Sem dono")?.total).toBe(20);
  });
});
