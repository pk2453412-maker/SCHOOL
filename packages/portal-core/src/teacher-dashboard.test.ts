import { describe, expect, it } from "vitest";
import {
  hasTeacherRole,
  parseTeacherClockMinute,
  resolveCurrentTeacherClock,
  resolveLiveTeacherSchedule,
  selectTeacherPeriodsAtMinute,
  teacherDashboardAccess,
  teacherDate,
  teacherOverview,
  teacherPeriodDetails,
  type TeacherDashboardPayload,
} from "./teacher-dashboard";

const period = {
  id: "math",
  subjectName: "Maths",
  startTime: "09:00",
  endTime: "09:40",
  className: "Grade 8",
  sectionName: "A",
  roomCode: null,
};
const empty: TeacherDashboardPayload = {
  todayDate: "2026-12-15",
  isClassTeacher: false,
  nextPeriod: null,
  todayPeriods: [],
  assignedClasses: [],
  upcomingExams: [],
  announcements: [],
  digitalClassroomsCount: 0,
  pendingAttendanceDrafts: 0,
  pendingHomeworkReviews: 0,
  pendingMarksCount: 0,
  assignmentsCount: 0,
  lessonPlansCount: 0,
  meetingRequestsCount: 0,
};

describe("Teacher dashboard", () => {
  it("recognises teacher roles without granting access based on staff status", () => {
    for (const key of ["teacher", "CLASS_TEACHER", "SUBJECT_TEACHER"]) {
      expect(hasTeacherRole(["EMPLOYEE", key])).toBe(true);
    }
    expect(hasTeacherRole(["EMPLOYEE", "STUDENT", "PARENT"])).toBe(false);
  });

  it("shows only actions and counts granted for this workspace", () => {
    const access = teacherDashboardAccess(["attendance.mark", "marks.enter", "homework.create"], ["homework"]);
    const overview = teacherOverview({ ...empty, access });
    expect(overview.actions.map((x) => x.key)).toEqual(["attendance", "homework"]);
    expect(overview.metrics.map((x) => x.key)).toEqual(["attendance"]);
    expect(teacherDashboardAccess(["marks.enter"], ["examinations"]).marks).toBe(true);
    expect(teacherDashboardAccess([], ["examinations"]).marks).toBe(false);
    expect(teacherDashboardAccess(["school.parent_teacher_meetings.view"], []).meetings).toBe(true);
    expect(teacherDashboardAccess(["attendance.view"], []).meetings).toBe(false);
  });

  it("distinguishes scheduled, current, finished, unavailable, no-assignment and holiday states", () => {
    expect(teacherOverview(empty).title).toBe("No classes today");
    expect(teacherOverview(empty).heroState).toBe("NO_CLASSES");
    expect(teacherOverview({ ...empty, hasTeachingAssignment: false }).title).toBe("No teaching assignment");
    expect(teacherOverview({ ...empty, hasTeachingAssignment: false }).heroState).toBe("NO_ASSIGNMENT");
    expect(teacherOverview({ ...empty, holiday: "Winter break" }).title).toBe("Winter break");
    expect(teacherOverview({ ...empty, holiday: "Winter break" }).heroState).toBe("HOLIDAY");
    expect(
      teacherOverview({ ...empty, unavailableSections: ["timetable"] }).title,
    ).toBe("Timetable temporarily unavailable");
    expect(
      teacherOverview({ ...empty, unavailableSections: ["timetable"] }).heroState,
    ).toBe("UNAVAILABLE");

    const day = { ...empty, todayPeriods: [period] };
    expect(teacherOverview(day).title).toBe("Classes finished for today");
    expect(teacherOverview(day).heroState).toBe("COMPLETE");
    expect(teacherOverview({ ...day, nextPeriod: period }).focusLabel).toBe("Next Class");
    const current = teacherOverview({ ...day, currentPeriod: period, nextPeriod: { ...period, id: "next" } });
    expect(current.focusLabel).toBe("Current Class");
    expect(current.focus?.id).toBe("math");
    expect(teacherPeriodDetails(period)).toBe("Grade 8 A · 09:00 – 09:40");
    expect(teacherDate(empty.todayDate, "en-IN")).toContain("15");
  });

  it("preserves the difference between zero and unavailable", () => {
    const view = teacherOverview({
      ...empty,
      pendingHomeworkReviews: null,
      unavailableSections: ["announcements"],
    });
    expect(view.metrics.find((m) => m.key === "reviews")?.value).toBeNull();
    expect(view.metrics.find((m) => m.key === "attendance")?.value).toBe(0);
    expect(view.unavailable).toEqual(["announcements"]);
  });

  it("computes timetable start/end boundary transitions and timezone clocks deterministically", () => {
    expect(parseTeacherClockMinute("09:00")).toBe(540);
    expect(parseTeacherClockMinute("25:00")).toBeNull();

    const unsorted = [
      { id: "p2", startMinute: 600, endMinute: 645 },
      { id: "p1", startMinute: 540, endMinute: 585 },
    ];
    expect(selectTeacherPeriodsAtMinute(unsorted, 539)).toEqual({
      currentPeriod: null,
      nextPeriod: unsorted[1],
      ordered: [unsorted[1], unsorted[0]],
    });
    expect(selectTeacherPeriodsAtMinute(unsorted, 540).currentPeriod?.id).toBe("p1");
    expect(selectTeacherPeriodsAtMinute(unsorted, 585)).toEqual({
      currentPeriod: null,
      nextPeriod: unsorted[0],
      ordered: [unsorted[1], unsorted[0]],
    });
    expect(selectTeacherPeriodsAtMinute(unsorted, 700)).toEqual({
      currentPeriod: null,
      nextPeriod: null,
      ordered: [unsorted[1], unsorted[0]],
    });

    const ist = resolveCurrentTeacherClock("Asia/Kolkata", new Date("2026-12-28T18:45:00.000Z"));
    expect(ist.dateIso).toBe("2026-12-29");
    expect(ist.currentMinute).toBe(15);

    const payload: TeacherDashboardPayload = {
      ...empty,
      todayDate: "2026-12-28",
      schoolTimezone: "UTC",
      todayPeriods: [
        { ...period, id: "p1", startTime: "09:00", endTime: "09:45", startMinute: 540, endMinute: 585 },
        { ...period, id: "p2", subjectName: "Science", startTime: "10:00", endTime: "10:45", startMinute: 600, endMinute: 645 },
      ],
    };
    const atNine = resolveLiveTeacherSchedule(payload, new Date("2026-12-28T09:00:00.000Z"));
    expect(atNine.currentPeriod?.id).toBe("p1");
    expect(atNine.nextPeriod?.id).toBe("p2");

    const atBreak = resolveLiveTeacherSchedule(payload, new Date("2026-12-28T09:45:00.000Z"));
    expect(atBreak.currentPeriod).toBeNull();
    expect(atBreak.nextPeriod?.id).toBe("p2");
  });
});
