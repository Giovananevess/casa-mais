import Link from "next/link";

import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import type { MonthBillsData } from "@/types/expenses";
import type { MonthIncomeData } from "@/types/income";
import type { CarryOver } from "@/services/carryover";

import { OpeningBalanceDialog } from "./opening-balance-dialog";

export function OwnerSummary({
  data,
  income,
  month,
  carry: carryOver,
}: {
  data: MonthBillsData;
  income: MonthIncomeData["totals"];
  month: string;
  carry: CarryOver | null;
}) {
  const configured = Boolean(carryOver);
  const carry = carryOver?.beforeStart ? null : carryOver;
  const { totals, owners } = data;
  const carryIn = carry?.carryIn ?? 0;
  const monthResult = income.cash - totals.total;
  const left = carryIn + monthResult;
  // Parte das contas que os salários não cobrem e sai do que sobrou antes.
  const fromSavings = carry && monthResult < 0 ? Math.min(-monthResult, Math.max(carryIn, 0)) : 0;
  const progress = totals.total > 0 ? Math.round((totals.paid / totals.total) * 100) : 0;

  return (
    <section className="bg-card rounded-3xl border p-5 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-sm">Contas do mês</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{formatCurrency(totals.total)}</p>
        </div>
        <div className="flex gap-6 text-sm">
          <div>
            <p className="text-muted-foreground">Já pago</p>
            <p className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
              {formatCurrency(totals.paid)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Falta pagar</p>
            <p className="font-semibold tabular-nums">{formatCurrency(totals.open)}</p>
          </div>
          {totals.overdue > 0 && (
            <div>
              <p className="text-muted-foreground">Atrasado</p>
              <p className="font-semibold text-red-700 tabular-nums dark:text-red-300">
                {formatCurrency(totals.overdue)}
              </p>
            </div>
          )}
        </div>
      </div>

      <div
        className="bg-muted mt-4 h-2 overflow-hidden rounded-full"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Quanto já foi pago"
      >
        <div
          className="h-full rounded-full bg-emerald-500 transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      {owners.length > 0 && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {owners.map((owner) => (
            <div key={owner.owner_id ?? "none"} className="bg-muted/40 rounded-2xl p-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate font-medium">{owner.name}</p>
                <p className="font-semibold tabular-nums">{formatCurrency(owner.total)}</p>
              </div>
              <p className="text-muted-foreground mt-1 text-xs">
                {owner.open > 0
                  ? `Falta pagar ${formatCurrency(owner.open)}`
                  : owner.total > 0
                    ? "Tudo pago 🎉"
                    : "Nenhuma conta neste mês"}
              </p>
            </div>
          ))}
        </div>
      )}
      <div
        className={cn(
          "mt-5 grid gap-2 rounded-2xl border p-3 text-center text-sm",
          carry ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3",
        )}
      >
        {carry && (
          <div className="p-1">
            <p className="text-muted-foreground text-xs">
              Sobrou antes{" "}
              {carry.openingMonth === month && (
                <OpeningBalanceDialog
                  month={month}
                  openingMonth={carry.openingMonth}
                  openingBalance={carry.openingBalance}
                />
              )}
            </p>
            <p className="font-semibold tabular-nums">{formatCurrency(carryIn)}</p>
          </div>
        )}
        <Link
          href={`/receitas?month=${month}`}
          className="hover:bg-muted rounded-xl p-1 transition"
        >
          <p className="text-muted-foreground text-xs">
            {carry ? "+ Salários" : "Salários do mês"}
          </p>
          <p className="font-semibold tabular-nums">{formatCurrency(income.cash)}</p>
        </Link>
        <div className="p-1">
          <p className="text-muted-foreground text-xs">− Contas</p>
          <p className="font-semibold tabular-nums">{formatCurrency(totals.total)}</p>
        </div>
        <div className="p-1">
          <p className="text-muted-foreground text-xs">= Sobra</p>
          <p
            className={cn(
              "font-semibold tabular-nums",
              left >= 0
                ? "text-emerald-700 dark:text-emerald-300"
                : "text-red-700 dark:text-red-300",
            )}
          >
            {formatCurrency(left)}
          </p>
        </div>
      </div>

      <div className="text-muted-foreground mt-2 space-y-1 text-center text-xs">
        {fromSavings > 0 && (
          <p className="font-medium text-amber-700 dark:text-amber-300">
            As contas passam dos salários: {formatCurrency(fromSavings)} vão sair do que sobrou
            antes.
          </p>
        )}
        {left < 0 && (
          <p className="font-medium text-red-700 dark:text-red-300">
            Faltam {formatCurrency(-left)} para fechar o mês.
          </p>
        )}
        {income.benefits > 0 && (
          <p>
            + {formatCurrency(income.benefits)} em vales (refeição e alimentação), fora dessa conta.
          </p>
        )}
        {!configured && (
          <div className="pt-1">
            <OpeningBalanceDialog month={month} />
          </div>
        )}
      </div>
    </section>
  );
}
