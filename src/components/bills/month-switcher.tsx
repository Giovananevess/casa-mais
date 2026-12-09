import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { addMonths, currentMonth, formatMonthLabel } from "@/lib/dates";

export function MonthSwitcher({ month, basePath }: { month: string; basePath: string }) {
  const isCurrent = month === currentMonth();

  return (
    <div className="bg-card flex items-center gap-1 rounded-full border p-1 shadow-sm">
      <Button
        nativeButton={false}
        size="icon-sm"
        variant="ghost"
        className="rounded-full"
        render={<Link href={`${basePath}?month=${addMonths(month, -1)}`} />}
        aria-label="Mês anterior"
      >
        <ChevronLeft />
      </Button>
      <span className="inline-block min-w-32 text-center text-sm font-medium first-letter:uppercase">
        {formatMonthLabel(month)}
      </span>
      <Button
        nativeButton={false}
        size="icon-sm"
        variant="ghost"
        className="rounded-full"
        render={<Link href={`${basePath}?month=${addMonths(month, 1)}`} />}
        aria-label="Próximo mês"
      >
        <ChevronRight />
      </Button>
      {!isCurrent && (
        <Button
          nativeButton={false}
          size="sm"
          variant="ghost"
          className="rounded-full text-xs"
          render={<Link href={basePath} />}
        >
          Hoje
        </Button>
      )}
    </div>
  );
}
