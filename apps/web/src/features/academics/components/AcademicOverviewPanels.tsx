"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, Download, Layers, Sparkles } from "lucide-react";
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
} from "@arclivo/ui";

export interface AcademicDashboardProps {
  metrics: {
    activeClasses: number;
    activeSections: number;
    subjectsCount: number;
    classroomsCount: number;
    publishedTimetables: number;
    draftHardConflicts: number;
  };
  sessionName: string;
  sessionLocked: boolean;
  branchLabel: string;
}

export function AcademicDashboard({ metrics, sessionName, sessionLocked, branchLabel }: AcademicDashboardProps) {
  const kpis = [
    { label: "Active Classes", value: metrics.activeClasses, href: "/portal/classes" },
    { label: "Class Sections", value: metrics.activeSections, href: "/portal/sections" },
    { label: "Subjects", value: metrics.subjectsCount, href: "/portal/subjects" },
    { label: "Classrooms & Labs", value: metrics.classroomsCount, href: "/portal/academics/classrooms" },
    { label: "Published Timetables", value: metrics.publishedTimetables, href: "/portal/timetable" },
    { label: "Draft Hard Conflicts", value: metrics.draftHardConflicts, href: "/portal/timetable" },
  ];

  return (
    <div data-academic-overview="" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-3">
        <div className="flex items-center gap-2 text-sm">
          <Layers className="size-4 text-primary" aria-hidden="true" />
          <span className="font-medium">{branchLabel}</span>
          <span className="text-muted-foreground">/</span>
          <span>{sessionName}</span>
          {sessionLocked ? <Badge variant="secondary">Locked Session (Read Only)</Badge> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/portal/timetable">
            <Button size="sm">
              <Sparkles className="mr-1.5 size-3.5" aria-hidden="true" />
              Open Timetable Studio
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((item) => (
          <Link key={item.label} href={item.href} className="block">
            <Card className="transition-colors hover:border-primary/40">
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">{item.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold tracking-tight">{item.value}</div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

export interface AcademicReportFiltersProps {
  selectedReport: string;
  onSelectReport: (key: string) => void;
  onExport?: (format: "csv" | "xlsx") => void;
}

export const ACADEMIC_REPORT_OPTIONS = [
  { key: "class_strength", label: "Class Strength & Occupancy" },
  { key: "section_capacity", label: "Section Capacity Utilization" },
  { key: "subject_distribution", label: "Subject & Elective Distribution" },
  { key: "teacher_workload", label: "Teacher Weekly Workload" },
  { key: "room_utilization", label: "Classroom & Lab Utilization" },
  { key: "pending_allocations", label: "Unassigned Student Placements" },
  { key: "timetable_coverage", label: "Curriculum vs Scheduled Coverage" },
  { key: "timetable_conflicts", label: "Unresolved Timetable Conflicts" },
  { key: "substitute_log", label: "Daily Substitute Teacher Log" },
  { key: "session_readiness", label: "Academic Session Readiness" },
  { key: "cross_branch_faculty", label: "Cross-Branch Teacher Travel Schedule" },
] as const;

export function AcademicReportFilters({ selectedReport, onSelectReport, onExport }: AcademicReportFiltersProps) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-end justify-between gap-3 pt-4">
        <div className="min-w-[240px] flex-1 space-y-1.5">
          <Label htmlFor="academic-report-select">Academic Report</Label>
          <NativeSelect
            id="academic-report-select"
            value={selectedReport}
            onChange={(e) => onSelectReport(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {ACADEMIC_REPORT_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        {onExport ? (
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onExport("csv")}>
              <Download className="mr-1.5 size-3.5" aria-hidden="true" />
              Export CSV
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => onExport("xlsx")}>
              <Download className="mr-1.5 size-3.5" aria-hidden="true" />
              Export Excel
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export interface AcademicCalendarEntryView {
  id: string;
  title: string;
  category: string;
  visibility: "INTERNAL" | "PUBLIC_MIRROR" | string;
  startAt: string;
  endAt?: string;
  branchName?: string;
  description?: string | null;
}

export function AcademicCalendar({
  items,
  onCreateItem,
}: {
  items: AcademicCalendarEntryView[];
  onCreateItem?: (payload: {
    title: string;
    category: string;
    visibility: "INTERNAL" | "PUBLIC_MIRROR";
    startAt: string;
    endAt: string;
  }) => void;
}) {
  const [viewMode, setViewMode] = useState<"MONTH" | "WEEK" | "AGENDA">("AGENDA");
  const [visibilityFilter, setVisibilityFilter] = useState<"ALL" | "INTERNAL" | "PUBLIC_MIRROR">("ALL");
  const [newTitle, setNewTitle] = useState("");

  const filtered = useMemo(
    () =>
      items.filter((i) => (visibilityFilter === "ALL" ? true : i.visibility === visibilityFilter)),
    [items, visibilityFilter],
  );

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarDays className="size-4 text-primary" aria-hidden="true" />
          Academic Calendar & Internal Holidays
        </CardTitle>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["AGENDA", "WEEK", "MONTH"] as const).map((m) => (
            <Button
              key={m}
              type="button"
              size="sm"
              variant={viewMode === m ? "default" : "outline"}
              onClick={() => setViewMode(m)}
            >
              {m}
            </Button>
          ))}
          <NativeSelect
            aria-label="Filter visibility scope"
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value as "ALL" | "INTERNAL" | "PUBLIC_MIRROR")}
            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="ALL">All scopes</option>
            <option value="INTERNAL">Internal ERP Only</option>
            <option value="PUBLIC_MIRROR">Public CMS Approved</option>
          </NativeSelect>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {onCreateItem ? (
          <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/30 p-2.5">
            <Input
              aria-label="New internal academic event title"
              placeholder="Add internal staff review or PTM event..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="max-w-xs"
            />
            <Button
              type="button"
              size="sm"
              disabled={!newTitle.trim()}
              onClick={() => {
                const nowIso = new Date().toISOString();
                onCreateItem({
                  title: newTitle.trim(),
                  category: "STAFF_MEETING",
                  visibility: "INTERNAL",
                  startAt: nowIso,
                  endAt: nowIso,
                });
                setNewTitle("");
              }}
            >
              Add Internal Event
            </Button>
          </div>
        ) : null}

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching calendar entries"
            description="Public CMS events and private internal staff schedules remain cleanly separated."
          />
        ) : (
          <div className="space-y-2">
            {filtered.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
                <div>
                  <div className="font-medium">{item.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.startAt.slice(0, 10)} · {item.category} · {item.branchName ?? "All Campuses"}
                  </div>
                </div>
                <Badge variant={item.visibility === "INTERNAL" ? "secondary" : "outline"}>
                  {item.visibility === "INTERNAL" ? "Private Internal ERP" : "Public CMS"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
