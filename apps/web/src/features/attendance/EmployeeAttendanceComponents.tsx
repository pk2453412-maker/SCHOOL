"use client";

import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
} from "@arclivo/ui";
import { QrCode, ShieldAlert } from "lucide-react";
import { AttendanceStatus } from "./AttendanceStatus";

export function EmployeeCheckInCard({
  employeeName,
  currentStatus,
  firstCheckInAt,
  lastCheckOutAt,
  isIncompleteCheckout,
  onPunch,
}: {
  employeeName: string;
  currentStatus: string;
  firstCheckInAt?: string | null;
  lastCheckOutAt?: string | null;
  isIncompleteCheckout?: boolean;
  onPunch?: (eventType: "CHECK_IN" | "CHECK_OUT" | "BREAK_START" | "BREAK_END") => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);

  const handle = async (type: "CHECK_IN" | "CHECK_OUT" | "BREAK_START" | "BREAK_END") => {
    if (!onPunch) return;
    setBusy(true);
    try {
      await onPunch(type);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-sm font-medium">{employeeName}</CardTitle>
          <p className="text-xs text-muted-foreground">Server-timestamped punch recording (idempotent)</p>
        </div>
        <AttendanceStatus status={currentStatus} />
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-3 rounded-md border border-border p-2.5">
          <div>
            <span className="text-muted-foreground">First Check-In</span>
            <p className="font-mono font-medium text-foreground">{firstCheckInAt ?? "--"}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Last Check-Out</span>
            <p className="font-mono font-medium text-foreground">{lastCheckOutAt ?? (isIncompleteCheckout ? "Missing (Flagged)" : "--")}</p>
          </div>
        </div>
        {onPunch && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={busy} onClick={() => handle("CHECK_IN")}>
              Check In
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => handle("BREAK_START")}>
              Break Start
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => handle("BREAK_END")}>
              Break End
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => handle("CHECK_OUT")}>
              Check Out
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function WorkingHoursSummary({
  scheduledMinutes,
  workedMinutes,
  breakMinutes,
  lateMinutes,
  earlyDepartureMinutes,
  approvedOvertimeMinutes,
}: {
  scheduledMinutes: number;
  workedMinutes: number;
  breakMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  approvedOvertimeMinutes: number;
}) {
  const fmt = (mins: number) => `${Math.floor(mins / 60)}h ${mins % 60}m`;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Working Hours & Shift Deviation Summary</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
        <div><span className="text-muted-foreground">Scheduled</span><p className="font-semibold">{fmt(scheduledMinutes)}</p></div>
        <div><span className="text-muted-foreground">Net Worked</span><p className="font-semibold">{fmt(workedMinutes)}</p></div>
        <div><span className="text-muted-foreground">Break Taken</span><p className="font-semibold">{fmt(breakMinutes)}</p></div>
        <div><span className="text-muted-foreground">Late Arrival</span><p className="font-semibold">{lateMinutes} min</p></div>
        <div><span className="text-muted-foreground">Early Departure</span><p className="font-semibold">{earlyDepartureMinutes} min</p></div>
        <div><span className="text-muted-foreground">Approved Overtime</span><p className="font-semibold">{fmt(approvedOvertimeMinutes)}</p></div>
      </CardContent>
    </Card>
  );
}

