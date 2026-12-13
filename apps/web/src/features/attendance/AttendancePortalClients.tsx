"use client";

import { useState } from "react";
import { InlineAlert, Button } from "@arclivo/ui";
import {
  AttendanceMarkingTable,
  AttendanceSubmissionPanel,
  type StudentRegisterRow,
} from "./StudentAttendanceComponents";
import {
  AttendanceDeviceManager,
  EmployeeAttendanceRegister,
  EmployeeCheckInCard,
  QRAttendanceSession,
  ShiftEditor,
} from "./EmployeeAttendanceComponents";
import {
  LeaveApplicationForm,
  LeaveApprovalInbox,
  LeavePolicyEditor,
  LeaveTypeEditor,
} from "./LeaveManagementComponents";
import {
  AttendanceFinalizationDialog,
  AttendanceImportWizard,
} from "./AttendanceWorkflowDialogs";

export function StudentDailyMarkClient({
  branchId,
  academicSessionId,
  academicClassId,
  sectionId,
  attendanceDate,
  initialSessionId,
  initialState,
  initialRows,
}: {
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  sectionId?: string | null;
  attendanceDate: string;
  initialSessionId: string | null;
  initialState: string;
  initialRows: StudentRegisterRow[];
}) {
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [state, setState] = useState(initialState);
  const [message, setMessage] = useState<string | null>(null);
  const isLocked = state === "FINALIZED" || state === "LOCKED";

  const saveBatch = async (rows: StudentRegisterRow[], submitImmediately: boolean) => {
    setMessage(null);
    const res = await fetch("/api/v1/school/attendance/students/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchId,
        academicSessionId,
        academicClassId,
        sectionId: sectionId ?? null,
        attendanceDate,
        submitImmediately,
        records: rows.map((r) => ({
          studentId: r.studentId,
          studentEnrollmentId: r.studentEnrollmentId,
          status: r.status,
          lateMinutes: r.lateMinutes,
          remarks: r.remarks ?? undefined,
        })),
      }),
    });
    const json = (await res.json()) as { data?: { session: { id: string; submissionState: string } }; error?: { message: string } };
    if (!res.ok || !json.data) {
      setMessage(json.error?.message ?? "Failed to save attendance.");
      return;
    }
    setSessionId(json.data.session.id);
    setState(json.data.session.submissionState);
    setMessage(submitImmediately ? "Attendance submitted successfully." : "Draft saved.");
  };

  const transition = async (action: "SUBMIT" | "FINALIZE" | "REOPEN", reason?: string) => {
    if (!sessionId) return;
    const res = await fetch("/api/v1/school/attendance/students/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, action, reason }),
    });
    const json = (await res.json()) as { data?: { session: { submissionState: string } }; error?: { message: string } };
    if (!res.ok || !json.data) {
      setMessage(json.error?.message ?? "Failed to transition session.");
      return;
    }
    setState(json.data.session.submissionState);
    setMessage(`Session transitioned to ${json.data.session.submissionState}.`);
  };

  return (
    <div className="space-y-4">
      {message && <InlineAlert variant="info" message={message} />}
      <AttendanceSubmissionPanel
        sessionId={sessionId}
        submissionState={state}
        totalEligible={initialRows.length}
        markedCount={initialRows.filter((r) => r.status !== "NOT_MARKED").length}
        onTransition={transition}
      />
      <AttendanceMarkingTable
        rows={initialRows}
        isLocked={isLocked}
        onSaveDraft={(rows) => saveBatch(rows, false)}
        onSubmitFinal={(rows) => saveBatch(rows, true)}
      />
    </div>
  );
}

