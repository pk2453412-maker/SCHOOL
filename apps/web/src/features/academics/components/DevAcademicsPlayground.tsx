"use client";

import React, { useMemo, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { solveTimetableSchedule } from "@arclivo/academics/solver";
import type { SolverRoomDefinition, SolverSlotDefinition, SolverTeacherRule, SolverTeachingRequirement } from "@arclivo/academics/types";
import { TimetableBuilder } from "./TimetableWorkspaceComponents";
import { TeacherWorkloadChart } from "./AcademicFacultyAndFacilities";
import { calculateTeacherWorkloads } from "@arclivo/academics/workload";

interface DemoSchoolPreset {
  key: string;
  schoolName: string;
  branchName: string;
  shiftLabel: string;
  seed: number;
  classLabel: string;
  teacherNames: Record<string, string>;
  slots: SolverSlotDefinition[];
  rooms: SolverRoomDefinition[];
  teachers: SolverTeacherRule[];
  requirements: SolverTeachingRequirement[];
}

function buildDemoSlots(branchId: string, shiftStartHour: number): SolverSlotDefinition[] {
  const slots: SolverSlotDefinition[] = [];
  for (const weekday of [1, 2, 3, 4, 5]) {
    const p1Start = shiftStartHour * 60 + 15;
    slots.push(
      {
        periodSlotId: `${branchId}-${weekday}-asm`,
        periodTemplateId: `${branchId}-tmpl`,
        shiftId: `${branchId}-shift`,
        branchId,
        weekday,
        periodOrder: 0,
        code: "ASM",
        label: "Assembly",
        startTime: `${String(shiftStartHour).padStart(2, "0")}:00`,
        endTime: `${String(shiftStartHour).padStart(2, "0")}:15`,
        startMinute: shiftStartHour * 60,
        endMinute: p1Start,
        slotType: "ASSEMBLY",
        isSchedulableTeaching: false,
      },
      {
        periodSlotId: `${branchId}-${weekday}-p1`,
        periodTemplateId: `${branchId}-tmpl`,
        shiftId: `${branchId}-shift`,
        branchId,
        weekday,
        periodOrder: 1,
        code: "P1",
        label: "Period 1",
        startTime: `${String(Math.floor(p1Start / 60)).padStart(2, "0")}:15`,
        endTime: `${String(Math.floor((p1Start + 45) / 60)).padStart(2, "0")}:00`,
        startMinute: p1Start,
        endMinute: p1Start + 45,
        slotType: "TEACHING",
        isSchedulableTeaching: true,
      },
      {
        periodSlotId: `${branchId}-${weekday}-p2`,
        periodTemplateId: `${branchId}-tmpl`,
        shiftId: `${branchId}-shift`,
        branchId,
        weekday,
        periodOrder: 2,
        code: "P2",
        label: "Period 2",
        startTime: `${String(Math.floor((p1Start + 45) / 60)).padStart(2, "0")}:00`,
        endTime: `${String(Math.floor((p1Start + 90) / 60)).padStart(2, "0")}:45`,
        startMinute: p1Start + 45,
        endMinute: p1Start + 90,
        slotType: "TEACHING",
        isSchedulableTeaching: true,
      },
      {
        periodSlotId: `${branchId}-${weekday}-brk`,
        periodTemplateId: `${branchId}-tmpl`,
        shiftId: `${branchId}-shift`,
        branchId,
        weekday,
        periodOrder: 3,
        code: "BRK",
        label: "Recess",
        startTime: `${String(Math.floor((p1Start + 90) / 60)).padStart(2, "0")}:45`,
        endTime: `${String(Math.floor((p1Start + 105) / 60)).padStart(2, "0")}:00`,
        startMinute: p1Start + 90,
        endMinute: p1Start + 105,
        slotType: "SHORT_BREAK",
        isSchedulableTeaching: false,
      },
      {
        periodSlotId: `${branchId}-${weekday}-p3`,
        periodTemplateId: `${branchId}-tmpl`,
        shiftId: `${branchId}-shift`,
        branchId,
        weekday,
        periodOrder: 4,
        code: "P3",
        label: "Period 3",
        startTime: `${String(Math.floor((p1Start + 105) / 60)).padStart(2, "0")}:00`,
        endTime: `${String(Math.floor((p1Start + 150) / 60)).padStart(2, "0")}:45`,
        startMinute: p1Start + 105,
        endMinute: p1Start + 150,
        slotType: "TEACHING",
        isSchedulableTeaching: true,
      },
    );
  }
  return slots;
}

const DEMO_PRESETS: DemoSchoolPreset[] = [
  {
    key: "school-a",
    schoolName: "School A · Sunrise Public School",
    branchName: "Main Campus",
    shiftLabel: "08:00 AM Morning Shift",
    seed: 101,
    classLabel: "Class VIII - Section A",
    teacherNames: { "t-a1": "Meera Kulkarni", "t-a2": "Arjun Menon", "t-a3": "Priya Nair" },
    slots: buildDemoSlots("b-a", 8),
    rooms: [
      { id: "r-a101", branchId: "b-a", code: "R-101", name: "Room 101", capacity: 45, roomType: "STANDARD_CLASSROOM", isShared: true, isActive: true },
      { id: "lab-a1", branchId: "b-a", code: "LAB-SCI", name: "Science Lab", capacity: 40, roomType: "SCIENCE_LAB", isShared: true, isActive: true },
    ],
    teachers: [
      { employeeId: "t-a1", displayName: "Meera Kulkarni", qualifiedSubjectIds: ["s-math"], eligibleGradeIds: [], contractualMaxWeeklyPeriods: 24, preferredMaxWeeklyPeriods: 20, maxDailyPeriods: 4, maxConsecutivePeriods: 3, minBranchTravelMinutes: 30, isActive: true },
      { employeeId: "t-a2", displayName: "Arjun Menon", qualifiedSubjectIds: ["s-eng"], eligibleGradeIds: [], contractualMaxWeeklyPeriods: 24, preferredMaxWeeklyPeriods: 20, maxDailyPeriods: 4, maxConsecutivePeriods: 3, minBranchTravelMinutes: 30, isActive: true },
      { employeeId: "t-a3", displayName: "Priya Nair", qualifiedSubjectIds: ["s-sci"], eligibleGradeIds: [], contractualMaxWeeklyPeriods: 24, preferredMaxWeeklyPeriods: 20, maxDailyPeriods: 4, maxConsecutivePeriods: 3, minBranchTravelMinutes: 30, isActive: true },
    ],
    requirements: [
      { assignmentId: "req-a1", branchId: "b-a", academicClassId: "c-8", sectionId: "sec-8a", studentCount: 36, subjectId: "s-math", subjectCode: "MATH", subjectName: "Mathematics", primaryTeacherEmployeeId: "t-a1", requiredWeeklyPeriods: 4, consecutivePeriodsRequired: 1, maxPerDay: 2, homeroomClassroomId: "r-a101", priority: 85 },
      { assignmentId: "req-a2", branchId: "b-a", academicClassId: "c-8", sectionId: "sec-8a", studentCount: 36, subjectId: "s-eng", subjectCode: "ENG", subjectName: "English", primaryTeacherEmployeeId: "t-a2", requiredWeeklyPeriods: 3, consecutivePeriodsRequired: 1, maxPerDay: 2, homeroomClassroomId: "r-a101", priority: 70 },
      { assignmentId: "req-a3", branchId: "b-a", academicClassId: "c-8", sectionId: "sec-8a", studentCount: 36, subjectId: "s-sci", subjectCode: "SCI", subjectName: "Science Lab", primaryTeacherEmployeeId: "t-a3", requiredWeeklyPeriods: 2, consecutivePeriodsRequired: 2, maxPerDay: 2, requiredRoomType: "SCIENCE_LAB", priority: 95 },
    ],
  },
  {
    key: "school-b",
    schoolName: "School B · Green Valley International",
    branchName: "Senior Wing",
    shiftLabel: "09:00 AM Regular Shift",
    seed: 202,
    classLabel: "Class XI - Science",
    teacherNames: { "t-b1": "Dr. Kavita Rao", "t-b2": "Rohan Bose" },
    slots: buildDemoSlots("b-b", 9),
    rooms: [
      { id: "r-b201", branchId: "b-b", code: "R-201", name: "Hall 201", capacity: 45, roomType: "STANDARD_CLASSROOM", isShared: true, isActive: true },
      { id: "lab-bcs", branchId: "b-b", code: "LAB-CS", name: "CS Studio", capacity: 40, roomType: "COMPUTER_LAB", isShared: true, isActive: true },
    ],
    teachers: [
      { employeeId: "t-b1", displayName: "Dr. Kavita Rao", qualifiedSubjectIds: ["s-phy"], eligibleGradeIds: [], contractualMaxWeeklyPeriods: 22, preferredMaxWeeklyPeriods: 18, maxDailyPeriods: 4, maxConsecutivePeriods: 3, minBranchTravelMinutes: 30, isActive: true },
      { employeeId: "t-b2", displayName: "Rohan Bose", qualifiedSubjectIds: ["s-cs"], eligibleGradeIds: [], contractualMaxWeeklyPeriods: 22, preferredMaxWeeklyPeriods: 18, maxDailyPeriods: 4, maxConsecutivePeriods: 3, minBranchTravelMinutes: 30, isActive: true },
    ],
    requirements: [
      { assignmentId: "req-b1", branchId: "b-b", academicClassId: "c-11", sectionId: "sec-11s", studentCount: 34, subjectId: "s-phy", subjectCode: "PHY", subjectName: "Physics", primaryTeacherEmployeeId: "t-b1", requiredWeeklyPeriods: 4, consecutivePeriodsRequired: 1, maxPerDay: 2, homeroomClassroomId: "r-b201", priority: 90 },
      { assignmentId: "req-b2", branchId: "b-b", academicClassId: "c-11", sectionId: "sec-11s", studentCount: 34, subjectId: "s-cs", subjectCode: "CS", subjectName: "Computer Lab", primaryTeacherEmployeeId: "t-b2", requiredWeeklyPeriods: 2, consecutivePeriodsRequired: 2, maxPerDay: 2, requiredRoomType: "COMPUTER_LAB", priority: 85 },
    ],
  },
  {
    key: "school-c",
    schoolName: "School C · Riverdale Model Academy",
    branchName: "STEM Campus",
    shiftLabel: "10:00 AM Shift",
    seed: 303,
    classLabel: "Class XII - Elective Computing",
    teacherNames: { "t-c1": "Ananya Iyer", "t-c2": "Siddharth Das" },
    slots: buildDemoSlots("b-c", 10),
    rooms: [
      { id: "r-c301", branchId: "b-c", code: "R-301", name: "Room 301", capacity: 45, roomType: "STANDARD_CLASSROOM", isShared: true, isActive: true },
    ],
    teachers: [
      { employeeId: "t-c1", displayName: "Ananya Iyer", qualifiedSubjectIds: ["s-eco"], eligibleGradeIds: [], contractualMaxWeeklyPeriods: 22, preferredMaxWeeklyPeriods: 18, maxDailyPeriods: 4, maxConsecutivePeriods: 3, minBranchTravelMinutes: 30, isActive: true },
      { employeeId: "t-c2", displayName: "Siddharth Das", qualifiedSubjectIds: ["s-acc"], eligibleGradeIds: [], contractualMaxWeeklyPeriods: 22, preferredMaxWeeklyPeriods: 18, maxDailyPeriods: 4, maxConsecutivePeriods: 3, minBranchTravelMinutes: 30, isActive: true },
    ],
    requirements: [
      { assignmentId: "req-c1", branchId: "b-c", academicClassId: "c-12", sectionId: "sec-12c", studentCount: 38, subjectId: "s-eco", subjectCode: "ECO", subjectName: "Economics", primaryTeacherEmployeeId: "t-c1", requiredWeeklyPeriods: 3, consecutivePeriodsRequired: 1, maxPerDay: 2, homeroomClassroomId: "r-c301", priority: 80 },
      { assignmentId: "req-c2", branchId: "b-c", academicClassId: "c-12", sectionId: "sec-12c", studentCount: 38, subjectId: "s-acc", subjectCode: "ACC", subjectName: "Accountancy", primaryTeacherEmployeeId: "t-c2", requiredWeeklyPeriods: 3, consecutivePeriodsRequired: 1, maxPerDay: 2, homeroomClassroomId: "r-c301", priority: 75 },
    ],
  },
];

export function DevAcademicsPlayground() {
  const [activeKey, setActiveKey] = useState("school-a");
  const preset = DEMO_PRESETS.find((p) => p.key === activeKey) ?? DEMO_PRESETS[0]!;

  const solved = useMemo(
    () =>
      solveTimetableSchedule({
        schoolId: `demo-${preset.key}`,
        effectiveFrom: "2026-04-01",
        effectiveTo: "2027-03-31",
        slots: preset.slots,
        rooms: preset.rooms,
        teachers: preset.teachers,
        availabilities: [],
        requirements: preset.requirements,
        lockedEntries: [],
        options: { seed: preset.seed, maxDurationMs: 2500, maxIterations: 10000 },
      }),
    [preset],
  );

  const workloads = useMemo(
    () =>
      calculateTeacherWorkloads({
        teachers: preset.teachers,
        requiredWeeklyPeriodsByTeacher: {},
        entries: solved.entries,
        totalTeachingSlotsPerBranchWeek: 15,
      }),
    [preset, solved.entries],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {DEMO_PRESETS.map((p) => (
          <Button
            key={p.key}
            type="button"
            variant={p.key === activeKey ? "default" : "outline"}
            onClick={() => setActiveKey(p.key)}
          >
            {p.schoolName}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">{preset.schoolName} — {preset.branchName}</CardTitle>
            <div className="flex gap-2">
              <Badge variant="outline">{preset.shiftLabel}</Badge>
              <Badge variant="secondary">Solver: {solved.status} ({solved.stats.scheduledSlots} slots)</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <TimetableBuilder
            key={preset.key}
            slots={preset.slots}
            initialEntries={solved.entries}
            teachers={preset.teachers.map((t) => ({ id: t.employeeId, label: t.displayName }))}
            rooms={preset.rooms.map((r) => ({ id: r.id, label: `${r.name} (${r.code})` }))}
          />
        </CardContent>
      </Card>

      <TeacherWorkloadChart workloads={workloads} />
    </div>
  );
}
