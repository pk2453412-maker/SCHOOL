import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  ACADEMICS_QUEUE_NAME,
  academicsJobPayloadSchema,
  analyzeTimetableFeasibility,
  buildAcademicImportTemplateFile,
  calculateTeacherWorkloads,
  executeAcademicsBackgroundJob,
  generateTimetablePdf,
  parseCsvTable,
  parseXlsxBuffer,
  recommendSubstituteTeachers,
  serializeAcademicExportCsv,
  solveTimetableSchedule,
  validateTimetableVersion,
  type SolverRoomDefinition,
  type SolverSlotDefinition,
  type SolverTeacherRule,
  type SolverTeachingRequirement,
  type TimetableSolverInput,
} from "../src/index";

const schoolId = randomUUID();
const branchMain = randomUUID();
const branchEast = randomUUID();
const shiftId = randomUUID();
const tmplId = randomUUID();

function buildWeekSlots(branchId = branchMain): SolverSlotDefinition[] {
  const slots: SolverSlotDefinition[] = [];
  for (const weekday of [1, 2, 3, 4, 5]) {
    slots.push(
      {
        periodSlotId: `${branchId}-d${weekday}-asm`,
        periodTemplateId: tmplId,
        shiftId,
        branchId,
        weekday,
        periodOrder: 0,
        code: "ASM",
        label: "Assembly",
        startTime: "08:00",
        endTime: "08:15",
        startMinute: 480,
        endMinute: 495,
        slotType: "ASSEMBLY",
        isSchedulableTeaching: false,
      },
      {
        periodSlotId: `${branchId}-d${weekday}-p1`,
        periodTemplateId: tmplId,
        shiftId,
        branchId,
        weekday,
        periodOrder: 1,
        code: "P1",
        label: "Period 1",
        startTime: "08:15",
        endTime: "09:00",
        startMinute: 495,
        endMinute: 540,
        slotType: "TEACHING",
        isSchedulableTeaching: true,
      },
      {
        periodSlotId: `${branchId}-d${weekday}-p2`,
        periodTemplateId: tmplId,
        shiftId,
        branchId,
        weekday,
        periodOrder: 2,
        code: "P2",
        label: "Period 2",
        startTime: "09:00",
        endTime: "09:45",
        startMinute: 540,
        endMinute: 585,
        slotType: "TEACHING",
        isSchedulableTeaching: true,
      },
      {
        periodSlotId: `${branchId}-d${weekday}-brk`,
        periodTemplateId: tmplId,
        shiftId,
        branchId,
        weekday,
        periodOrder: 3,
        code: "BRK",
        label: "Short Break",
        startTime: "09:45",
        endTime: "10:00",
        startMinute: 585,
        endMinute: 600,
        slotType: "SHORT_BREAK",
        isSchedulableTeaching: false,
      },
      {
        periodSlotId: `${branchId}-d${weekday}-p3`,
        periodTemplateId: tmplId,
        shiftId,
        branchId,
        weekday,
        periodOrder: 4,
        code: "P3",
        label: "Period 3",
        startTime: "10:00",
        endTime: "10:45",
        startMinute: 600,
        endMinute: 645,
        slotType: "TEACHING",
        isSchedulableTeaching: true,
      },
      {
        periodSlotId: `${branchId}-d${weekday}-p4`,
        periodTemplateId: tmplId,
        shiftId,
        branchId,
        weekday,
        periodOrder: 5,
        code: "P4",
        label: "Period 4",
        startTime: "10:45",
        endTime: "11:30",
        startMinute: 645,
        endMinute: 690,
        slotType: "TEACHING",
        isSchedulableTeaching: true,
      },
    );
  }
  return slots;
}

const rooms: SolverRoomDefinition[] = [
  { id: "r-101", branchId: branchMain, code: "R-101", name: "Room 101", capacity: 45, roomType: "STANDARD_CLASSROOM", isShared: true, isActive: true },
  { id: "r-102", branchId: branchMain, code: "R-102", name: "Room 102", capacity: 45, roomType: "STANDARD_CLASSROOM", isShared: true, isActive: true },
  { id: "lab-sci", branchId: branchMain, code: "LAB-SCI", name: "Science Lab", capacity: 40, roomType: "SCIENCE_LAB", isShared: true, isActive: true },
];

