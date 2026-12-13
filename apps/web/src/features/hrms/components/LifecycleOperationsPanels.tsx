"use client";

import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input, Label, NativeSelect, Textarea } from "@arclivo/ui";

export function PerformanceReviewForm({ employeeId }: { employeeId: string }) {
  const [period, setPeriod] = useState("2026-2027 Annual Review");
  const [rating, setRating] = useState("4");
  const [comments, setComments] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async () => {
    const res = await fetch(`/api/v1/school/employees/${employeeId}/performance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reviewPeriodLabel: period,
        criteriaScores: [
          { criterion: "Lesson Planning & Preparation", score: Number(rating) },
          { criterion: "Classroom & Team Collaboration", score: Number(rating) },
        ],
        reviewerComments: comments,
        status: "SUBMITTED",
      }),
    });
    const json = await res.json();
    setMsg(res.ok ? "Performance review submitted." : (json.error?.message ?? "Failed."));
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Performance Review Form</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <div><Label>Review Period</Label><Input value={period} onChange={(e) => setPeriod(e.target.value)} /></div>
          <div>
            <Label>Overall Rating</Label>
            <NativeSelect value={rating} onChange={(e) => setRating(e.target.value)}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}
            </NativeSelect>
          </div>
        </div>
        <div><Label>Reviewer Notes</Label><Textarea value={comments} onChange={(e) => setComments(e.target.value)} rows={3} /></div>
        <Button size="sm" onClick={submit}>Submit Review</Button>
      </CardContent>
    </Card>
  );
}

export function TrainingManager({ employeeId }: { employeeId: string }) {
  const [title, setTitle] = useState("");
  const [organizer, setOrganizer] = useState("");
  const [category, setCategory] = useState("TEACHING_WORKSHOP");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [msg, setMsg] = useState<string | null>(null);

  const save = async () => {
    const res = await fetch(`/api/v1/school/employees/${employeeId}/training`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, organizer, category, startDate, completionStatus: "COMPLETED" }),
    });
    const json = await res.json();
    setMsg(res.ok ? "Training record saved." : (json.error?.message ?? "Failed."));
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Training &amp; Development Manager</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-3">
          <div><Label>Program Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><Label>Organizer</Label><Input value={organizer} onChange={(e) => setOrganizer(e.target.value)} /></div>
          <div>
            <Label>Category</Label>
            <NativeSelect value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="TEACHING_WORKSHOP">Teaching Workshop</option>
              <option value="TECHNOLOGY">Technology</option>
              <option value="SCHOOL_POLICY">School Policy</option>
              <option value="SAFETY">Safety</option>
            </NativeSelect>
          </div>
        </div>
        <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="hidden" />
        <Button size="sm" disabled={!title || !organizer} onClick={save}>Log Training Completion</Button>
      </CardContent>
    </Card>
  );
}

export function EmployeeTransferDialog({
  employeeId,
  branches,
  departments,
  designations,
}: {
  employeeId: string;
  branches: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; name: string }>;
  designations: Array<{ id: string; name: string }>;
}) {
  const [actionKind, setActionKind] = useState("BRANCH_TRANSFER");
  const [toBranchId, setToBranchId] = useState(branches[0]?.id ?? "");
  const [toDepartmentId, setToDepartmentId] = useState("");
  const [toDesignationId, setToDesignationId] = useState("");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const execute = async () => {
    const res = await fetch(`/api/v1/school/employees/${employeeId}/transfer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actionKind,
        toBranchId: toBranchId || null,
        toDepartmentId: toDepartmentId || null,
        toDesignationId: toDesignationId || null,
        effectiveDate: new Date().toISOString().slice(0, 10),
        reason,
      }),
    });
    const json = await res.json();
    setMsg(res.ok ? `${actionKind.replace("_", " ")} recorded.` : (json.error?.message ?? "Failed."));
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Transfer &amp; Promotion Workflow</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <Label>Action</Label>
            <NativeSelect value={actionKind} onChange={(e) => setActionKind(e.target.value)}>
              <option value="BRANCH_TRANSFER">Branch Transfer</option>
              <option value="DEPARTMENT_TRANSFER">Department Transfer</option>
              <option value="PROMOTION">Promotion (Title Only — No RBAC escalation)</option>
            </NativeSelect>
          </div>
          <div>
            <Label>Target Branch</Label>
            <NativeSelect value={toBranchId} onChange={(e) => setToBranchId(e.target.value)}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </NativeSelect>
          </div>
          <div>
            <Label>Target Department</Label>
            <NativeSelect value={toDepartmentId} onChange={(e) => setToDepartmentId(e.target.value)}>
              <option value="">Keep current</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </NativeSelect>
          </div>
          <div>
            <Label>Target Designation</Label>
            <NativeSelect value={toDesignationId} onChange={(e) => setToDesignationId(e.target.value)}>
              <option value="">Keep current</option>
              {designations.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </NativeSelect>
          </div>
        </div>
        <div><Label>Authorized Reason</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} /></div>
        <Button size="sm" disabled={reason.length < 5} onClick={execute}>Confirm Action</Button>
      </CardContent>
    </Card>
  );
}

