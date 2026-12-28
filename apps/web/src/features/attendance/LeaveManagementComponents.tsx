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
  Input,
  Label,
  NativeSelect,
  Textarea,
} from "@arclivo/ui";
import { AttendanceStatus } from "./AttendanceStatus";

export function LeaveBalanceCard({
  leaveTypeCode,
  leaveTypeName,
  isPaid,
  availableHundredths,
  usedHundredths,
  pendingReservedHundredths,
  accruedHundredths,
}: {
  leaveTypeCode: string;
  leaveTypeName: string;
  isPaid: boolean;
  availableHundredths: number;
  usedHundredths: number;
  pendingReservedHundredths: number;
  accruedHundredths: number;
}) {
  const fmt = (h: number) => `${(h / 100).toFixed(h % 100 === 0 ? 0 : 1)}d`;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-1.5">
        <CardTitle className="text-sm font-medium">{leaveTypeName}</CardTitle>
        <Badge variant={isPaid ? "default" : "outline"}>{leaveTypeCode} · {isPaid ? "Paid" : "Unpaid"}</Badge>
      </CardHeader>
      <CardContent className="space-y-1 text-xs">
        <p className="text-2xl font-semibold text-foreground">{fmt(availableHundredths)} available</p>
        <p className="text-muted-foreground">
          Accrued {fmt(accruedHundredths)} · Used {fmt(usedHundredths)} · Pending Reserved {fmt(pendingReservedHundredths)}
        </p>
      </CardContent>
    </Card>
  );
}