export function EmployeeAttendanceWorkspaceClient({
  branchId,
  yearMonth,
  rows,
  shifts,
  devices,
}: {
  branchId: string;
  yearMonth: string;
  rows: Parameters<typeof EmployeeAttendanceRegister>[0]["rows"];
  shifts: Parameters<typeof ShiftEditor>[0]["shifts"];
  devices: Parameters<typeof AttendanceDeviceManager>[0]["devices"];
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const [qrSession, setQrSession] = useState<Parameters<typeof QRAttendanceSession>[0]["activeSession"]>(null);
  const [finOpen, setFinOpen] = useState(false);

  const firstEmp = rows[0];

  return (
    <div className="space-y-4">
      {notice && <InlineAlert variant="info" message={notice} />}
      <div className="flex flex-wrap justify-between gap-2">
        <div className="text-xs text-muted-foreground">Showing {rows.length} staff member(s) in current branch scope.</div>
        {branchId && (
          <Button type="button" size="sm" variant="outline" onClick={() => setFinOpen(true)}>
            Finalize Month ({yearMonth})
          </Button>
        )}
      </div>

      {firstEmp && branchId && (
        <EmployeeCheckInCard
          employeeName={firstEmp.displayName}
          currentStatus={firstEmp.status}
          firstCheckInAt={firstEmp.firstCheckInAt}
          lastCheckOutAt={firstEmp.lastCheckOutAt}
          isIncompleteCheckout={firstEmp.isIncompleteCheckout}
          onPunch={async (eventType) => {
            const res = await fetch("/api/v1/school/attendance/employees/punch", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                branchId,
                employeeId: firstEmp.employeeId,
                attendanceDate: new Date().toISOString().slice(0, 10),
                eventType,
                source: "MANUAL_HR",
                sourceEventId: `portal-${firstEmp.employeeId}-${Date.now()}`,
              }),
            });
            const json = (await res.json()) as { error?: { message: string } };
            setNotice(res.ok ? `${eventType} punch recorded.` : json.error?.message ?? "Punch error");
          }}
        />
      )}

      <EmployeeAttendanceRegister rows={rows} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ShiftEditor
          shifts={shifts}
          onCreateShift={async (payload) => {
            const res = await fetch("/api/v1/school/attendance/shifts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...payload, branchId }),
            });
            setNotice(res.ok ? "Work shift created." : "Unable to create shift.");
          }}
        />
        <QRAttendanceSession
          activeSession={qrSession}
          onCreateSession={async (targetKind) => {
            const res = await fetch("/api/v1/school/attendance/qr/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ branchId, targetKind, ttlSeconds: 300 }),
            });
            const json = (await res.json()) as { data?: { session: NonNullable<typeof qrSession> } };
            if (res.ok && json.data) {
              setQrSession(json.data.session);
              setNotice("Short-lived signed QR challenge issued.");
            }
          }}
        />
      </div>

      <AttendanceDeviceManager
        devices={devices}
        onRegisterSimulated={async (deviceCode, name) => {
          const res = await fetch("/api/v1/school/attendance/devices", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ branchId, deviceCode, name, isSimulated: true }),
          });
          setNotice(res.ok ? `Simulated dev adapter ${deviceCode} registered.` : "Unable to register device.");
        }}
        onRevoke={async (deviceId) => {
          const res = await fetch("/api/v1/school/attendance/devices", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "REVOKE", deviceId }),
          });
          setNotice(res.ok ? "Device key revoked." : "Failed to revoke device.");
        }}
      />

      <AttendanceFinalizationDialog
        open={finOpen}
        onOpenChange={setFinOpen}
        yearMonth={yearMonth}
        unresolvedExceptionsCount={rows.filter((r) => r.isIncompleteCheckout).length}
        onFinalize={async (allowWithExceptions) => {
          const res = await fetch("/api/v1/school/attendance/finalize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ branchId, yearMonth, allowWithExceptions }),
          });
          const json = (await res.json()) as { error?: { message: string } };
          setNotice(res.ok ? `Month ${yearMonth} finalized and payroll snapshot created.` : json.error?.message ?? "Finalization blocked");
        }}
      />
    </div>
  );
}

export function LeaveWorkspaceClient({
  branchId,
  defaultEmployeeId,
  leaveTypes,
  policies,
  applications,
}: {
  branchId: string;
  defaultEmployeeId?: string | null;
  leaveTypes: Array<{ id: string; code: string; name: string; isPaid: boolean; applicableAudience: string }>;
  policies: Array<{ id: string; name: string; annualEntitlementHundredths: number; accrualFrequency: string; approvalLevels: number }>;
  applications: Parameters<typeof LeaveApprovalInbox>[0]["applications"];
}) {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      {notice && <InlineAlert variant="info" message={notice} />}
      <LeaveApprovalInbox
        applications={applications}
        onDecide={async (id, action) => {
          const res = await fetch(`/api/v1/school/leave/applications/${id}/decide`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action }),
          });
          const json = (await res.json()) as { error?: { message: string } };
          setNotice(res.ok ? `Leave application ${action.toLowerCase()} completed.` : json.error?.message ?? "Decision blocked");
        }}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <LeaveTypeEditor
          leaveTypes={leaveTypes}
          onSeedDefaults={async () => {
            const res = await fetch("/api/v1/school/leave/types", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ mode: "SEED_DEFAULTS" }),
            });
            setNotice(res.ok ? "Default leave types initialized." : "Failed to initialize defaults.");
          }}
          onCreateType={async (payload) => {
            const res = await fetch("/api/v1/school/leave/types", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            setNotice(res.ok ? `Created leave type ${payload.code}.` : "Failed to create leave type.");
          }}
        />
        <LeavePolicyEditor
          leaveTypes={leaveTypes}
          policies={policies}
          onCreatePolicy={async (payload) => {
            const res = await fetch("/api/v1/school/leave/policies", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            setNotice(res.ok ? "Leave policy saved." : "Failed to save leave policy.");
          }}
        />
      </div>

      {branchId && defaultEmployeeId && (
        <LeaveApplicationForm
          leaveTypes={leaveTypes}
          onSubmit={async (payload) => {
            const res = await fetch("/api/v1/school/leave/applications", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                branchId,
                applicantKind: "EMPLOYEE",
                employeeId: defaultEmployeeId,
                ...payload,
              }),
            });
            const json = (await res.json()) as { error?: { message: string } };
            setNotice(res.ok ? "Leave application submitted and balance reserved." : json.error?.message ?? "Submission error");
          }}
        />
      )}
    </div>
  );
}

export function AttendanceImportClient({ branchId }: { branchId: string }) {
  const [notice, setNotice] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {notice && <InlineAlert variant="info" message={notice} />}
      <AttendanceImportWizard
        onUploadCsv={async (payload) => {
          const res = await fetch("/api/v1/school/attendance/import", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              scope: payload.scope,
              branchId,
              fileName: payload.fileName,
              format: "csv",
              base64Content: btoa(payload.content),
              dryRun: payload.dryRun,
            }),
          });
          const json = (await res.json()) as { data?: { batch: { validRows: number; invalidRows: number } }; error?: { message: string } };
          setNotice(
            res.ok && json.data
              ? `${payload.dryRun ? "Dry run validated" : "Imported"}: ${json.data.batch.validRows} valid, ${json.data.batch.invalidRows} invalid.`
              : json.error?.message ?? "Import failed.",
          );
        }}
      />
    </div>
  );
}
