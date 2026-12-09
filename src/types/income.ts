import type { HouseholdMember } from "@/types/expenses";

export type MonthIncome = {
  id: string;
  name: string;
  amount: number;
  date: string;
  kind: string;
  is_benefit: boolean;
  recurring_income_id: string | null;
  owner_id: string | null;
  owner_name: string | null;
};

export type MonthIncomeData = {
  month: string;
  fixed: MonthIncome[];
  others: MonthIncome[];
  members: HouseholdMember[];
  owners: { owner_id: string | null; name: string; total: number }[];
  totals: { total: number; cash: number; benefits: number };
};
