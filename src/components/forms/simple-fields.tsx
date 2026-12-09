"use client";

import { Repeat } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Member = { user_id: string; name: string };

export function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-destructive text-xs">{message}</p> : null;
}

/** Atalhos de preenchimento ("Aluguel", "Salário"...). */
export function SuggestionChips({
  options,
  value,
  onPick,
}: {
  options: readonly string[];
  value: string;
  onPick: (option: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onPick(option)}
          className={cn(
            "rounded-full border px-2.5 py-1 text-xs transition",
            value === option
              ? "border-primary bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

export function MoneyField({
  id,
  label = "Valor",
  value,
  onChange,
  error,
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">
          R$
        </span>
        <Input
          id={id}
          inputMode="decimal"
          placeholder="0,00"
          className="pl-9"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
        />
      </div>
      <FieldError message={error} />
    </div>
  );
}

/** Escolha de uma pessoa da casa em botões grandes (sem select). */
export function MemberPicker({
  label,
  members,
  value,
  onChange,
  error,
}: {
  label: string;
  members: Member[];
  value: string;
  onChange: (userId: string) => void;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={label}>
        {members.map((member) => (
          <button
            key={member.user_id}
            type="button"
            role="radio"
            aria-checked={value === member.user_id}
            onClick={() => onChange(member.user_id)}
            className={cn(
              "h-10 truncate rounded-xl border px-3 text-sm font-medium transition",
              value === member.user_id
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-muted",
            )}
          >
            {member.name}
          </button>
        ))}
      </div>
      <FieldError message={error} />
    </div>
  );
}

export function RepeatToggle({
  checked,
  onChange,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint: string;
}) {
  return (
    <label className="hover:bg-muted/50 flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition">
      <input
        type="checkbox"
        className="accent-primary mt-0.5 size-4"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <Repeat className="size-3.5" />
          Repete todo mês
        </span>
        <span className="text-muted-foreground mt-0.5 block text-xs">{hint}</span>
      </span>
    </label>
  );
}

/** Dia do mês (1–31) como campo numérico curto. */
export function DayField({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="numeric"
        placeholder={placeholder ?? "Ex.: 5"}
        maxLength={2}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
        aria-invalid={Boolean(error)}
      />
      <FieldError message={error} />
    </div>
  );
}
