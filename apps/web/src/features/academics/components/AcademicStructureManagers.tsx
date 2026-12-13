"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Building2, Layers, Users } from "lucide-react";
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

export interface ClassListRow {
  id: string;
  code: string;
  name: string;
  branchName: string;
  sessionName: string;
  gradeName: string;
  sectionCount: number;
  enrolledCount: number;
  maxCapacity: number;
  status: string;
}

export function ClassTable({ rows }: { rows: ClassListRow[] }) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          !search.trim() ||
          r.name.toLowerCase().includes(search.trim().toLowerCase()) ||
          r.code.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [rows, search],
  );

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Class & Section Directory</CardTitle>
        <Input
          aria-label="Search classes"
          placeholder="Filter by class code or name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <EmptyState title="No classes configured" description="Create classes bound to your grade catalog and session." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Class</th>
                  <th className="py-2 pr-3">Grade</th>
                  <th className="py-2 pr-3">Branch</th>
                  <th className="py-2 pr-3">Sections</th>
                  <th className="py-2 pr-3">Strength / Cap</th>
                  <th className="py-2 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 font-mono text-xs">{row.code}</td>
                    <td className="py-2.5 pr-3 font-medium">{row.name}</td>
                    <td className="py-2.5 pr-3">{row.gradeName}</td>
                    <td className="py-2.5 pr-3">{row.branchName}</td>
                    <td className="py-2.5 pr-3">{row.sectionCount}</td>
                    <td className="py-2.5 pr-3">
                      {row.enrolledCount} / {row.maxCapacity}
                    </td>
                    <td className="py-2.5 text-right">
                      <Link href={`/portal/academics/classes/${row.id}`}>
                        <Button size="sm" variant="outline">Inspect</Button>
                      </Link>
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

export function ClassProfile({
  classDetail,
  sections,
  teacherAssignments,
}: {
  classDetail: { id: string; code: string; name: string; branchName: string; sessionName: string; maxCapacity: number };
  sections: Array<{ id: string; code: string; name: string; maxCapacity: number; classTeacherName?: string | null; homeroomCode?: string | null }>;
  teacherAssignments: Array<{ id: string; teacherName: string; subjectCode: string; subjectName: string; requiredWeeklyPeriods: number }>;
}) {
  const [tab, setTab] = useState<"overview" | "sections" | "teachers" | "future">("overview");

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>{classDetail.name}</CardTitle>
            <p className="text-xs text-muted-foreground">
              Code {classDetail.code} · {classDetail.branchName} · {classDetail.sessionName}
            </p>
          </div>
          <div role="tablist" aria-label="Class profile sections" className="flex flex-wrap gap-1.5">
            {(["overview", "sections", "teachers", "future"] as const).map((t) => (
              <Button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                size="sm"
                variant={tab === t ? "default" : "outline"}
                onClick={() => setTab(t)}
              >
                {t === "overview" ? "Overview" : t === "sections" ? "Sections" : t === "teachers" ? "Faculty & Subjects" : "Attendance / Exams"}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {tab === "overview" && (
          <div className="grid gap-3 sm:grid-cols-3 text-sm">
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">Configured Sections</div>
              <div className="text-xl font-semibold">{sections.length}</div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">Assigned Faculty Allocations</div>
              <div className="text-xl font-semibold">{teacherAssignments.length}</div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">Total Class Capacity</div>
              <div className="text-xl font-semibold">{classDetail.maxCapacity}</div>
            </div>
          </div>
        )}
        {tab === "sections" && <SectionManager sections={sections} />}
        {tab === "teachers" && (
          <div className="space-y-2">
            {teacherAssignments.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
                <span>{a.subjectName} ({a.subjectCode}) — {a.teacherName}</span>
                <Badge variant="outline">{a.requiredWeeklyPeriods} periods/wk</Badge>
              </div>
            ))}
            {teacherAssignments.length === 0 ? <EmptyState title="No faculty assigned yet" /> : null}
          </div>
        )}
        {tab === "future" && (
          <InlineAlert
            title="Scheduled for Upcoming Phases"
            message="Class Attendance (Phase 20), Homework (Phase 22), and Examinations/Marks (Phase 23) will surface real class records when enabled. No placeholder metrics are fabricated."
          />
        )}
      </CardContent>
    </Card>
  );
}

