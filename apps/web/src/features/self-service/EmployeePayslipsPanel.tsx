"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type Payslip = {
  id: string;
  payslipNumber: string;
  version: number;
  issuedAt: string;
  period: { code: string; name: string; paymentDate: string };
  currency: string;
  netSalaryMinor: string;
  paymentStatus: string;
  pdfAvailable: boolean;
};

function formatMinorUnits(currency: string, value: string) {
  const minor = BigInt(value);
  return `${currency} ${minor / 100n}.${(minor % 100n).toString().padStart(2, "0")}`;
}

export function EmployeePayslipsPanel() {
  const [payslips, setPayslips] = useState<Payslip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void portalApi
      .get<{ payslips: Payslip[] }>("/api/v1/school/self-service/employee/payslips", {
        signal: controller.signal,
      })
      .then((payload) => setPayslips(Array.isArray(payload.payslips) ? payload.payslips : []))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Payslips could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>My payslips</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading your payslips…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {!loading && !error && payslips.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No payslips have been published to your employee account.
          </p>
        ) : null}
        <ul className="divide-border divide-y">
          {payslips.map((payslip) => (
            <li key={payslip.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="space-y-1 text-sm">
                <p className="font-medium">
                  {payslip.period.name} · {payslip.payslipNumber}
                </p>
                <p className="text-muted-foreground text-xs">
                  Net: {formatMinorUnits(payslip.currency, payslip.netSalaryMinor)} ·{" "}
                  {payslip.paymentStatus.replaceAll("_", " ")}
                </p>
                <p className="text-muted-foreground text-xs">
                  Issued{" "}
                  <time dateTime={payslip.issuedAt}>
                    {new Date(payslip.issuedAt).toLocaleDateString()}
                  </time>
                </p>
              </div>
              {payslip.pdfAvailable ? (
                <a
                  href={`/api/v1/school/self-service/employee/payslips/${encodeURIComponent(payslip.id)}`}
                  className="border-border focus-visible:ring-ring inline-flex min-h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
                >
                  <Download aria-hidden="true" className="size-4" /> Download PDF
                </a>
              ) : (
                <span className="text-muted-foreground text-xs">PDF unavailable</span>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