export function LeaveDashboard({
  balances,
  pendingCount,
}: {
  balances: Array<{
    id: string;
    leaveType: { code: string; name: string; isPaid: boolean };
    availableHundredths: number;
    usedHundredths: number;
    pendingReservedHundredths: number;
    accruedHundredths: number;
  }>;
  pendingCount: number;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">Leave Balances & Pending Requests ({pendingCount})</h2>
      </div>
      {balances.length === 0 ? (
        <EmptyState
          title="No leave balances initialized yet"
          description="Create leave types & policies or run leave cycle accrual to credit employee balances."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {balances.map((b) => (
            <LeaveBalanceCard
              key={b.id}
              leaveTypeCode={b.leaveType.code}
              leaveTypeName={b.leaveType.name}
              isPaid={b.leaveType.isPaid}
              availableHundredths={b.availableHundredths}
              usedHundredths={b.usedHundredths}
              pendingReservedHundredths={b.pendingReservedHundredths}
              accruedHundredths={b.accruedHundredths}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function LeaveTypeEditor({
  leaveTypes,
  onCreateType,
  onSeedDefaults,
}: {
  leaveTypes: Array<{ id: string; code: string; name: string; isPaid: boolean; applicableAudience: string }>;
  onCreateType?: (payload: { code: string; name: string; isPaid: boolean }) => Promise<void>;
  onSeedDefaults?: () => Promise<void>;
}) {
  const [code, setCode] = useState("STUDY");
  const [name, setName] = useState("Academic Study Leave");
  const [isPaid, setIsPaid] = useState(true);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">Leave Types Catalog</CardTitle>
        {onSeedDefaults && (
          <Button type="button" size="sm" variant="outline" onClick={onSeedDefaults}>
            Initialize Default Types (CL/SL/EL/LWP...)
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="flex flex-wrap gap-2">
          {leaveTypes.map((lt) => (
            <Badge key={lt.id} variant="outline">
              {lt.code} · {lt.name} ({lt.isPaid ? "Paid" : "Unpaid"})
            </Badge>
          ))}
        </div>
        {onCreateType && (
          <div data-leave-editor="" className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-4">
            <div><Label>Code</Label><Input value={code} onChange={(e) => setCode(e.target.value)} /></div>
            <div><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div>
              <Label>Pay Status</Label>
              <NativeSelect value={isPaid ? "PAID" : "UNPAID"} onChange={(e) => setIsPaid(e.target.value === "PAID")}>
                <option value="PAID">Paid Leave</option>
                <option value="UNPAID">Unpaid Leave</option>
              </NativeSelect>
            </div>
            <div className="flex items-end">
              <Button type="button" size="sm" onClick={() => onCreateType({ code, name, isPaid })}>
                Create Leave Type
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function LeavePolicyEditor({
  leaveTypes,
  policies,
  onCreatePolicy,
}: {
  leaveTypes: Array<{ id: string; code: string; name: string }>;
  policies: Array<{ id: string; name: string; annualEntitlementHundredths: number; accrualFrequency: string; approvalLevels: number }>;
  onCreatePolicy?: (payload: { leaveTypeId: string; name: string; annualEntitlementHundredths: number; approvalLevels: number }) => Promise<void>;
}) {
  const [leaveTypeId, setLeaveTypeId] = useState(leaveTypes[0]?.id ?? "");
  const [name, setName] = useState("Standard Annual Teaching Policy");
  const [days, setDays] = useState(12);
  const [levels, setLevels] = useState(1);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Leave Accrual & Approval Policies</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {policies.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
            <span className="font-medium text-foreground">{p.name}</span>
            <span className="text-muted-foreground">
              {(p.annualEntitlementHundredths / 100).toFixed(1)}d/yr · {p.accrualFrequency} · {p.approvalLevels} approval level(s)
            </span>
          </div>
        ))}
        {onCreatePolicy && leaveTypes.length > 0 && (
          <div data-leave-editor="" className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-4">
            <div>
              <Label>Leave Type</Label>
              <NativeSelect value={leaveTypeId} onChange={(e) => setLeaveTypeId(e.target.value)}>
                {leaveTypes.map((lt) => (
                  <option key={lt.id} value={lt.id}>{lt.name} ({lt.code})</option>
                ))}
              </NativeSelect>
            </div>
            <div><Label>Policy Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label>Annual Days</Label><Input type="number" value={days} onChange={(e) => setDays(Number(e.target.value))} /></div>
            <div className="flex items-end gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => onCreatePolicy({ leaveTypeId, name, annualEntitlementHundredths: days * 100, approvalLevels: levels })}
              >
                Save Policy
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function LeaveApplicationForm({
  leaveTypes,
  onSubmit,
}: {
  leaveTypes: Array<{ id: string; code: string; name: string }>;
  onSubmit?: (payload: { leaveTypeId: string; startDate: string; endDate: string; unitDuration: "FULL_DAY" | "FIRST_HALF" | "SECOND_HALF"; generalReason: string }) => Promise<void>;
}) {
  const [leaveTypeId, setLeaveTypeId] = useState(leaveTypes[0]?.id ?? "");
  const [startDate, setStartDate] = useState("2026-05-12");
  const [endDate, setEndDate] = useState("2026-05-12");
  const [unitDuration, setUnitDuration] = useState<"FULL_DAY" | "FIRST_HALF" | "SECOND_HALF">("FULL_DAY");
  const [reason, setReason] = useState("");

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Submit Leave Application</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-xs sm:grid-cols-2">
        <div>
          <Label>Leave Type</Label>
          <NativeSelect value={leaveTypeId} onChange={(e) => setLeaveTypeId(e.target.value)}>
            {leaveTypes.map((lt) => (
              <option key={lt.id} value={lt.id}>{lt.name} ({lt.code})</option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Label>Duration Unit</Label>
          <NativeSelect value={unitDuration} onChange={(e) => setUnitDuration(e.target.value as typeof unitDuration)}>
            <option value="FULL_DAY">Full Day</option>
            <option value="FIRST_HALF">First Half (0.5d)</option>
            <option value="SECOND_HALF">Second Half (0.5d)</option>
          </NativeSelect>
        </div>
        <div><Label>Start Date</Label><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
        <div><Label>End Date</Label><Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
        <div className="sm:col-span-2">
          <Label>Reason & Handover Notes</Label>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Provide reason for leave..." />
        </div>
        <div className="sm:col-span-2">
          <Button
            type="button"
            size="sm"
            disabled={!onSubmit || reason.trim().length < 2 || !leaveTypeId}
            onClick={() => onSubmit?.({ leaveTypeId, startDate, endDate, unitDuration, generalReason: reason })}
          >
            Submit Leave Request
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function LeaveApprovalInbox({
  applications,
  onDecide,
}: {
  applications: Array<{
    id: string;
    applicantName: string;
    leaveTypeName: string;
    startDate: string;
    endDate: string;
    calculatedDaysHundredths: number;
    holidaysExcludedCount: number;
    generalReason: string;
    status: string;
  }>;
  onDecide?: (applicationId: string, action: "APPROVE" | "REJECT" | "CANCEL") => Promise<void>;
}) {
  if (applications.length === 0) {
    return <EmptyState title="Leave inbox is clear" description="No employee or student leave applications to review." />;
  }
  return (
    <div className="space-y-2">
      {applications.map((app) => (
        <Card key={app.id} data-leave-request={app.status}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-foreground">{app.applicantName}</span>
                <Badge variant="outline">{app.leaveTypeName}</Badge>
                <AttendanceStatus status={app.status} />
              </div>
              <p className="text-muted-foreground">
                {app.startDate} to {app.endDate} · {(app.calculatedDaysHundredths / 100).toFixed(1)} working day(s) ({app.holidaysExcludedCount} holiday/off excluded)
              </p>
              <p className="text-foreground">{app.generalReason}</p>
            </div>
            {onDecide && (app.status === "PENDING_APPROVAL" || app.status === "SUBMITTED") && (
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={() => onDecide(app.id, "APPROVE")}>Approve</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => onDecide(app.id, "REJECT")}>Reject</Button>
              </div>
            )}
            {onDecide && app.status === "APPROVED" && (
              <Button type="button" size="sm" variant="outline" onClick={() => onDecide(app.id, "CANCEL")}>
                Cancel Approved Leave
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function LeaveCalendar({
  items,
}: {
  items: Array<{ id: string; applicantName: string; leaveTypeName: string; startDate: string; endDate: string; status: string }>;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Team & Academic Leave Schedule</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {items.length === 0 ? (
          <p className="text-muted-foreground">No scheduled leaves on record.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <div>
                <p className="font-medium text-foreground">{item.applicantName}</p>
                <p className="text-muted-foreground">{item.leaveTypeName} · {item.startDate} → {item.endDate}</p>
              </div>
              <AttendanceStatus status={item.status} />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
