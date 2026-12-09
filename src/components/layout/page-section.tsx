import type { LucideIcon } from "lucide-react";

import { formatCurrency } from "@/lib/currency";

export function PageSection({
  icon: Icon,
  title,
  hint,
  total,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  total?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-xl">
            <Icon className="size-4" />
          </div>
          <div>
            <h2 className="leading-tight font-semibold">
              {title}
              {total !== undefined && total > 0 && (
                <span className="text-muted-foreground ml-2 text-sm font-normal tabular-nums">
                  {formatCurrency(total)}
                </span>
              )}
            </h2>
            <p className="text-muted-foreground text-xs">{hint}</p>
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-muted-foreground rounded-2xl border border-dashed p-5 text-center text-sm">
      {children}
    </div>
  );
}
