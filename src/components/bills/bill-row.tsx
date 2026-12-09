"use client";

import { useState, useTransition } from "react";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  CircleAlert,
  CreditCard,
  Loader2,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import {
  saveInvoiceAction,
  stopRecurringBillAction,
  updateBillAmountAction,
  updateBillOwnerAction,
} from "@/app/(app)/actions/bills";
import { deleteExpenseAction, setExpenseStatusAction } from "@/app/(app)/actions/expenses";
import { QuickPayButton } from "@/components/expenses/quick-pay-button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/currency";
import { daysBetween, todayISO } from "@/lib/dates";
import { formatMoneyInput, parseMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { HouseholdMember, MonthBill, MonthCard } from "@/types/expenses";

/* --------------------------------------------------------------------------
 * Peças compartilhadas
 * ------------------------------------------------------------------------ */

/** "05/01" — mostra o mês porque a fatura vence no mês seguinte. */
function shortDate(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

function dueLabel(bill: MonthBill) {
  if (bill.status === "paid") return `Venceu ${shortDate(bill.due_date)}`;

  const diff = daysBetween(todayISO(), bill.due_date);
  if (diff === 0) return "Vence hoje";
  if (diff === 1) return "Vence amanhã";
  if (diff < 0) return `Atrasada há ${Math.abs(diff)} dia(s)`;
  return `Vence ${shortDate(bill.due_date)}`;
}

function StatusIcon({ status, card }: { status: MonthBill["status"] | "empty"; card?: boolean }) {
  return (
    <div
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-xl",
        status === "paid" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        status === "overdue" && "bg-red-500/10 text-red-700 dark:text-red-300",
        status === "pending" && "bg-amber-500/10 text-amber-700 dark:text-amber-300",
        status === "empty" && "bg-muted text-muted-foreground",
      )}
    >
      {status === "paid" ? (
        <CheckCircle2 className="size-5" />
      ) : status === "overdue" ? (
        <CircleAlert className="size-5" />
      ) : card ? (
        <CreditCard className="size-5" />
      ) : (
        <CalendarClock className="size-5" />
      )}
    </div>
  );
}

/** Campo de valor que vira input ao clicar no lápis. */
export function AmountEditor({
  amount,
  editable,
  onSave,
}: {
  amount: number;
  editable: boolean;
  onSave: (value: number) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [isPending, startTransition] = useTransition();

  function save() {
    const parsed = parseMoney(value);

    if (parsed === null || parsed <= 0) {
      toast.error("Informe um valor válido, como 150,00.");
      return;
    }

    startTransition(async () => {
      if (await onSave(parsed)) setEditing(false);
    });
  }

  if (editing) {
    return (
      <form
        className="flex items-center gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Input
          autoFocus
          inputMode="decimal"
          className="h-8 w-28 text-right tabular-nums"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => event.key === "Escape" && setEditing(false)}
          aria-label="Novo valor"
        />
        <Button type="submit" size="icon-sm" disabled={isPending} aria-label="Salvar valor">
          {isPending ? <Loader2 className="animate-spin" /> : <Check />}
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          onClick={() => setEditing(false)}
          aria-label="Cancelar"
        >
          <X />
        </Button>
      </form>
    );
  }

  return (
    <button
      type="button"
      disabled={!editable}
      onClick={() => {
        setValue(formatMoneyInput(amount));
        setEditing(true);
      }}
      className={cn(
        "group/amount inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 font-semibold tabular-nums transition",
        editable && "hover:bg-muted",
      )}
      aria-label={editable ? `Editar valor (${formatCurrency(amount)})` : undefined}
    >
      {formatCurrency(amount)}
      {editable && (
        <Pencil className="text-muted-foreground size-3 opacity-60 transition group-hover/amount:opacity-100" />
      )}
    </button>
  );
}

function OwnerSelect({ bill, members }: { bill: MonthBill; members: HouseholdMember[] }) {
  const [isPending, startTransition] = useTransition();

  return (
    <select
      value={bill.owner_id ?? ""}
      disabled={isPending}
      onChange={(event) => {
        const ownerId = event.target.value;
        startTransition(async () => {
          const result = await updateBillOwnerAction({ expenseId: bill.id, ownerId });
          if (result.success) toast.success(result.message);
          else toast.error(result.message);
        });
      }}
      className="hover:bg-muted focus-visible:ring-ring -ml-1 max-w-32 cursor-pointer truncate rounded-md bg-transparent px-1 py-0.5 text-xs outline-none focus-visible:ring-2 disabled:opacity-50"
      aria-label={`De quem é: ${bill.title}`}
    >
      {!bill.owner_id && <option value="">Sem dono</option>}
      {members.map((member) => (
        <option key={member.user_id} value={member.user_id}>
          {member.name}
        </option>
      ))}
    </select>
  );
}

function PaidActions({ bill }: { bill: MonthBill }) {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-1.5">
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        <Check className="size-3" />
        Paga
      </span>
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        disabled={isPending}
        aria-label={`Desfazer pagamento de "${bill.title}"`}
        title="Desfazer pagamento"
        onClick={() =>
          startTransition(async () => {
            const result = await setExpenseStatusAction(bill.id, "pending");
            if (result.success) toast.success(`"${bill.title}" voltou para em aberto.`);
            else toast.error(result.message);
          })
        }
      >
        {isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />}
      </Button>
    </div>
  );
}

