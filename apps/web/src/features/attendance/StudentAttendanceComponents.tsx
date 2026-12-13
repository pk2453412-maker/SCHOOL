"use client";

import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  EmptyState,
  InlineAlert,
  Input,
  NativeSelect,
} from "@arclivo/ui";
import type { StudentAttendanceStatus } from "@arclivo/attendance/types";
import { AttendanceStatus } from "./AttendanceStatus";

export interface StudentRegisterRow {
  studentId: string;
  studentEnrollmentId: string;
  admissionNumber: string;
  studentName: string;
  rollNumber: string | null;
  status: StudentAttendanceStatus;
  isLate: boolean;
  lateMinutes: number;
  remarks: string | null;
  hasApprovedLeave: boolean;
}

export function BulkAttendanceToolbar({
  selectedCount,
  unmarkedCount,
  isLocked,
  onBulkApply,
}: {
  selectedCount: number;
  unmarkedCount: number;
  isLocked: boolean;
  onBulkApply: (status: StudentAttendanceStatus, applyToAllEligible: boolean) => void;
}) {
  const [confirmMode, setConfirmMode] = useState<{ status: StudentAttendanceStatus; all: boolean } | null>(null);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge variant="outline">{selectedCount} selected</Badge>
        <Badge variant={unmarkedCount > 0 ? "secondary" : "outline"}>{unmarkedCount} unmarked</Badge>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isLocked}
          onClick={() => setConfirmMode({ status: "PRESENT", all: true })}
        >
          Mark All Eligible Present
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isLocked || selectedCount === 0}
          onClick={() => setConfirmMode({ status: "ABSENT", all: false })}
        >
          Mark Selected Absent
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isLocked || selectedCount === 0}
          onClick={() => setConfirmMode({ status: "LATE", all: false })}
        >
          Mark Selected Late
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isLocked || selectedCount === 0}
          onClick={() => setConfirmMode({ status: "APPROVED_LEAVE", all: false })}
        >
          Mark Selected On Leave
        </Button>
      </div>
      {confirmMode && (
        <div className="flex w-full items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs dark:border-amber-800 dark:bg-amber-950/40">
          <span>
            Confirm applying <strong>{confirmMode.status}</strong> to{" "}
            {confirmMode.all ? "all eligible students in this register" : `${selectedCount} selected student(s)`}?
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onBulkApply(confirmMode.status, confirmMode.all);
                setConfirmMode(null);
              }}
            >
              Confirm Batch Change
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmMode(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AttendanceMarkingTable({
  rows,
  isLocked,
  onSaveDraft,
  onSubmitFinal,
}: {
  rows: StudentRegisterRow[];
  isLocked: boolean;
  onSaveDraft?: (updatedRows: StudentRegisterRow[]) => Promise<void>;
  onSubmitFinal?: (updatedRows: StudentRegisterRow[]) => Promise<void>;
}) {
  const [localRows, setLocalRows] = useState<StudentRegisterRow[]>(rows);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return localRows;
    return localRows.filter(
      (r) =>
        r.studentName.toLowerCase().includes(q) ||
        r.admissionNumber.toLowerCase().includes(q) ||
        (r.rollNumber ?? "").toLowerCase().includes(q),
    );
  }, [localRows, search]);

  const unmarkedCount = localRows.filter((r) => r.status === "NOT_MARKED").length;

  const updateRowStatus = (studentId: string, status: StudentAttendanceStatus) => {
    setLocalRows((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, status } : r)));
  };

  const applyBulk = (status: StudentAttendanceStatus, allEligible: boolean) => {
    setLocalRows((prev) =>
      prev.map((r) => {
        if (!allEligible && !selectedIds.has(r.studentId)) return r;
        if (allEligible && r.hasApprovedLeave) return r; // preserve approved leaves unless explicit
        return { ...r, status };
      }),
    );
  };

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No eligible enrolled students"
        description="No students have active enrollment covering this selected historical date."
      />
    );
  }

  return (
    <div className="space-y-3">
      <BulkAttendanceToolbar
        selectedCount={selectedIds.size}
        unmarkedCount={unmarkedCount}
        isLocked={isLocked}
        onBulkApply={applyBulk}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Input
          aria-label="Filter student register"
          placeholder="Search by student name, admission #, or roll #..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLocked || saving}
            onClick={async () => {
              if (!onSaveDraft) return;
              setSaving(true);
              try {
                await onSaveDraft(localRows);
              } finally {
                setSaving(false);
              }
            }}
          >
            Save Draft
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isLocked || saving}
            onClick={async () => {
              if (!onSubmitFinal) return;
              setSaving(true);
              try {
                await onSubmitFinal(localRows);
              } finally {
                setSaving(false);
              }
            }}
          >
            Review & Submit Register
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-muted/40 text-muted-foreground">
            <tr>
              <th className="p-2.5">Select</th>
              <th className="p-2.5">Roll #</th>
              <th className="p-2.5">Admission #</th>
              <th className="p-2.5">Student Name</th>
              <th className="p-2.5">Status Badge</th>
              <th className="p-2.5">Mark Attendance</th>
              <th className="p-2.5">Remarks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((row) => (
              <tr key={row.studentId} className="hover:bg-muted/20">
                <td className="p-2.5">
                  <Checkbox
                    aria-label={`Select ${row.studentName}`}
                    checked={selectedIds.has(row.studentId)}
                    onCheckedChange={(checked) => {
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        if (checked) next.add(row.studentId);
                        else next.delete(row.studentId);
                        return next;
                      });
                    }}
                  />
                </td>
                <td className="p-2.5 font-mono">{row.rollNumber ?? "-"}</td>
                <td className="p-2.5 font-mono">{row.admissionNumber}</td>
                <td className="p-2.5 font-medium text-foreground">{row.studentName}</td>
                <td className="p-2.5">
                  <AttendanceStatus status={row.status} />
                </td>
                <td className="p-2.5">
                  <NativeSelect
                    aria-label={`Attendance status for ${row.studentName}`}
                    value={row.status}
                    disabled={isLocked}
                    onChange={(e) => updateRowStatus(row.studentId, e.target.value as StudentAttendanceStatus)}
                  >
                    <option value="NOT_MARKED">Not Marked</option>
                    <option value="PRESENT">Present</option>
                    <option value="ABSENT">Absent</option>
                    <option value="LATE">Late</option>
                    <option value="HALF_DAY">Half Day</option>
                    <option value="APPROVED_LEAVE">Approved Leave</option>
                    <option value="EXCUSED_ABSENCE">Excused Absence</option>
                    <option value="NOT_REQUIRED">Not Required</option>
                  </NativeSelect>
                </td>
                <td className="p-2.5">
                  <Input
                    aria-label={`Remarks for ${row.studentName}`}
                    value={row.remarks ?? ""}
                    disabled={isLocked}
                    placeholder="Optional note..."
                    onChange={(e) => {
                      const val = e.target.value;
                      setLocalRows((prev) =>
                        prev.map((r) => (r.studentId === row.studentId ? { ...r, remarks: val } : r)),
                      );
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AttendanceSubmissionPanel({
  sessionId,
  submissionState,
  totalEligible,
  markedCount,
  onTransition,
}: {
  sessionId: string | null;
  submissionState: string;
  totalEligible: number;
  markedCount: number;
  onTransition?: (action: "SUBMIT" | "FINALIZE" | "REOPEN", reason?: string) => Promise<void>;
}) {
  const unmarked = Math.max(0, totalEligible - markedCount);
  const [reason, setReason] = useState("");

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">Attendance Submission & Finalization State</CardTitle>
        <AttendanceStatus status={submissionState} />
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <p className="text-muted-foreground">
          Marked {markedCount} of {totalEligible} eligible student(s).{" "}
          {unmarked > 0 ? `${unmarked} unmarked record(s) remain provisional and are NOT treated as absent.` : "Register completeness is 100%."}
        </p>
        {sessionId && onTransition && (
          <div className="flex flex-wrap items-center gap-2">
            {submissionState === "DRAFT" && (
              <Button type="button" size="sm" onClick={() => onTransition("SUBMIT")}>
                Submit Register
              </Button>
            )}
            {submissionState === "SUBMITTED" && (
              <Button type="button" size="sm" onClick={() => onTransition("FINALIZE")}>
                Finalize & Lock Register
              </Button>
            )}
            {(submissionState === "FINALIZED" || submissionState === "LOCKED") && (
              <div className="flex items-center gap-2">
                <Input
                  placeholder="Reopen audit reason..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="max-w-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={reason.trim().length < 5}
                  onClick={() => onTransition("REOPEN", reason)}
                >
                  Reopen With Audit
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PeriodAttendanceGrid({
  periods,
  onSelectPeriod,
}: {
  periods: Array<{
    timetableEntryId: string;
    periodLabel: string;
    subjectName: string;
    teachingGroupName?: string | null;
    teacherName: string;
    markedCount: number;
    totalEligible: number;
    submissionState: string;
  }>;
  onSelectPeriod?: (timetableEntryId: string) => void;
}) {
  if (periods.length === 0) {
    return (
      <EmptyState
        title="No published periods scheduled"
        description="Publish an academic timetable in Phase 19 Academics to track period-wise attendance."
      />
    );
  }
  return (
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {periods.map((p) => (
        <Card key={p.timetableEntryId}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-sm font-medium">{p.subjectName}</CardTitle>
              <AttendanceStatus status={p.submissionState} />
            </div>
            <p className="text-xs text-muted-foreground">
              {p.periodLabel} · {p.teacherName}
            </p>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2 text-xs">
            <div>
              {p.teachingGroupName ? <Badge variant="outline">{p.teachingGroupName}</Badge> : null}
              <p className="mt-1 text-muted-foreground">
                {p.markedCount} / {p.totalEligible} marked
              </p>
            </div>
            {onSelectPeriod && (
              <Button type="button" size="sm" variant="outline" onClick={() => onSelectPeriod(p.timetableEntryId)}>
                Mark Period
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function StudentAttendanceCalendar({
  studentName,
  yearMonth,
  percentage,
  entries,
}: {
  studentName: string;
  yearMonth: string;
  percentage: {
    status: "AVAILABLE" | "UNAVAILABLE";
    percentage?: number;
    completenessPercent?: number;
    unmarkedDays: number;
    isProvisional?: boolean;
    reason?: string;
  };
  entries: Array<{ attendanceDate: string; status: string; remarks?: string | null }>;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-sm font-medium">{studentName} — {yearMonth}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {percentage.status === "AVAILABLE"
              ? `Attendance: ${percentage.percentage}% (${percentage.completenessPercent}% completeness${percentage.isProvisional ? `, ${percentage.unmarkedDays} unmarked` : ""})`
              : percentage.reason ?? "Attendance percentage unavailable"}
          </p>
        </div>
        {percentage.isProvisional && <Badge variant="secondary">Provisional</Badge>}
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <InlineAlert variant="info" title="No Days Recorded" message="No daily attendance entries exist for this month yet." />
        ) : (
          <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-5">
            {entries.map((entry) => (
              <div key={entry.attendanceDate} className="rounded-md border border-border p-2 text-xs">
                <p className="font-mono font-medium text-foreground">{entry.attendanceDate}</p>
                <div className="mt-1">
                  <AttendanceStatus status={entry.status} />
                </div>
                {entry.remarks ? <p className="mt-1 truncate text-[11px] text-muted-foreground">{entry.remarks}</p> : null}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
