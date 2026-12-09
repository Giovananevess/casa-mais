"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

import { createBillAction } from "@/app/(app)/actions/bills";
import {
  FieldError,
  MemberPicker,
  MoneyField,
  RepeatToggle,
  SuggestionChips,
} from "@/components/forms/simple-fields";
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

  const fieldError = (field: string) => <FieldError message={errors[field]?.[0]} />;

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
            <SuggestionChips options={SUGGESTIONS} value={title} onPick={setTitle} />
            {fieldError("title")}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <MoneyField
              id="bill-amount"
              value={amount}
              onChange={setAmount}
              error={errors.amount?.[0]}
            />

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

          <MemberPicker
            label="De quem é"
            members={members}
            value={ownerId}
            onChange={setOwnerId}
            error={errors.ownerId?.[0]}
          />

          <RepeatToggle
            checked={repeats}
            onChange={setRepeats}
            hint="Para contas fixas como aluguel, faculdade, água e energia. Se o valor mudar num mês, é só editar."
          />

          <Button type="submit" className="w-full rounded-full" disabled={isPending}>
            {isPending && <Loader2 className="animate-spin" />}
            Salvar conta
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