const teachers: SolverTeacherRule[] = [
  {
    employeeId: "t-math",
    displayName: "Meera Kulkarni",
    qualifiedSubjectIds: ["sub-math"],
    eligibleGradeIds: ["g-8"],
    contractualMaxWeeklyPeriods: 18,
    preferredMaxWeeklyPeriods: 16,
    maxDailyPeriods: 4,
    maxConsecutivePeriods: 3,
    minBranchTravelMinutes: 30,
    isActive: true,
  },
  {
    employeeId: "t-eng",
    displayName: "Arjun Menon",
    qualifiedSubjectIds: ["sub-eng"],
    eligibleGradeIds: ["g-8"],
    contractualMaxWeeklyPeriods: 18,
    preferredMaxWeeklyPeriods: 16,
    maxDailyPeriods: 4,
    maxConsecutivePeriods: 3,
    minBranchTravelMinutes: 30,
    isActive: true,
  },
  {
    employeeId: "t-sci",
    displayName: "Priya Nair",
    qualifiedSubjectIds: ["sub-sci"],
    eligibleGradeIds: ["g-8"],
    contractualMaxWeeklyPeriods: 18,
    preferredMaxWeeklyPeriods: 16,
    maxDailyPeriods: 4,
    maxConsecutivePeriods: 3,
    minBranchTravelMinutes: 30,
    isActive: true,
  },
];

const requirements: SolverTeachingRequirement[] = [
  {
    assignmentId: "a-8a-math",
    branchId: branchMain,
    academicClassId: "c-8",
    gradeLevelId: "g-8",
    sectionId: "sec-8a",
    studentCount: 35,
    subjectId: "sub-math",
    subjectCode: "MATH",
    subjectName: "Mathematics",
    primaryTeacherEmployeeId: "t-math",
    requiredWeeklyPeriods: 4,
    consecutivePeriodsRequired: 1,
    maxPerDay: 2,
    homeroomClassroomId: "r-101",
    priority: 90,
  },
  {
    assignmentId: "a-8a-eng",
    branchId: branchMain,
    academicClassId: "c-8",
    gradeLevelId: "g-8",
    sectionId: "sec-8a",
    studentCount: 35,
    subjectId: "sub-eng",
    subjectCode: "ENG",
    subjectName: "English",
    primaryTeacherEmployeeId: "t-eng",
    requiredWeeklyPeriods: 3,
    consecutivePeriodsRequired: 1,
    maxPerDay: 2,
    homeroomClassroomId: "r-101",
    priority: 70,
  },
  {
    assignmentId: "a-8a-sci",
    branchId: branchMain,
    academicClassId: "c-8",
    gradeLevelId: "g-8",
    sectionId: "sec-8a",
    studentCount: 35,
    subjectId: "sub-sci",
    subjectCode: "SCI",
    subjectName: "Science Practical",
    primaryTeacherEmployeeId: "t-sci",
    requiredWeeklyPeriods: 2,
    consecutivePeriodsRequired: 2,
    maxPerDay: 2,
    requiredRoomType: "SCIENCE_LAB",
    priority: 95,
  },
  {
    assignmentId: "a-8b-math",
    branchId: branchMain,
    academicClassId: "c-8",
    gradeLevelId: "g-8",
    sectionId: "sec-8b",
    studentCount: 36,
    subjectId: "sub-math",
    subjectCode: "MATH",
    subjectName: "Mathematics",
    primaryTeacherEmployeeId: "t-math",
    requiredWeeklyPeriods: 4,
    consecutivePeriodsRequired: 1,
    maxPerDay: 2,
    homeroomClassroomId: "r-102",
    priority: 85,
  },
];