function RemoveButton({ bill }: { bill: MonthBill }) {
  const [isPending, startTransition] = useTransition();
  const isFixed = bill.kind === "fixed" && bill.recurring_expense_id;

  const copy = isFixed
    ? {
        title: `Parar de repetir "${bill.title}"?`,
        description:
          "Ela continua neste mês e no histórico, mas não aparece mais a partir do mês que vem.",
        action: "Parar de repetir",
      }
    : {
        title: `Excluir "${bill.title}"?`,
        description: "A conta e os pagamentos dela serão apagados. Isso não pode ser desfeito.",
        action: "Excluir",
      };

  function confirm() {
    startTransition(async () => {
      const result = isFixed
        ? await stopRecurringBillAction(bill.recurring_expense_id!)
        : await deleteExpenseAction(bill.id);

      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            className="text-muted-foreground hover:text-destructive"
            disabled={isPending}
            aria-label={copy.action}
            title={copy.action}
          >
            {isPending ? <Loader2 className="animate-spin" /> : isFixed ? <X /> : <Trash2 />}
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <AlertDialogAction onClick={confirm}>{copy.action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

async function saveAmount(expenseId: string, amount: number) {
  const result = await updateBillAmountAction({ expenseId, amount });
  if (result.success) toast.success(result.message);
  else toast.error(result.message);
  return result.success;
}

/* --------------------------------------------------------------------------
 * Linha de conta (fixa ou avulsa)
 * ------------------------------------------------------------------------ */

export function BillRow({
  bill,
  members,
  currentUserId,
}: {
  bill: MonthBill;
  members: HouseholdMember[];
  currentUserId: string;
}) {
  const paid = bill.status === "paid";

  return (
    <li className="bg-card flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border p-3 transition hover:shadow-sm sm:flex-nowrap">
      <StatusIcon status={bill.status} card={bill.kind === "card"} />

      <div className="min-w-0 flex-1">
        <p className={cn("truncate font-medium", paid && "text-muted-foreground")}>{bill.title}</p>
        <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs">
          <span
            className={cn(
              bill.status === "overdue" && "font-medium text-red-700 dark:text-red-300",
            )}
          >
            {dueLabel(bill)}
          </span>
          <span aria-hidden>·</span>
          <OwnerSelect bill={bill} members={members} />
        </div>
      </div>

      <div className="flex w-full items-center justify-end gap-2 sm:ml-auto sm:w-auto">
        <AmountEditor
          amount={bill.amount}
          editable={!paid}
          onSave={(value) => saveAmount(bill.id, value)}
        />

        {paid ? (
          <PaidActions bill={bill} />
        ) : (
          <QuickPayButton
            size="xs"
            expenseId={bill.id}
            title={bill.title}
            paidBy={bill.owner_id ?? currentUserId}
          />
        )}

        <RemoveButton bill={bill} />
      </div>
    </li>
  );
}

/* --------------------------------------------------------------------------
 * Linha de cartão: lança o total da fatura do mês
 * ------------------------------------------------------------------------ */

function InvoiceForm({ card, month }: { card: MonthCard; month: string }) {
  const [value, setValue] = useState("");
  const [isPending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = parseMoney(value);

    if (amount === null || amount <= 0) {
      toast.error("Digite o valor da fatura, como 1.250,00.");
      return;
    }

    startTransition(async () => {
      const result = await saveInvoiceAction({ cardId: card.id, month, amount });
      if (result.success) {
        toast.success(result.message);
        setValue("");
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
      <div className="relative flex-1 sm:flex-none">
        <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs">
          R$
        </span>
        <Input
          inputMode="decimal"
          placeholder="Total gasto"
          className="h-8 w-full pl-8 tabular-nums sm:w-36"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-label={`Valor da fatura do ${card.name}`}
        />
      </div>
      <Button type="submit" size="sm" className="rounded-full" disabled={isPending}>
        {isPending && <Loader2 className="animate-spin" />}
        Lançar
      </Button>
    </form>
  );
}

export function InvoiceRow({
  card,
  month,
  members,
  currentUserId,
}: {
  card: MonthCard;
  month: string;
  members: HouseholdMember[];
  currentUserId: string;
}) {
  const invoice = card.invoice;
  const ownerName = members.find((member) => member.user_id === card.owner_id)?.name;

  if (!invoice) {
    return (
      <li className="bg-card flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-dashed p-3 sm:flex-nowrap">
        <StatusIcon status="empty" card />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{card.name}</p>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Gastos do mês ainda não lançados
            {card.due_day ? ` · vence dia ${card.due_day} do mês seguinte` : ""}
            {ownerName ? ` · ${ownerName}` : ""}
          </p>
        </div>
        <InvoiceForm card={card} month={month} />
      </li>
    );
  }

  return (
    <BillRow
      bill={{ ...invoice, title: card.name }}
      members={members}
      currentUserId={currentUserId}
    />
  );
}
