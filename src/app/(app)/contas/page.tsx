import Link from "next/link";
import { CreditCard, Repeat, Settings2, StickyNote } from "lucide-react";

import { BillRow, InvoiceRow } from "@/components/bills/bill-row";
import { MonthSwitcher } from "@/components/bills/month-switcher";
import { NewBillDialog } from "@/components/bills/new-bill-dialog";
import { OwnerSummary } from "@/components/bills/owner-summary";
import { Button } from "@/components/ui/button";
import { getSessionContext } from "@/lib/auth/session";
import { normalizeMonthValue } from "@/lib/calendar";
import { formatCurrency } from "@/lib/currency";
import { getMonthBills } from "@/services/bills";
import type { MonthBill } from "@/types/expenses";

type PageProps = {
  searchParams: Promise<{ month?: string }>;
};

function sum(bills: MonthBill[]) {
  return bills.reduce((total, bill) => total + bill.amount, 0);
}

function Section({
  icon: Icon,
  title,
  hint,
  total,
  action,
  children,
}: {
  icon: typeof CreditCard;
  title: string;
  hint: string;
  total?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-xl">
            <Icon className="size-4" />
          </div>
          <div>
            <h2 className="leading-tight font-semibold">
              {title}
              {total !== undefined && total > 0 && (
                <span className="text-muted-foreground ml-2 text-sm font-normal tabular-nums">
                  {formatCurrency(total)}
                </span>
              )}
            </h2>
            <p className="text-muted-foreground text-xs">{hint}</p>
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-muted-foreground rounded-2xl border border-dashed p-5 text-center text-sm">
      {children}
    </div>
  );
}

export default async function ContasDoMesPage({ searchParams }: PageProps) {
  const { month: monthParam } = await searchParams;
  const month = normalizeMonthValue(monthParam);

  const [{ user }, data] = await Promise.all([getSessionContext(), getMonthBills(month)]);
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

      <OwnerSummary data={data} />

      <Section
        icon={CreditCard}
        title="Cartões"
        hint="Digite o total da fatura de cada cartão quando ela fechar."
        total={sum(data.cards.flatMap((card) => (card.invoice ? [card.invoice] : [])))}
        action={
          <Button
            nativeButton={false}
            size="sm"
            variant="ghost"
            render={<Link href="/contas-financeiras" />}
          >
            <Settings2 />
            Gerenciar cartões
          </Button>
        }
      >
        {data.cards.length === 0 ? (
          <Empty>
            Nenhum cartão cadastrado.{" "}
            <Link href="/contas-financeiras" className="text-primary font-medium underline">
              Cadastre o cartão de vocês
            </Link>{" "}
            para lançar a fatura todo mês.
          </Empty>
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
      </Section>

      <Section
        icon={Repeat}
        title="Contas fixas"
        hint="Aparecem sozinhas todo mês. Se o valor mudar, é só clicar nele."
        total={sum(data.fixed)}
      >
        {data.fixed.length === 0 ? (
          <Empty>
            Nenhuma conta fixa ainda. Use <strong>Nova conta</strong> para cadastrar aluguel,
            faculdade, água, energia…
          </Empty>
        ) : (
          <ul className="space-y-2">
            {data.fixed.map((bill) => (
              <BillRow key={bill.id} bill={bill} members={members} currentUserId={user.id} />
            ))}
          </ul>
        )}
      </Section>

      {data.others.length > 0 && (
        <Section
          icon={StickyNote}
          title="Outras contas"
          hint="Contas que aparecem só neste mês."
          total={sum(data.others)}
        >
          <ul className="space-y-2">
            {data.others.map((bill) => (
              <BillRow key={bill.id} bill={bill} members={members} currentUserId={user.id} />
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
