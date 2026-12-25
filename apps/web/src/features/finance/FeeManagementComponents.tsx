"use client";

import { useState } from "react";
import { Check, Download, FileText, Plus, Printer, RefreshCw, Search, ShieldCheck, Undo2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  InlineAlert,
  Input,
  NativeSelect,
} from "@arclivo/ui";
import { formatMinorString } from "./formatters";

export function PaymentMethodSelector({
  value,
  onChange,
  chequeNumber,
  onChequeNumberChange,
  chequeBankName,
  onChequeBankNameChange,
  reference,
  onReferenceChange,
}: {
  value: string;
  onChange: (next: string) => void;
  chequeNumber: string;
  onChequeNumberChange: (val: string) => void;
  chequeBankName: string;
  onChequeBankNameChange: (val: string) => void;
  reference: string;
  onReferenceChange: (val: string) => void;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Payment Method</label>
          <NativeSelect value={value} onChange={(e) => onChange(e.target.value)} aria-label="Payment method">
            <option value="CASH">Cash (Immediate Register)</option>
            <option value="UPI">UPI Transfer (Requires Verification)</option>
            <option value="BANK_TRANSFER">NEFT / RTGS / IMPS Bank Transfer</option>
            <option value="CHEQUE">Cheque (Received -&gt; Cleared)</option>
            <option value="CARD">Card / Online Hosted Checkout</option>
          </NativeSelect>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Payment / UTR Reference</label>
          <Input
            value={reference}
            onChange={(e) => onReferenceChange(e.target.value)}
            placeholder={value === "CASH" ? "Cash slip reference" : "UTR / Transaction reference"}
          />
        </div>
      </div>

      {value === "CHEQUE" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Cheque Number</label>
            <Input value={chequeNumber} onChange={(e) => onChequeNumberChange(e.target.value)} placeholder="e.g. 441209" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Issuing Bank</label>
            <Input value={chequeBankName} onChange={(e) => onChequeBankNameChange(e.target.value)} placeholder="e.g. State Bank" />
          </div>
        </div>
      )}

      {(value === "UPI" || value === "BANK_TRANSFER" || value === "CHEQUE") && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          Claimed UPI, bank transfers, and cheques remain PENDING_VERIFICATION until funds are verified.
        </p>
      )}
    </div>
  );
}

