"use client";

import { useTransition } from "react";
import { Banknote, Loader2, Ticket, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import {
  deleteIncomeAction,
  stopRecurringIncomeAction,
  updateIncomeAmountAction,
} from "@/app/(app)/actions/income";
import { AmountEditor } from "@/components/bills/bill-row";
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
import { cn } from "@/lib/utils";
import type { MonthIncome } from "@/types/income";

function RemoveIncome({ item }: { item: MonthIncome }) {
  const [isPending, startTransition] = useTransition();
  const fixed = Boolean(item.recurring_income_id);

  const copy = fixed
    ? {
        title: `Parar de receber "${item.name}" todo mês?`,
        description:
          "Ela continua neste mês e no histórico, mas não entra mais a partir do mês que vem.",
        action: "Parar de repetir",
      }
    : {
        title: `Excluir "${item.name}"?`,
        description: "A receita será apagada. Isso não pode ser desfeito.",
        action: "Excluir",
      };

  function confirm() {
    startTransition(async () => {
      const result = fixed
        ? await stopRecurringIncomeAction(item.recurring_income_id!)
        : await deleteIncomeAction(item.id);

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
            {isPending ? <Loader2 className="animate-spin" /> : fixed ? <X /> : <Trash2 />}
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

export function IncomeRow({ item }: { item: MonthIncome }) {
  async function save(amount: number) {
    const result = await updateIncomeAmountAction({ incomeId: item.id, amount });
    if (result.success) toast.success(result.message);
    else toast.error(result.message);
    return result.success;
  }

  return (
    <li className="bg-card flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border p-3 transition hover:shadow-sm sm:flex-nowrap">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          item.is_benefit
            ? "bg-sky-500/10 text-sky-700 dark:text-sky-300"
            : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        )}
      >
        {item.is_benefit ? <Ticket className="size-5" /> : <Banknote className="size-5" />}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{item.name}</p>
        <p className="text-muted-foreground mt-0.5 truncate text-xs">
          Dia {Number(item.date.slice(8, 10))}
          {item.owner_name ? ` · ${item.owner_name}` : ""}
          {item.is_benefit ? " · Benefício" : ""}
        </p>
      </div>

      <div className="flex w-full items-center justify-end gap-2 sm:ml-auto sm:w-auto">
        <span className="text-emerald-700 dark:text-emerald-300">
          <AmountEditor amount={item.amount} editable onSave={save} />
        </span>
        <RemoveIncome item={item} />
      </div>
    </li>
  );
}
