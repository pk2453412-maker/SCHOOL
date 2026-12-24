"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, NativeSelect } from "@arclivo/ui";

type AccountOption = { id: string; name: string; currency: string };

export function CompanyReconciliationImport({ accounts }: { accounts: AccountOption[] }) {
  const router = useRouter();
  const [csv, setCsv] = useState("");
  const [selectedAccountId, setSelectedAccountId] = useState(accounts[0]?.id ?? "");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ error: boolean; message: string }>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (!csv) { setStatus({ error: true, message: "Choose a statement CSV file first." }); return; }
    setPending(true); setStatus(undefined);
    try {
      const response = await fetch("/api/platform/finance/company-reconciliations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          financialAccountId: data.get("financialAccountId"), statementReference: data.get("statementReference"),
          startDate: data.get("startDate"), endDate: data.get("endDate"), currency: accounts.find((account) => account.id === String(data.get("financialAccountId")))?.currency,
          openingBalanceMinor: data.get("openingBalanceMinor"), closingBalanceMinor: data.get("closingBalanceMinor"), csv,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) { setStatus({ error: true, message: body?.error?.message ?? "The statement could not be imported." }); return; }
      setCsv(""); setSelectedAccountId(accounts[0]?.id ?? ""); form.reset(); setStatus({ error: false, message: "Statement imported and matching completed." }); router.refresh();
    } catch { setStatus({ error: true, message: "Unable to reach the server. Try again." }); }
    finally { setPending(false); }
  }

  return <form className="grid gap-3" onSubmit={submit}>
    <label className="grid gap-1.5 text-sm font-medium">Company account
      <NativeSelect name="financialAccountId" required value={selectedAccountId} onChange={(event) => setSelectedAccountId(event.currentTarget.value)}>
        <option value="">Choose an account</option>
        {accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.currency}</option>)}
      </NativeSelect>
    </label>
    <label className="grid gap-1.5 text-sm font-medium">Statement reference<input className="h-9 rounded-md border border-input bg-background px-3" name="statementReference" required maxLength={140} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm font-medium">Statement starts<input className="h-9 rounded-md border border-input bg-background px-3" name="startDate" type="date" required /></label>
      <label className="grid gap-1.5 text-sm font-medium">Statement ends<input className="h-9 rounded-md border border-input bg-background px-3" name="endDate" type="date" required /></label>
      <label className="grid gap-1.5 text-sm font-medium">Opening balance in minor units<input className="h-9 rounded-md border border-input bg-background px-3" name="openingBalanceMinor" inputMode="numeric" pattern="[0-9]+" required /></label>
      <label className="grid gap-1.5 text-sm font-medium">Closing balance in minor units<input className="h-9 rounded-md border border-input bg-background px-3" name="closingBalanceMinor" inputMode="numeric" pattern="[0-9]+" required /></label>
    </div>
    <label className="grid gap-1.5 text-sm font-medium">Statement CSV<input className="text-sm" type="file" accept=".csv,text/csv" required onChange={async (event) => {
      const file = event.currentTarget.files?.[0];
      if (!file) { setCsv(""); return; }
      if (file.size > 1_500_000) { setCsv(""); setStatus({ error: true, message: "CSV files must be 1.5 MB or smaller." }); return; }
      setCsv(await file.text()); setStatus(undefined);
    }} /></label>
    <p className="text-xs text-muted-foreground">CSV header: <code>transactionDate,description,debitMinor,creditMinor,externalReference</code>. Use minor units, leave the non-applicable debit or credit blank, and quote descriptions that contain commas.</p>
    <div className="flex flex-wrap items-center gap-2"><Button type="submit" size="sm" loading={pending}>Import and reconcile</Button>
      {status && <p role={status.error ? "alert" : "status"} className={status.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{status.message}</p>}
    </div>
  </form>;
}