export function SectionManager({
  sections,
}: {
  sections: Array<{ id: string; code: string; name: string; maxCapacity: number; classTeacherName?: string | null; homeroomCode?: string | null }>;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {sections.map((s) => (
        <div key={s.id} className="rounded-lg border p-3 text-sm">
          <div className="flex items-center justify-between font-medium">
            <span>{s.name} ({s.code})</span>
            <Badge variant="outline">Cap {s.maxCapacity}</Badge>
          </div>
          <div className="mt-1.5 text-xs text-muted-foreground">
            Class Teacher: {s.classTeacherName ?? "Unassigned"} · Homeroom: {s.homeroomCode ?? "Pending"}
          </div>
        </div>
      ))}
      {sections.length === 0 ? <EmptyState title="No sections added" /> : null}
    </div>
  );
}

export function SubjectTable({
  subjects,
}: {
  subjects: Array<{ id: string; code: string; name: string; category: string; hasPractical: boolean; colorHex: string }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <BookOpen className="size-4 text-primary" aria-hidden="true" />
          School Subjects ({subjects.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {subjects.map((sub) => (
          <div key={sub.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
            <div className="flex items-center gap-2">
              <span className="inline-block size-3 rounded-full" style={{ backgroundColor: sub.colorHex }} />
              <span className="font-medium">{sub.name}</span>
              <span className="font-mono text-xs text-muted-foreground">{sub.code}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant="outline">{sub.category}</Badge>
              {sub.hasPractical ? <Badge variant="secondary">Lab/Practical</Badge> : null}
            </div>
          </div>
        ))}
        {subjects.length === 0 ? <EmptyState title="No subjects defined" /> : null}
      </CardContent>
    </Card>
  );
}

export function SubjectGroupEditor({
  groups,
}: {
  groups: Array<{ id: string; code: string; name: string; minSelections: number; maxSelections: number }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Layers className="size-4 text-primary" aria-hidden="true" />
          Elective & Language Subject Groups
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {groups.map((g) => (
          <div key={g.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
            <span>{g.name} ({g.code})</span>
            <Badge variant="outline">Select {g.minSelections}–{g.maxSelections}</Badge>
          </div>
        ))}
        {groups.length === 0 ? <EmptyState title="No subject groups configured" /> : null}
      </CardContent>
    </Card>
  );
}

export function CurriculumEditor({
  curriculums,
}: {
  curriculums: Array<{ id: string; title: string; gradeName: string; version: number; status: string }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Session Curriculums</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {curriculums.map((c) => (
          <div key={c.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
            <div>
              <div className="font-medium">{c.title}</div>
              <div className="text-xs text-muted-foreground">{c.gradeName} · v{c.version}</div>
            </div>
            <Badge variant="outline">{c.status}</Badge>
          </div>
        ))}
        {curriculums.length === 0 ? <EmptyState title="No curriculums mapped to this session" /> : null}
      </CardContent>
    </Card>
  );
}

export function StudentAllocationWizard({
  sections,
  pendingCount,
  onRunAllocation,
}: {
  sections: Array<{ id: string; name: string; maxCapacity: number }>;
  pendingCount: number;
  onRunAllocation?: (mode: "MANUAL" | "AUTO_BALANCED_CAPACITY", previewOnly: boolean) => void;
}) {
  const [mode, setMode] = useState<"MANUAL" | "AUTO_BALANCED_CAPACITY">("AUTO_BALANCED_CAPACITY");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="size-4 text-primary" aria-hidden="true" />
          Student Section Allocation Assistant
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
          <span>Pending section placements: <strong>{pendingCount}</strong></span>
          <span>Available sections: <strong>{sections.length}</strong></span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Label htmlFor="alloc-mode">Strategy</Label>
          <NativeSelect
            id="alloc-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as "MANUAL" | "AUTO_BALANCED_CAPACITY")}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="AUTO_BALANCED_CAPACITY">Balanced Capacity (Fair Round-Robin)</option>
            <option value="MANUAL">Manual Section Selection</option>
          </NativeSelect>
          {onRunAllocation ? (
            <Button type="button" size="sm" onClick={() => onRunAllocation(mode, true)}>
              Preview Capacity Plan
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
