"use client";

import { useState, type ClipboardEvent } from "react";
import { Award, CheckCircle2, ClipboardList, Download, FileSpreadsheet, Lock, Send, ShieldCheck, Upload } from "lucide-react";
import { Badge, BarChartWidget, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input } from "@arclivo/ui";
import { CLIENT_REPORT_CARD_PRESETS, formatPercent, statusBadgeVariant, type ReportCardTemplateKey } from "./formatters";

export function ExamAttendanceRegister({
  examinationId,
  records,
}: {
  examinationId?: string;
  records: Array<{
    id: string;
    status: string;
    remarks: string | null;
    student: { id: string; admissionNumber: string; preferredDisplayName: string };
  }>;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ClipboardList className="h-4 w-4 text-primary" /> Subject Session Examination Attendance {examinationId ? "" : "(All Active)"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {records.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No examination session attendance marked yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Admission No</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Attendance Status</th>
                  <th className="py-2">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 font-mono">{r.student.admissionNumber}</td>
                    <td className="py-2 font-medium">{r.student.preferredDisplayName}</td>
                    <td className="py-2"><Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge></td>
                    <td className="py-2 text-muted-foreground">{r.remarks ?? "—"}</td>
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

export interface MarksRosterRow {
  studentId: string;
  admissionNumber: string;
  examRollNumber: string | null;
  studentName: string;
  className: string;
  sectionName: string | null;
  obtainedMarks: number | null;
  graceMarks: number;
  attendanceStatus: string;
  remarks: string | null;
  isLocked: boolean;
  marksEntryId: string | null;
}

export function MarksEntryGrid({
  examinationId,
  componentId,
  academicClassId,
  maxMarks,
  submissionStatus,
  initialRoster,
}: {
  examinationId: string;
  componentId: string;
  academicClassId: string;
  maxMarks: number;
  submissionStatus: string;
  initialRoster: MarksRosterRow[];
}) {
  const [rows, setRows] = useState<MarksRosterRow[]>(initialRoster);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isLocked = submissionStatus === "LOCKED" || submissionStatus === "APPROVED";

  function handlePasteMarks(startIndex: number, e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text");
    const lines = pasted.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
    if (lines.length <= 1) return;
    e.preventDefault();
    setRows((prev) => {
      const next = [...prev];
      lines.forEach((val, offset) => {
        const idx = startIndex + offset;
        if (idx < next.length && !next[idx]!.isLocked) {
          const parsed = Number(val);
          if (Number.isFinite(parsed)) {
            next[idx] = { ...next[idx]!, obtainedMarks: parsed };
          }
        }
      });
      return next;
    });
  }

  async function saveMarks(submitForReview: boolean) {
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examinationId}/marks/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          componentId,
          academicClassId,
          submitForReview,
          entries: rows.map((r) => ({
            studentId: r.studentId,
            obtainedMarks: r.obtainedMarks,
            attendanceStatus: r.attendanceStatus,
            remarks: r.remarks,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Failed to save marks");
      setMsg(
        submitForReview
          ? `Submitted ${json.data.savedCount} marks entries for controller review.`
          : `Saved ${json.data.savedCount} draft marks entries.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Marks save failed");
    } finally {
      setBusy(false);
    }
  }

  const filtered = rows.filter(
    (r) =>
      r.studentName.toLowerCase().includes(search.toLowerCase()) ||
      r.admissionNumber.toLowerCase().includes(search.toLowerCase()) ||
      (r.examRollNumber ?? "").toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <Card className="border-border">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            Spreadsheet Marks Entry (Max {maxMarks})
            <Badge variant={statusBadgeVariant(submissionStatus)}>{submissionStatus}</Badge>
          </CardTitle>
          <p className="text-xs text-muted-foreground">Supports keyboard Tab/Enter navigation and multi-row clipboard paste. Missing input stays null (never auto-converted to 0).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input className="w-56" placeholder="Search roll no / name..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button type="button" variant="outline" size="sm" disabled={busy || isLocked || rows.length === 0} onClick={() => saveMarks(false)}>
            Save Draft
          </Button>
          <Button type="button" variant="primary" size="sm" disabled={busy || isLocked || rows.length === 0} onClick={() => saveMarks(true)}>
            <Send className="mr-1 h-3.5 w-3.5" /> Submit for Review
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLocked && (
          <InlineAlert variant="info" title="Marks Submission Locked">
            Locked or approved marks cannot be edited directly. Submit a Marks Correction Request if an adjustment is required.
          </InlineAlert>
        )}
        {error && <InlineAlert variant="destructive" title="Validation Error">{error}</InlineAlert>}
        {msg && <InlineAlert variant="success" title="Saved">{msg}</InlineAlert>}

        {filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No eligible student roster loaded for this examination component.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Roll / Adm No</th>
                  <th className="py-2 pr-3">Student Name</th>
                  <th className="py-2 pr-3">Class</th>
                  <th className="py-2 pr-3">Attendance</th>
                  <th className="py-2 pr-3">Obtained (/{maxMarks})</th>
                  <th className="py-2">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((row, idx) => (
                  <tr key={row.studentId}>
                    <td className="py-2 pr-3 font-mono">{row.examRollNumber ?? row.admissionNumber}</td>
                    <td className="py-2 pr-3 font-medium text-foreground">{row.studentName}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{row.className}</td>
                    <td className="py-2 pr-3">
                      <select
                        className="h-8 rounded border border-input bg-background px-1.5 text-xs"
                        disabled={row.isLocked || isLocked}
                        value={row.attendanceStatus}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRows((prev) => prev.map((r) => (r.studentId === row.studentId ? { ...r, attendanceStatus: val } : r)));
                        }}
                      >
                        {["PRESENT", "ABSENT", "EXEMPTED", "DEFERRED", "NOT_MARKED"].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 pr-3">
                      <Input
                        type="number"
                        step="0.25"
                        max={maxMarks}
                        disabled={row.isLocked || isLocked || row.attendanceStatus === "EXEMPTED" || row.attendanceStatus === "DEFERRED"}
                        value={row.obtainedMarks ?? ""}
                        onPaste={(e) => handlePasteMarks(idx, e)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setRows((prev) =>
                            prev.map((r) =>
                              r.studentId === row.studentId
                                ? { ...r, obtainedMarks: raw === "" ? null : Number(raw) }
                                : r,
                            ),
                          );
                        }}
                        className="h-8 w-24 font-mono tabular-nums"
                        placeholder="—"
                      />
                    </td>
                    <td className="py-2">
                      <Input
                        disabled={row.isLocked || isLocked}
                        value={row.remarks ?? ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRows((prev) => prev.map((r) => (r.studentId === row.studentId ? { ...r, remarks: v } : r)));
                        }}
                        className="h-8"
                        placeholder="Optional remark"
                      />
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

export function MarksImportWizard({ examinationId }: { examinationId?: string }) {
  const [csvText, setCsvText] = useState("admission_number,subject_code,component_code,obtained_marks,assessment_status,remarks\n");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function processImport(confirmImport: boolean) {
    if (!examinationId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examinationId}/marks/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: "marks-import.csv", csvText, confirmImport }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "CSV import error");
      const b = json.data.batch;
      setMsg(`Batch ${b.status}: ${b.validRows} valid row(s), ${b.invalidRows} invalid row(s), ${b.importedRows} imported.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed CSV import");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Upload className="h-4 w-4 text-primary" /> Bulk CSV Marks Import (Leading-Zero &amp; Lock Safe)
        </CardTitle>
        {examinationId && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => processImport(false)}>Validate Preview</Button>
            <Button type="button" variant="primary" size="sm" disabled={busy} onClick={() => processImport(true)}>Commit Valid Rows</Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <textarea
          className="min-h-28 w-full rounded-md border border-input bg-background p-2 font-mono text-xs"
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
        />
        {msg && <InlineAlert variant="info" title="Import Status">{msg}</InlineAlert>}
      </CardContent>
    </Card>
  );
}

export function MarksSubmissionProgress({
  submissions,
  examinationId,
}: {
  submissions: Array<{
    id: string;
    status: string;
    examination: { name: string };
    academicClass: { name: string };
    subject: { code: string; name: string };
    component: { code: string; name: string; maxMarks: string | number };
  }>;
  examinationId?: string;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function transition(submissionId: string, targetStatus: string) {
    if (!examinationId) return;
    setBusyId(submissionId);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examinationId}/marks/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId, targetStatus }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Transition failed");
      setMsg(`Submission transitioned to ${json.data.submission.status}.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed transition");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Lock className="h-4 w-4 text-primary" /> Marks Submission Review &amp; Locking Queue
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {msg && <InlineAlert variant="info" title="Review Status">{msg}</InlineAlert>}
        {submissions.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No marks submissions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Class &amp; Subject</th>
                  <th className="py-2 pr-3">Component</th>
                  <th className="py-2 pr-3">State</th>
                  <th className="py-2 text-right">Controller Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {submissions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 font-medium">{s.academicClass.name} • {s.subject.code} {s.subject.name}</td>
                    <td className="py-2">{s.component.name} (/{Number(s.component.maxMarks)})</td>
                    <td className="py-2"><Badge variant={statusBadgeVariant(s.status)}>{s.status}</Badge></td>
                    <td className="py-2 text-right space-x-1">
                      {s.status === "SUBMITTED" && (
                        <>
                          <Button type="button" variant="outline" size="sm" disabled={busyId === s.id} onClick={() => transition(s.id, "CHANGES_REQUESTED")}>Request Changes</Button>
                          <Button type="button" variant="primary" size="sm" disabled={busyId === s.id} onClick={() => transition(s.id, "APPROVED")}>Approve &amp; Lock</Button>
                        </>
                      )}
                      {s.status === "APPROVED" && (
                        <Button type="button" variant="outline" size="sm" disabled={busyId === s.id} onClick={() => transition(s.id, "LOCKED")}>Enforce Lock</Button>
                      )}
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

export function ResultCalculationWizard({ examinationId }: { examinationId?: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function calculate() {
    if (!examinationId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examinationId}/results/calculate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowUnapprovedSubmissions: false }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Calculation failed");
      setMsg(`Result Version v${json.data.version.versionNumber} calculated (${json.data.run.processedCount} students, ${json.data.run.exceptionCount} exceptions). Draft results remain private until approved and published.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to calculate results");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Award className="h-4 w-4 text-primary" /> Deterministic Result Calculation Engine
        </CardTitle>
        {examinationId && (
          <Button type="button" variant="primary" size="sm" disabled={busy} onClick={calculate}>
            {busy ? "Calculating..." : "Calculate Result Version"}
          </Button>
        )}
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">
        {msg ? (
          <InlineAlert variant="success" title="Calculation Run Complete">{msg}</InlineAlert>
        ) : (
          "Uses scaled integer hundredths arithmetic, weighted term normalization, compulsory-subject passing enforcement, and explicit INCOMPLETE status for missing compulsory assessments."
        )}
      </CardContent>
    </Card>
  );
}

export function SubjectResultTable({
  results,
}: {
  results: Array<{
    id: string;
    obtainedMarksTotal: string | number;
    maxMarksTotal: string | number;
    percentage: string | number;
    overallGrade: string | null;
    gpa: string | number | null;
    rankInClass: number | null;
    status: string;
    isPublished: boolean;
    student: { admissionNumber: string; preferredDisplayName: string };
    examination: { name: string };
  }>;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Student Examination Results Ledger</CardTitle>
      </CardHeader>
      <CardContent>
        {results.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No student examination results available yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Examination</th>
                  <th className="py-2 pr-3">Marks</th>
                  <th className="py-2 pr-3">Percentage</th>
                  <th className="py-2 pr-3">Grade / GPA</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Release</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {results.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 font-medium">{r.student.preferredDisplayName} <span className="font-mono text-muted-foreground">({r.student.admissionNumber})</span></td>
                    <td className="py-2">{r.examination.name}</td>
                    <td className="py-2 font-mono tabular-nums">{Number(r.obtainedMarksTotal)} / {Number(r.maxMarksTotal)}</td>
                    <td className="py-2 font-mono tabular-nums">{formatPercent(r.percentage)}</td>
                    <td className="py-2">{r.overallGrade ?? "—"} {r.gpa ? `• GPA ${Number(r.gpa).toFixed(2)}` : ""}</td>
                    <td className="py-2"><Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge></td>
                    <td className="py-2 text-right">
                      <Badge variant={r.isPublished ? "default" : "outline"}>{r.isPublished ? "PUBLISHED" : "DRAFT"}</Badge>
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

export function ResultApprovalPanel({
  versions,
}: {
  versions: Array<{
    id: string;
    versionNumber: number;
    status: string;
    isPublished: boolean;
    examination: { id: string; name: string };
    _count: { studentResults: number };
  }>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function approve(examId: string, resultVersionId: string) {
    setBusyId(resultVersionId);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examId}/results/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resultVersionId, stepRole: "PRINCIPAL", decision: "APPROVED" }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Approval failed");
      setMsg("Result version approved and ready for authorized publication.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to approve");
    } finally {
      setBusyId(null);
    }
  }

  async function publishNow(examId: string, resultVersionId: string) {
    setBusyId(resultVersionId);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examId}/results/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resultVersionId }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Publication failed");
      setMsg("Official results published and guardians/students notified securely.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to publish");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4 text-primary" /> Executive Result Approval &amp; Immutable Publication
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {msg && <InlineAlert variant="info" title="Workflow Update">{msg}</InlineAlert>}
        {versions.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No result versions computed yet.</p>
        ) : (
          <div className="space-y-2">
            {versions.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs">
                <div>
                  <span className="font-semibold text-foreground">{v.examination.name} — Result v{v.versionNumber}</span>
                  <div className="text-muted-foreground">{v._count.studentResults} computed student records</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={statusBadgeVariant(v.status)}>{v.status}</Badge>
                  {v.status === "CALCULATED" && (
                    <Button type="button" variant="outline" size="sm" disabled={busyId === v.id} onClick={() => approve(v.examination.id, v.id)}>
                      Approve Result
                    </Button>
                  )}
                  {v.status === "APPROVED" && !v.isPublished && (
                    <Button type="button" variant="primary" size="sm" disabled={busyId === v.id} onClick={() => publishNow(v.examination.id, v.id)}>
                      Publish Now
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ReportCardTemplatePicker({
  selectedKey,
  onSelect,
}: {
  selectedKey: ReportCardTemplateKey;
  onSelect: (key: ReportCardTemplateKey) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {CLIENT_REPORT_CARD_PRESETS.map((preset) => {
        const active = selectedKey === preset.templateKey;
        return (
          <button
            key={preset.templateKey}
            type="button"
            onClick={() => onSelect(preset.templateKey)}
            className={`rounded-lg border p-3 text-left transition-colors ${
              active ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:bg-muted/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: preset.themeColorHex }} />
              <Badge variant="outline">{preset.orientation}</Badge>
            </div>
            <div className="mt-2 text-xs font-semibold text-foreground">{preset.name}</div>
            <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{preset.description}</p>
          </button>
        );
      })}
    </div>
  );
}

export function ReportCardBuilder({
  examinationId,
  reportCards,
}: {
  examinationId?: string;
  reportCards: Array<{
    id: string;
    reportCardNumber: string;
    revisionNumber: number;
    isSuperseded: boolean;
    student: { admissionNumber: string; preferredDisplayName: string };
    template: { name: string };
    examination: { name: string };
  }>;
}) {
  const [selectedKey, setSelectedKey] = useState<ReportCardTemplateKey>("MODERN_ACADEMIC");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const activePreset = CLIENT_REPORT_CARD_PRESETS.find((p) => p.templateKey === selectedKey) ?? CLIENT_REPORT_CARD_PRESETS[0]!;

  async function issueAll() {
    if (!examinationId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/school/examinations/${examinationId}/report-cards/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateKey: selectedKey }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Generation failed");
      setMsg(`Generated ${json.data.generatedCount} immutable report card PDF(s) using "${activePreset.name}".`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to generate report cards");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="border-border">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Report Card Template Library (10 Unified Designs)</CardTitle>
            <p className="text-xs text-muted-foreground">Select a validated layout for PDF rendering without touching underlying marks or calculations.</p>
          </div>
          {examinationId && (
            <Button type="button" variant="primary" size="sm" disabled={busy} onClick={issueAll}>
              {busy ? "Rendering PDFs..." : `Issue Report Cards (${activePreset.name})`}
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {msg && <InlineAlert variant="success" title="Report Cards Issued">{msg}</InlineAlert>}
          <ReportCardTemplatePicker selectedKey={selectedKey} onSelect={setSelectedKey} />
          <div className="rounded-lg border border-dashed border-border p-4 text-xs">
            <div className="font-semibold text-foreground">Live Print Preview Schema — {activePreset.name}</div>
            <div className="mt-1 text-muted-foreground">Columns: {activePreset.columns.join(" • ")} | Page: A4 {activePreset.orientation}</div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base">Issued Report Cards</CardTitle>
        </CardHeader>
        <CardContent>
          {reportCards.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No report cards generated yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3">Report Card No</th>
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Examination</th>
                    <th className="py-2 pr-3">Template</th>
                    <th className="py-2 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {reportCards.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 font-mono font-semibold">{c.reportCardNumber} (r{c.revisionNumber})</td>
                      <td className="py-2">{c.student.preferredDisplayName} ({c.student.admissionNumber})</td>
                      <td className="py-2">{c.examination.name}</td>
                      <td className="py-2">{c.template.name}</td>
                      <td className="py-2 text-right">
                        <a href={`/api/v1/school/examinations/report-cards/${c.id}/pdf`} target="_blank" rel="noreferrer">
                          <Button type="button" variant="outline" size="sm">
                            <Download className="mr-1 h-3.5 w-3.5" /> PDF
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
    </div>
  );
}

export function PromotionRecommendationTable({
  promotions,
}: {
  promotions: Array<{
    id: string;
    status: string;
    targetClassName: string | null;
    rationale: string | null;
    student: { admissionNumber: string; preferredDisplayName: string };
    enrollment: { className: string; sectionName: string | null };
  }>;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CheckCircle2 className="h-4 w-4 text-primary" /> Academic Progression &amp; Promotion Recommendations (Human Authorization Required)
        </CardTitle>
      </CardHeader>
      <CardContent>
        {promotions.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No promotion recommendations generated yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Current Class</th>
                  <th className="py-2 pr-3">Recommendation Status</th>
                  <th className="py-2 pr-3">Target Class</th>
                  <th className="py-2">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {promotions.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 font-medium">{p.student.preferredDisplayName} <span className="font-mono text-muted-foreground">({p.student.admissionNumber})</span></td>
                    <td className="py-2">{p.enrollment.className}{p.enrollment.sectionName ? `-${p.enrollment.sectionName}` : ""}</td>
                    <td className="py-2"><Badge variant={statusBadgeVariant(p.status)}>{p.status.replace(/_/g, " ")}</Badge></td>
                    <td className="py-2">{p.targetClassName ?? "Pending Confirmation"}</td>
                    <td className="py-2 text-muted-foreground">{p.rationale ?? "—"}</td>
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

export function ExaminationAnalyticsPanel({
  analytics,
  examinationId,
}: {
  analytics: {
    totalStudents: number;
    evaluatedDenominator: number;
    passCount: number;
    passPercentage: number;
    incompleteCount: number;
    gradeDistribution: Array<{ grade: string; count: number }>;
    subjectAverages: Array<{ subjectCode: string; subjectName: string; evaluatedCount: number; averagePercentage: number; passCount: number; failCount: number; missingCount: number }>;
  };
  examinationId?: string;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="border-border p-4"><p className="text-xs text-muted-foreground">Evaluated Results</p><p className="mt-1 text-xl font-bold tabular-nums">{analytics.evaluatedDenominator}</p></Card>
        <Card className="border-border p-4"><p className="text-xs text-muted-foreground">Passed Candidates</p><p className="mt-1 text-xl font-bold tabular-nums">{analytics.passCount}</p></Card>
        <Card className="border-border p-4"><p className="text-xs text-muted-foreground">Overall Pass Rate</p><p className="mt-1 text-xl font-bold tabular-nums">{formatPercent(analytics.passPercentage)}</p></Card>
        <Card className="border-border p-4"><p className="text-xs text-muted-foreground">Incomplete / Withheld</p><p className="mt-1 text-xl font-bold tabular-nums">{analytics.incompleteCount}</p></Card>
      </div>

      <Card className="border-border p-4">
        <CardHeader className="flex flex-row items-center justify-between px-0 pt-0">
          <CardTitle className="text-base">Subject Average Performance (%)</CardTitle>
          {examinationId && (
            <a href={`/api/v1/school/examinations/reports?examinationId=${examinationId}&format=csv`}>
              <Button type="button" variant="outline" size="sm">
                <FileSpreadsheet className="mr-1 h-4 w-4" /> Export Tabulation CSV
              </Button>
            </a>
          )}
        </CardHeader>
        <BarChartWidget
          label="Subject average percentages"
          data={analytics.subjectAverages.map((s) => ({ subject: s.subjectCode, averagePct: s.averagePercentage }))}
          xKey="subject"
          series={[{ key: "averagePct", label: "Average %", color: "#4f46e5" }]}
        />
      </Card>
    </div>
  );
}
