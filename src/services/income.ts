import { getSessionContext } from "@/lib/auth/session";
import { firstDayOfMonth } from "@/lib/dates";
import { firstRelation } from "@/lib/supabase/relations";
import { getExpenseFormOptions } from "@/services/expenses";
import type { MonthIncome, MonthIncomeData } from "@/types/income";

type IncomeRow = {
  id: string;
  title: string | null;
  description: string | null;
  amount: number | string;
  received_date: string | null;
  income_date: string;
  income_type: string;
  is_benefit: boolean;
  recurring_income_id: string | null;
  user_id: string | null;
  received_by: string;
  profile: { name: string } | { name: string }[] | null;
};

export function toMonthIncome(row: IncomeRow): MonthIncome {
  return {
    id: row.id,
    name: row.description || row.title || "Receita",
    amount: Number(row.amount),
    date: row.received_date ?? row.income_date,
    kind: row.income_type,
    is_benefit: row.is_benefit,
    recurring_income_id: row.recurring_income_id,
    owner_id: row.user_id ?? row.received_by,
    owner_name: firstRelation(row.profile)?.name ?? null,
  };
}

export function summarizeIncome(
  items: MonthIncome[],
  members: { user_id: string; name: string }[],
): Pick<MonthIncomeData, "owners" | "totals"> {
  const owners = new Map<string | null, { owner_id: string | null; name: string; total: number }>(
    members.map((member) => [
      member.user_id,
      { owner_id: member.user_id, name: member.name, total: 0 },
    ]),
  );
  const totals = { total: 0, cash: 0, benefits: 0 };

  for (const item of items) {
    const key = item.owner_id && owners.has(item.owner_id) ? item.owner_id : null;
    if (!owners.has(key)) owners.set(key, { owner_id: null, name: "Sem pessoa", total: 0 });
    owners.get(key)!.total += item.amount;

    totals.total += item.amount;
    if (item.is_benefit) totals.benefits += item.amount;
    else totals.cash += item.amount;
  }

  return { owners: [...owners.values()], totals };
}

export async function getMonthIncome(month: string): Promise<MonthIncomeData> {
  const { supabase, householdId } = await getSessionContext();

  const [result, options] = await Promise.all([
    supabase
      .from("income")
      .select(
        `
        id,
        title,
        description,
        amount,
        received_date,
        income_date,
        income_type,
        is_benefit,
        recurring_income_id,
        user_id,
        received_by,
        profile:profiles!income_received_by_fkey ( name )
      `,
      )
      .eq("household_id", householdId)
      .eq("reference_month", firstDayOfMonth(month))
      .order("received_date", { ascending: true }),
    getExpenseFormOptions(),
  ]);

  if (result.error) {
    throw new Error(`Erro ao carregar as receitas do mês: ${result.error.message}`);
  }

  const items = (result.data as unknown as IncomeRow[]).map(toMonthIncome);
  const { members } = options;

  return {
    month,
    fixed: items.filter((item) => item.recurring_income_id),
    others: items.filter((item) => !item.recurring_income_id),
    members,
    ...summarizeIncome(items, members),
  };
}
