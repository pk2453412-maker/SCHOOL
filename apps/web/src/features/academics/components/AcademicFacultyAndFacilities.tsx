"use client";

import React from "react";
import { Building2, Clock, UserCheck } from "lucide-react";
import {
  Badge,
  BarChartWidget,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@arclivo/ui";

export function TeacherAssignmentTable({
  rows,
}: {
  rows: Array<{
    id: string;
    teacherName: string;
    className: string;
    sectionName?: string | null;
    subjectName: string;
    requiredWeeklyPeriods: number;
    assignmentRole: string;
  }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Teacher Subject Allocations</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState title="No teaching assignments yet" />
        ) : (
          <div className="space-y-2">
            {rows.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5 text-sm">
                <div>
                  <span className="font-medium">{r.teacherName}</span>
                  <span className="text-muted-foreground"> — {r.subjectName} ({r.className} {r.sectionName ?? ""})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant="outline">{r.assignmentRole}</Badge>
                  <Badge variant="secondary">{r.requiredWeeklyPeriods} p/wk</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ClassTeacherSelector({
  sections,
}: {
  sections: Array<{ id: string; className: string; sectionName: string; primaryTeacherName?: string | null }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserCheck className="size-4 text-primary" aria-hidden="true" />
          Class Teacher Designations (Non-RBAC Scope)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {sections.map((s) => (
          <div key={s.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
            <span>{s.className} · {s.sectionName}</span>
            <Badge variant={s.primaryTeacherName ? "outline" : "secondary"}>
              {s.primaryTeacherName ?? "Unassigned"}
            </Badge>
          </div>
        ))}
        {sections.length === 0 ? <EmptyState title="No sections loaded" /> : null}
      </CardContent>
    </Card>
  );
}

export function TeacherAvailabilityCalendar({
  windows,
}: {
  windows: Array<{ id: string; teacherName: string; weekday: number; startTime: string; endTime: string; availabilityType: string }>;
}) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Teacher Availability & Preferences</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {windows.map((w) => (
          <div key={w.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
            <span>{w.teacherName} · {days[w.weekday] ?? w.weekday} ({w.startTime}–{w.endTime})</span>
            <Badge variant={w.availabilityType === "UNAVAILABLE" ? "secondary" : "outline"}>{w.availabilityType}</Badge>
          </div>
        ))}
        {windows.length === 0 ? <EmptyState title="No custom availability restrictions configured" /> : null}
      </CardContent>
    </Card>
  );
}

export function TeacherWorkloadChart({
  workloads,
}: {
  workloads: Array<{ displayName?: string; scheduledWeeklyPeriods: number; contractualMaxWeeklyPeriods: number }>;
}) {
  const chartData = workloads.map((w) => ({
    name: w.displayName ?? "Teacher",
    scheduled: w.scheduledWeeklyPeriods,
    cap: w.contractualMaxWeeklyPeriods,
  }));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Scheduled Teacher Workload Distribution</CardTitle>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <EmptyState title="No scheduled workload computed" />
        ) : (
          <BarChartWidget
            data={chartData}
            xKey="name"
            series={[{ key: "scheduled", label: "Scheduled Periods/Wk" }]}
            height={220}
            label="Teacher weekly teaching load"
          />
        )}
      </CardContent>
    </Card>
  );
}

export function ClassroomManager({
  rooms,
}: {
  rooms: Array<{ id: string; code: string; name: string; roomType: string; capacity: number; isShared: boolean }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Building2 className="size-4 text-primary" aria-hidden="true" />
          Classrooms & Specialized Labs
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2.5 sm:grid-cols-2">
        {rooms.map((r) => (
          <div key={r.id} className="rounded-md border p-3 text-sm">
            <div className="flex items-center justify-between font-medium">
              <span>{r.name} ({r.code})</span>
              <Badge variant="outline">Cap {r.capacity}</Badge>
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {r.roomType} · {r.isShared ? "Shared Pool" : "Dedicated Homeroom"}
            </div>
          </div>
        ))}
        {rooms.length === 0 ? <EmptyState title="No classrooms configured" /> : null}
      </CardContent>
    </Card>
  );
}

export function RoomAvailabilityCalendar({ roomCount }: { roomCount: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Room Allocation Policy Summary</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        {roomCount} active room(s) tracked against wall-clock period windows to prevent double-booking labs and shared classrooms.
      </CardContent>
    </Card>
  );
}

export function SchoolShiftEditor({
  shifts,
}: {
  shifts: Array<{ id: string; code: string; name: string; startTime: string; endTime: string }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="size-4 text-primary" aria-hidden="true" />
          School Shifts
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {shifts.map((s) => (
          <div key={s.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
            <span>{s.name} ({s.code})</span>
            <Badge variant="outline">{s.startTime} – {s.endTime}</Badge>
          </div>
        ))}
        {shifts.length === 0 ? <EmptyState title="No shifts configured" /> : null}
      </CardContent>
    </Card>
  );
}

export function PeriodTemplateEditor({
  slots,
}: {
  slots: Array<{ id: string; periodOrder: number; code: string; label: string; startTime: string; endTime: string; slotType: string }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Period & Bell Schedule</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {slots.map((slot) => {
          const isTeaching = slot.slotType === "TEACHING";
          return (
            <div key={slot.id} className="flex items-center justify-between rounded-md border p-2 text-sm">
              <span>
                #{slot.periodOrder} {slot.label} ({slot.code})
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs">{slot.startTime}–{slot.endTime}</span>
                <Badge variant={isTeaching ? "outline" : "secondary"}>
                  {isTeaching ? "Teaching Open" : `${slot.slotType} (Locked Break)`}
                </Badge>
              </div>
            </div>
          );
        })}
        {slots.length === 0 ? <EmptyState title="No period slots configured" /> : null}
      </CardContent>
    </Card>
  );
}
