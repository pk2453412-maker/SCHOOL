"use client";

import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Checkbox, InlineAlert, Input, Label, NativeSelect } from "@arclivo/ui";

export function EmployeeOnboardingChecklist({
  tasks,
}: {
  tasks: Array<{ id: string; title: string; owner_role: string | null; is_completed: boolean; evidence_note: string | null }>;
}) {
  const [items, setItems] = useState(tasks);
  const [msg, setMsg] = useState<string | null>(null);

  const toggleTask = async (taskId: string, nextVal: boolean) => {
    const res = await fetch(`/api/v1/school/hr/onboarding?taskId=${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCompleted: nextVal }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error?.message ?? "Failed to update onboarding task.");
      return;
    }
    setItems((prev) => prev.map((t) => (t.id === taskId ? { ...t, is_completed: nextVal } : t)));
    setMsg(json.data?.onboardingCompleted ? "All onboarding items verified." : "Onboarding progress updated.");
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">Employee Onboarding Checklist</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        {items.map((task) => (
          <div key={task.id} className="flex items-center justify-between rounded-md border border-border p-2.5">
            <label className="flex items-center gap-2.5">
              <Checkbox checked={task.is_completed} onCheckedChange={(v) => toggleTask(task.id, Boolean(v))} />
              <span className={task.is_completed ? "line-through text-muted-foreground" : "font-medium"}>{task.title}</span>
            </label>
            <Badge variant="outline">{task.owner_role ?? "HR"}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function EmploymentContractManager({
  employeeId,
  contracts,
}: {
  employeeId: string;
  contracts: Array<{ id: string; contract_number: string; contract_type: string; start_date: string; end_date: string | null; status: string }>;
}) {
  const [contractType, setContractType] = useState("CONTRACTUAL");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const createContract = async () => {
    const res = await fetch(`/api/v1/school/employees/${employeeId}/contracts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contractType, startDate, endDate: endDate || null, noticePeriodDays: 30 }),
    });
    const json = await res.json();
    setMsg(res.ok ? `Created contract ${json.data?.contract_number ?? ""}` : (json.error?.message ?? "Failed."));
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Employment Contract Manager</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-4">
          <NativeSelect value={contractType} onChange={(e) => setContractType(e.target.value)}>
            <option value="PERMANENT">Permanent</option>
            <option value="CONTRACTUAL">Contractual</option>
            <option value="PROBATION">Probation</option>
          </NativeSelect>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} placeholder="End date" />
          <Button size="sm" onClick={createContract}>Issue Contract</Button>
        </div>
        <div className="space-y-1.5">
          {contracts.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-md border border-border p-2.5">
              <span>{c.contract_number} ({c.contract_type}) · {c.start_date} → {c.end_date ?? "Open"}</span>
              <Badge variant="outline">{c.status}</Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function EmployeeDocumentManager({
  employeeId,
  documents,
  canVerify,
}: {
  employeeId: string;
  documents: Array<{ id: string; title: string; category: string; verification_status: string }>;
  canVerify: boolean;
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("QUALIFICATION");
  const [msg, setMsg] = useState<string | null>(null);

  const verifyDoc = async (documentId: string, status: "VERIFIED" | "REJECTED") => {
    const res = await fetch(`/api/v1/school/employees/${employeeId}/documents`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId, verificationStatus: status }),
    });
    const json = await res.json();
    setMsg(res.ok ? `Document marked ${status}.` : (json.error?.message ?? "Verification failed."));
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">Private Employee Documents Vault</CardTitle>
        <p className="text-xs text-muted-foreground">Stored encrypted/private on VPS filesystem. Never exposed publicly.</p>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-3">
          <div><Label>Document Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="M.Sc Degree Certificate" /></div>
          <div>
            <Label>Category</Label>
            <NativeSelect value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="QUALIFICATION">Qualification</option>
              <option value="EXPERIENCE">Experience</option>
              <option value="EMPLOYMENT">Employment</option>
              <option value="CONTRACT">Contract</option>
              <option value="IDENTITY">Identity</option>
            </NativeSelect>
          </div>
          <div className="flex items-end"><span className="text-[11px] text-muted-foreground">Accepted: PDF, JPG, PNG, WEBP</span></div>
        </div>
        <div className="space-y-2">
          {documents.map((doc) => (
            <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2.5">
              <div>
                <p className="font-medium">{doc.title}</p>
                <p className="text-[11px] text-muted-foreground">{doc.category}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{doc.verification_status}</Badge>
                <a href={`/api/v1/school/employees/${employeeId}/documents?documentId=${doc.id}`} className="text-indigo-600 hover:underline">
                  Download
                </a>
                {canVerify && doc.verification_status === "PENDING" ? (
                  <Button variant="outline" size="sm" onClick={() => verifyDoc(doc.id, "VERIFIED")}>Verify</Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
