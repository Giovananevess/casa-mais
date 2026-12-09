import { Repeat, Wallet } from "lucide-react";

import { MonthSwitcher } from "@/components/bills/month-switcher";
import { IncomeRow } from "@/components/income/income-row";
import { NewIncomeDialog } from "@/components/income/new-income-dialog";
import { EmptyState, PageSection } from "@/components/layout/page-section";
import { getSessionContext } from "@/lib/auth/session";
import { normalizeMonthValue } from "@/lib/calendar";
import { formatCurrency } from "@/lib/currency";
import { getMonthIncome } from "@/services/income";
import type { MonthIncome } from "@/types/income";

type PageProps = {
  searchParams: Promise<{ month?: string }>;
};

function sum(items: MonthIncome[]) {
  return items.reduce((total, item) => total + item.amount, 0);
}

export default async function ReceitasDoMesPage({ searchParams }: PageProps) {
  const { month: monthParam } = await searchParams;
  const month = normalizeMonthValue(monthParam);

  const [{ user }, data] = await Promise.all([getSessionContext(), getMonthIncome(month)]);
  const { totals, owners } = data;

  return (
    <div className="space-y-8 pb-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Receitas do mês</h1>
          <p className="text-muted-foreground mt-1">Salários, vales e tudo o que entra na casa.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthSwitcher month={month} basePath="/receitas" />
          <NewIncomeDialog members={data.members} currentUserId={user.id} month={month} />
        </div>
      </section>

      <section className="bg-card rounded-3xl border p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-muted-foreground text-sm">Entrou no mês</p>
            <p className="mt-1 text-3xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
              {formatCurrency(totals.total)}
            </p>
          </div>
          <div className="flex gap-6 text-sm">
            <div>
              <p className="text-muted-foreground">Dinheiro</p>
              <p className="font-semibold tabular-nums">{formatCurrency(totals.cash)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Vales</p>
              <p className="font-semibold tabular-nums">{formatCurrency(totals.benefits)}</p>
            </div>
          </div>
        </div>

        {owners.length > 0 && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {owners.map((owner) => (
              <div
                key={owner.owner_id ?? "none"}
                className="bg-muted/40 flex items-baseline justify-between gap-2 rounded-2xl p-3"
              >
                <p className="truncate font-medium">{owner.name}</p>
                <p className="font-semibold tabular-nums">{formatCurrency(owner.total)}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <PageSection
        icon={Repeat}
        title="Todo mês"
        hint="Entram sozinhas todo mês. Se o valor mudar, é só clicar nele."
        total={sum(data.fixed)}
      >
        {data.fixed.length === 0 ? (
          <EmptyState>
            Nada fixo ainda. Use <strong>Nova receita</strong> para cadastrar o salário e os vales
            de cada um.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {data.fixed.map((item) => (
              <IncomeRow key={item.id} item={item} />
            ))}
          </ul>
        )}
      </PageSection>

      {data.others.length > 0 && (
        <PageSection
          icon={Wallet}
          title="Outras entradas"
          hint="Entradas só deste mês (freelance, reembolso, presente…)."
          total={sum(data.others)}
        >
          <ul className="space-y-2">
            {data.others.map((item) => (
              <IncomeRow key={item.id} item={item} />
            ))}
          </ul>
        </PageSection>
      )}
    </div>
  );
}
