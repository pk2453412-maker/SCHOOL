import Link from "next/link";
import { Search, X } from "lucide-react";
import { Button, Input } from "@arclivo/ui";
import { billingStatuses, billingStatusLabel } from "./billing-filters";

type Filters = { q?: string; status?: string; schoolId?: string; record?: string };

export function BillingDirectory({ kind, filters, total, page, pageSize }: {
  kind: keyof typeof billingStatuses; filters: Filters; total: number; page: number; pageSize: number;
}) {
  const path = kind === "subscriptions" ? "/admin/subscriptions" : "/admin/billing/" + kind;
  const start = page * pageSize;
  const query = new URLSearchParams(filters).toString();
  const currentPageEmpty = start >= total && page > 0;
  const searchLabel = kind === "invoices" ? "School name, code or invoice number" : "School name or code";
  return (
    <div className="space-y-3">
      <form key={query} action={path} role="search" className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
        {filters.schoolId && <input type="hidden" name="schoolId" value={filters.schoolId} />}
        {filters.record && <input type="hidden" name="record" value={filters.record} />}
        <label className="grid min-w-0 flex-[2_1_16rem] gap-1.5 text-sm font-medium">
          Search {kind}
          <Input type="search" name="q" defaultValue={filters.q} placeholder={searchLabel} maxLength={100} />
        </label>
        <label className="grid min-w-0 flex-[1_1_12rem] gap-1.5 text-sm font-medium">
          Status
          <select className="h-9 rounded-md border border-input bg-background px-3" name="status" defaultValue={filters.status ?? ""}>
            <option value="">All statuses</option>
            {billingStatuses[kind].map((value) => <option key={value} value={value}>{billingStatusLabel(value)}</option>)}
          </select>
        </label>
        <Button type="submit"><Search size={16} /> Apply</Button>
        {query && <Button variant="ghost" asChild><Link href={path}><X size={15} /> Clear all</Link></Button>}
      </form>
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span className="tabular-nums">{total && !currentPageEmpty ? (start + 1) + "–" + Math.min(start + pageSize, total) + " of " : ""}{total} {kind}</span>
        {(["schoolId", "record"] as const).map((key) => {
          if (!filters[key]) return null;
          const rest = new URLSearchParams(filters);
          rest.delete(key);
          return <Link className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs text-foreground"
            key={key} href={path + "?" + rest} aria-label={"Remove " + key + " filter"}>
            {key === "record" ? "Selected record" : "Selected school"} <X size={13} />
          </Link>;
        })}
        {currentPageEmpty && <Link className="text-primary hover:underline" href={path + "?" + query}>Go to first page</Link>}
      </div>
    </div>
  );
}