describe("Phase 19 @arclivo/academics Core Solver, Conflict Engine, Substitutes, Workload & Exports", () => {
  it("solves multi-section timetable cleanly with double lab block, break exclusion, and deterministic seed", () => {
    const slots = buildWeekSlots(branchMain);
    const lockedEntryId = randomUUID();
    const firstSlot = slots.find((s) => s.weekday === 1 && s.periodOrder === 1)!;

    const baseInput: TimetableSolverInput = {
      schoolId,
      effectiveFrom: "2026-04-01",
      effectiveTo: "2027-03-31",
      slots,
      rooms,
      teachers,
      availabilities: [
        {
          employeeId: "t-math",
          branchId: branchMain,
          weekday: 5,
          startMinute: 495,
          endMinute: 540,
          availabilityType: "UNAVAILABLE",
          isHardConstraint: true,
        },
      ],
      requirements,
      lockedEntries: [
        {
          id: lockedEntryId,
          branchId: branchMain,
          shiftId,
          periodTemplateId: tmplId,
          periodSlotId: firstSlot.periodSlotId,
          weekday: 1,
          startTime: firstSlot.startTime,
          endTime: firstSlot.endTime,
          startMinute: firstSlot.startMinute,
          endMinute: firstSlot.endMinute,
          academicClassId: "c-8",
          sectionId: "sec-8a",
          subjectId: "sub-math",
          subjectCode: "MATH",
          subjectName: "Mathematics",
          primaryTeacherEmployeeId: "t-math",
          classroomId: "r-101",
          roomPolicy: "FIXED_HOMEROOM",
          activityType: "THEORY",
          effectiveFrom: "2026-04-01",
          effectiveTo: "2027-03-31",
          isLocked: true,
        },
      ],
      options: { seed: 2026, maxDurationMs: 5000, maxIterations: 20000 },
    };

    const resA = solveTimetableSchedule(baseInput);
    const resB = solveTimetableSchedule(baseInput);

    expect(resA.status).toBe("COMPLETED");
    expect(resA.validation.validForPublication).toBe(true);
    expect(resA.validation.hardConflictCount).toBe(0);
    expect(resA.entries).toHaveLength(13); // 4 + 3 + 2 + 4 total periods (including 1 locked MATH slot)
    expect(resA.entries.find((e) => e.id === lockedEntryId)).toBeDefined();
    expect(resA.entries.every((e) => e.slotType !== "ASSEMBLY" && e.slotType !== "SHORT_BREAK")).toBe(true);

    // Consecutive lab entries must sit on same weekday in SCIENCE_LAB
    const sciEntries = resA.entries.filter((e) => e.subjectId === "sub-sci");
    expect(sciEntries).toHaveLength(2);
    expect(sciEntries[0]!.weekday).toBe(sciEntries[1]!.weekday);
    expect(sciEntries[0]!.classroomId).toBe("lab-sci");

    // Math teacher never placed in unavailable Friday P1
    expect(resA.entries.some((e) => e.primaryTeacherEmployeeId === "t-math" && e.weekday === 5 && e.periodOrder === 1)).toBe(false);

    // Determinism across identical seeds
    expect(resA.entries.map((e) => `${e.sectionId}:${e.subjectId}:${e.weekday}:${e.periodOrder}`)).toEqual(
      resB.entries.map((e) => `${e.sectionId}:${e.subjectId}:${e.weekday}:${e.periodOrder}`),
    );
  });

  it("reports explicit PROVEN INFEASIBLE diagnostics without silently relaxing hard constraints", () => {
    const slots = buildWeekSlots(branchMain);
    const infeasibleInput: TimetableSolverInput = {
      schoolId,
      effectiveFrom: "2026-04-01",
      effectiveTo: "2027-03-31",
      slots,
      rooms,
      teachers: [
        {
          ...teachers[0]!,
          contractualMaxWeeklyPeriods: 6,
        },
      ],
      availabilities: [],
      requirements: [
        {
          ...requirements[0]!,
          requiredWeeklyPeriods: 8,
        },
      ],
      lockedEntries: [],
      options: { seed: 7, maxDurationMs: 2000, maxIterations: 5000 },
    };

    const bottlenecks = analyzeTimetableFeasibility(infeasibleInput);
    expect(bottlenecks.some((b) => b.code === "TEACHER_OVER_CONTRACTUAL_CAP")).toBe(true);
    const result = solveTimetableSchedule(infeasibleInput);
    expect(result.status).toBe("INFEASIBLE");
    expect(result.validation.validForPublication).toBe(false);
  });

  it("handles cancellation, cross-section teaching group overlaps, and cross-branch travel buffer checks", () => {
    const slotsMain = buildWeekSlots(branchMain);
    const slotsEast = buildWeekSlots(branchEast);

    const cancelResult = solveTimetableSchedule(
      {
        schoolId,
        effectiveFrom: "2026-04-01",
        effectiveTo: "2027-03-31",
        slots: slotsMain,
        rooms,
        teachers,
        availabilities: [],
        requirements,
        lockedEntries: [],
        options: { seed: 1, maxDurationMs: 5000, maxIterations: 20000 },
      },
      { shouldCancel: () => true },
    );
    expect(cancelResult.status).toBe("CANCELLED");

    // Cross-section teaching group overlap + cross-branch travel gap < 30m
    const p1Main = slotsMain.find((s) => s.weekday === 1 && s.periodOrder === 1)!;
    const p2East = slotsEast.find((s) => s.weekday === 1 && s.periodOrder === 2)!; // 09:00 starts immediately as p1 ends 09:00 (0m travel gap!)
    const report = validateTimetableVersion({
      slots: [...slotsMain, ...slotsEast],
      rooms: [...rooms, { id: "r-east-1", branchId: branchEast, code: "E-1", name: "East 1", capacity: 40, roomType: "STANDARD_CLASSROOM", isShared: true, isActive: true }],
      teachers,
      entries: [
        {
          id: "e-tg",
          branchId: branchMain,
          shiftId,
          periodTemplateId: tmplId,
          periodSlotId: p1Main.periodSlotId,
          weekday: 1,
          startTime: p1Main.startTime,
          endTime: p1Main.endTime,
          startMinute: p1Main.startMinute,
          endMinute: p1Main.endMinute,
          academicClassId: "c-8",
          teachingGroupId: "tg-cs",
          memberSectionIds: ["sec-8a", "sec-8b"],
          subjectId: "sub-math",
          primaryTeacherEmployeeId: "t-math",
          classroomId: "r-101",
          roomPolicy: "COMBINED_GROUP",
          activityType: "ELECTIVE",
          effectiveFrom: "2026-04-01",
          effectiveTo: "2027-03-31",
          isLocked: false,
        },
        {
          id: "e-sec-8b",
          branchId: branchMain,
          shiftId,
          periodTemplateId: tmplId,
          periodSlotId: p1Main.periodSlotId,
          weekday: 1,
          startTime: p1Main.startTime,
          endTime: p1Main.endTime,
          startMinute: p1Main.startMinute,
          endMinute: p1Main.endMinute,
          academicClassId: "c-8",
          sectionId: "sec-8b",
          subjectId: "sub-eng",
          primaryTeacherEmployeeId: "t-eng",
          classroomId: "r-102",
          roomPolicy: "FIXED_HOMEROOM",
          activityType: "THEORY",
          effectiveFrom: "2026-04-01",
          effectiveTo: "2027-03-31",
          isLocked: false,
        },
        {
          id: "e-east-travel",
          branchId: branchEast,
          shiftId,
          periodTemplateId: tmplId,
          periodSlotId: p2East.periodSlotId,
          weekday: 1,
          startTime: p2East.startTime,
          endTime: p2East.endTime,
          startMinute: p2East.startMinute,
          endMinute: p2East.endMinute,
          academicClassId: "c-8",
          sectionId: "sec-8c",
          subjectId: "sub-math",
          primaryTeacherEmployeeId: "t-math",
          classroomId: "r-east-1",
          roomPolicy: "FIXED_HOMEROOM",
          activityType: "THEORY",
          effectiveFrom: "2026-04-01",
          effectiveTo: "2027-03-31",
          isLocked: false,
        },
      ],
    });
    expect(report.conflicts.some((c) => c.category === "STUDENT_GROUP_OVERLAP")).toBe(true);
    expect(report.conflicts.some((c) => c.category === "CROSS_BRANCH_TRAVEL_CONFLICT")).toBe(true);
  });

  it("computes teacher workloads, recommends/blocks substitutes, and builds safe CSV/XLSX/PDF/BullMQ jobs", async () => {
    const slots = buildWeekSlots(branchMain);
    const p1 = slots.find((s) => s.weekday === 1 && s.periodOrder === 1)!;
    const entry = {
      id: "e-target",
      branchId: branchMain,
      shiftId,
      periodTemplateId: tmplId,
      periodSlotId: p1.periodSlotId,
      weekday: 1,
      startTime: p1.startTime,
      endTime: p1.endTime,
      startMinute: p1.startMinute,
      endMinute: p1.endMinute,
      academicClassId: "c-8",
      sectionId: "sec-8a",
      subjectId: "sub-eng",
      primaryTeacherEmployeeId: "t-eng",
      classroomId: "r-101",
      roomPolicy: "FIXED_HOMEROOM" as const,
      activityType: "THEORY",
      effectiveFrom: "2026-04-01",
      effectiveTo: "2027-03-31",
      isLocked: false,
    };

    const workloads = calculateTeacherWorkloads({
      teachers,
      requiredWeeklyPeriodsByTeacher: { "t-eng": 3 },
      entries: [entry],
      totalTeachingSlotsPerBranchWeek: 20,
    });
    expect(workloads.find((w) => w.employeeId === "t-eng")?.scheduledWeeklyPeriods).toBe(1);

    const subs = recommendSubstituteTeachers({
      targetEntry: entry,
      gradeLevelId: "g-8",
      teachers,
      availabilities: [
        {
          employeeId: "t-sci",
          branchId: branchMain,
          weekday: 1,
          startMinute: p1.startMinute,
          endMinute: p1.endMinute,
          availabilityType: "UNAVAILABLE",
          isHardConstraint: true,
        },
      ],
      activeDayEntries: [entry],
      weeklyScheduledCounts: { "t-math": 4, "t-sci": 2 },
    });
    const mathSub = subs.find((s) => s.employeeId === "t-math");
    const sciSub = subs.find((s) => s.employeeId === "t-sci");
    expect(mathSub?.rejectionReason).toBeNull();
    expect(sciSub?.rejectionReason).toContain("unavailable");

    const csvSafe = serializeAcademicExportCsv(["col"], [["=SUM(1,2)"]]);
    expect(csvSafe).toContain("'=SUM(1,2)");
    const xlsxBuf = buildAcademicImportTemplateFile("SUBJECTS", "xlsx");
    const parsedXlsx = parseXlsxBuffer(xlsxBuf);
    expect(parsedXlsx.rows.length).toBe(2);
    const csvBuf = buildAcademicImportTemplateFile("TIMETABLE", "csv");
    expect(parseCsvTable(csvBuf.toString("utf8")).rows.length).toBe(2);

    const pdf = await generateTimetablePdf({
      schoolName: "St. Xavier Academy",
      branchName: "Main Campus",
      sessionName: "2026-27",
      timetableTitle: "Master Schedule A",
      versionNumber: 1,
      effectiveRange: "2026-04-01 to 2027-03-31",
      viewType: "CLASS_TIMETABLE",
      subjectTitle: "Class VIII - Section A",
      rows: [
        {
          weekdayLabel: "Mon",
          startTime: "08:15",
          endTime: "09:00",
          periodLabel: "P1",
          subjectLabel: "Mathematics",
          sectionOrGroupLabel: "VIII-A",
          teacherLabel: "Meera Kulkarni",
          roomLabel: "R-101",
        },
      ],
      generatedAt: "2026-12-22T00:00:00Z",
    });
    expect(pdf.buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(pdf.snapshotHash).toHaveLength(64);

    expect(ACADEMICS_QUEUE_NAME).toBe("arclivo-academics");
    expect(() =>
      academicsJobPayloadSchema.parse({ schoolId, salary: 12345 }),
    ).toThrow();
    const jobRes = await executeAcademicsBackgroundJob("timetable.generate", { schoolId });
    expect(jobRes.status).toBe("DEFERRED_TO_APP_SERVICE");
  });
});
