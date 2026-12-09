import { getSessionContext } from "@/lib/auth/session";
import { firstDayOfMonth, monthRange, todayISO } from "@/lib/dates";
import { firstRelation } from "@/lib/supabase/relations";
import { getExpenseFormOptions } from "@/services/expenses";
import { getCreditCards } from "@/services/finance";
import type { BillKind, MonthBill, MonthBillsData, OwnerSummary } from "@/types/expenses";

type ExpenseRow = {
  id: string;
  title: string;
  amount: number | string;
  due_date: string;
  status: string;
  paid_by: string | null;
  reference_month: string;
  recurring_expense_id: string | null;
  credit_card_id: string | null;
  is_credit_card_invoice: boolean;
  is_recurring: boolean;
  category: { name: string } | { name: string }[] | null;
  owner: { name: string } | { name: string }[] | null;
};

function kindOf(row: ExpenseRow): BillKind {
  if (row.is_credit_card_invoice) return "card";
  if (row.recurring_expense_id || row.is_recurring) return "fixed";
  return "other";
}

/** Classifica, normaliza e decide se uma linha pertence ao mês exibido. */
export function toMonthBill(row: ExpenseRow, month: string, today: string): MonthBill | null {
  const kind = kindOf(row);
  const { startDate, endDate } = monthRange(month);

  // A fatura pertence ao mês dos gastos (mês de referência) e vence no mês
  // seguinte, paga com o salário do fim do mês. As demais contas, ao mês do vencimento.
  const belongs =
    kind === "card"
      ? row.reference_month.slice(0, 7) === month
      : row.due_date >= startDate && row.due_date <= endDate;

  if (!belongs) return null;

  const paid = row.status === "paid";
  const overdue = !paid && (row.status === "overdue" || row.due_date < today);

  return {
    id: row.id,
    kind,
    title: row.title,
    amount: Number(row.amount),
    due_date: row.due_date,
    status: paid ? "paid" : overdue ? "overdue" : "pending",
    owner_id: row.paid_by,
    owner_name: firstRelation(row.owner)?.name ?? null,
    recurring_expense_id: row.recurring_expense_id,
    credit_card_id: row.credit_card_id,
    category: firstRelation(row.category)?.name ?? null,
  };
}

/** Soma por dono, incluindo quem ainda não tem conta no mês. */
export function summarizeByOwner(
  bills: MonthBill[],
  members: { user_id: string; name: string }[],
): OwnerSummary[] {
  const summary = new Map<string | null, OwnerSummary>(
    members.map((member) => [
      member.user_id,
      { owner_id: member.user_id, name: member.name, total: 0, paid: 0, open: 0 },
    ]),
  );

  for (const bill of bills) {
    const key = bill.owner_id && summary.has(bill.owner_id) ? bill.owner_id : null;

    if (!summary.has(key)) {
      summary.set(key, { owner_id: null, name: "Sem dono", total: 0, paid: 0, open: 0 });
    }

    const entry = summary.get(key)!;
    entry.total += bill.amount;
    if (bill.status === "paid") entry.paid += bill.amount;
    else entry.open += bill.amount;
  }

  return [...summary.values()];
}

const byDueDate = (a: MonthBill, b: MonthBill) =>
  a.due_date.localeCompare(b.due_date) || a.title.localeCompare(b.title, "pt-BR");

export async function getMonthBills(month: string): Promise<MonthBillsData> {
  const { supabase, householdId } = await getSessionContext();
  const { startDate, endDate } = monthRange(month);
  const today = todayISO();

  const [expensesResult, cards, options] = await Promise.all([
    supabase
      .from("expenses")
      .select(
        `
        id,
        title,
        amount,
        due_date,
        status,
        paid_by,
        reference_month,
        recurring_expense_id,
        credit_card_id,
        is_credit_card_invoice,
        is_recurring,
        category:categories ( name ),
        owner:profiles!expenses_paid_by_fkey ( name )
      `,
      )
      .eq("household_id", householdId)
      .neq("status", "cancelled")
      .or(
        `and(due_date.gte.${startDate},due_date.lte.${endDate}),reference_month.eq.${firstDayOfMonth(month)}`,
      ),
    getCreditCards(),
    getExpenseFormOptions(),
  ]);

  if (expensesResult.error) {
    throw new Error(`Erro ao carregar as contas do mês: ${expensesResult.error.message}`);
  }

  const bills = (expensesResult.data as unknown as ExpenseRow[])
    .map((row) => toMonthBill(row, month, today))
    .filter((bill): bill is MonthBill => bill !== null);

  const activeCardIds = new Set(cards.map((card) => card.id));
  const invoices = new Map<string, MonthBill>();
  const others: MonthBill[] = [];

  for (const bill of bills) {
    if (bill.kind === "other") {
      others.push(bill);
    } else if (bill.kind === "card") {
      const cardId = bill.credit_card_id;

      // Primeira fatura do cartão ativo vai para a linha do cartão. Faturas
      // duplicadas ou de cartões desativados continuam visíveis em "Outras".
      if (cardId && activeCardIds.has(cardId) && !invoices.has(cardId)) {
        invoices.set(cardId, bill);
      } else {
        others.push(bill);
      }
    }
  }

  const totals = bills.reduce(
    (acc, bill) => {
      acc.total += bill.amount;
      if (bill.status === "paid") acc.paid += bill.amount;
      else acc.open += bill.amount;
      if (bill.status === "overdue") acc.overdue += 1;
      return acc;
    },
    { total: 0, paid: 0, open: 0, overdue: 0 },
  );

  return {
    month,
    cards: cards.map((card) => ({
      id: card.id,
      name: card.name,
      owner_id: card.owner_user_id,
      due_day: card.due_day,
      invoice: invoices.get(card.id) ?? null,
    })),
    fixed: bills.filter((bill) => bill.kind === "fixed").sort(byDueDate),
    others: others.sort(byDueDate),
    owners: summarizeByOwner(bills, options.members),
    members: options.members,
    totals,
  };
}
