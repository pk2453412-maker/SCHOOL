"use client";

import Link from "next/link";
import { getERPIconComponent } from "@/features/navigation/erp-icon-registry";
import type { QuickActionDefinition } from "./quick-actions";

export function QuickActionGrid({
  actions,
}: {
  actions: QuickActionDefinition[];
}) {
  if (actions.length === 0) return null;

  return (
    <section aria-label="Quick actions" className="space-y-2">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Quick actions
      </h2>
      <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {actions.slice(0, 10).map((action) => {
          const Icon = getERPIconComponent(action.icon);
          return (
            <Link
              key={action.key}
              href={action.href}
              className="flex items-start gap-2.5 rounded-lg border border-border bg-card p-3 text-left transition hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-foreground">
                  {action.label}
                </span>
                <span className="mt-0.5 block line-clamp-2 text-[11px] text-muted-foreground">
                  {action.description}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
