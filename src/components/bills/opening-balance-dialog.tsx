"use client";

import { useState, useTransition } from "react";
import { Loader2, PiggyBank } from "lucide-react";
import { toast } from "sonner";

import { setOpeningBalanceAction } from "@/app/(app)/actions/settings";
import { MoneyField } from "@/components/forms/simple-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { addMonths, formatMonthLabel } from "@/lib/dates";
import { formatMoneyInput, parseMoney } from "@/lib/money";

export function OpeningBalanceDialog({
  month,
  openingMonth,
  openingBalance,
}: {
  /** Mês exibido na tela. */
  month: string;
  /** Mês inicial já salvo, se houver. */
  openingMonth?: string;
  openingBalance?: number;
}) {
  const startMonth = openingMonth ?? month;
  const previousLabel = formatMonthLabel(addMonths(startMonth, -1)).split(" de ")[0].toLowerCase();

  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [amount, setAmount] = useState(
    openingBalance !== undefined ? formatMoneyInput(openingBalance) : "",
  );
  const [error, setError] = useState<string>();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = amount.trim() === "" ? 0 : parseMoney(amount);
    if (parsed === null || parsed < 0) {
      setError("Informe um valor válido, como 2.500,00.");
      return;
    }

    startTransition(async () => {
      const result = await setOpeningBalanceAction({ amount: parsed, month: startMonth });
      if (!result.success) {
        setError(result.fieldErrors?.amount?.[0]);
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          openingMonth ? (
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground text-xs underline underline-offset-2"
            >
              editar
            </button>
          ) : (
            <Button type="button" size="sm" variant="outline" className="rounded-full">
              <PiggyBank />
              Sobrou dinheiro de {previousLabel}?
            </Button>
          )
        }
      />

      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Quanto sobrou de {previousLabel}?</DialogTitle>
          <DialogDescription>
            Esse dinheiro entra em {formatMonthLabel(startMonth).toLowerCase()} e, se as contas
            passarem dos salários, o app mostra quanto vai sair dele. O que sobrar passa sozinho
            para o mês seguinte.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-5">
          <MoneyField
            id="opening-amount"
            label="Valor"
            value={amount}
            onChange={setAmount}
            error={error}
          />
          <Button type="submit" className="w-full rounded-full" disabled={isPending}>
            {isPending && <Loader2 className="animate-spin" />}
            Salvar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
