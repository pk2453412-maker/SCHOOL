"use client";

import React, { useMemo, useState } from "react";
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
  const [filter, setFilter] = useState<"ALL" | "LABS" | "SPORTS" | "OTHER">("ALL");
  const isLabType = (roomType: string) => roomType === "SCIENCE_LAB" || roomType === "COMPUTER_LAB";
  const isSportsType = (roomType: string) => roomType === "SPORTS_FACILITY";
  const labCount = useMemo(() => rooms.filter((r) => isLabType(r.roomType)).length, [rooms]);
  const sportsCount = useMemo(() => rooms.filter((r) => isSportsType(r.roomType)).length, [rooms]);
  const visibleRooms = useMemo(() => {
    if (filter === "LABS") return rooms.filter((r) => isLabType(r.roomType));
    if (filter === "SPORTS") return rooms.filter((r) => isSportsType(r.roomType));
    if (filter === "OTHER") return rooms.filter((r) => !isLabType(r.roomType) && !isSportsType(r.roomType));
    return rooms;
  }, [rooms, filter]);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Building2 className="size-4 text-primary" aria-hidden="true" />
          Classrooms & Specialized Labs ({rooms.length} total · {labCount} labs{sportsCount > 0 ? ` · ${sportsCount} sports` : ""})
        </CardTitle>
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "LABS", "SPORTS", "OTHER"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                filter === key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {key === "ALL" ? "All Rooms" : key === "LABS" ? "Laboratories" : key === "SPORTS" ? "Sports Facilities" : "Classrooms & Halls"}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="grid gap-2.5 sm:grid-cols-2">
        {visibleRooms.map((r) => (
          <div key={r.id} className="rounded-md border p-3 text-sm">
            <div className="flex items-center justify-between font-medium">
              <span>{r.name} ({r.code})</span>
              <div className="flex items-center gap-1.5">
                {isLabType(r.roomType) ? <Badge variant="secondary">LAB</Badge> : null}
                {isSportsType(r.roomType) ? <Badge variant="secondary">SPORTS</Badge> : null}
                <Badge variant="outline">Cap {r.capacity}</Badge>
              </div>
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {r.roomType} · {r.isShared ? "Shared Pool" : "Dedicated Homeroom"}
            </div>
          </div>
        ))}
        {visibleRooms.length === 0 ? <EmptyState title="No classrooms match this filter" /> : null}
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