export function EmployeeSeparationDialog({ employeeId }: { employeeId: string }) {
  const [separationType, setSeparationType] = useState("RESIGNATION");
  const [lastWorkingDate, setLastWorkingDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [revokeNow, setRevokeNow] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async () => {
    const res = await fetch(`/api/v1/school/employees/${employeeId}/separation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        separationType,
        noticeDate: new Date().toISOString().slice(0, 10),
        lastWorkingDate,
        reason,
        finalizeAccessRevocationNow: revokeNow,
      }),
    });
    const json = await res.json();
    setMsg(res.ok ? `Separation initialized${json.data?.accessRevoked ? " and school access revoked" : ""}.` : (json.error?.message ?? "Failed."));
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">Employee Separation &amp; Access Revocation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <Label>Type</Label>
            <NativeSelect value={separationType} onChange={(e) => setSeparationType(e.target.value)}>
              <option value="RESIGNATION">Resignation</option>
              <option value="RETIREMENT">Retirement</option>
              <option value="CONTRACT_ENDED">Contract Ended</option>
              <option value="TERMINATION">Termination</option>
            </NativeSelect>
          </div>
          <div><Label>Last Working Date</Label><Input type="date" value={lastWorkingDate} onChange={(e) => setLastWorkingDate(e.target.value)} /></div>
        </div>
        <div><Label>Reason</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} /></div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={revokeNow} onChange={(e) => setRevokeNow(e.target.checked)} />
          <span>Immediately revoke school ERP membership &amp; ID cards (preserves multi-school user account elsewhere)</span>
        </label>
        <Button variant="destructive" size="sm" disabled={reason.length < 5} onClick={submit}>Initiate Separation</Button>
      </CardContent>
    </Card>
  );
}

export function ExitClearanceChecklist({
  items,
  separationId,
}: {
  items: Array<{ id: string; item_key: string; title: string; status: string; note: string | null }>;
  separationId: string;
}) {
  const [rows, setRows] = useState(items);
  const [msg, setMsg] = useState<string | null>(null);

  const updateItem = async (clearanceId: string, status: "CLEARED" | "HOLD") => {
    const res = await fetch(`/api/v1/school/hr/separation/clearances/${clearanceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (res.ok) {
      setRows((prev) => prev.map((r) => (r.id === clearanceId ? { ...r, status } : r)));
    } else {
      setMsg(json.error?.message ?? "Clearance update failed.");
    }
  };

  const finalizeRevoke = async () => {
    const res = await fetch(`/api/v1/school/hr/separation/clearances/${rows[0]?.id ?? "finalize"}?separationId=${separationId}`, {
      method: "POST",
    });
    const json = await res.json();
    setMsg(res.ok ? "Separation finalized and school membership revoked." : (json.error?.message ?? "Finalization failed."));
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base font-semibold">Exit Clearance Checklist</CardTitle>
        <Button size="sm" variant="destructive" onClick={finalizeRevoke}>Finalize Access Revocation</Button>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        {rows.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2.5">
            <div>
              <p className="font-medium">{item.title}</p>
              {item.note ? <p className="text-[11px] text-muted-foreground">{item.note}</p> : null}
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{item.status}</Badge>
              {item.status !== "CLEARED" ? (
                <Button variant="outline" size="sm" onClick={() => updateItem(item.id, "CLEARED")}>Mark Cleared</Button>
              ) : null}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
