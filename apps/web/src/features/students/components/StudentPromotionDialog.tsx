"use client";

import { useState } from "react";
import { ArrowRightLeft, GraduationCap, UserMinus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input, Label, NativeSelect, Textarea } from "@arclivo/ui";

export function StudentTransferDialog({
  studentId,
  branches,
  onCompleted,
}: {
  studentId: string;
  branches: Array<{ id: string; name: string; code: string }>;
  onCompleted?: () => void;
}) {
  const [transferType, setTransferType] = useState<"INTERNAL_BRANCH" | "EXTERNAL_TRANSFER" | "WITHDRAWAL" | "GRADUATION">("INTERNAL_BRANCH");
  const [toBranchId, setToBranchId] = useState(branches[0]?.id ?? "");
  const [destinationSchoolName, setDestinationSchoolName] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/school/students/${studentId}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transferType,
          effectiveDate,
          reason,
          toBranchId: transferType === "INTERNAL_BRANCH" ? toBranchId : null,
          destinationSchoolName: transferType === "EXTERNAL_TRANSFER" ? destinationSchoolName : null,
        }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setFeedback(json.error?.message ?? "Transfer could not be processed.");
        return;
      }
      setFeedback("Transfer / lifecycle record archived safely while preserving prior session history.");
      onCompleted?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <ArrowRightLeft className="size-4 text-primary" aria-hidden="true" /> Student Transfer, Withdrawal or Graduation
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submitTransfer} className="space-y-3 text-xs">
          {feedback ? <InlineAlert variant="info" title="Lifecycle Action" message={feedback} /> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Action Type</Label>
              <NativeSelect value={transferType} onChange={(e) => setTransferType(e.target.value as typeof transferType)}>
                <option value="INTERNAL_BRANCH">Internal Branch Transfer</option>
                <option value="EXTERNAL_TRANSFER">Transfer to Another School</option>
                <option value="WITHDRAWAL">School Withdrawal / Leaving</option>
                <option value="GRADUATION">Academic Graduation</option>
              </NativeSelect>
            </div>
            <div>
              <Label>Effective Date</Label>
              <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} required />
            </div>
            {transferType === "INTERNAL_BRANCH" ? (
              <div>
                <Label>Destination Branch</Label>
                <NativeSelect value={toBranchId} onChange={(e) => setToBranchId(e.target.value)}>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                  ))}
                </NativeSelect>
              </div>
            ) : transferType === "EXTERNAL_TRANSFER" ? (
              <div>
                <Label>Destination School Name</Label>
                <Input value={destinationSchoolName} onChange={(e) => setDestinationSchoolName(e.target.value)} />
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <Label>Official Reason / Remarks</Label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} required minLength={3} />
            </div>
          </div>
          <Button type="submit" size="sm" disabled={busy}>
            {transferType === "GRADUATION" ? <GraduationCap className="mr-1.5 size-3.5" /> : <UserMinus className="mr-1.5 size-3.5" />}
            {busy ? "Recording..." : "Execute Lifecycle Action"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function StudentPromotionDialog({
  branches,
  sessions,
}: {
  branches: Array<{ id: string; name: string; code: string }>;
  sessions: Array<{ id: string; name: string; is_locked?: boolean }>;
}) {
  const unlocked = sessions.filter((s) => !s.is_locked);
  const [sourceSessionId, setSourceSessionId] = useState(sessions[0]?.id ?? "");
  const [targetSessionId, setTargetSessionId] = useState(unlocked[0]?.id ?? "");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [sourceClass, setSourceClass] = useState("Grade 5");
  const [targetClass, setTargetClass] = useState("Grade 6");
  const [targetSection, setTargetSection] = useState("A");
  const [candidates, setCandidates] = useState<
    Array<{ student_id: string; admission_number: string; preferred_display_name: string; already_in_target: boolean }>
  >([]);
  const [decisions, setDecisions] = useState<Record<string, "PROMOTE" | "RETAIN" | "GRADUATE">>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadPreview = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/v1/school/students/promotions/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceAcademicSessionId: sourceSessionId,
          targetAcademicSessionId: targetSessionId,
          sourceBranchId: branchId,
          targetBranchId: branchId,
          sourceClassName: sourceClass,
          targetClassName: targetClass,
          targetSectionName: targetSection || null,
        }),
      });
      const json = (await res.json()) as { data?: { candidates: typeof candidates }; error?: { message: string } };
      if (!res.ok || !json.data) {
        setMsg(json.error?.message ?? "Could not preview promotions.");
        return;
      }
      setCandidates(json.data.candidates);
      const defaults: Record<string, "PROMOTE" | "RETAIN" | "GRADUATE"> = {};
      for (const c of json.data.candidates) {
        if (!c.already_in_target) defaults[c.student_id] = "PROMOTE";
      }
      setDecisions(defaults);
    } finally {
      setBusy(false);
    }
  };

  const executePromotions = async () => {
    const entries = Object.entries(decisions).map(([studentId, decision]) => ({
      studentId,
      decision,
      targetClassName: decision === "RETAIN" ? sourceClass : targetClass,
      targetSectionName: targetSection || null,
    }));
    if (entries.length === 0) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/v1/school/students/promotions/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: `promo-${Date.now()}`,
          sourceAcademicSessionId: sourceSessionId,
          targetAcademicSessionId: targetSessionId,
          targetBranchId: branchId,
          decisions: entries,
        }),
      });
      const json = (await res.json()) as {
        data?: { promotedCount: number; retainedCount: number; graduatedCount: number; skippedDuplicateCount: number };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setMsg(json.error?.message ?? "Promotion execution failed.");
        return;
      }
      setMsg(
        `Completed idempotent promotion: ${json.data.promotedCount} promoted, ${json.data.retainedCount} retained, ${json.data.graduatedCount} graduated.`,
      );
      setCandidates([]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Authorized Manual Promotion & Graduation Preparation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        {msg ? <InlineAlert variant="info" title="Promotion Status" message={msg} /> : null}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label>Source Session</Label>
            <NativeSelect value={sourceSessionId} onChange={(e) => setSourceSessionId(e.target.value)}>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <Label>Target Unlocked Session</Label>
            <NativeSelect value={targetSessionId} onChange={(e) => setTargetSessionId(e.target.value)}>
              {unlocked.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <Label>Branch</Label>
            <NativeSelect value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <Label>From Class</Label>
            <Input value={sourceClass} onChange={(e) => setSourceClass(e.target.value)} />
          </div>
          <div>
            <Label>Target Class</Label>
            <Input value={targetClass} onChange={(e) => setTargetClass(e.target.value)} />
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Label>Target Section</Label>
              <Input value={targetSection} onChange={(e) => setTargetSection(e.target.value)} />
            </div>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={loadPreview}>
              Preview Class
            </Button>
          </div>
        </div>

        {candidates.length > 0 ? (
          <div className="space-y-2 border-t border-border pt-3">
            {candidates.map((c) => (
              <div key={c.student_id} className="flex items-center justify-between gap-2 rounded border border-border px-3 py-2">
                <span>
                  <strong>{c.preferred_display_name}</strong> ({c.admission_number})
                </span>
                {c.already_in_target ? (
                  <span className="text-muted-foreground">Already placed in target session</span>
                ) : (
                  <NativeSelect
                    value={decisions[c.student_id] ?? "PROMOTE"}
                    onChange={(e) => setDecisions((d) => ({ ...d, [c.student_id]: e.target.value as "PROMOTE" | "RETAIN" | "GRADUATE" }))}
                  >
                    <option value="PROMOTE">Promote to {targetClass}</option>
                    <option value="RETAIN">Retain in {sourceClass}</option>
                    <option value="GRADUATE">Mark Graduated</option>
                  </NativeSelect>
                )}
              </div>
            ))}
            <Button type="button" size="sm" disabled={busy} onClick={executePromotions}>
              Confirm Authorized Promotion Decisions
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
