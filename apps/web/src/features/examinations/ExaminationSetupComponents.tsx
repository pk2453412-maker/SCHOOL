"use client";

import { useState } from "react";
import { Calendar, CheckCircle2, DoorOpen, FileCheck, Plus, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input } from "@arclivo/ui";
import { formatMinutesToTime, statusBadgeVariant } from "./formatters";

export interface WizardOptionsData {
  branches: Array<{ id: string; code: string; name: string }>;
  sessions: Array<{ id: string; code: string; name: string; isLocked: boolean }>;
  classes: Array<{ id: string; code: string; name: string; branchId: string; academicSessionId: string }>;
  subjects: Array<{ id: string; code: string; name: string; hasTheory: boolean; hasPractical: boolean }>;
  gradingScales: Array<{ id: string; code: string; name: string; bands: Array<{ gradeLabel: string; minScore: number; maxScore: number }> }>;
  terms: Array<{ id: string; code: string; name: string }>;
  examTypes: Array<{ id: string; code: string; name: string }>;
}

export function AssessmentComponentEditor({
  components,
  onChange,
}: {
  components: Array<{ code: string; name: string; kind: string; maxMarks: number; passingMarks: number }>;
  onChange: (next: Array<{ code: string; name: string; kind: string; maxMarks: number; passingMarks: number }>) => void;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Assessment Components (Must reconcile with Subject Max Marks)
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange([
              ...components,
              { code: `COMP${components.length + 1}`, name: "Internal Assessment", kind: "INTERNAL_ASSESSMENT", maxMarks: 20, passingMarks: 7 },
            ])
          }
        >
          <Plus className="mr-1 h-3.5 w-3.5" /> Add Component
        </Button>
      </div>
      {components.map((comp, idx) => (
        <div key={`${comp.code}-${idx}`} className="grid gap-2 sm:grid-cols-5">
          <Input
            value={comp.code}
            onChange={(e) => {
              const next = [...components];
              next[idx] = { ...comp, code: e.target.value };
              onChange(next);
            }}
            placeholder="Code"
          />
          <Input
            value={comp.name}
            onChange={(e) => {
              const next = [...components];
              next[idx] = { ...comp, name: e.target.value };
              onChange(next);
            }}
            placeholder="Component Name"
          />
          <select
            className="h-9 rounded-md border border-input bg-background px-2 text-xs"
            value={comp.kind}
            onChange={(e) => {
              const next = [...components];
              next[idx] = { ...comp, kind: e.target.value };
              onChange(next);
            }}
          >
            {["WRITTEN", "PRACTICAL", "INTERNAL_ASSESSMENT", "ORAL", "PROJECT", "VIVA", "COMPETENCY"].map((k) => (
              <option key={k} value={k}>
                {k.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <Input
            type="number"
            value={comp.maxMarks}
            onChange={(e) => {
              const next = [...components];
              next[idx] = { ...comp, maxMarks: Number(e.target.value) || 0 };
              onChange(next);
            }}
            placeholder="Max"
          />
          <Input
            type="number"
            value={comp.passingMarks}
            onChange={(e) => {
              const next = [...components];
              next[idx] = { ...comp, passingMarks: Number(e.target.value) || 0 };
              onChange(next);
            }}
            placeholder="Pass"
          />
        </div>
      ))}
    </div>
  );
}

export function ExaminationWizard({ options }: { options: WizardOptionsData }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [branchId, setBranchId] = useState(options.branches[0]?.id ?? "");
  const [sessionId, setSessionId] = useState(options.sessions[0]?.id ?? "");
  const [examTypeId, setExamTypeId] = useState(options.examTypes[0]?.id ?? "");
  const [termId, setTermId] = useState(options.terms[0]?.id ?? "");
  const [gradingScaleId, setGradingScaleId] = useState(options.gradingScales[0]?.id ?? "");
  const [code, setCode] = useState("HY-2026");
  const [name, setName] = useState("Half-Yearly Examination");
  const [pattern, setPattern] = useState("THEORY_PRACTICAL");
  const [startDate, setStartDate] = useState("2026-12-26");
  const [endDate, setEndDate] = useState("2027-01-05");
  const [academicClassId, setAcademicClassId] = useState(options.classes[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState(options.subjects[0]?.id ?? "");
  const [components, setComponents] = useState([
    { code: "TH", name: "Theory Paper", kind: "WRITTEN", maxMarks: 80, passingMarks: 26 },
    { code: "INT", name: "Internal Assessment", kind: "INTERNAL_ASSESSMENT", maxMarks: 20, passingMarks: 7 },
  ]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const totalCompMax = components.reduce((s, c) => s + Number(c.maxMarks || 0), 0);
  const totalCompPass = components.reduce((s, c) => s + Number(c.passingMarks || 0), 0);

  async function submitExamination() {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/school/examinations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          academicSessionId: sessionId,
          termId: termId || null,
          examTypeId,
          gradingScaleId: gradingScaleId || null,
          code,
          name,
          pattern,
          startDate,
          endDate,
          classes: [{ academicClassId }],
          subjects: [
            {
              academicClassId,
              subjectId,
              maxMarks: totalCompMax,
              passingMarks: totalCompPass,
              isCompulsory: true,
              requiresComponentPass: true,
              components: components.map((c) => ({ ...c, allowNegative: false, weightBps: 10000 })),
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Failed to create examination");
      setStatusMsg(`Examination "${json.data.examination.name}" (${json.data.examination.code}) created successfully.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save examination");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Multi-Step Examination Creation Wizard</CardTitle>
        <div className="flex gap-1.5">
          {[1, 2, 3].map((s) => (
            <Badge key={s} variant={step === s ? "default" : "outline"}>
              Step {s}
            </Badge>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <InlineAlert variant="destructive" title="Validation Error">{error}</InlineAlert>}
        {statusMsg && <InlineAlert variant="success" title="Examination Created">{statusMsg}</InlineAlert>}

        {step === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Examination Code</label>
              <Input value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Examination Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Branch</label>
              <select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {options.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Academic Session</label>
              <select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
                {options.sessions.map((s) => <option key={s.id} value={s.id}>{s.name}{s.isLocked ? " (Locked)" : ""}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Examination Type</label>
              <select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={examTypeId} onChange={(e) => setExamTypeId(e.target.value)}>
                {options.examTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Academic Term &amp; Grading Scale</label>
              <div className="grid grid-cols-2 gap-2">
                <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={termId} onChange={(e) => setTermId(e.target.value)}>
                  <option value="">Optional term</option>
                  {options.terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={gradingScaleId} onChange={(e) => setGradingScaleId(e.target.value)}>
                  {options.gradingScales.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Start Date</label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">End Date</label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Assessment Pattern</label>
                <select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={pattern} onChange={(e) => setPattern(e.target.value)}>
                  {["MARKS_BASED", "THEORY_PRACTICAL", "WEIGHTED_TERM", "GRADE_BASED", "COMPETENCY_BASED", "DESCRIPTIVE"].map((p) => (
                    <option key={p} value={p}>{p.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Target Class</label>
                <select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={academicClassId} onChange={(e) => setAcademicClassId(e.target.value)}>
                  {options.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Primary Subject</label>
                <select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  {options.subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
                </select>
              </div>
            </div>
            <AssessmentComponentEditor components={components} onChange={setComponents} />
            <div className="text-xs text-muted-foreground">
              Computed Subject Max Marks: <strong className="tabular-nums text-foreground">{totalCompMax}</strong> • Passing Threshold: <strong className="tabular-nums text-foreground">{totalCompPass}</strong>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-4 text-sm">
            <p className="font-semibold text-foreground">Confirm Examination Configuration</p>
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div>Code &amp; Title: <span className="font-medium">{code} — {name}</span></div>
              <div>Dates: <span className="font-mono">{startDate} to {endDate}</span></div>
              <div>Pattern: <span>{pattern.replace(/_/g, " ")}</span></div>
              <div>Total Marks / Pass: <span className="font-mono">{totalCompMax} / {totalCompPass}</span></div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <Button type="button" variant="outline" disabled={step === 1} onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}>
            Back
          </Button>
          {step < 3 ? (
            <Button type="button" variant="primary" onClick={() => setStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s))}>
              Continue
            </Button>
          ) : (
            <Button type="button" variant="primary" disabled={busy || !branchId || !sessionId || !academicClassId || !subjectId} onClick={submitExamination}>
              {busy ? "Creating..." : "Create Configured Examination"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function GradingScaleEditor({ scales }: { scales: WizardOptionsData["gradingScales"] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {scales.map((scale) => (
        <Card key={scale.id} className="border-border">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">{scale.name}</CardTitle>
              <p className="font-mono text-xs text-muted-foreground">{scale.code}</p>
            </div>
            <Badge variant="outline">{scale.bands.length} Grade Bands</Badge>
          </CardHeader>
          <CardContent>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-1.5">Grade</th>
                  <th className="py-1.5">Range (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {scale.bands.map((b) => (
                  <tr key={b.gradeLabel}>
                    <td className="py-1.5 font-semibold text-foreground">{b.gradeLabel}</td>
                    <td className="py-1.5 font-mono tabular-nums">{Number(b.minScore).toFixed(0)}% – {Number(b.maxScore).toFixed(0)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function ExaminationCalendar({
  schedules,
}: {
  schedules: Array<{
    id: string;
    examDate: string | Date;
    startMinute: number;
    endMinute: number;
    sessionSlot: string;
    academicClass: { name: string };
    subject: { code: string; name: string };
    examination: { id: string; name: string };
    examinationRoom?: { classroom: { name: string } } | null;
    scheduleVersion: { status: string; versionNumber: number };
  }>;
}) {
  return (
    <Card className="border-border">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Calendar className="h-4 w-4 text-primary" /> Examination Timetable &amp; Published Dates
        </CardTitle>
      </CardHeader>
      <CardContent>
        {schedules.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No examination timetable slots created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Date &amp; Time</th>
                  <th className="py-2 pr-3">Examination</th>
                  <th className="py-2 pr-3">Class &amp; Subject</th>
                  <th className="py-2 pr-3">Hall</th>
                  <th className="py-2">Version Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {schedules.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 font-mono tabular-nums">
                      {String(s.examDate).slice(0, 10)} • {formatMinutesToTime(s.startMinute)}–{formatMinutesToTime(s.endMinute)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">{s.examination.name}</td>
                    <td className="py-2.5 pr-3">{s.academicClass.name} — {s.subject.code} {s.subject.name}</td>
                    <td className="py-2.5 pr-3">{s.examinationRoom?.classroom.name ?? "Unassigned"}</td>
                    <td className="py-2.5">
                      <Badge variant={statusBadgeVariant(s.scheduleVersion.status)}>
                        v{s.scheduleVersion.versionNumber} {s.scheduleVersion.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ExamScheduleBuilder({
  examinationId,
  availableDates,
}: {
  examinationId?: string;
  availableDates?: string[];
}) {
  const [busy, setBusy] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  async function runAutoSolver() {
    if (!examinationId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examinationId}/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          autoSolve: true,
          solverInput: {
            availableDates: availableDates?.length ? availableDates : ["2026-12-26", "2026-12-27", "2026-12-28"],
            dailySlots: [
              { slotLabel: "MORNING", startMinute: 540, endMinute: 720 },
              { slotLabel: "AFTERNOON", startMinute: 810, endMinute: 990 },
            ],
            defaultDurationMinutes: 180,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Auto-schedule check failed");
      const out = json.data.solverOutcome;
      setResultMsg(`Solver status: ${out.status} • Placed ${out.scheduled.length} paper(s) • Unscheduled: ${out.unscheduledSubjectIds.length}`);
    } catch (e) {
      setResultMsg(e instanceof Error ? e.message : "Failed to run solver");
    } finally {
      setBusy(false);
    }
  }

  async function publishSchedule() {
    if (!examinationId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examinationId}/publish-schedule`, { method: "POST" });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Publish failed");
      setResultMsg(`Published immutable schedule v${json.data.scheduleVersion.versionNumber}.`);
    } catch (e) {
      setResultMsg(e instanceof Error ? e.message : "Failed to publish");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" /> Schedule Conflict Validator &amp; Solver
        </CardTitle>
        {examinationId && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={runAutoSolver}>
              Run Conflict-Free Auto Solver
            </Button>
            <Button type="button" variant="primary" size="sm" disabled={busy} onClick={publishSchedule}>
              Approve &amp; Publish Schedule
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">
        {resultMsg ? (
          <InlineAlert variant="info" title="Scheduler Update">{resultMsg}</InlineAlert>
        ) : (
          "Enforces hard constraints across class subject overlaps, examination hall capacities, school holidays, and regular timetable blocks."
        )}
      </CardContent>
    </Card>
  );
}

export function ExaminationEligibilityTable({
  examinationId,
}: {
  examinationId?: string;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function evaluateAndRoll() {
    if (!examinationId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v1/school/examinations/eligibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examinationId, assignRollNumbers: true }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Eligibility evaluation failed");
      setMsg(`Evaluated ${json.data.totalEvaluated} enrollments • Eligible candidates: ${json.data.eligibleCount}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Evaluation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4 text-primary" /> Candidate Eligibility &amp; Roll Number Assignment
        </CardTitle>
        {examinationId && (
          <Button type="button" variant="primary" size="sm" disabled={busy} onClick={evaluateAndRoll}>
            Verify Eligibility &amp; Issue Exam Roll Numbers
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-muted-foreground">
        <p>Eligibility verifies active academic enrollment and subject enrollment. Outstanding school fee balances never automatically block students from examinations.</p>
        {msg && <InlineAlert variant="success" title="Eligibility Run">{msg}</InlineAlert>}
      </CardContent>
    </Card>
  );
}

export function ExamSeatingPlanner({
  rooms,
  seats,
  examinationId,
}: {
  rooms: Array<{ id: string; examCapacity: number; rowsCount: number; columnsCount: number; classroom: { code: string; name: string; capacity: number } }>;
  seats: Array<{ id: string; seatCode: string; rowIndex: number; colIndex: number; isLocked: boolean; room: { classroom: { name: string } }; candidate: { examRollNumber: string }; student: { preferredDisplayName: string } }>;
  examinationId?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function generateSeating(confirmSeating: boolean) {
    if (!examinationId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examinationId}/generate-seating`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interleaveClasses: true, confirmSeating, savePdf: confirmSeating }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Seating generation failed");
      setMsg(`Allocated ${json.data.seats.length} seat(s) • Unassigned: ${json.data.unassignedCandidates.length}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to allocate seating");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="border-border">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <DoorOpen className="h-4 w-4 text-primary" /> Examination Halls &amp; Row-Column Seating Planner
          </CardTitle>
          {examinationId && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => generateSeating(false)}>
                Auto-Allocate Draft Seating
              </Button>
              <Button type="button" variant="primary" size="sm" disabled={busy} onClick={() => generateSeating(true)}>
                Confirm Seating &amp; Render PDF
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {msg && <InlineAlert variant="info" title="Seating Plan">{msg}</InlineAlert>}
          <div className="grid gap-3 sm:grid-cols-3">
            {rooms.map((r) => (
              <div key={r.id} className="rounded-lg border border-border p-3 text-xs">
                <div className="font-semibold text-foreground">{r.classroom.name}</div>
                <div className="font-mono text-muted-foreground">
                  Exam Cap: {r.examCapacity} (Physical: {r.classroom.capacity}) • Grid {r.rowsCount}×{r.columnsCount}
                </div>
              </div>
            ))}
          </div>
          {seats.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-4">
              {seats.slice(0, 24).map((s) => (
                <div key={s.id} className="rounded border border-border bg-muted/20 p-2 text-xs">
                  <div className="flex items-center justify-between font-mono font-semibold">
                    <span>{s.room.classroom.name} • {s.seatCode}</span>
                    {s.isLocked && <Badge variant="default">LOCKED</Badge>}
                  </div>
                  <div className="mt-1 truncate font-medium text-foreground">{s.student.preferredDisplayName}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{s.candidate.examRollNumber}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function InvigilatorAssignmentTable({
  invigilators,
}: {
  invigilators: Array<{
    id: string;
    dutyRole: string;
    status: string;
    employee: { employeeCode: string; displayName: string };
    room: { classroom: { name: string } };
    schedule: { examDate: string | Date; startMinute: number; endMinute: number; subject: { name: string } };
  }>;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="h-4 w-4 text-primary" /> Invigilator Duty Roster (Leave &amp; Timetable Validated)
        </CardTitle>
      </CardHeader>
      <CardContent>
        {invigilators.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No invigilators assigned yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Faculty / Employee</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Room &amp; Subject</th>
                  <th className="py-2 pr-3">Slot</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invigilators.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2 font-medium">{inv.employee.displayName} <span className="font-mono text-muted-foreground">({inv.employee.employeeCode})</span></td>
                    <td className="py-2">{inv.dutyRole}</td>
                    <td className="py-2">{inv.room.classroom.name} • {inv.schedule.subject.name}</td>
                    <td className="py-2 font-mono">{String(inv.schedule.examDate).slice(0, 10)} ({formatMinutesToTime(inv.schedule.startMinute)})</td>
                    <td className="py-2"><Badge variant={statusBadgeVariant(inv.status)}>{inv.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function AdmitCardPreview({
  admitCards,
  examinationId,
}: {
  admitCards: Array<{
    id: string;
    cardNumber: string;
    issuedAt: string | Date;
    student: { admissionNumber: string; preferredDisplayName: string };
    candidate: { examRollNumber: string };
    examination: { name: string };
  }>;
  examinationId?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function generateBulk() {
    if (!examinationId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examinationId}/generate-admit-cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evaluateEligibilityFirst: true }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Failed generating admit cards");
      setMsg(`Issued ${json.data.count} private PDF admit card(s).`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <FileCheck className="h-4 w-4 text-primary" /> Examination Admit Cards (Private VPS PDF + QR)
        </CardTitle>
        {examinationId && (
          <Button type="button" variant="primary" size="sm" disabled={busy} onClick={generateBulk}>
            Generate Bulk Admit Cards
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {msg && <InlineAlert variant="success" title="Admit Cards">{msg}</InlineAlert>}
        {admitCards.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No admit cards issued yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Card No</th>
                  <th className="py-2 pr-3">Candidate</th>
                  <th className="py-2 pr-3">Roll No</th>
                  <th className="py-2 pr-3">Examination</th>
                  <th className="py-2 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {admitCards.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 font-mono font-semibold">{c.cardNumber}</td>
                    <td className="py-2">{c.student.preferredDisplayName} ({c.student.admissionNumber})</td>
                    <td className="py-2 font-mono">{c.candidate.examRollNumber}</td>
                    <td className="py-2">{c.examination.name}</td>
                    <td className="py-2 text-right">
                      <a href={`/api/v1/school/examinations/admit-cards/${c.id}/pdf`} target="_blank" rel="noreferrer">
                        <Button type="button" variant="outline" size="sm">
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Download PDF
                        </Button>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
