"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  GripVertical,
  Lock,
  Printer,
  RotateCcw,
  RotateCw,
  Sparkles,
  Unlock,
} from "lucide-react";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  InlineAlert,
  Label,
  NativeSelect,
  Progress,
} from "@arclivo/ui";
import { validateTimetableVersion } from "@arclivo/academics/conflicts";
import type {
  DetectedTimetableConflict,
  SolverSlotDefinition,
  SubstituteCandidateRecommendation,
  TimetableValidationEntry,
} from "@arclivo/academics/types";

const WEEKDAY_LABELS: Record<number, string> = {
  0: "Sun",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

export function TimetableSubjectCard({
  entry,
  teacherName,
  roomCode,
  isSelected,
  onSelect,
  onToggleLock,
  onDragStart,
}: {
  entry: TimetableValidationEntry;
  teacherName: string;
  roomCode?: string | null;
  isSelected?: boolean;
  onSelect?: () => void;
  onToggleLock?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
}) {
  return (
    <div
      draggable={!entry.isLocked}
      onDragStart={onDragStart}
      className={`group rounded-md border p-2 text-xs transition-colors ${
        isSelected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-card hover:border-primary/40"
      }`}
    >
      <div className="flex items-start justify-between gap-1">
        <button
          type="button"
          onClick={onSelect}
          className="flex flex-1 items-center gap-1 text-left font-medium focus:outline-none"
        >
          {!entry.isLocked ? <GripVertical className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
          <span>{entry.subjectName ?? entry.subjectCode ?? "Subject"}</span>
        </button>
        {onToggleLock ? (
          <button
            type="button"
            aria-label={entry.isLocked ? "Unlock period" : "Lock period"}
            onClick={onToggleLock}
            className="rounded p-0.5 text-muted-foreground hover:bg-muted"
          >
            {entry.isLocked ? <Lock className="size-3 text-amber-600" /> : <Unlock className="size-3" />}
          </button>
        ) : null}
      </div>
      <div className="mt-1 truncate text-[11px] text-muted-foreground">
        {teacherName} {roomCode ? `· ${roomCode}` : ""}
      </div>
    </div>
  );
}

export function TimetableCell({
  slot,
  entries,
  teacherLookup,
  roomLookup,
  selectedEntryId,
  onSelectEntry,
  onToggleLock,
  onDropEntry,
  onDragStartEntry,
  onKeyboardPlaceHere,
}: {
  slot: SolverSlotDefinition;
  entries: TimetableValidationEntry[];
  teacherLookup: Record<string, string>;
  roomLookup: Record<string, string>;
  selectedEntryId: string | null;
  onSelectEntry: (id: string) => void;
  onToggleLock: (id: string) => void;
  onDropEntry: (entryId: string, targetSlot: SolverSlotDefinition) => void;
  onDragStartEntry: (e: React.DragEvent, entryId: string) => void;
  onKeyboardPlaceHere?: (slot: SolverSlotDefinition) => void;
}) {
  if (!slot.isSchedulableTeaching || slot.slotType !== "TEACHING") {
    return (
      <div className="flex min-h-[60px] items-center justify-center rounded-md border border-dashed bg-muted/40 px-2 text-center text-[11px] text-muted-foreground">
        {slot.label} ({slot.slotType})
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const draggedId = e.dataTransfer.getData("text/plain");
        if (draggedId) onDropEntry(draggedId, slot);
      }}
      className="min-h-[68px] space-y-1.5 rounded-md border bg-background p-1.5"
    >
      {entries.map((entry) => (
        <TimetableSubjectCard
          key={entry.id}
          entry={entry}
          teacherName={teacherLookup[entry.primaryTeacherEmployeeId] ?? entry.primaryTeacherEmployeeId.slice(0, 6)}
          roomCode={entry.classroomId ? (roomLookup[entry.classroomId] ?? entry.classroomId.slice(0, 6)) : undefined}
          isSelected={selectedEntryId === entry.id}
          onSelect={() => onSelectEntry(entry.id)}
          onToggleLock={() => onToggleLock(entry.id)}
          onDragStart={(ev) => onDragStartEntry(ev, entry.id)}
        />
      ))}
      {entries.length === 0 && onKeyboardPlaceHere ? (
        <button
          type="button"
          onClick={() => onKeyboardPlaceHere(slot)}
          className="flex h-full min-h-[54px] w-full items-center justify-center rounded border border-dashed border-transparent text-[11px] text-muted-foreground hover:border-primary/40 hover:text-foreground focus-visible:border-primary"
        >
          Move selected here
        </button>
      ) : null}
    </div>
  );
}

export function TimetableGrid({
  slots,
  entries,
  teacherLookup,
  roomLookup,
  selectedEntryId,
  onSelectEntry,
  onToggleLock,
  onDropEntry,
  onKeyboardPlaceHere,
}: {
  slots: SolverSlotDefinition[];
  entries: TimetableValidationEntry[];
  teacherLookup: Record<string, string>;
  roomLookup: Record<string, string>;
  selectedEntryId: string | null;
  onSelectEntry: (id: string) => void;
  onToggleLock: (id: string) => void;
  onDropEntry: (entryId: string, targetSlot: SolverSlotDefinition) => void;
  onKeyboardPlaceHere?: (slot: SolverSlotDefinition) => void;
}) {
  const weekdays = useMemo(() => [...new Set(slots.map((s) => s.weekday))].sort((a, b) => a - b), [slots]);
  const [mobileDay, setMobileDay] = useState<number>(weekdays[0] ?? 1);
  const periodRows = useMemo(() => {
    const byOrder = new Map<number, SolverSlotDefinition>();
    for (const s of slots) {
      if (!byOrder.has(s.periodOrder)) byOrder.set(s.periodOrder, s);
    }
    return [...byOrder.values()].sort((a, b) => a.periodOrder - b.periodOrder);
  }, [slots]);

  return (
    <div className="space-y-3">
      {/* Mobile Day Switcher */}
      <div className="flex flex-wrap gap-1 md:hidden">
        {weekdays.map((day) => (
          <Button
            key={day}
            type="button"
            size="sm"
            variant={mobileDay === day ? "default" : "outline"}
            onClick={() => setMobileDay(day)}
          >
            {WEEKDAY_LABELS[day] ?? `Day ${day}`}
          </Button>
        ))}
      </div>

      {/* Desktop Weekly Grid */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-separate border-spacing-1.5 text-sm">
          <thead>
            <tr>
              <th className="w-32 px-2 py-1 text-left text-xs font-medium text-muted-foreground">Period</th>
              {weekdays.map((day) => (
                <th key={day} className="min-w-[140px] px-2 py-1 text-left text-xs font-medium text-muted-foreground">
                  {WEEKDAY_LABELS[day] ?? `Day ${day}`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periodRows.map((rowMeta) => (
              <tr key={rowMeta.periodOrder}>
                <td className="align-top rounded-md border bg-muted/20 p-2 text-xs">
                  <div className="font-medium">{rowMeta.label}</div>
                  <div className="text-[11px] text-muted-foreground">{rowMeta.startTime}–{rowMeta.endTime}</div>
                </td>
                {weekdays.map((day) => {
                  const slot = slots.find((s) => s.weekday === day && s.periodOrder === rowMeta.periodOrder) ?? rowMeta;
                  const cellEntries = entries.filter(
                    (e) => e.weekday === day && e.periodSlotId === slot.periodSlotId,
                  );
                  return (
                    <td key={`${day}-${rowMeta.periodOrder}`} className="align-top">
                      <TimetableCell
                        slot={slot}
                        entries={cellEntries}
                        teacherLookup={teacherLookup}
                        roomLookup={roomLookup}
                        selectedEntryId={selectedEntryId}
                        onSelectEntry={onSelectEntry}
                        onToggleLock={onToggleLock}
                        onDropEntry={onDropEntry}
                        onDragStartEntry={(ev, id) => ev.dataTransfer.setData("text/plain", id)}
                        onKeyboardPlaceHere={selectedEntryId ? onKeyboardPlaceHere : undefined}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Day View */}
      <div className="space-y-2 md:hidden">
        {periodRows.map((rowMeta) => {
          const slot = slots.find((s) => s.weekday === mobileDay && s.periodOrder === rowMeta.periodOrder) ?? rowMeta;
          const cellEntries = entries.filter((e) => e.weekday === mobileDay && e.periodSlotId === slot.periodSlotId);
          return (
            <div key={rowMeta.periodOrder} className="space-y-1 rounded-md border p-2">
              <div className="flex justify-between text-xs font-medium">
                <span>{rowMeta.label}</span>
                <span className="text-muted-foreground">{rowMeta.startTime}–{rowMeta.endTime}</span>
              </div>
              <TimetableCell
                slot={slot}
                entries={cellEntries}
                teacherLookup={teacherLookup}
                roomLookup={roomLookup}
                selectedEntryId={selectedEntryId}
                onSelectEntry={onSelectEntry}
                onToggleLock={onToggleLock}
                onDropEntry={onDropEntry}
                onDragStartEntry={(ev, id) => ev.dataTransfer.setData("text/plain", id)}
                onKeyboardPlaceHere={selectedEntryId ? onKeyboardPlaceHere : undefined}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TimetableInspector({
  entry,
  teachers,
  rooms,
  onUpdateEntry,
}: {
  entry: TimetableValidationEntry | null;
  teachers: Array<{ id: string; label: string }>;
  rooms: Array<{ id: string; label: string }>;
  onUpdateEntry: (patch: Partial<TimetableValidationEntry>) => void;
}) {
  if (!entry) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Slot Inspector</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Select any timetable card or click an empty period slot to reassign teacher, classroom, or lock status using keyboard controls.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Slot Inspector — {entry.subjectName ?? entry.subjectCode}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div>
          <Label htmlFor="insp-teacher">Teacher</Label>
          <NativeSelect
            id="insp-teacher"
            disabled={entry.isLocked}
            value={entry.primaryTeacherEmployeeId}
            onChange={(e) => onUpdateEntry({ primaryTeacherEmployeeId: e.target.value })}
            className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor="insp-room">Classroom</Label>
          <NativeSelect
            id="insp-room"
            disabled={entry.isLocked}
            value={entry.classroomId ?? ""}
            onChange={(e) => onUpdateEntry({ classroomId: e.target.value || null })}
            className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="">Unassigned</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </NativeSelect>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => onUpdateEntry({ isLocked: !entry.isLocked })}>
          {entry.isLocked ? "Unlock Entry" : "Lock Entry"}
        </Button>
      </CardContent>
    </Card>
  );
}

export function TimetableConflictPanel({ conflicts }: { conflicts: DetectedTimetableConflict[] }) {
  const hardCount = conflicts.filter((c) => c.severity === "HARD").length;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          {hardCount > 0 ? (
            <AlertTriangle className="size-4 text-destructive" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
          )}
          Conflict Detector
        </CardTitle>
        <Badge variant={hardCount > 0 ? "destructive" : "secondary"}>
          {hardCount} hard · {conflicts.length - hardCount} soft
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {conflicts.length === 0 ? (
          <div className="text-muted-foreground">Zero hard or soft conflicts detected; ready for approval and publication.</div>
        ) : (
          conflicts.map((c, idx) => (
            <div key={idx} className="rounded-md border p-2">
              <div className="flex items-center justify-between font-medium">
                <span>{c.category}</span>
                <Badge variant={c.severity === "HARD" ? "destructive" : "outline"}>{c.severity}</Badge>
              </div>
              <p className="mt-1 text-muted-foreground">{c.message}</p>
              <p className="mt-0.5 text-[11px] text-primary">{c.remediationHint}</p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function TimetableConstraintEditor({
  preferEvenSpread,
  onChangePreferEvenSpread,
  maxDurationMs,
  onChangeMaxDurationMs,
}: {
  preferEvenSpread: boolean;
  onChangePreferEvenSpread: (v: boolean) => void;
  maxDurationMs: number;
  onChangeMaxDurationMs: (ms: number) => void;
}) {
  return (
    <div className="space-y-2 rounded-md border p-3 text-xs">
      <div className="flex items-center justify-between">
        <Label htmlFor="spread-pref">Prefer even weekly subject spread</Label>
        <input
          id="spread-pref"
          type="checkbox"
          checked={preferEvenSpread}
          onChange={(e) => onChangePreferEvenSpread(e.currentTarget.checked)}
        />
      </div>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="solver-budget">Solver budget (ms)</Label>
        <NativeSelect
          id="solver-budget"
          value={String(maxDurationMs)}
          onChange={(e) => onChangeMaxDurationMs(Number(e.target.value))}
          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
        >
          <option value="2000">2,000 ms</option>
          <option value="5000">5,000 ms</option>
          <option value="10000">10,000 ms</option>
        </NativeSelect>
      </div>
    </div>
  );
}

export function TimetableGenerationProgress({
  status,
  progressPercent,
}: {
  status: string;
  progressPercent: number;
}) {
  return (
    <div className="space-y-1.5 rounded-md border p-3 text-xs">
      <div className="flex items-center justify-between font-medium">
        <span>Solver State: {status}</span>
        <span>{progressPercent}%</span>
      </div>
      <Progress value={progressPercent} aria-label="Timetable generation progress" />
    </div>
  );
}

export function TimetableGenerationDialog({
  onGenerate,
  status,
  progressPercent,
}: {
  onGenerate: (opts: { seed: number; maxDurationMs: number; preferEvenSpread: boolean }) => void;
  status?: string;
  progressPercent?: number;
}) {
  const [open, setOpen] = useState(false);
  const [preferEvenSpread, setPreferEvenSpread] = useState(true);
  const [maxDurationMs, setMaxDurationMs] = useState(5000);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <Sparkles className="mr-1.5 size-3.5" aria-hidden="true" />
        Auto-Generate Schedule
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Self-Hosted Constraint Solver</DialogTitle>
          <DialogDescription>
            Generates a conflict-free weekly timetable respecting locked slots, break windows, teacher availability, lab capacities, and double periods.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <TimetableConstraintEditor
            preferEvenSpread={preferEvenSpread}
            onChangePreferEvenSpread={setPreferEvenSpread}
            maxDurationMs={maxDurationMs}
            onChangeMaxDurationMs={setMaxDurationMs}
          />
          {status ? <TimetableGenerationProgress status={status} progressPercent={progressPercent ?? 0} /> : null}
        </div>
        <DialogFooter>
          <Button
            type="button"
            onClick={() => {
              onGenerate({ seed: 2026, maxDurationMs, preferEvenSpread });
              setOpen(false);
            }}
          >
            Run Constraint Solver
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TimetableVersionHistory({
  versions,
}: {
  versions: Array<{ id: string; versionNumber: number; status: string; hardConflictCount: number; isImmutable: boolean }>;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Version History</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {versions.map((v) => (
          <div key={v.id} className="flex items-center justify-between rounded-md border p-2">
            <span>Version v{v.versionNumber} {v.isImmutable ? "(Immutable)" : ""}</span>
            <Badge variant={v.status === "PUBLISHED" ? "default" : "outline"}>{v.status}</Badge>
          </div>
        ))}
        {versions.length === 0 ? <EmptyState title="No versions created" /> : null}
      </CardContent>
    </Card>
  );
}

export function TimetablePublicationDialog({
  hardConflictCount,
  onPublish,
}: {
  hardConflictCount: number;
  onPublish: () => void;
}) {
  const blocked = hardConflictCount > 0;
  return (
    <Button type="button" size="sm" variant="default" disabled={blocked} onClick={onPublish}>
      <CalendarCheck2 className="mr-1.5 size-3.5" aria-hidden="true" />
      {blocked ? `Publish Blocked (${hardConflictCount} Hard Conflicts)` : "Approve & Publish"}
    </Button>
  );
}

export function SubstituteTeacherSelector({
  candidates,
  onSelectSubstitute,
}: {
  candidates: SubstituteCandidateRecommendation[];
  onSelectSubstitute: (employeeId: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Recommended Substitute Teachers</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {candidates.map((c) => (
          <div key={c.employeeId} className="flex items-center justify-between gap-2 rounded-md border p-2">
            <div>
              <div className="font-medium">{c.displayName}</div>
              <div className="text-[11px] text-muted-foreground">
                {c.rejectionReason ? c.rejectionReason : c.reasons.join(" · ")}
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant={c.rejectionReason ? "outline" : "default"}
              disabled={Boolean(c.rejectionReason)}
              onClick={() => onSelectSubstitute(c.employeeId)}
            >
              {c.rejectionReason ? "Unavailable" : `Assign (${c.score})`}
            </Button>
          </div>
        ))}
        {candidates.length === 0 ? <EmptyState title="Select a period entry to rank eligible free teachers" /> : null}
      </CardContent>
    </Card>
  );
}

export function DailyTimetableView({
  dateIso,
  slots,
}: {
  dateIso: string;
  slots: Array<{
    id: string;
    startTime: string;
    endTime: string;
    subjectName: string;
    className: string;
    sectionName?: string | null;
    teacherName: string;
    roomCode?: string | null;
    activeOverride?: { overrideType: string; substituteTeacherName?: string | null; reason: string } | null;
  }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Daily Effective Schedule — {dateIso}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {slots.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5">
            <div>
              <div className="font-medium">
                {s.startTime}–{s.endTime} · {s.subjectName} ({s.className} {s.sectionName ?? ""})
              </div>
              <div className="text-xs text-muted-foreground">
                Teacher: {s.activeOverride?.substituteTeacherName ?? s.teacherName} · Room: {s.roomCode ?? "TBD"}
              </div>
            </div>
            {s.activeOverride ? (
              <Badge variant="secondary">Override: {s.activeOverride.overrideType}</Badge>
            ) : (
              <Badge variant="outline">Scheduled</Badge>
            )}
          </div>
        ))}
        {slots.length === 0 ? <EmptyState title="No published slots on this weekday" /> : null}
      </CardContent>
    </Card>
  );
}

export function TimetablePrintPreview({ publicationId }: { publicationId?: string | null }) {
  if (!publicationId) return null;
  return (
    <a href={`/api/v1/school/timetables/publications/${publicationId}/pdf`} target="_blank" rel="noreferrer">
      <Button type="button" size="sm" variant="outline">
        <Printer className="mr-1.5 size-3.5" aria-hidden="true" />
        Download Immutable PDF
      </Button>
    </a>
  );
}

export function TimetableBuilder({
  slots,
  initialEntries,
  teachers,
  rooms,
  onSaveEntries,
  onGenerate,
  onPublish,
  publicationId,
}: {
  slots: SolverSlotDefinition[];
  initialEntries: TimetableValidationEntry[];
  teachers: Array<{ id: string; label: string }>;
  rooms: Array<{ id: string; label: string }>;
  onSaveEntries?: (entries: TimetableValidationEntry[]) => void;
  onGenerate?: (opts: { seed: number; maxDurationMs: number; preferEvenSpread: boolean }) => void;
  onPublish?: () => void;
  publicationId?: string | null;
}) {
  const [history, setHistory] = useState<TimetableValidationEntry[][]>([initialEntries]);
  const [cursor, setCursor] = useState(0);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(initialEntries[0]?.id ?? null);

  const entries = history[cursor] ?? initialEntries;
  const teacherLookup = useMemo(() => Object.fromEntries(teachers.map((t) => [t.id, t.label])), [teachers]);
  const roomLookup = useMemo(() => Object.fromEntries(rooms.map((r) => [r.id, r.label])), [rooms]);

  const validation = useMemo(
    () =>
      validateTimetableVersion({
        entries,
        slots,
        requirements: [],
        enforceCompleteness: false,
      }),
    [entries, slots],
  );

  const commit = (next: TimetableValidationEntry[]) => {
    const sliced = history.slice(0, cursor + 1);
    setHistory([...sliced, next]);
    setCursor(sliced.length);
  };

  const handleMoveEntryToSlot = (entryId: string, targetSlot: SolverSlotDefinition) => {
    if (!targetSlot.isSchedulableTeaching || targetSlot.slotType !== "TEACHING") return;
    const next = entries.map((e) =>
      e.id === entryId && !e.isLocked
        ? {
            ...e,
            weekday: targetSlot.weekday,
            periodSlotId: targetSlot.periodSlotId,
            periodTemplateId: targetSlot.periodTemplateId,
            startTime: targetSlot.startTime,
            endTime: targetSlot.endTime,
            startMinute: targetSlot.startMinute,
            endMinute: targetSlot.endMinute,
            slotType: targetSlot.slotType,
            isSchedulableTeaching: targetSlot.isSchedulableTeaching,
            periodOrder: targetSlot.periodOrder,
          }
        : e,
    );
    commit(next);
  };

  const selectedEntry = entries.find((e) => e.id === selectedEntryId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={cursor === 0}
            aria-label="Undo schedule edit"
            onClick={() => setCursor((c) => Math.max(0, c - 1))}
          >
            <RotateCcw className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={cursor >= history.length - 1}
            aria-label="Redo schedule edit"
            onClick={() => setCursor((c) => Math.min(history.length - 1, c + 1))}
          >
            <RotateCw className="size-3.5" />
          </Button>
          <Badge variant={validation.hardConflictCount > 0 ? "destructive" : "secondary"}>
            Score {validation.softScore} · {validation.hardConflictCount} Hard Conflicts
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onGenerate ? <TimetableGenerationDialog onGenerate={onGenerate} /> : null}
          {onSaveEntries ? (
            <Button type="button" size="sm" variant="outline" onClick={() => onSaveEntries(entries)}>
              Save Draft
            </Button>
          ) : null}
          {onPublish ? (
            <TimetablePublicationDialog hardConflictCount={validation.hardConflictCount} onPublish={onPublish} />
          ) : null}
          <TimetablePrintPreview publicationId={publicationId} />
        </div>
      </div>

      {validation.hardConflictCount > 0 ? (
        <InlineAlert
          title="Publication Gate Active"
          message={`Resolve ${validation.hardConflictCount} hard conflict(s) before approving or publishing this version.`}
        />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <TimetableGrid
          slots={slots}
          entries={entries}
          teacherLookup={teacherLookup}
          roomLookup={roomLookup}
          selectedEntryId={selectedEntryId}
          onSelectEntry={setSelectedEntryId}
          onToggleLock={(id) => commit(entries.map((e) => (e.id === id ? { ...e, isLocked: !e.isLocked } : e)))}
          onDropEntry={handleMoveEntryToSlot}
          onKeyboardPlaceHere={(targetSlot) => {
            if (selectedEntryId) handleMoveEntryToSlot(selectedEntryId, targetSlot);
          }}
        />
        <div className="space-y-4">
          <TimetableInspector
            entry={selectedEntry}
            teachers={teachers}
            rooms={rooms}
            onUpdateEntry={(patch) => {
              if (!selectedEntry) return;
              commit(entries.map((e) => (e.id === selectedEntry.id ? { ...e, ...patch } : e)));
            }}
          />
          <TimetableConflictPanel conflicts={validation.conflicts} />
        </div>
      </div>
    </div>
  );
}
