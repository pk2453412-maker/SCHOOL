"use client";

import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
  Textarea,
} from "@arclivo/ui";

export function AttendanceCorrectionDialog({
  open,
  onOpenChange,
  targetRecordLabel,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  targetRecordLabel: string;
  onSubmit: (payload: { requestedStatus: string; reason: string }) => Promise<void>;
}) {
  const [requestedStatus, setRequestedStatus] = useState("PRESENT");
  const [reason, setReason] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request Attendance Correction</DialogTitle>
          <DialogDescription>
            Audited workflow preserving original raw punch timestamps for {targetRecordLabel}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-xs">
          <div>
            <Label>Requested Status</Label>
            <NativeSelect value={requestedStatus} onChange={(e) => setRequestedStatus(e.target.value)}>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="EXCUSED_ABSENCE">Excused Absence</option>
            </NativeSelect>
          </div>
          <div>
            <Label>Justification Reason</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain correction reason..." />
          </div>
          <Button
            type="button"
            size="sm"
            disabled={reason.trim().length < 4}
            onClick={async () => {
              await onSubmit({ requestedStatus, reason });
              onOpenChange(false);
            }}
          >
            Submit Correction Request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AttendanceFinalizationDialog({
  open,
  onOpenChange,
  yearMonth,
  unresolvedExceptionsCount,
  onFinalize,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  yearMonth: string;
  unresolvedExceptionsCount: number;
  onFinalize: (allowWithExceptions: boolean) => Promise<void>;
}) {
  const [allowWithExceptions, setAllowWithExceptions] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Finalize Attendance & Lock Month ({yearMonth})</DialogTitle>
          <DialogDescription>
            Locks attendance edits and writes an immutable Phase 21 payroll attendance snapshot (without processing salaries).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-xs">
          {unresolvedExceptionsCount > 0 && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-2.5 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {unresolvedExceptionsCount} incomplete check-out(s) or pending correction(s) detected.
              <label className="mt-2 flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={allowWithExceptions}
                  onChange={(e) => setAllowWithExceptions(e.currentTarget.checked)}
                />
                Confirm finalization with open exceptions logged in snapshot
              </label>
            </div>
          )}
          <Button
            type="button"
            size="sm"
            disabled={unresolvedExceptionsCount > 0 && !allowWithExceptions}
            onClick={async () => {
              await onFinalize(allowWithExceptions);
              onOpenChange(false);
            }}
          >
            Finalize Month & Snapshot For Payroll
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AttendanceImportWizard({
  onUploadCsv,
}: {
  onUploadCsv?: (payload: { scope: "STUDENT_DAILY" | "EMPLOYEE_DAILY"; fileName: string; content: string; dryRun: boolean }) => Promise<void>;
}) {
  const [scope, setScope] = useState<"STUDENT_DAILY" | "EMPLOYEE_DAILY">("STUDENT_DAILY");
  const [csvText, setCsvText] = useState("admission_number,attendance_date,attendance_status\nADM-2026-0001,2026-05-04,PRESENT");

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">CSV / Excel Attendance Import Wizard</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="flex items-center gap-2">
          <NativeSelect value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
            <option value="STUDENT_DAILY">Student Daily Attendance</option>
            <option value="EMPLOYEE_DAILY">Employee Daily Attendance</option>
          </NativeSelect>
          <Badge variant="outline">Spreadsheet Formula-Injection Protected</Badge>
        </div>
        <Textarea value={csvText} onChange={(e) => setCsvText(e.target.value)} rows={4} />
        {onUploadCsv && (
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onUploadCsv({ scope, fileName: "attendance-import.csv", content: csvText, dryRun: true })}
            >
              Validate Dry Run
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => onUploadCsv({ scope, fileName: "attendance-import.csv", content: csvText, dryRun: false })}
            >
              Import Valid Rows
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function AttendanceReportFilters({
  branchId,
  yearMonth,
  onBranchChange,
  onYearMonthChange,
}: {
  branchId: string;
  yearMonth: string;
  onBranchChange?: (val: string) => void;
  onYearMonthChange?: (val: string) => void;
}) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-end justify-between gap-3 py-3 text-xs">
        <div className="flex flex-wrap gap-3">
          <div>
            <Label>Report Month</Label>
            <Input
              type="month"
              value={yearMonth}
              onChange={(e) => onYearMonthChange?.(e.target.value)}
            />
          </div>
          {onBranchChange && (
            <div>
              <Label>Branch ID</Label>
              <Input value={branchId} onChange={(e) => onBranchChange(e.target.value)} />
            </div>
          )}
        </div>
        {branchId && (
          <div className="flex gap-2">
            <a
              href={`/api/v1/school/attendance/export?branchId=${encodeURIComponent(branchId)}&yearMonth=${encodeURIComponent(yearMonth)}&format=csv`}
              className="inline-flex items-center rounded-md border border-border px-3 py-1.5 font-medium hover:bg-muted"
            >
              Download Safe CSV
            </a>
            <a
              href={`/api/v1/school/attendance/export?branchId=${encodeURIComponent(branchId)}&yearMonth=${encodeURIComponent(yearMonth)}&format=pdf`}
              className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground hover:opacity-90"
            >
              Export PDF Register
            </a>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
