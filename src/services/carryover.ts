import { getSessionContext } from "@/lib/auth/session";
import { firstDayOfMonth } from "@/lib/dates";

export type CarryOver = {
  /** Mês (`YYYY-MM`) a partir do qual a sobra é acumulada. */
  openingMonth: string;
  openingBalance: number;
  /** Quanto sobrou dos meses anteriores e entra neste mês. */
  carryIn: number;
  /** O mês exibido é anterior ao início da contagem. */
  beforeStart: boolean;
};

type Amount = { amount: number | string };

/**
 * Sobra que chega a um mês = saldo inicial + (salários − contas) de cada mês
 * entre o mês inicial e o mês anterior. Vales não entram (não pagam conta).
 */
export function computeCarryIn(openingBalance: number, incomes: Amount[], bills: Amount[]) {
  const total = (items: Amount[]) => items.reduce((sum, item) => sum + Number(item.amount), 0);
  return Math.round((openingBalance + total(incomes) - total(bills)) * 100) / 100;
}

export async function getCarryOver(month: string): Promise<CarryOver | null> {
  const { supabase, householdId } = await getSessionContext();

  const { data: settings, error } = await supabase
    .from("household_finance_settings")
    .select("opening_balance, opening_month")
    .eq("household_id", householdId)
    .maybeSingle();

  if (error) {
    console.error("[sobra] erro ao carregar o saldo inicial", error);
    return null;
  }
  if (!settings?.opening_month) return null;

  const openingMonth = String(settings.opening_month).slice(0, 7);
  const openingBalance = Number(settings.opening_balance);
  if (month < openingMonth) return { openingMonth, openingBalance, carryIn: 0, beforeStart: true };
  if (month === openingMonth) {
    return { openingMonth, openingBalance, carryIn: openingBalance, beforeStart: false };
  }

  const from = firstDayOfMonth(openingMonth);
  const until = firstDayOfMonth(month); // exclusivo

  // Mesmas regras de "Contas do mês": fatura conta no mês dos gastos
  // (reference_month); as demais contas, no mês do vencimento.
  const [incomes, invoices, otherBills] = await Promise.all([
    supabase
      .from("income")
      .select("amount")
      .eq("household_id", householdId)
      .eq("is_benefit", false)
      .gte("reference_month", from)
      .lt("reference_month", until),
    supabase
      .from("expenses")
      .select("amount")
      .eq("household_id", householdId)
      .eq("is_credit_card_invoice", true)
      .neq("status", "cancelled")
      .gte("reference_month", from)
      .lt("reference_month", until),
    supabase
      .from("expenses")
      .select("amount")
      .eq("household_id", householdId)
      .eq("is_credit_card_invoice", false)
      .neq("status", "cancelled")
      .gte("due_date", from)
      .lt("due_date", until),
  ]);

  const failed = incomes.error ?? invoices.error ?? otherBills.error;
  if (failed) {
    console.error("[sobra] erro ao calcular a sobra acumulada", failed);
    return null;
  }

  return {
    openingMonth,
    openingBalance,
    beforeStart: false,
    carryIn: computeCarryIn(openingBalance, incomes.data ?? [], [
      ...(invoices.data ?? []),
      ...(otherBills.data ?? []),
    ]),
  };
}
