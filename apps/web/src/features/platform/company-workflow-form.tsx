"use client";

import { formatBillingAmount, parseBillingAmount } from "./billing-format";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button, Input, Label, NativeSelect } from "@arclivo/ui";

export type WorkflowOperation = "subscription" | "invoice" | "payment" | "plan";
type Option = { id: string; label: string; schoolId?: string; currency?: string; remainingMinor?: string; cycles?: string[] };
const cycles = ["MONTHLY", "QUARTERLY", "HALF_YEARLY", "YEARLY"];
const methods = ["CASH", "UPI", "BANK_TRANSFER", "NEFT", "RTGS", "CHEQUE", "OTHER"];
const endpoints = {
  subscription: "/api/platform/billing/subscriptions",
  invoice: "/api/platform/billing/invoices",
  payment: "/api/platform/billing/manual-payments",
  plan: "/api/platform/billing/plans",
};
const destination = {
  subscription: "/admin/subscriptions",
  invoice: "/admin/billing/invoices",
  payment: "/admin/billing/payments",
  plan: "/admin/billing/plans",
};

export function CompanyWorkflowForm({ operation, records, plans, allowPublish, allowNegotiatedPrice = false, initialRecord = "", initialTrial = false, initialTrialDays }: {
  operation: WorkflowOperation; records: Option[]; plans: Option[]; allowPublish: boolean; allowNegotiatedPrice?: boolean; initialRecord?: string; initialTrial?: boolean; initialTrialDays?: number;
}) {
  const [selection, setSelection] = useState(initialRecord);
  const [trial, setTrial] = useState(initialTrial);
  const [pricingModel, setPricingModel] = useState("FIXED");
  const [plan, setPlan] = useState("");
  const paymentSubmission = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const record = records.find(({ id }) => id === selection);
  const selectedPlan = plans.find(({ id }) => id === plan);
  const utc = (date: string) => date ? date + "T00:00:00.000Z" : undefined;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? "").trim();
    const cycle = value("cycle");
    const currency = value("currency").toUpperCase();
    const tierRows = value("tiers").split(/\r?\n/).filter((row) => row.trim());
    if (operation === "plan" && pricingModel === "TIERED" &&
      (!tierRows.length || !tierRows.every((row) => {
        const upper = row.split("/")[0]?.trim();
        return /^\s*(?:[1-9]\d*|\*)\s*\/\s*(?:0|[1-9]\d{0,18})\s*$/.test(row) &&
          (upper === "*" || Number.isSafeInteger(Number(upper)));
      }))) {
      setError("Use one upper limit and monthly price per line, with * for the final limit.");
      return;
    }
    const tiered = { model: "TIERED", currency, method: value("tierMethod"), tiers: tierRows.map((row) => {
      const [limit, amount] = row.split("/").map((item) => item.trim());
      return { upTo: limit === "*" ? null : Number(limit), monthlyMinor: amount };
    }) };
    const pricing = pricingModel === "TIERED" ? tiered : pricingModel === "PER_STUDENT"
      ? { model: pricingModel, currency, pricePerStudentPerMonthMinor: value("amount"),
          minimumBillableStudents: Number(value("studentCount") || 0), minimumMonthlyChargeMinor: value("minimumCharge") || "0" }
      : pricingModel === "HYBRID"
        ? { model: pricingModel, currency, basePricePerCycle: { [cycle]: value("amount") },
            includedStudents: Number(value("studentCount") || 0), additionalStudentPerMonthMinor: value("additionalCharge") }
        : { model: pricingModel, currency, prices: { [cycle]: value("amount") } };
    const paymentAmount = operation === "payment" && record?.currency ? parseBillingAmount(record.currency, value("amount")) : null;
    if (operation === "payment" && (!paymentAmount || !record?.remainingMinor || BigInt(paymentAmount) > BigInt(record.remainingMinor))) {
      setError("Enter a positive payment within the outstanding balance. Check the decimal places.");
      return;
    }
    if (operation === "payment") paymentSubmission.current ??= crypto.randomUUID();
    const payload = {
      subscription: { schoolId: record?.id, planVersionId: selectedPlan?.id, billingCycle: cycle, reason: value("reason"), startTrial: trial,
        trialDays: trial && value("trialDays") ? Number(value("trialDays")) : undefined,
        negotiatedPriceMinor: allowNegotiatedPrice ? value("negotiatedPriceMinor") || undefined : undefined },
      invoice: { subscriptionId: record?.id, couponCode: value("couponCode") || undefined, reason: value("reason"), dueDate: utc(value("date")) },
      payment: { submissionId: paymentSubmission.current, invoiceId: record?.id, schoolId: record?.schoolId, currency: record?.currency, amountMinor: paymentAmount, paymentDate: utc(value("date")),
        paymentMethod: value("method"), transactionRef: value("reference") || undefined, internalNotes: value("reason") || undefined },
      plan: { code: value("code").toUpperCase(), publish: allowPublish && fields.has("publish"), configuration: {
        name: value("name"), description: value("reason"), billingCycles: [cycle], trialDays: Number(value("trialDays")), gracePeriodDays: 0,
        supportLevel: "STANDARD", features: [...new Set(value("features").split(",").map((item) => item.trim()).filter(Boolean))], limits: {},
        pricing,
      } },
    }[operation];
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoints[operation], {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setBusy(false);
        setError(result?.error?.message ?? "Unable to save the record.");
        return;
      }
      const id: unknown = result?.data?.id;
      if (operation === "subscription" && record) {
        router.push("/admin/schools/" + record.id + "/subscription");
        router.refresh();
        return;
      }
      router.push(destination[operation] + (operation !== "plan" && typeof id === "string" ? "?record=" + encodeURIComponent(id) : ""));
      router.refresh();
    } catch {
      setError("The billing service is unavailable. Please try again.");
      setBusy(false);
    }
  }

  return <form onSubmit={send} className="grid gap-4">
    {operation !== "plan" && <label className="grid gap-2 text-sm font-medium">{operation === "subscription" ? "School" : operation === "invoice" ? "Subscription" : "Outstanding invoice"}
      <NativeSelect required value={selection} onChange={(e) => setSelection(e.currentTarget.value)}>
        <option value="">Select a record</option>{records.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </NativeSelect>
    </label>}
    {operation === "subscription" && <label className="grid gap-2 text-sm font-medium">Published plan
      <NativeSelect required value={plan} onChange={(e) => setPlan(e.currentTarget.value)}>
        <option value="">Select a plan</option>{plans.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </NativeSelect>
    </label>}
    {operation === "plan" && <>
      <label className="grid gap-2 text-sm font-medium">Pricing model
        <NativeSelect value={pricingModel} onChange={(event) => setPricingModel(event.target.value)}>
          <option value="FIXED">Fixed price</option><option value="PER_STUDENT">Per student</option><option value="HYBRID">Base price plus students</option><option value="TIERED">Tiered pricing</option>
        </NativeSelect>
      </label>
      {["PER_STUDENT","HYBRID"].includes(pricingModel) && <label className="grid gap-2 text-sm font-medium">{pricingModel === "HYBRID" ? "Included students" : "Minimum billable students"}
        <Input name="studentCount" type="number" min={0} step={1} defaultValue={0} required />
      </label>}
      {pricingModel === "TIERED" && <>
        <label className="grid gap-2 text-sm font-medium">Tier method<NativeSelect name="tierMethod" required>
          <option value="VOLUME">Volume price per student</option><option value="GRADUATED">Graduated price per student</option>
          <option value="FIXED_RANGE">Fixed amount per range</option>
        </NativeSelect></label>
        <label className="grid gap-2 text-sm font-medium">Upper student limit / monthly price in minor units
          <textarea name="tiers" required maxLength={1500} className="min-h-24 rounded border bg-background p-2" />
          <span className="text-xs text-muted-foreground">Enter one range per line. Use * for the final limit.</span>
        </label>
      </>}
      {pricingModel === "HYBRID" && <label className="grid gap-2 text-sm font-medium">Additional student monthly charge in minor units
        <Input name="additionalCharge" inputMode="numeric" pattern="[0-9]{1,19}" required />
      </label>}
      {pricingModel === "PER_STUDENT" && <label className="grid gap-2 text-sm font-medium">Minimum monthly charge in minor units
        <Input name="minimumCharge" inputMode="numeric" pattern="[0-9]{1,19}" defaultValue="0" required />
      </label>}

      <label className="grid gap-2 text-sm font-medium">Plan code <Input name="code" required minLength={2} maxLength={40} pattern="[A-Za-z][A-Za-z0-9_]*" /></label>
      <label className="grid gap-2 text-sm font-medium">Plan name <Input name="name" required maxLength={120} /></label>
      <label className="grid gap-2 text-sm font-medium">Currency code <Input name="currency" required pattern="[A-Za-z]{3}" maxLength={3} placeholder="INR" /></label>
      <label className="grid gap-2 text-sm font-medium">Trial days <Input name="trialDays" type="number" min={0} max={365} defaultValue={0} required /></label>
      <label className="grid gap-2 text-sm font-medium">Feature keys (comma-separated) <Input name="features" maxLength={8000} /></label>
      {allowPublish && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" /> Publish this version</label>}
    </>}
    {(operation === "plan" || operation === "subscription") && <label className="grid gap-2 text-sm font-medium">Billing cycle
      <NativeSelect key={plan} name="cycle" required><option value="">Select a billing cycle</option>{(operation === "plan" ? cycles : selectedPlan?.cycles ?? []).map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</NativeSelect>
    </label>}
    {(operation === "plan" && pricingModel !== "TIERED" || operation === "payment") && <label className="grid gap-2 text-sm font-medium">{operation === "plan" ? (pricingModel === "PER_STUDENT" ? "Monthly price per student in minor units" : "Base price per cycle in minor units") : "Payment amount" + (record?.currency ? " (" + record.currency + ")" : "")}
      {operation === "payment" ? <>
        <Input key={selection} disabled={!record} name="amount" required inputMode="decimal" maxLength={26} />
        {record?.remainingMinor && record.currency && <span className="text-xs text-muted-foreground">
          Outstanding balance · {formatBillingAmount(record.currency, record.remainingMinor)}
        </span>}
      </> : <Input name="amount" required inputMode="numeric" pattern="[0-9]{1,19}" maxLength={19} />}
    </label>}
    {operation === "subscription" && <>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={trial} onChange={(event) => setTrial(event.target.checked)} /> Start a trial</label>
      {trial && <label className="grid gap-2 text-sm font-medium">Trial duration in days (optional)
        <Input type="number" name="trialDays" min={1} max={365} defaultValue={initialTrialDays} placeholder="Use the plan duration" />
      </label>}
    </>}
    {operation === "invoice" && <label className="grid gap-2 text-sm font-medium">Coupon code (optional)
      <Input name="couponCode" maxLength={64} pattern="[A-Za-z0-9_\-]{2,64}" />
    </label>}
    {operation === "subscription" && allowNegotiatedPrice && <label className="grid gap-2 text-sm font-medium">Approved fixed charge per cycle in minor units (optional)
      <Input name="negotiatedPriceMinor" inputMode="numeric" pattern="[1-9][0-9]{0,18}" maxLength={19} />
    </label>}
    {(operation === "invoice" || operation === "payment") && <label className="grid gap-2 text-sm font-medium">{operation === "payment" ? "Payment date (UTC)" : "Due date (UTC)"}
      <Input type="date" name="date" required={operation === "payment"} />
    </label>}
    {operation === "payment" && <>
      <label className="grid gap-2 text-sm font-medium">Payment method <NativeSelect name="method">{methods.map((method) => <option key={method}>{method}</option>)}</NativeSelect></label>
      <label className="grid gap-2 text-sm font-medium">Transaction reference <Input name="reference" maxLength={128} /></label>
    </>}
    <label className="grid gap-2 text-sm font-medium">{operation === "plan" ? "Description" : operation === "payment" ? "Internal notes" : "Reason"}
      <textarea name="reason" className="min-h-20 rounded-md border border-border bg-background px-3 py-2 text-sm"
        required={operation !== "payment" && operation !== "plan"} maxLength={operation === "plan" ? 2000 : operation === "payment" ? 1000 : 500} />
    </label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" loading={busy} disabled={busy || operation !== "plan" && (!record || (operation === "subscription" && !selectedPlan))}>Save</Button>
  </form>;
}

export function CompanyRecordAction({ endpoint, title, field, fixed = {} }: {
  endpoint: string; title: string; field: "reason" | "body"; fixed?: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (message && !failed && field === "reason")) return;
    const form = event.currentTarget;
    const value = String(new FormData(form).get(field) ?? "").trim();
    if (!value) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fixed, [field]: value }) });
      const body = await response.json().catch(() => null);
      setFailed(!response.ok);
      setMessage(response.ok ? "Saved." : body?.error?.message ?? "Unable to save this action.");
      if (response.ok) { form.reset(); router.refresh(); }
    } catch {
      setFailed(true);
      setMessage("The service is unavailable. Please try again.");
    } finally { setPending(false); }
  }

  return <details className="w-full rounded-md border border-border p-2">
    <summary className="cursor-pointer px-1 py-1 text-sm font-medium text-primary">{title}</summary>
    <form className="grid gap-2 p-2" onSubmit={send}>
      <Label>{field === "body" ? "Public reply" : "Decision reason"}
        <textarea className="mt-1 block min-h-16 w-full rounded border border-border bg-background px-2 py-1 text-sm" name={field} required maxLength={field === "body" ? 2000 : 500} />
      </Label>
      <Button size="sm" type="submit" disabled={pending || (!!message && !failed && field === "reason")} loading={pending}>{title}</Button>
      {message && <p role={failed ? "alert" : "status"} className={failed ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{message}</p>}
    </form>
  </details>;
}
