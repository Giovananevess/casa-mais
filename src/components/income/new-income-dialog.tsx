"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

import { createSimpleIncomeAction } from "@/app/(app)/actions/income";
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
import type { IncomeKind } from "@/lib/validations/income";
import type { HouseholdMember } from "@/types/expenses";

/** Cada atalho já define o tipo (benefício ou dinheiro). */
const PRESETS: Record<string, IncomeKind> = {
  Salário: "salary",
  "Vale-refeição": "meal_voucher",
  "Vale-alimentação": "food_voucher",
  Freelance: "other",
};

function kindFor(name: string): IncomeKind {
  return PRESETS[name] ?? "other";
}

function defaultDate(month: string) {
  return month === currentMonth() ? todayISO() : `${month}-05`;
}

export function NewIncomeDialog({
  members,
  currentUserId,
  month = currentMonth(),
}: {
  members: HouseholdMember[];
  currentUserId: string;
  month?: string;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState("Salário");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(defaultDate(month));
  const [ownerId, setOwnerId] = useState(currentUserId);
  const [repeats, setRepeats] = useState(true);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  function reset() {
    setName("Salário");
    setAmount("");
    setDate(defaultDate(month));
    setOwnerId(currentUserId);
    setRepeats(true);
    setErrors({});
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedAmount = parseMoney(amount);
    if (parsedAmount === null || parsedAmount <= 0) {
      setErrors({ amount: ["Informe um valor válido, como 4.500,00."] });
      return;
    }

    startTransition(async () => {
      const result = await createSimpleIncomeAction({
        name,
        kind: kindFor(name.trim()),
        amount: parsedAmount,
        date,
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
          <Button className="rounded-full">
            <Plus />
            Nova receita
          </Button>
        }
      />

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova receita</DialogTitle>
          <DialogDescription>Salário, vale ou qualquer dinheiro que entra.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="income-name">Nome</Label>
            <Input
              id="income-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(errors.name)}
            />
            <SuggestionChips options={Object.keys(PRESETS)} value={name} onPick={setName} />
            <FieldError message={errors.name?.[0]} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <MoneyField
              id="income-amount"
              value={amount}
              onChange={setAmount}
              error={errors.amount?.[0]}
            />
            <div className="space-y-2">
              <Label htmlFor="income-date">Dia que cai</Label>
              <Input
                id="income-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                aria-invalid={Boolean(errors.date)}
              />
              <FieldError message={errors.date?.[0]} />
            </div>
          </div>

          <MemberPicker
            label="Quem recebe"
            members={members}
            value={ownerId}
            onChange={setOwnerId}
            error={errors.ownerId?.[0]}
          />

          <RepeatToggle
            checked={repeats}
            onChange={setRepeats}
            hint="Para salário e vales. Entra sozinha todo mês; se o valor mudar, é só clicar nele."
          />

          <Button type="submit" className="w-full rounded-full" disabled={isPending}>
            {isPending && <Loader2 className="animate-spin" />}
            Salvar receita
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
