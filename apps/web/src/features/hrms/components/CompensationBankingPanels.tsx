"use client";

import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input, Label, NativeSelect } from "@arclivo/ui";

export function SalaryStructureEditor({ onSaved }: { onSaved?: () => void }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [basicMinor, setBasicMinor] = useState("5000000");
  const [hraMinor, setHraMinor] = useState("2000000");
  const [msg, setMsg] = useState<string | null>(null);

  const saveStructure = async () => {
    setMsg(null);
    const res = await fetch("/api/v1/school/salary-structures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        name,
        paymentFrequency: "MONTHLY",
        currency: "INR",
        components: [
          { key: "BASIC", label: "Basic Salary", kind: "EARNING", amountMinor: basicMinor },
          { key: "HRA", label: "House Rent Allowance", kind: "EARNING", amountMinor: hraMinor },
        ],
      }),
    });
    const json = await res.json();
    setMsg(res.ok ? `Saved salary template ${json.data?.structure?.code ?? ""}.` : (json.error?.message ?? "Save failed."));
    if (res.ok) onSaved?.();
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">Salary Structure Template Editor</CardTitle>
        <p className="text-xs text-muted-foreground">
          Configured monetary values in integer minor units only (no floating-point math). Payroll execution begins in Phase 21.
        </p>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-4">
          <div><Label>Code</Label><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="SR_TCH_STD" /></div>
          <div><Label>Structure Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Senior Faculty Grade A" /></div>
          <div><Label>Basic (Minor)</Label><Input value={basicMinor} onChange={(e) => setBasicMinor(e.target.value)} /></div>
          <div><Label>HRA (Minor)</Label><Input value={hraMinor} onChange={(e) => setHraMinor(e.target.value)} /></div>
        </div>
        <Button size="sm" disabled={!code || !name} onClick={saveStructure}>Save Salary Structure</Button>
      </CardContent>
    </Card>
  );
}

export function CompensationHistory({
  records,
}: {
  records: Array<{
    id: string;
    effective_from: string;
    effective_to: string | null;
    currency: string;
    earnings_total_minor: string;
    estimated_net_minor: string;
    revision_reason: string;
    status: string;
  }>;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">Effective-Dated Compensation History</CardTitle>
        <p className="text-xs text-muted-foreground">
          Estimated configured salary totals only — not issued payslips or bank disbursements.
        </p>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {records.map((rec) => (
          <div key={rec.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2.5">
            <div>
              <p className="font-medium">
                {rec.currency} {rec.earnings_total_minor} gross · {rec.estimated_net_minor} net est. (minor units)
              </p>
              <p className="text-[11px] text-muted-foreground">
                {rec.effective_from} → {rec.effective_to ?? "Current"} · {rec.revision_reason}
              </p>
            </div>
            <Badge variant="outline">{rec.status}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function MaskedBankDetails({
  employeeId,
  initialRecord,
  canManage,
}: {
  employeeId: string;
  initialRecord: {
    accountHolderName: string;
    bankName: string;
    maskedAccountNumber: string;
    maskedRoutingCode: string;
    verificationStatus: string;
  } | null;
  canManage: boolean;
}) {
  const [record, setRecord] = useState(initialRecord);
  const [holder, setHolder] = useState(initialRecord?.accountHolderName ?? "");
  const [bankName, setBankName] = useState(initialRecord?.bankName ?? "");
  const [accountNumber, setAccountNumber] = useState("");
  const [routingCode, setRoutingCode] = useState("");
  const [revealed, setRevealed] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const reveal = async () => {
    const res = await fetch(`/api/v1/school/employees/${employeeId}/bank-details?reveal=1`);
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error?.message ?? "Access denied.");
      return;
    }
    setRevealed(json.data?.decryptedAccountNumber ?? null);
  };

  const save = async () => {
    setMsg(null);
    const res = await fetch(`/api/v1/school/employees/${employeeId}/bank-details`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountHolderName: holder, bankName, accountNumber, routingCode, verificationStatus: "PENDING" }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error?.message ?? "Failed to store bank account.");
      return;
    }
    setRecord(json.data);
    setAccountNumber("");
    setRoutingCode("");
    setRevealed(null);
    setMsg("Encrypted bank account saved securely.");
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-base font-semibold">Encrypted Employee Bank Details</CardTitle>
          <p className="text-xs text-muted-foreground">AES-256-GCM encrypted at rest; masked by default.</p>
        </div>
        {record ? <Badge variant="outline">{record.verificationStatus}</Badge> : null}
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        {record ? (
          <div className="rounded-md border border-border bg-muted/40 p-3">
            <p className="font-medium">{record.bankName} — {record.accountHolderName}</p>
            <p className="font-mono mt-1">Account: {revealed ?? record.maskedAccountNumber} · Routing: {record.maskedRoutingCode}</p>
            {canManage && !revealed ? (
              <Button variant="outline" size="sm" className="mt-2" onClick={reveal}>
                Audited reveal full number
              </Button>
            ) : null}
          </div>
        ) : (
          <p className="text-muted-foreground">No bank account recorded for this employee.</p>
        )}
        {canManage ? (
          <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-2">
            <div><Label>Account Holder</Label><Input value={holder} onChange={(e) => setHolder(e.target.value)} /></div>
            <div><Label>Bank Name</Label><Input value={bankName} onChange={(e) => setBankName(e.target.value)} /></div>
            <div><Label>Account Number</Label><Input type="password" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} /></div>
            <div><Label>IFSC / Routing Code</Label><Input value={routingCode} onChange={(e) => setRoutingCode(e.target.value)} /></div>
            <div className="sm:col-span-2">
              <Button size="sm" disabled={!holder || !bankName || !accountNumber || !routingCode} onClick={save}>
                Encrypt &amp; Save Bank Record
              </Button>
            </div>
          </div>
        ) : null}
        <NativeSelect className="hidden" aria-hidden="true"><option value="" /></NativeSelect>
      </CardContent>
    </Card>
  );
}
