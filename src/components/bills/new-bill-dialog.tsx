"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus, Repeat } from "lucide-react";
import { toast } from "sonner";

import { createBillAction } from "@/app/(app)/actions/bills";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { currentMonth, todayISO } from "@/lib/dates";
import { parseMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { HouseholdMember } from "@/types/expenses";

const SUGGESTIONS = ["Aluguel", "Faculdade", "Energia", "Água", "Internet", "Condomínio"];

type NewBillDialogProps = {
  members: HouseholdMember[];
  currentUserId: string;
  /** Mês exibido na tela (`YYYY-MM`), usado para sugerir o vencimento. */
  month?: string;
  label?: string;
  variant?: "default" | "outline";
};

function defaultDueDate(month: string) {
  return month === currentMonth() ? todayISO() : `${month}-10`;
}

export function NewBillDialog({
  members,
  currentUserId,
  month = currentMonth(),
  label = "Nova conta",
  variant = "default",
}: NewBillDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(defaultDueDate(month));
  const [ownerId, setOwnerId] = useState(currentUserId);
  const [repeats, setRepeats] = useState(true);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  function reset() {
    setTitle("");
    setAmount("");
    setDueDate(defaultDueDate(month));
    setOwnerId(currentUserId);
    setRepeats(true);
    setErrors({});
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedAmount = parseMoney(amount);

    if (parsedAmount === null || parsedAmount <= 0) {
      setErrors({ amount: ["Informe um valor válido, como 150,00."] });
      return;
    }

    startTransition(async () => {
      const result = await createBillAction({
        title,
        amount: parsedAmount,
        dueDate,
        ownerId,
        repeats,
      });

      if (!result.success) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      reset();
      setOpen(false);
    });
  }

  const fieldError = (field: string) =>
    errors[field]?.[0] ? <p className="text-destructive text-xs">{errors[field][0]}</p> : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger
        render={
          <Button variant={variant} className="rounded-full">
            <Plus />
            {label}
          </Button>
        }
      />

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova conta</DialogTitle>
          <DialogDescription>
            Para o cartão de crédito, lance só o valor da fatura na seção Cartões.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="bill-title">Nome</Label>
            <Input
              id="bill-title"
              autoFocus
              placeholder="Ex.: Energia"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              aria-invalid={Boolean(errors.title)}
            />
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setTitle(suggestion)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs transition",
                    title === suggestion
                      ? "border-primary bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {suggestion}
                </button>
              ))}
            </div>
            {fieldError("title")}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="bill-amount">Valor</Label>
              <div className="relative">
                <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">
                  R$
                </span>
                <Input
                  id="bill-amount"
                  inputMode="decimal"
                  placeholder="0,00"
                  className="pl-9"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  aria-invalid={Boolean(errors.amount)}
                />
              </div>
              {fieldError("amount")}
            </div>

            <div className="space-y-2">
              <Label htmlFor="bill-due">Vencimento</Label>
              <Input
                id="bill-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                aria-invalid={Boolean(errors.dueDate)}
              />
              {fieldError("dueDate")}
            </div>
          </div>

          <div className="space-y-2">
            <Label>De quem é</Label>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="De quem é">
              {members.map((member) => (
                <button
                  key={member.user_id}
                  type="button"
                  role="radio"
                  aria-checked={ownerId === member.user_id}
                  onClick={() => setOwnerId(member.user_id)}
                  className={cn(
                    "h-10 truncate rounded-xl border px-3 text-sm font-medium transition",
                    ownerId === member.user_id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "hover:bg-muted",
                  )}
                >
                  {member.name}
                </button>
              ))}
            </div>
            {fieldError("ownerId")}
          </div>

          <label className="hover:bg-muted/50 flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition">
            <input
              type="checkbox"
              className="accent-primary mt-0.5 size-4"
              checked={repeats}
              onChange={(event) => setRepeats(event.target.checked)}
            />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <Repeat className="size-3.5" />
                Repete todo mês
              </span>
              <span className="text-muted-foreground mt-0.5 block text-xs">
                Para contas fixas como aluguel, faculdade, água e energia. Se o valor mudar num mês,
                é só editar.
              </span>
            </span>
          </label>

          <Button type="submit" className="w-full rounded-full" disabled={isPending}>
            {isPending && <Loader2 className="animate-spin" />}
            Salvar conta
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
