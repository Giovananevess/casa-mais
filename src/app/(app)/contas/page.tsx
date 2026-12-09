import Link from "next/link";
import { CreditCard, Repeat, Settings2, StickyNote } from "lucide-react";

import { BillRow, InvoiceRow } from "@/components/bills/bill-row";
import { MonthSwitcher } from "@/components/bills/month-switcher";
import { NewBillDialog } from "@/components/bills/new-bill-dialog";
import { NewCardDialog } from "@/components/bills/new-card-dialog";
import { OwnerSummary } from "@/components/bills/owner-summary";
import { Button } from "@/components/ui/button";
import { EmptyState, PageSection } from "@/components/layout/page-section";
import { getSessionContext } from "@/lib/auth/session";
import { normalizeMonthValue } from "@/lib/calendar";
import { getMonthBills } from "@/services/bills";
import { getCarryOver } from "@/services/carryover";
import { getMonthIncome } from "@/services/income";
import type { MonthBill } from "@/types/expenses";

type PageProps = {
  searchParams: Promise<{ month?: string }>;
};

function sum(bills: MonthBill[]) {
  return bills.reduce((total, bill) => total + bill.amount, 0);
}

export default async function ContasDoMesPage({ searchParams }: PageProps) {
  const { month: monthParam } = await searchParams;
  const month = normalizeMonthValue(monthParam);

  const [{ user }, data, income, carry] = await Promise.all([
    getSessionContext(),
    getMonthBills(month),
    getMonthIncome(month),
    getCarryOver(month),
  ]);
  const { members } = data;

  return (
    <div className="space-y-8 pb-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Contas do mês</h1>
          <p className="text-muted-foreground mt-1">
            Fatura dos cartões e contas fixas, de cada um, num lugar só.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthSwitcher month={month} basePath="/contas" />
          <NewBillDialog members={members} currentUserId={user.id} month={month} />
        </div>
      </section>

      <OwnerSummary data={data} income={income.totals} month={month} carry={carry} />

      <PageSection
        icon={CreditCard}
        title="Cartões"
        hint="Total gasto no cartão neste mês. A fatura vence no mês seguinte, paga com o salário do fim do mês."
        total={sum(data.cards.flatMap((card) => (card.invoice ? [card.invoice] : [])))}
        action={
          <div className="flex items-center gap-1">
            {data.cards.length > 0 && (
              <Button
                nativeButton={false}
                size="sm"
                variant="ghost"
                className="text-muted-foreground"
                render={<Link href="/contas-financeiras" />}
              >
                <Settings2 />
                Editar cartões
              </Button>
            )}
            <NewCardDialog members={members} currentUserId={user.id} />
          </div>
        }
      >
        {data.cards.length === 0 ? (
          <EmptyState>
            Nenhum cartão ainda. Clique em <strong>Novo cartão</strong>: só precisa do nome, de quem
            é e do dia que vence.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {data.cards.map((card) => (
              <InvoiceRow
                key={card.id}
                card={card}
                month={month}
                members={members}
                currentUserId={user.id}
              />
            ))}
          </ul>
        )}
      </PageSection>

      <PageSection
        icon={Repeat}
        title="Contas fixas"
        hint="Aparecem sozinhas todo mês. Se o valor mudar, é só clicar nele."
        total={sum(data.fixed)}
      >
        {data.fixed.length === 0 ? (
          <EmptyState>
            Nenhuma conta fixa ainda. Use <strong>Nova conta</strong> para cadastrar aluguel,
            faculdade, água, energia…
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {data.fixed.map((bill) => (
              <BillRow key={bill.id} bill={bill} members={members} currentUserId={user.id} />
            ))}
          </ul>
        )}
      </PageSection>

      {data.others.length > 0 && (
        <PageSection
          icon={StickyNote}
          title="Outras contas"
          hint="Parcelas e contas que aparecem só neste mês."
          total={sum(data.others)}
        >
          <ul className="space-y-2">
            {data.others.map((bill) => (
              <BillRow key={bill.id} bill={bill} members={members} currentUserId={user.id} />
            ))}
          </ul>
        </PageSection>
      )}
    </div>
  );
}
