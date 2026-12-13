"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";

type Props = { studentId: string; studentName: string };
type LedgerData = {
  currency: string;
  totals: { totalOutstandingMinor: string; totalOverdueMinor: string };
};

function formatMinorUnits(currency: string, value: string) {
  const minor = BigInt(value);
  const whole = minor / 100n;
  const fraction = (minor % 100n).toString().padStart(2, "0");
  return `${currency} ${whole.toString()}.${fraction}`;
}

export function ParentFeePanel({ studentId, studentName }: Props) {
  const [data, setData] = useState<LedgerData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/v1/school/fees/students/${encodeURIComponent(studentId)}/ledger`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok)
          throw new Error(payload?.error?.message ?? "Fee summary could not be loaded.");
        setData(payload.data as LedgerData);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Fee summary could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [studentId]);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{studentName} · Fee summary</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading authorized fee summary…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {data ? (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Outstanding</dt>
              <dd className="font-medium">
                {formatMinorUnits(data.currency, data.totals.totalOutstandingMinor)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Overdue</dt>
              <dd className="font-medium">
                {formatMinorUnits(data.currency, data.totals.totalOverdueMinor)}
              </dd>
            </div>
          </dl>
        ) : null}
      </CardContent>
    </Card>
  );
}
