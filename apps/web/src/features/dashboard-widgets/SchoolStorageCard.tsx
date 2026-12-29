import { HardDrive } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Progress } from "@arclivo/ui";
import { storageSize, type SchoolStorageSummary } from "@arclivo/portal-core";

export function SchoolStorageCard({ storage }: { storage: SchoolStorageSummary }) {
  const { terms, categories, percent, warning } = storage;
  return (
    <Card id="storage" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HardDrive className="text-primary size-5" aria-hidden /> School storage
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="flex flex-wrap items-end justify-between gap-2 tabular-nums">
          <div>
            <span className="text-2xl font-semibold">{storageSize(storage.usedBytes)}</span> used
            {storage.reservedBytes !== "0" && (
              <span> · {storageSize(storage.reservedBytes)} reserved</span>
            )}
          </div>
          <strong>
            {storage.limitBytes === undefined
              ? "Limit unavailable"
              : storageSize(storage.remainingBytes) + " available"}
          </strong>
        </div>
        {percent !== null && (
          <div className="space-y-1">
            <Progress value={percent} aria-label="Storage used and reserved" />
            <div className="text-muted-foreground flex justify-between text-xs">
              <span>{percent}% allocated</span>
              <span>{storageSize(storage.limitBytes)} total</span>
            </div>
          </div>
        )}
        {warning && (
          <div
            role="status"
            className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 font-medium"
          >
            {warning}
          </div>
        )}
        <dl className="bg-muted/50 grid gap-3 rounded-lg p-3 sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Included in plan</dt>
            <dd>{storageSize(storage.planBytes)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">School base</dt>
            <dd>{terms.baseGiB === null ? "Plan default" : terms.baseGiB + " GiB"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Bonus</dt>
            <dd>
              {terms.bonusUntil
                ? terms.bonusGiB +
                  " GiB · " +
                  (terms.bonusUntil < storage.today ? "Expired " : "Through ") +
                  terms.bonusUntil +
                  " UTC"
                : "None"}
            </dd>
          </div>
          {storage.paidPacks?.map((pack) => (
            <div key={pack.key}>
              <dt>
                {pack.name} × {pack.quantity} · {pack.recurring ? "Subscription" : "One-time"}
              </dt>
              <dd>
                {pack.gib} GiB · Ends {pack.expiresAt.slice(0, 16).replace("T", " ")} UTC
              </dd>
            </div>
          ))}
        </dl>
        <h3 className="font-semibold">Files by category</h3>
        {categories.length === 0 && <p className="text-muted-foreground">No files stored yet.</p>}
        <ul className="divide-border divide-y">
          {categories.map((row) => (
            <li key={row.name} className="flex items-center justify-between gap-2 py-2">
              <div>
                {row.name}{" "}
                <span className="text-muted-foreground text-xs">
                  · {row.count} {row.count === 1 ? "file" : "files"}
                </span>
              </div>
              <span className="font-medium tabular-nums">{storageSize(row.bytes)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
