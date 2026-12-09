"use client";

import { useState, useTransition } from "react";
import { CreditCard, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

import { createCardAction } from "@/app/(app)/actions/finance";
import {
  DayField,
  FieldError,
  MemberPicker,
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
import type { HouseholdMember } from "@/types/expenses";

const BANKS = ["Nubank", "Itaú", "Inter", "C6", "Santander", "Bradesco"];

export function NewCardDialog({
  members,
  currentUserId,
  variant = "outline",
}: {
  members: HouseholdMember[];
  currentUserId: string;
  variant?: "default" | "outline" | "ghost";
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [ownerId, setOwnerId] = useState(currentUserId);
  const [dueDay, setDueDay] = useState("");
  const [closingDay, setClosingDay] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  function reset() {
    setName("");
    setOwnerId(currentUserId);
    setDueDay("");
    setClosingDay("");
    setErrors({});
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    startTransition(async () => {
      const result = await createCardAction({
        name,
        ownerId,
        dueDay: Number(dueDay),
        closingDay: closingDay ? Number(closingDay) : null,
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
          <Button size="sm" variant={variant} className="rounded-full">
            <Plus />
            Novo cartão
          </Button>
        }
      />

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="size-5" />
            Novo cartão
          </DialogTitle>
          <DialogDescription>
            Depois, todo mês, vocês só digitam o total da fatura.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="card-name">Nome do cartão</Label>
            <Input
              id="card-name"
              autoFocus
              placeholder="Ex.: Nubank"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(errors.name)}
            />
            <SuggestionChips options={BANKS} value={name} onPick={setName} />
            <FieldError message={errors.name?.[0]} />
          </div>

          <MemberPicker
            label="De quem é"
            members={members}
            value={ownerId}
            onChange={setOwnerId}
            error={errors.ownerId?.[0]}
          />

          <div className="grid grid-cols-2 gap-3">
            <DayField
              id="card-due"
              label="Dia que vence"
              value={dueDay}
              onChange={setDueDay}
              error={errors.dueDay?.[0]}
            />
            <DayField
              id="card-closing"
              label="Dia que fecha (opcional)"
              placeholder="Ex.: 28"
              value={closingDay}
              onChange={setClosingDay}
              error={errors.closingDay?.[0]}
            />
          </div>

          <Button type="submit" className="w-full rounded-full" disabled={isPending}>
            {isPending && <Loader2 className="animate-spin" />}
            Salvar cartão
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
