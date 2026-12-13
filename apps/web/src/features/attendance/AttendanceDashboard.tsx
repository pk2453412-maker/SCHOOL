"use client";

import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { CalendarCheck2, ClipboardCheck, Clock3, Lock, Users } from "lucide-react";
import { AttendanceStatus } from "./AttendanceStatus";

export interface AttendanceDashboardSummary {
  targetDate: string;
  studentAttendance: {
    totalRecords: number;
    presentCount: number;
    absentCount: number;
    percentage: {
      status: "AVAILABLE" | "UNAVAILABLE";
      percentage?: number;
      completenessPercent?: number;
      unmarkedDays: number;
      isProvisional?: boolean;
      reason?: string;
    };
  };
  staffAttendance: {
    totalRecords: number;
    presentCount: number;
    incompleteCheckoutCount: number;
    onLeaveCount: number;
  };
  exceptions: {
    pendingCorrections: number;
    pendingLeaveApprovals: number;
    alertsQueuedToday: number;
  };
  lockPeriods: Array<{
    id: string;
    yearMonth: string;
    status: string;
    unresolvedExceptionsCount: number;
  }>;
}

export function AttendanceDashboard({ summary }: { summary: AttendanceDashboardSummary }) {
  const pct = summary.studentAttendance.percentage;

  return (
    <div className="space-y-4">
      {summary.staffAttendance.incompleteCheckoutCount > 0 && (
        <InlineAlert
          variant="warning"
          title="Incomplete Check-Outs Detected"
          message={`${summary.staffAttendance.incompleteCheckoutCount} staff attendance record(s) have an open check-in with no recorded check-out. Missing punch-outs are never fabricated automatically.`}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1.5">
            <CardTitle className="text-xs font-medium text-muted-foreground">Student Attendance Rate</CardTitle>
            <Users className="size-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-2xl font-semibold text-foreground">
              {pct.status === "AVAILABLE" ? `${pct.percentage}%` : "Unavailable"}
            </p>
            <p className="text-xs text-muted-foreground">
              {pct.status === "AVAILABLE"
                ? `${summary.studentAttendance.presentCount} present · ${summary.studentAttendance.absentCount} absent${pct.isProvisional ? ` · Provisional (${pct.unmarkedDays} unmarked)` : ""}`
                : pct.reason ?? "No marked registers yet today."}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1.5">
            <CardTitle className="text-xs font-medium text-muted-foreground">Staff Attendance</CardTitle>
            <Clock3 className="size-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-2xl font-semibold text-foreground">
              {summary.staffAttendance.presentCount} / {summary.staffAttendance.totalRecords}
            </p>
            <p className="text-xs text-muted-foreground">
              {summary.staffAttendance.onLeaveCount} on approved leave · {summary.staffAttendance.incompleteCheckoutCount} incomplete punch
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1.5">
            <CardTitle className="text-xs font-medium text-muted-foreground">Pending Exceptions</CardTitle>
            <ClipboardCheck className="size-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-2xl font-semibold text-foreground">
              {summary.exceptions.pendingCorrections + summary.exceptions.pendingLeaveApprovals}
            </p>
            <p className="text-xs text-muted-foreground">
              {summary.exceptions.pendingCorrections} correction(s) · {summary.exceptions.pendingLeaveApprovals} leave request(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1.5">
            <CardTitle className="text-xs font-medium text-muted-foreground">Alerts Queued Today</CardTitle>
            <CalendarCheck2 className="size-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-2xl font-semibold text-foreground">{summary.exceptions.alertsQueuedToday}</p>
            <p className="text-xs text-muted-foreground">Generated from submitted / finalized registers only.</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            <Lock className="size-4 text-primary" aria-hidden="true" />
            Monthly Finalization & Payroll Snapshot Locks
          </CardTitle>
          <Link href="/portal/attendance/corrections">
            <Button variant="outline" size="sm">Manage Locks & Corrections</Button>
          </Link>
        </CardHeader>
        <CardContent>
          {summary.lockPeriods.length === 0 ? (
            <p className="text-xs text-muted-foreground">No monthly attendance lock periods finalized yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {summary.lockPeriods.map((lp) => (
                <div key={lp.id} className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs">
                  <span className="font-mono font-semibold">{lp.yearMonth}</span>
                  <AttendanceStatus status={lp.status} />
                  {lp.unresolvedExceptionsCount > 0 && (
                    <Badge variant="outline" className="text-[10px]">
                      {lp.unresolvedExceptionsCount} exception(s)
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
