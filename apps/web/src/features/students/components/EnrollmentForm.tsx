"use client";

import { useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Checkbox, InlineAlert, Input, Label, NativeSelect } from "@arclivo/ui";

export function EnrollmentForm({
  studentId,
  branches,
  sessions,
  onSaved,
}: {
  studentId: string;
  branches: Array<{ id: string; name: string; code: string }>;
  sessions: Array<{ id: string; name: string; is_locked?: boolean }>;
  onSaved?: () => void;
}) {
  const unlocked = sessions.filter((s) => !s.is_locked);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [academicSessionId, setAcademicSessionId] = useState(unlocked[0]?.id ?? "");
  const [className, setClassName] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [autoAssignRollNumber, setAutoAssignRollNumber] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/school/students/${studentId}/enroll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          academicSessionId,
          className: className || null,
          sectionName: sectionName || null,
          rollNumber: rollNumber || null,
          autoAssignRollNumber,
        }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setFeedback(json.error?.message ?? "Could not save placement.");
        return;
      }
      setFeedback("Enrollment placement updated cleanly (historical records preserved).");
      onSaved?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Assign / Update Academic Placement</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3 text-xs">
          {feedback ? <InlineAlert variant="info" title="Enrollment" message={feedback} /> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Branch</Label>
              <NativeSelect value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <Label>Unlocked Session</Label>
              <NativeSelect value={academicSessionId} onChange={(e) => setAcademicSessionId(e.target.value)}>
                {unlocked.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <Label>Class</Label>
              <Input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Grade 6 (blank = Pending Placement)" />
            </div>
            <div>
              <Label>Section</Label>
              <Input value={sectionName} onChange={(e) => setSectionName(e.target.value)} placeholder="A" />
            </div>
            <div>
              <Label>Roll Number</Label>
              <Input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} disabled={autoAssignRollNumber} placeholder="Auto if checked" />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2">
                <Checkbox checked={autoAssignRollNumber} onCheckedChange={(v) => setAutoAssignRollNumber(Boolean(v))} />
                Auto-assign unique roll #
              </label>
            </div>
          </div>
          <Button type="submit" size="sm" disabled={saving || unlocked.length === 0}>
            {saving ? "Saving Placement..." : "Save Enrollment"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