export function PaymentAllocationEditor({
  invoices,
  paymentAmountMajor,
  allocations,
  onToggleInvoice,
  currency = "INR",
}: {
  invoices: Array<{ id: string; invoiceNumber: string; outstandingMinor: string }>;
  paymentAmountMajor: string;
  allocations: Record<string, string>;
  onToggleInvoice: (invoiceId: string, defaultAmount: string) => void;
  currency?: string;
}) {
  const paidMinor = Math.round((Number(paymentAmountMajor) || 0) * 100);
  const allocatedMinor = Object.values(allocations).reduce(
    (sum, v) => sum + Math.round((Number(v) || 0) * 100),
    0,
  );
  const advanceCreditMinor = Math.max(0, paidMinor - allocatedMinor);

  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Invoice Allocation Preview</p>
        <Badge variant="outline" className="tabular-nums">
          Advance Credit: {formatMinorString(advanceCreditMinor, currency)}
        </Badge>
      </div>
      {invoices.length === 0 ? (
        <p className="text-xs text-muted-foreground">No unpaid invoices; full amount will be held as Student Advance Credit.</p>
      ) : (
        <div className="space-y-1.5">
          {invoices.map((inv) => {
            const major = (Number(inv.outstandingMinor) / 100).toFixed(2);
            const selected = Boolean(allocations[inv.id]);
            return (
              <label key={inv.id} className="flex items-center justify-between rounded border border-border/70 px-2.5 py-1.5 text-xs">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => onToggleInvoice(inv.id, major)}
                  />
                  <span className="font-medium text-foreground">{inv.invoiceNumber}</span>
                </span>
                <span className="tabular-nums text-muted-foreground">
                  Due: {formatMinorString(inv.outstandingMinor, currency)}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function FeeCollectionDialog({
  open,
  onOpenChange,
  studentId,
  studentName,
  branchId,
  unpaidInvoices,
  currency = "INR",
  onCollected,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  studentId: string;
  studentName: string;
  branchId: string;
  unpaidInvoices: Array<{ id: string; invoiceNumber: string; outstandingMinor: string }>;
  currency?: string;
  onCollected?: () => void;
}) {
  const [amountDecimal, setAmountDecimal] = useState("0.00");
  const [method, setMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  const [chequeNumber, setChequeNumber] = useState("");
  const [chequeBankName, setChequeBankName] = useState("");
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const handleToggle = (invId: string, defMajor: string) => {
    setAllocations((prev) => {
      const next = { ...prev };
      if (next[invId]) delete next[invId];
      else next[invId] = defMajor;
      const sum = Object.values(next).reduce((a, b) => a + Number(b || 0), 0);
      if (sum > 0) setAmountDecimal(sum.toFixed(2));
      return next;
    });
  };

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/school/fees/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          branchId,
          amountDecimal,
          method,
          externalReference: reference || undefined,
          chequeNumber: method === "CHEQUE" ? chequeNumber : undefined,
          chequeBankName: method === "CHEQUE" ? chequeBankName : undefined,
          idempotencyKey: `UI-${studentId.slice(0, 8)}-${Date.now()}`,
          verifyImmediately: method === "CASH",
          allocations: Object.entries(allocations).map(([invoiceId, amt]) => ({
            invoiceId,
            amountDecimal: amt,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Payment collection failed");
      setReceiptId(json.data?.receipt?.id ?? null);
      onCollected?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Collect Student Fee — {studentName}</DialogTitle>
          <DialogDescription>
            Transactional double-entry fee collection. Prevents duplicate submission while processing.
          </DialogDescription>
        </DialogHeader>

        {error && <InlineAlert variant="destructive" title="Collection error">{error}</InlineAlert>}
        {receiptId && (
          <InlineAlert variant="success" title="Verified payment & receipt issued">
            Official immutable receipt is ready to print in A4 or 80mm layout.
          </InlineAlert>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Amount Received ({currency})
            </label>
            <Input
              type="text"
              value={amountDecimal}
              onChange={(e) => setAmountDecimal(e.target.value)}
              className="text-right font-mono text-base tabular-nums"
              placeholder="0.00"
            />
          </div>

          <PaymentMethodSelector
            value={method}
            onChange={setMethod}
            chequeNumber={chequeNumber}
            onChequeNumberChange={setChequeNumber}
            chequeBankName={chequeBankName}
            onChequeBankNameChange={setChequeBankName}
            reference={reference}
            onReferenceChange={setReference}
          />

          <PaymentAllocationEditor
            invoices={unpaidInvoices}
            paymentAmountMajor={amountDecimal}
            allocations={allocations}
            onToggleInvoice={handleToggle}
            currency={currency}
          />
        </div>

        <DialogFooter className="gap-2">
          {receiptId ? (
            <a href={`/api/v1/school/fees/receipts/${receiptId}/pdf`} target="_blank" rel="noreferrer">
              <Button type="button">
                <Download className="mr-1.5 h-4 w-4" />
                Download Receipt PDF
              </Button>
            </a>
          ) : (
            <Button type="button" onClick={handleSubmit} disabled={submitting || Number(amountDecimal) <= 0}>
              {submitting ? "Processing..." : "Confirm & Post Collection"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function FeeInstallmentBuilder({
  totalMinor = 3_500_000n,
  currency = "INR",
}: {
  totalMinor?: bigint;
  currency?: string;
}) {
  const [cadence, setCadence] = useState<"QUARTERLY" | "HALF_YEARLY" | "MONTHLY" | "ANNUAL">("QUARTERLY");
  const count = cadence === "ANNUAL" ? 1 : cadence === "HALF_YEARLY" ? 2 : cadence === "QUARTERLY" ? 4 : 12;
  const baseMinor = totalMinor / BigInt(count);
  const remainder = totalMinor - baseMinor * BigInt(count);

  return (
    <Card className="border-border">
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="text-sm font-semibold">Installment Schedule Builder</CardTitle>
        <NativeSelect
          value={cadence}
          onChange={(e) => setCadence(e.target.value as typeof cadence)}
          className="w-40"
          aria-label="Installment cadence"
        >
          <option value="QUARTERLY">Quarterly (4)</option>
          <option value="HALF_YEARLY">Half-Yearly (2)</option>
          <option value="MONTHLY">Monthly (12)</option>
          <option value="ANNUAL">Annual (1)</option>
        </NativeSelect>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="max-h-60 overflow-y-auto rounded border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Installment Label</th>
                <th className="px-3 py-2">Grace Days</th>
                <th className="px-3 py-2 text-right">Amount ({currency})</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: count }, (_, idx) => {
                const amt = idx === count - 1 ? baseMinor + remainder : baseMinor;
                return (
                  <tr key={idx} className="border-t border-border">
                    <td className="px-3 py-1.5 text-muted-foreground">{idx + 1}</td>
                    <td className="px-3 py-1.5 font-medium">{cadence} Installment #{idx + 1}</td>
                    <td className="px-3 py-1.5 text-muted-foreground">7 days</td>
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                      {formatMinorString(amt, currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Zero-drift rounding reconciliation verified</span>
          <span className="font-semibold text-foreground tabular-nums">
            Total: {formatMinorString(totalMinor, currency)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function FeeStructureEditor({
  currency = "INR",
  structures = [],
  categories = [],
}: {
  currency?: string;
  structures?: Array<{ id: string; name: string; version: number; status: string; items?: Array<{ amountMinor: string; feeCategory?: { name: string } }> }>;
  categories?: Array<{ id: string; code: string; name: string; frequency: string; isRefundable: boolean; isCompulsory: boolean }>;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-border lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Versioned Fee Structures</CardTitle>
              <p className="text-xs text-muted-foreground">
                Revisions create a new structure version without silently mutating issued invoices.
              </p>
            </div>
            <Badge variant="outline">{structures.length} active</Badge>
          </CardHeader>
          <CardContent>
            {structures.length === 0 ? (
              <EmptyState title="No fee structures configured" description="Configure fee categories and class structures to begin billing." />
            ) : (
              <div className="space-y-3">
                {structures.map((s) => {
                  const totalMinor = (s.items ?? []).reduce((a, b) => a + BigInt(b.amountMinor || "0"), 0n);
                  return (
                    <div key={s.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{s.name}</span>
                          <Badge variant="secondary">v{s.version}</Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold tabular-nums">
                            {formatMinorString(totalMinor, currency)}
                          </span>
                          <Badge>{s.status}</Badge>
                        </div>
                      </div>
                      <div className="mt-2 grid gap-1 sm:grid-cols-2">
                        {(s.items ?? []).map((item, idx) => (
                          <div key={idx} className="flex justify-between text-xs text-muted-foreground">
                            <span>{item.feeCategory?.name ?? "Fee Component"}</span>
                            <span className="font-mono tabular-nums">{formatMinorString(item.amountMinor, currency)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
        <FeeInstallmentBuilder currency={currency} />
      </div>

      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base">Configurable Fee Categories & Deposit Policies</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-border bg-muted/40 text-left text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Category Name</th>
                  <th className="px-3 py-2">Frequency</th>
                  <th className="px-3 py-2">Mandatory</th>
                  <th className="px-3 py-2">Accounting Treatment</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id} className="border-b border-border/60">
                    <td className="px-3 py-2 font-mono">{c.code}</td>
                    <td className="px-3 py-2 font-medium">{c.name}</td>
                    <td className="px-3 py-2">{c.frequency}</td>
                    <td className="px-3 py-2">{c.isCompulsory ? "Compulsory" : "Opt-In Optional"}</td>
                    <td className="px-3 py-2">
                      <Badge variant={c.isRefundable ? "secondary" : "outline"}>
                        {c.isRefundable ? "Refundable Deposit (Liability)" : "Fee Revenue (Income)"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function StudentFeeLedger({
  student,
  totals,
  rows = [],
  currency = "INR",
}: {
  student?: { name: string; admissionNumber: string; className: string; branchName: string };
  totals?: {
    totalInvoicedMinor: string;
    totalCollectedMinor: string;
    availableCreditMinor: string;
    totalOutstandingMinor: string;
    totalOverdueMinor: string;
  };
  rows?: Array<{
    dateIso: string;
    reference: string;
    description: string;
    chargeMinor: string;
    paymentMinor: string;
    creditMinor: string;
    adjustmentMinor: string;
    runningBalanceMinor: string;
  }>;
  currency?: string;
}) {
  return (
    <Card className="border-border">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base">
            Student Financial Subledger {student ? `— ${student.name} (${student.admissionNumber})` : ""}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Calculated exclusively from issued invoices, verified allocations, credits, and approved adjustments.
          </p>
        </div>
        {totals && (
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge variant="outline">Billed: {formatMinorString(totals.totalInvoicedMinor, currency)}</Badge>
            <Badge variant="outline">Collected: {formatMinorString(totals.totalCollectedMinor, currency)}</Badge>
            <Badge variant="secondary">Advance Credit: {formatMinorString(totals.availableCreditMinor, currency)}</Badge>
            <Badge variant="destructive">Outstanding: {formatMinorString(totals.totalOutstandingMinor, currency)}</Badge>
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Reference</th>
                <th className="px-3 py-2">Description</th>
                <th className="px-3 py-2 text-right">Charges</th>
                <th className="px-3 py-2 text-right">Payments</th>
                <th className="px-3 py-2 text-right">Credits / Adj</th>
                <th className="px-3 py-2 text-right">Running Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                    No authoritative ledger entries recorded for this student yet.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={i} className="border-t border-border/60">
                    <td className="px-3 py-2 tabular-nums">{r.dateIso}</td>
                    <td className="px-3 py-2 font-mono">{r.reference}</td>
                    <td className="px-3 py-2">{r.description}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(r.chargeMinor, currency)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      -{formatMinorString(r.paymentMinor, currency)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatMinorString(BigInt(r.adjustmentMinor || "0") - BigInt(r.creditMinor || "0"), currency)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                      {formatMinorString(r.runningBalanceMinor, currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function FeeInvoiceTable({
  invoices = [],
  currency = "INR",
}: {
  invoices?: Array<{
    id: string;
    invoiceNumber: string;
    studentName?: string;
    dueDate: string;
    totalMinor: string;
    paidMinor: string;
    outstandingMinor: string;
    status: string;
  }>;
  currency?: string;
}) {
  const [query, setQuery] = useState("");
  const filtered = invoices.filter(
    (inv) =>
      inv.invoiceNumber.toLowerCase().includes(query.toLowerCase()) ||
      (inv.studentName ?? "").toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Card className="border-border">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle className="text-base">Fee Invoices & Demands</CardTitle>
        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search invoice # or student" className="pl-8 text-xs" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Invoice #</th>
                <th className="px-3 py-2">Student</th>
                <th className="px-3 py-2">Due Date</th>
                <th className="px-3 py-2 text-right">Net Payable</th>
                <th className="px-3 py-2 text-right">Paid</th>
                <th className="px-3 py-2 text-right">Outstanding</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((inv) => (
                <tr key={inv.id} className="border-t border-border/60">
                  <td className="px-3 py-2 font-mono font-medium">{inv.invoiceNumber}</td>
                  <td className="px-3 py-2">{inv.studentName ?? "Student"}</td>
                  <td className="px-3 py-2 tabular-nums">{inv.dueDate.slice(0, 10)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(inv.totalMinor, currency)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(inv.paidMinor, currency)}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{formatMinorString(inv.outstandingMinor, currency)}</td>
                  <td className="px-3 py-2">
                    <Badge variant={inv.status === "PAID" ? "default" : inv.status === "OVERDUE" ? "destructive" : "outline"}>
                      {inv.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function FeeDiscountEditor({
  discounts = [],
  currency = "INR",
}: {
  discounts?: Array<{ id: string; code: string; name: string; discountCategory: string; discountKind: string; amountMinor?: string | null; basisPoints?: number | null }>;
  currency?: string;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Approved Fee Discounts & Concession Rules</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {discounts.length === 0 ? (
          <p className="text-xs text-muted-foreground">No fee discount policies configured yet.</p>
        ) : (
          discounts.map((d) => (
            <div key={d.id} className="flex items-center justify-between rounded border border-border p-2.5 text-xs">
              <div>
                <p className="font-semibold">{d.name} <span className="font-mono text-muted-foreground">({d.code})</span></p>
                <p className="text-muted-foreground">Category: {d.discountCategory}</p>
              </div>
              <Badge variant="outline" className="tabular-nums">
                {d.discountKind === "FIXED"
                  ? formatMinorString(d.amountMinor ?? "0", currency)
                  : `${((d.basisPoints ?? 0) / 100).toFixed(2)}%`}
              </Badge>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function ScholarshipManager({
  scholarships = [],
}: {
  scholarships?: Array<{ id: string; code: string; name: string; fundingSource: string; externalFunding: boolean }>;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Scholarships & Funding Attribution</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {scholarships.length === 0 ? (
          <p className="text-xs text-muted-foreground">No scholarship funds registered yet.</p>
        ) : (
          scholarships.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded border border-border p-2.5 text-xs">
              <div>
                <p className="font-semibold">{s.name}</p>
                <p className="text-muted-foreground">Sponsor: {s.fundingSource}</p>
              </div>
              <Badge variant={s.externalFunding ? "secondary" : "outline"}>
                {s.externalFunding ? "External Sponsor Receivable" : "School Concession"}
              </Badge>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function ReceiptPreview({
  receiptId,
  receiptNumber,
  studentName,
  amountMinor,
  method,
  cancelled,
  currency = "INR",
}: {
  receiptId: string;
  receiptNumber: string;
  studentName: string;
  amountMinor: string;
  method: string;
  cancelled?: boolean;
  currency?: string;
}) {
  return (
    <Card className="border-border p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-mono text-sm font-semibold">{receiptNumber}</p>
          <p className="text-xs text-muted-foreground">{studentName} • {method}</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-base font-bold tabular-nums">{formatMinorString(amountMinor, currency)}</p>
          <Badge variant={cancelled ? "destructive" : "default"}>{cancelled ? "CANCELLED" : "ISSUED"}</Badge>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={`/api/v1/school/fees/receipts/${receiptId}/pdf?layout=A4`} target="_blank" rel="noreferrer">
          <Button size="sm" variant="outline"><Printer className="mr-1 h-3.5 w-3.5" />Print A4 PDF</Button>
        </a>
        <a href={`/api/v1/school/fees/receipts/${receiptId}/pdf?layout=COMPACT_80MM`} target="_blank" rel="noreferrer">
          <Button size="sm" variant="outline"><FileText className="mr-1 h-3.5 w-3.5" />Compact 80mm</Button>
        </a>
      </div>
    </Card>
  );
}

export function RefundApprovalDialog({
  open,
  onOpenChange,
  refundId,
  refundNumber,
  amountMinor,
  currency = "INR",
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  refundId: string;
  refundNumber: string;
  amountMinor: string;
  currency?: string;
  onUpdated?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(action: "APPROVE" | "COMPLETE" | "REJECT") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/school/fees/refunds/${refundId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Refund action failed");
      onUpdated?.();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Refund action failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Review Fee Refund — {refundNumber}</DialogTitle>
          <DialogDescription>
            Refundable limit verified server-side. Amount: {formatMinorString(amountMinor, currency)}
          </DialogDescription>
        </DialogHeader>
        {error && <InlineAlert variant="destructive" title="Refund blocked">{error}</InlineAlert>}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => decide("REJECT")} disabled={busy}>
            <Undo2 className="mr-1 h-4 w-4" /> Reject
          </Button>
          <Button variant="secondary" onClick={() => decide("APPROVE")} disabled={busy}>
            <ShieldCheck className="mr-1 h-4 w-4" /> Authorize Refund
          </Button>
          <Button onClick={() => decide("COMPLETE")} disabled={busy}>
            <Check className="mr-1 h-4 w-4" /> Confirm Disbursement &amp; Post
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function FeeAgingReport({
  buckets,
  currency = "INR",
}: {
  buckets: { CURRENT: string; DAYS_1_30: string; DAYS_31_60: string; DAYS_61_90: string; ABOVE_90: string };
  currency?: string;
}) {
  const entries = [
    { key: "CURRENT", label: "Current (Not Yet Due)", amt: buckets.CURRENT },
    { key: "DAYS_1_30", label: "1–30 Days Overdue", amt: buckets.DAYS_1_30 },
    { key: "DAYS_31_60", label: "31–60 Days Overdue", amt: buckets.DAYS_31_60 },
    { key: "DAYS_61_90", label: "61–90 Days Overdue", amt: buckets.DAYS_61_90 },
    { key: "ABOVE_90", label: "Above 90 Days", amt: buckets.ABOVE_90 },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {entries.map((b) => (
        <Card key={b.key} className="border-border p-3.5">
          <p className="text-xs font-medium text-muted-foreground">{b.label}</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums">{formatMinorString(b.amt, currency)}</p>
        </Card>
      ))}
    </div>
  );
}

export function OutstandingFeeTable({
  data,
}: {
  data: {
    currency: string;
    totalOutstandingMinor: string;
    buckets: { CURRENT: string; DAYS_1_30: string; DAYS_31_60: string; DAYS_61_90: string; ABOVE_90: string };
    items: Array<{
      invoiceId: string;
      invoiceNumber: string;
      studentId: string;
      studentName: string;
      admissionNumber: string;
      branchName: string;
      dueDate: string;
      outstandingMinor: string;
      status: string;
      agingBucket: string;
      daysOverdue: number;
    }>;
  };
}) {
  return (
    <div className="space-y-5">
      <FeeAgingReport buckets={data.buckets} currency={data.currency} />
      <Card className="border-border">
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Authorized Student Dues Register</CardTitle>
            <p className="text-xs text-muted-foreground">
              Future unissued installments are excluded. Never expose dues publicly.
            </p>
          </div>
          <Badge variant="outline" className="font-mono tabular-nums">
            Total Dues: {formatMinorString(data.totalOutstandingMinor, data.currency)}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-left text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Admission #</th>
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2">Branch</th>
                  <th className="px-3 py-2">Invoice #</th>
                  <th className="px-3 py-2">Due Date</th>
                  <th className="px-3 py-2">Aging Bucket</th>
                  <th className="px-3 py-2 text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                      No overdue or unpaid issued student fee invoices.
                    </td>
                  </tr>
                ) : (
                  data.items.map((row) => (
                    <tr key={row.invoiceId} className="border-t border-border/60">
                      <td className="px-3 py-2 font-mono">{row.admissionNumber}</td>
                      <td className="px-3 py-2 font-medium">{row.studentName}</td>
                      <td className="px-3 py-2">{row.branchName}</td>
                      <td className="px-3 py-2 font-mono">{row.invoiceNumber}</td>
                      <td className="px-3 py-2 tabular-nums">{row.dueDate.slice(0, 10)}</td>
                      <td className="px-3 py-2">
                        <Badge variant={row.daysOverdue > 30 ? "destructive" : "outline"}>
                          {row.agingBucket} ({row.daysOverdue}d)
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {formatMinorString(row.outstandingMinor, data.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface DeskLedgerPayload {
  currency: string;
  student: { id: string; admissionNumber: string; name: string; className: string; branchName: string };
  totals: {
    totalInvoicedMinor: string;
    totalCollectedMinor: string;
    availableCreditMinor: string;
    totalOutstandingMinor: string;
    totalOverdueMinor: string;
  };
  ledger: {
    rows: Array<{
      dateIso: string;
      reference: string;
      description: string;
      chargeMinor: string;
      paymentMinor: string;
      creditMinor: string;
      adjustmentMinor: string;
      runningBalanceMinor: string;
    }>;
  };
  invoices: Array<{ id: string; invoiceNumber: string; outstandingMinor: string; derivedStatus: string }>;
  payments: Array<{
    id: string;
    amountMinor: string;
    method: string;
    status: string;
    reference?: string | null;
    receipt?: { id: string; receiptNumber: string; cancelledAt?: string | null } | null;
  }>;
}

export function FeeCollectionDesk({
  defaultBranchId = "",
  currency = "INR",
  canCollect = true,
  canVerify = true,
}: {
  defaultBranchId?: string;
  currency?: string;
  canCollect?: boolean;
  canVerify?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [students, setStudents] = useState<Array<{ id: string; preferredDisplayName?: string; displayName?: string; admissionNumber?: string; currentBranchId?: string | null }>>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [ledger, setLedger] = useState<DeskLedgerPayload | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function runSearch() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/school/students?search=${encodeURIComponent(search.trim())}&page=1&pageSize=12`);
      const json = (await res.json()) as { data?: { items?: typeof students; students?: typeof students }; error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Student lookup failed");
      setStudents(json.data?.items ?? json.data?.students ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Student search failed");
    } finally {
      setBusy(false);
    }
  }

  async function loadLedger(studentId: string) {
    setSelectedStudentId(studentId);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/school/fees/students/${encodeURIComponent(studentId)}/ledger`);
      const json = (await res.json()) as { data?: DeskLedgerPayload; error?: { message?: string } };
      if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Unable to load student fee ledger");
      setLedger(json.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load ledger");
    } finally {
      setBusy(false);
    }
  }

  async function verifyPayment(paymentId: string, chequeStatus?: "CLEARED") {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/school/fees/payments/${encodeURIComponent(paymentId)}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(chequeStatus ? { chequeStatus } : {}),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Verification failed");
      setNotice("Payment verified and official receipt issued.");
      if (selectedStudentId) await loadLedger(selectedStudentId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed");
    } finally {
      setBusy(false);
    }
  }

  const selectedStudent = students.find((s) => s.id === selectedStudentId);
  const unpaid = (ledger?.invoices ?? []).filter((i) => BigInt(i.outstandingMinor || "0") > 0n);

  return (
    <div className="space-y-4">
      <Card className="border-border">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Cashier Student Fee Lookup &amp; Collection</CardTitle>
            <p className="text-xs text-muted-foreground">Search by name or admission number to collect fees, verify UTR/cheques, or reprint PDF receipts.</p>
          </div>
          {ledger && canCollect ? (
            <Button size="sm" onClick={() => setDialogOpen(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Collect Payment
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? <InlineAlert variant="destructive" title="Cashier error">{error}</InlineAlert> : null}
          {notice ? <InlineAlert variant="success" title="Updated">{notice}</InlineAlert> : null}
          <div className="flex flex-wrap gap-2">
            <Input
              className="min-w-56 flex-1"
              placeholder="Search student name or admission #"
              aria-label="Search student fee account"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button type="button" variant="outline" disabled={busy} onClick={() => void runSearch()}>
              <Search className="mr-1.5 h-3.5 w-3.5" /> Search Student
            </Button>
          </div>
          {students.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {students.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => void loadLedger(st.id)}
                  className={`rounded-lg border p-2.5 text-left text-xs transition-colors ${
                    st.id === selectedStudentId ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                  }`}
                >
                  <p className="font-semibold text-foreground">{st.preferredDisplayName ?? st.displayName ?? "Student"}</p>
                  <p className="font-mono text-muted-foreground">{st.admissionNumber ?? st.id.slice(0, 8)}</p>
                </button>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {ledger ? (
        <>
          <StudentFeeLedger
            student={ledger.student}
            totals={ledger.totals}
            rows={ledger.ledger?.rows ?? []}
            currency={ledger.currency || currency}
          />
          {ledger.payments.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2">
              {ledger.payments.map((pay) =>
                pay.receipt ? (
                  <ReceiptPreview
                    key={pay.id}
                    receiptId={pay.receipt.id}
                    receiptNumber={pay.receipt.receiptNumber}
                    studentName={ledger.student.name}
                    amountMinor={pay.amountMinor}
                    method={pay.method}
                    cancelled={Boolean(pay.receipt.cancelledAt)}
                    currency={ledger.currency || currency}
                  />
                ) : (
                  <Card key={pay.id} className="border-border p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">{pay.method} • {pay.status}</p>
                        <p className="text-xs text-muted-foreground">{pay.reference ?? "Awaiting clearance"}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold">{formatMinorString(pay.amountMinor, ledger.currency || currency)}</span>
                        {pay.status === "PENDING_VERIFICATION" && canVerify ? (
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => void verifyPayment(pay.id, pay.method === "CHEQUE" ? "CLEARED" : undefined)}
                          >
                            Verify &amp; Issue Receipt
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </Card>
                ),
              )}
            </div>
          ) : null}
          <FeeCollectionDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            studentId={ledger.student.id}
            studentName={ledger.student.name}
            branchId={selectedStudent?.currentBranchId || defaultBranchId}
            unpaidInvoices={unpaid}
            currency={ledger.currency || currency}
            onCollected={() => void loadLedger(ledger.student.id)}
          />
        </>
      ) : null}
    </div>
  );
}
