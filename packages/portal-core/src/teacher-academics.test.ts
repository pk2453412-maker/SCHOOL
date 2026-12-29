import { describe, expect, it } from "vitest";
import {
  buildTeacherClassDetailHref,
  formatStudentAttendancePercent,
  getIsoWeekBounds,
  isValidIsoCalendarDate,
  naturalCompareRollNumber,
  parseTeacherClassRouteParam,
  resolveScheduleHeroState,
  selectAuthorizedTeacherClass,
  shiftIsoCalendarDate,
  summarizeTeacherClasses,
} from "./teacher-academics";

describe("Teacher Portal Phase 2 shared domain helpers", () => {
  it("parses class route params cleanly without dropping sectionId", () => {
    expect(parseTeacherClassRouteParam("class-8", "sec-b")).toEqual({
      academicClassId: "class-8",
      sectionId: "sec-b",
    });
    expect(parseTeacherClassRouteParam("class-8:sec-b")).toEqual({
      academicClassId: "class-8",
      sectionId: "sec-b",
    });
    expect(parseTeacherClassRouteParam("class-8--sec-b")).toEqual({
      academicClassId: "class-8",
      sectionId: "sec-b",
    });
    expect(parseTeacherClassRouteParam("class-8:all")).toEqual({
      academicClassId: "class-8",
      sectionId: null,
    });
    expect(buildTeacherClassDetailHref("class-8", "sec-b")).toBe(
      "/portal/teacher/classes/class-8?sectionId=sec-b",
    );
    expect(buildTeacherClassDetailHref("class-8", null)).toBe("/portal/teacher/classes/class-8");
  });

  it("never falls back to classes[0] on wrong class/section or ambiguous sections", () => {
    const classes = [
      { academicClassId: "c-8", sectionId: "sec-a", label: "Grade 8 A" },
      { academicClassId: "c-8", sectionId: "sec-b", label: "Grade 8 B" },
    ];

    expect(selectAuthorizedTeacherClass(classes, "c-8", "sec-b")).toEqual({
      match: classes[1],
      ambiguousSections: [],
    });
    // Missing sectionId when teaching multiple sections returns ambiguity, never sec-a
    expect(selectAuthorizedTeacherClass(classes, "c-8")).toEqual({
      match: null,
      ambiguousSections: classes,
    });
    // Unassigned section returns null match
    expect(selectAuthorizedTeacherClass(classes, "c-8", "sec-z")).toEqual({
      match: null,
      ambiguousSections: [],
    });
    // Unassigned class returns null match
    expect(selectAuthorizedTeacherClass(classes, "c-9", "sec-a")).toEqual({
      match: null,
      ambiguousSections: [],
    });
  });

  it("deduplicates grouped class summaries accurately across branch and session", () => {
    const summary = summarizeTeacherClasses([
      {
        branchId: "br-1",
        academicSessionId: "ses-1",
        academicClassId: "c-8",
        sectionId: "sec-a",
        isClassTeacher: true,
        studentCount: 40,
        subjects: [{ subjectId: "math" }, { subjectId: "sci" }],
      },
      {
        branchId: "br-1",
        academicSessionId: "ses-1",
        academicClassId: "c-8",
        sectionId: "sec-a",
        isClassTeacher: true,
        studentCount: 40,
        subjects: [{ subjectId: "math" }],
      },
      {
        branchId: "br-1",
        academicSessionId: "ses-1",
        academicClassId: "c-8",
        sectionId: "sec-b",
        isClassTeacher: false,
        studentCount: 38,
        subjects: [{ subjectId: "math" }],
      },
    ]);

    expect(summary).toEqual({
      assignedClassesCount: 2,
      totalStudentsCount: 78,
      assignedSubjectsCount: 2,
      homeroomClassesCount: 1,
    });
  });

  it("sorts roll numbers naturally and formats attendance percentages", () => {
    const sorted = ["10", "2", "10B", null, "1", "10A", ""].sort(naturalCompareRollNumber);
    expect(sorted).toEqual(["1", "2", "10", "10A", "10B", null, ""]);

    expect(formatStudentAttendancePercent(null)).toBe("—");
    expect(formatStudentAttendancePercent(undefined)).toBe("—");
    expect(formatStudentAttendancePercent(95.44)).toBe("95.4%");
    expect(formatStudentAttendancePercent(100)).toBe("100%");
  });

  it("validates strict calendar dates and computes year-boundary ISO weeks safely", () => {
    expect(isValidIsoCalendarDate("2024-02-29")).toBe(true);
    expect(isValidIsoCalendarDate("2026-02-29")).toBe(false);
    expect(isValidIsoCalendarDate("2026-02-30")).toBe(false);
    expect(isValidIsoCalendarDate("2026-13-01")).toBe(false);
    expect(isValidIsoCalendarDate("invalid")).toBe(false);

    expect(shiftIsoCalendarDate("2026-12-30", 3)).toBe("2027-01-02");
    expect(getIsoWeekBounds("2026-12-31")).toEqual({
      weekStartIso: "2026-12-28",
      weekEndIso: "2027-01-03",
      weekDates: [
        "2026-12-28",
        "2026-12-29",
        "2026-12-30",
        "2026-12-31",
        "2027-01-01",
        "2027-01-02",
        "2027-01-03",
      ],
    });
  });

  it("synchronizes schedule hero state across period boundaries, overrides, holidays, and future dates", () => {
    const periods = [
      {
        id: "p1",
        startTime: "09:00",
        endTime: "09:45",
        startMinute: 540,
        endMinute: 585,
        kind: "REGULAR",
        subjectName: "Mathematics",
        className: "Grade 8",
        sectionName: "A",
        roomCode: "204",
      },
      {
        id: "p2",
        startTime: "10:00",
        endTime: "10:45",
        startMinute: 600,
        endMinute: 645,
        kind: "CANCELLED",
        subjectName: "Science",
        className: "Grade 8",
        sectionName: "B",
        roomCode: "LAB",
      },
      {
        id: "p3",
        startTime: "11:00",
        endTime: "11:45",
        startMinute: 660,
        endMinute: 705,
        kind: "SUBSTITUTE",
        subjectName: "Physics",
        className: "Grade 9",
        sectionName: "A",
        roomCode: "102",
      },
    ];

    // Before first period (08:30 IST = 03:00Z)
    const before = resolveScheduleHeroState({
      selectedDateIso: "2026-12-28",
      actualTodayIso: "2026-12-28",
      schoolTimezone: "Asia/Kolkata",
      isHoliday: false,
      holidayTitle: null,
      isWeekend: false,
      hasTeachingAssignment: true,
      periods,
      now: new Date("2026-12-28T03:00:00.000Z"),
    });
    expect(before.scheduleState).toBe("NEXT");
    expect(before.currentPeriod).toBeNull();
    expect(before.nextPeriod?.id).toBe("p1");

    // Exact start (09:00 IST = 03:30Z) -> skips cancelled p2 and sets nextPeriod = p3
    const duringP1 = resolveScheduleHeroState({
      selectedDateIso: "2026-12-28",
      actualTodayIso: "2026-12-28",
      schoolTimezone: "Asia/Kolkata",
      isHoliday: false,
      holidayTitle: null,
      isWeekend: false,
      hasTeachingAssignment: true,
      periods,
      now: new Date("2026-12-28T03:30:00.000Z"),
    });
    expect(duringP1.scheduleState).toBe("CURRENT");
    expect(duringP1.currentPeriod?.id).toBe("p1");
    expect(duringP1.nextPeriod?.id).toBe("p3");

    // Exact end of p1 (09:45 IST = 04:15Z) -> not current, next is p3
    const atEndP1 = resolveScheduleHeroState({
      selectedDateIso: "2026-12-28",
      actualTodayIso: "2026-12-28",
      schoolTimezone: "Asia/Kolkata",
      isHoliday: false,
      holidayTitle: null,
      isWeekend: false,
      hasTeachingAssignment: true,
      periods,
      now: new Date("2026-12-28T04:15:00.000Z"),
    });
    expect(atEndP1.scheduleState).toBe("NEXT");
    expect(atEndP1.currentPeriod).toBeNull();
    expect(atEndP1.nextPeriod?.id).toBe("p3");

    // After final active period -> COMPLETE
    const afterAll = resolveScheduleHeroState({
      selectedDateIso: "2026-12-28",
      actualTodayIso: "2026-12-28",
      schoolTimezone: "Asia/Kolkata",
      isHoliday: false,
      holidayTitle: null,
      isWeekend: false,
      hasTeachingAssignment: true,
      periods,
      now: new Date("2026-12-28T07:00:00.000Z"),
    });
    expect(afterAll.scheduleState).toBe("COMPLETE");
    expect(afterAll.currentPeriod).toBeNull();
    expect(afterAll.nextPeriod).toBeNull();

    // Viewing future date while school clock is inside p1 -> never highlights currentPeriod
    const futureView = resolveScheduleHeroState({
      selectedDateIso: "2026-12-29",
      actualTodayIso: "2026-12-28",
      schoolTimezone: "Asia/Kolkata",
      isHoliday: false,
      holidayTitle: null,
      isWeekend: false,
      hasTeachingAssignment: true,
      periods,
      now: new Date("2026-12-28T03:35:00.000Z"),
    });
    expect(futureView.currentPeriod).toBeNull();
    expect(futureView.nextPeriod?.id).toBe("p1");

    // Holiday & no assignment states
    const holiday = resolveScheduleHeroState({
      selectedDateIso: "2026-12-28",
      actualTodayIso: "2026-12-28",
      schoolTimezone: "Asia/Kolkata",
      isHoliday: true,
      holidayTitle: "Winter Break",
      isWeekend: false,
      hasTeachingAssignment: true,
      periods: [],
      now: new Date("2026-12-28T03:35:00.000Z"),
    });
    expect(holiday.scheduleState).toBe("HOLIDAY");

    const noAssign = resolveScheduleHeroState({
      selectedDateIso: "2026-12-28",
      actualTodayIso: "2026-12-28",
      schoolTimezone: "Asia/Kolkata",
      isHoliday: false,
      holidayTitle: null,
      isWeekend: false,
      hasTeachingAssignment: false,
      periods: [],
      now: new Date("2026-12-28T03:35:00.000Z"),
    });
    expect(noAssign.scheduleState).toBe("NO_ASSIGNMENT");
  });
});