export function EmployeeAttendanceRegister({
  rows,
  onRequestCorrection,
}: {
  rows: Array<{
    employeeId: string;
    employeeCode: string;
    displayName: string;
    categoryKey: string;
    dailyRecordId: string | null;
    status: string;
    firstCheckInAt: string | null;
    lastCheckOutAt: string | null;
    workedMinutes: number;
    lateMinutes: number;
    isIncompleteCheckout: boolean;
    isLocked: boolean;
  }>;
  onRequestCorrection?: (dailyRecordId: string) => void;
}) {
  if (rows.length === 0) {
    return <EmptyState title="No employees in branch scope" description="Onboard staff in HR to record employee attendance." />;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-border bg-muted/40 text-muted-foreground">
          <tr>
            <th className="p-2.5">Emp Code</th>
            <th className="p-2.5">Name</th>
            <th className="p-2.5">Status</th>
            <th className="p-2.5">First In</th>
            <th className="p-2.5">Last Out</th>
            <th className="p-2.5">Worked</th>
            <th className="p-2.5">Late</th>
            <th className="p-2.5">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={r.employeeId} className="hover:bg-muted/20">
              <td className="p-2.5 font-mono">{r.employeeCode}</td>
              <td className="p-2.5 font-medium text-foreground">{r.displayName}</td>
              <td className="p-2.5"><AttendanceStatus status={r.status} /></td>
              <td className="p-2.5 font-mono">{r.firstCheckInAt ? r.firstCheckInAt.slice(11, 16) : "--"}</td>
              <td className="p-2.5 font-mono">
                {r.lastCheckOutAt ? r.lastCheckOutAt.slice(11, 16) : r.isIncompleteCheckout ? "OPEN" : "--"}
              </td>
              <td className="p-2.5">{r.workedMinutes}m</td>
              <td className="p-2.5">{r.lateMinutes}m</td>
              <td className="p-2.5">
                {r.dailyRecordId && !r.isLocked && onRequestCorrection ? (
                  <Button type="button" size="sm" variant="ghost" onClick={() => onRequestCorrection(r.dailyRecordId!)}>
                    Request Correction
                  </Button>
                ) : r.isLocked ? (
                  <Badge variant="outline" className="text-[10px]">Locked</Badge>
                ) : (
                  <span className="text-muted-foreground">--</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ShiftEditor({
  shifts,
  onCreateShift,
}: {
  shifts: Array<{ id: string; code: string; name: string; startTime: string; endTime: string; isOvernight: boolean }>;
  onCreateShift?: (payload: { code: string; name: string; startTime: string; endTime: string; isOvernight: boolean }) => Promise<void>;
}) {
  const [code, setCode] = useState("SEC-NIGHT");
  const [name, setName] = useState("Security Night Shift");
  const [startTime, setStartTime] = useState("20:00");
  const [endTime, setEndTime] = useState("08:00");
  const [isOvernight, setIsOvernight] = useState(true);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Employee Shift Schedules (Overnight-Capable)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <div className="flex flex-wrap gap-2">
          {shifts.map((s) => (
            <Badge key={s.id} variant="outline" className="px-2.5 py-1">
              {s.code} · {s.name} ({s.startTime}–{s.endTime}{s.isOvernight ? " +1d" : ""})
            </Badge>
          ))}
        </div>
        {onCreateShift && (
          <div className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-5">
            <div><Label>Code</Label><Input value={code} onChange={(e) => setCode(e.target.value)} /></div>
            <div><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label>Start</Label><Input value={startTime} onChange={(e) => setStartTime(e.target.value)} /></div>
            <div><Label>End</Label><Input value={endTime} onChange={(e) => setEndTime(e.target.value)} /></div>
            <div className="flex items-end">
              <Button
                type="button"
                size="sm"
                onClick={() => onCreateShift({ code, name, startTime, endTime, isOvernight })}
              >
                Add Shift
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function QRAttendanceSession({
  activeSession,
  onCreateSession,
}: {
  activeSession: { sessionId: string; targetKind: string; expiresAt: string; token: string } | null;
  onCreateSession?: (targetKind: "EMPLOYEE" | "STUDENT_DAILY" | "STUDENT_PERIOD") => Promise<void>;
}) {
  const [kind, setKind] = useState<"EMPLOYEE" | "STUDENT_DAILY" | "STUDENT_PERIOD">("EMPLOYEE");
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <QrCode className="size-4 text-primary" aria-hidden="true" />
          Signed Expiring QR Attendance Challenge
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {onCreateSession && (
          <div className="flex flex-wrap items-center gap-2">
            <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="EMPLOYEE">Employee Check-In</option>
              <option value="STUDENT_DAILY">Student Class Register</option>
              <option value="STUDENT_PERIOD">Student Period Attendance</option>
            </NativeSelect>
            <Button type="button" size="sm" onClick={() => onCreateSession(kind)}>
              Issue Short-Lived QR Token
            </Button>
          </div>
        )}
        {activeSession ? (
          <div className="rounded-md border border-border bg-muted/30 p-3">
            <p className="font-medium text-foreground">Session {activeSession.sessionId}</p>
            <p className="text-muted-foreground">Expires: {activeSession.expiresAt} · Signed HMAC-SHA256 challenge (zero credentials exposed)</p>
            <p className="mt-1 break-all font-mono text-[11px]">{activeSession.token}</p>
          </div>
        ) : (
          <p className="text-muted-foreground">Generate an expiring signed QR token for classroom or front-desk check-in.</p>
        )}
      </CardContent>
    </Card>
  );
}

export function AttendanceDeviceManager({
  devices,
  onRegisterSimulated,
  onRevoke,
}: {
  devices: Array<{ id: string; deviceCode: string; name: string; isSimulated: boolean; isActive: boolean }>;
  onRegisterSimulated?: (deviceCode: string, name: string) => Promise<void>;
  onRevoke?: (deviceId: string) => Promise<void>;
}) {
  const [code, setCode] = useState("DEV-SIM-01");
  const [name, setName] = useState("Main Gate Dev Terminal");
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <ShieldAlert className="size-4 text-amber-600" aria-hidden="true" />
          Attendance Devices & Development Simulator Adapter
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <InlineAlert
          variant="warning"
          title="Simulated Hardware Notice"
          message="Simulated device adapters run strictly for local/staging verification and are blocked in NODE_ENV=production. Production hardware requires school gateway validation."
        />
        {devices.map((d) => (
          <div key={d.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
            <div>
              <p className="font-medium text-foreground">{d.name} ({d.deviceCode})</p>
              <p className="text-muted-foreground">{d.isSimulated ? "Dev Simulator Only" : "Gateway"} · {d.isActive ? "Active" : "Revoked"}</p>
            </div>
            {d.isActive && onRevoke && (
              <Button type="button" size="sm" variant="outline" onClick={() => onRevoke(d.id)}>Revoke Key</Button>
            )}
          </div>
        ))}
        {onRegisterSimulated && (
          <div className="flex flex-wrap items-center gap-2">
            <Input value={code} onChange={(e) => setCode(e.target.value)} className="max-w-[140px]" placeholder="Device code" />
            <Input value={name} onChange={(e) => setName(e.target.value)} className="max-w-xs" placeholder="Device label" />
            <Button type="button" size="sm" variant="outline" onClick={() => onRegisterSimulated(code, name)}>
              Register Dev Adapter
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
