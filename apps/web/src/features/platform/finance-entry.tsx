"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, NativeSelect } from "@arclivo/ui";
import { parseBillingAmount } from "./billing-format";

export function FinanceEntry({ kind, accounts, categories, currency, date }: {
  kind: "income" | "expenses"; currency: string; date: string;
  categories: { id: string; name: string }[];
  accounts: { id: string; name: string; currency: string }[];
}) {
  const income = kind === "income";
  const [paid, setPaid] = useState(false);
  const [unit, setUnit] = useState(currency || accounts[0]?.currency || "INR");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const key = useRef<string | null>(null);
  const router = useRouter();
  const choices = accounts.filter((a) => a.currency === unit);
  const label = income ? "income" : "expense";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setError(""); setNotice("");
    const fields = new FormData(form);
    const amountMinor = parseBillingAmount(unit, String(fields.get("amount")));
    if (!amountMinor || BigInt(amountMinor) > 9223372036854775807n) {
      setError("Check the amount and decimal places for " + unit + ".");
      return;
    }
    fields.delete("amount");
    if (!income) fields.set("paymentStatus", paid ? "PAID" : "UNPAID");
    setPending(true);
    try {
      key.current ??= crypto.randomUUID();
      const response = await fetch("/api/platform/finance/company-records", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(fields), amountMinor, currency: unit,
          kind: income ? "INCOME" : "EXPENSE", idempotencyKey: key.current }),
      });
      const body = await response.json();
      if (!response.ok) { setError(body?.error?.message ?? "Check the entry and try again."); return; }
      key.current = null;
      if (body.data?.duplicate) {
        setError("This entry or reference already exists. Review the register before posting another entry.");
        return;
      }
      form.reset(); setPaid(false);
      setNotice("Posted to the company journal. The register shows entries within the selected dates and currency.");
      router.refresh();
    } catch {
      setError("Could not confirm the posting. Check the register before retrying.");
    } finally { setPending(false); }
  }

  return <details className="rounded-xl border border-border bg-card p-4">
    <summary className="cursor-pointer font-semibold text-primary">Record {label}</summary>
    <form onSubmit={save} className="mt-4 space-y-4" aria-busy={pending}>
      <fieldset disabled={pending} className="grid min-w-0 gap-4 text-sm font-medium sm:grid-cols-2 xl:grid-cols-3 [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1.5">
        <label>Description<Input name="description" required minLength={3} maxLength={500} /></label>
        <label>Posting date<Input type="date" name={income ? "incomeDate" : "expenseDate"} defaultValue={date} required /></label>
        <label>Currency<NativeSelect value={unit} onChange={(event) => setUnit(event.target.value)}>
          {[...new Set([currency, "INR", ...accounts.map((a) => a.currency)])].filter(Boolean).map((code) => <option key={code}>{code}</option>)}
        </NativeSelect></label>
        <label>Amount ({unit})<Input key={unit} name="amount" inputMode="decimal" required maxLength={26} /></label>
        {income ? <label>Income type<NativeSelect name="incomeKind">
          <option value="OTHER">Other income</option><option value="INTEREST">Interest</option><option value="REIMBURSEMENT">Reimbursement</option>
        </NativeSelect></label> : <>
          <label>Category<NativeSelect name="categoryId" required>
            <option value="">Choose category</option>
            {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </NativeSelect></label>
          <label>Payment status<NativeSelect value={paid ? "PAID" : "UNPAID"} onChange={(event) => setPaid(event.target.value === "PAID")}>
            <option value="UNPAID">Unpaid</option><option value="PAID">Paid</option>
          </NativeSelect></label>
          {!paid && <label>Due date (optional)<Input type="date" name="dueDate" /></label>}
        </>}
        {(income || paid) && <label>{income ? "Deposit account" : "Paid from"}
          <NativeSelect key={unit} name="financialAccountId" required>
            <option value="">{choices.length ? "Choose account" : "No active account in " + unit}</option>
            {choices.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
          </NativeSelect>
        </label>}
        <label>Source reference (optional)<Input name="sourceReference" minLength={3} maxLength={180} /></label>
      </fieldset>
      {(income || paid) && !choices.length && <p className="text-sm">
        <Link className="text-primary hover:underline" href="/admin/finance/accounts">Add a bank or cash account</Link> in {unit} to post this entry.
      </p>}
      <p className="text-xs text-muted-foreground">Use an open financial period. Enter the amount in {unit} and use a unique source reference.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      <Button type="submit" loading={pending} disabled={pending || ((income || paid) && !choices.length)}>Post {label}</Button>
    </form>
  </details>;
}
