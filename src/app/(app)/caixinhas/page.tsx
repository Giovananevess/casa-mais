import Link from "next/link";

import { PiggyBank, ShieldCheck, UserRound } from "lucide-react";

import { CreateMoneyBoxDialog } from "@/components/money-boxes/create-money-box-dialog";

import { MoveMoneyBoxDialog } from "@/components/money-boxes/move-money-box-dialog";

import { formatCurrency } from "@/lib/currency";

import { getFinancialAccounts } from "@/services/finance";

import { getGoalMembers } from "@/services/goals";

import { getMoneyBoxes } from "@/services/money-boxes";

import { getSessionContext } from "@/lib/auth/session";

export default async function MoneyBoxesPage() {
  const { supabase, householdId } = await getSessionContext();

  const [boxes, members, accounts, goalsResult] = await Promise.all([
    getMoneyBoxes(),
    getGoalMembers(),
    getFinancialAccounts(),
    supabase
      .from("goals")
      .select("id, title:name")
      .eq("household_id", householdId)
      .eq("status", "active")
      .order("name"),
  ]);

  if (goalsResult.error) console.error("[caixinhas] erro ao carregar metas", goalsResult.error);
  const goals = goalsResult.data;

  const total = boxes.reduce((sum, box) => sum + box.balance, 0);

  return (
    <div className="space-y-8 pb-10">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-primary text-sm font-medium">Dinheiro reservado</p>

          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Caixinhas</h1>

          <p className="text-muted-foreground mt-2">
            Separe dinheiro para reservas pessoais, emergências e objetivos.
          </p>
        </div>

        <CreateMoneyBoxDialog members={members} goals={goals ?? []} />
      </section>

      <section className="bg-card rounded-3xl border p-6">
        <p className="text-muted-foreground text-sm">Total reservado</p>

        <p className="mt-2 text-3xl font-semibold">{formatCurrency(total)}</p>

        <p className="text-muted-foreground mt-2 text-sm">
          Esse dinheiro está separado do saldo livre da casa.
        </p>
      </section>

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {boxes.map((box) => (
          <article key={box.id} className="bg-card rounded-3xl border p-6 shadow-sm">
            <div className="flex items-start justify-between">
              <div className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-2xl">
                {box.owner_user_id ? (
                  <UserRound className="size-5" />
                ) : (
                  <ShieldCheck className="size-5" />
                )}
              </div>

              <PiggyBank className="text-muted-foreground size-5" />
            </div>

            <h2 className="mt-5 text-lg font-semibold">{box.name}</h2>

            <p className="text-muted-foreground mt-1 text-sm">
              {box.owner_name ?? "Compartilhada"}
            </p>

            <p className="mt-5 text-3xl font-semibold">{formatCurrency(box.balance)}</p>

            {box.target_amount && (
              <div className="mt-5">
                <div className="flex justify-between text-sm">
                  <span>Progresso</span>

                  <span>{(box.progress ?? 0).toFixed(0)}%</span>
                </div>

                <div className="bg-muted mt-2 h-2 overflow-hidden rounded-full">
                  <div
                    className="bg-primary h-full"
                    style={{
                      width: `${box.progress ?? 0}%`,
                    }}
                  />
                </div>

                <p className="text-muted-foreground mt-2 text-xs">
                  Meta {formatCurrency(box.target_amount)}
                </p>
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-2">
              <MoveMoneyBoxDialog
                moneyBoxId={box.id}
                type="deposit"
                members={members}
                accounts={accounts}
              />

              <MoveMoneyBoxDialog
                moneyBoxId={box.id}
                type="withdrawal"
                members={members}
                accounts={accounts}
              />

              <Link
                href={`/caixinhas/${box.id}`}
                className="inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium"
              >
                Detalhes
              </Link>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
