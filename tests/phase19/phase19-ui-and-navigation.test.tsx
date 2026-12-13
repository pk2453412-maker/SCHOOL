import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  AcademicDashboard,
  ClassProfile,
  DevAcademicsPlayground,
  SubstituteTeacherSelector,
  TimetableBuilder,
} from "@/features/academics";
import type { SolverSlotDefinition, TimetableValidationEntry } from "@arclivo/academics/types";

describe("Phase 19 Academic & Timetable UI Accessibility & Component Contracts", () => {
  it("renders AcademicDashboard locked-session indicator and ClassProfile explicit future-phase notices without fake records", () => {
    render(
      <AcademicDashboard
        metrics={{
          activeClasses: 12,
          activeSections: 36,
          subjectsCount: 14,
          classroomsCount: 40,
          publishedTimetables: 2,
          draftHardConflicts: 0,
        }}
        sessionName="2024-25 Archived"
        sessionLocked={true}
        branchLabel="Main Campus"
      />,
    );
    expect(screen.getByText(/Locked Session/i)).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();

    render(
      <ClassProfile
        classDetail={{
          id: "c-8",
          code: "VIII",
          name: "Class VIII",
          branchName: "Main Campus",
          sessionName: "2026-27",
          maxCapacity: 120,
        }}
        sections={[{ id: "s-1", code: "A", name: "Section A", maxCapacity: 40, classTeacherName: "Meera Rao" }]}
        teacherAssignments={[]}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: /Attendance \/ Exams/i }));
    expect(screen.getByText(/No placeholder metrics are fabricated/i)).toBeInTheDocument();
  });

  it("supports keyboard slot reassignment, undo/redo, and hard-conflict publication blocking in TimetableBuilder", () => {
    const slots: SolverSlotDefinition[] = [
      {
        periodSlotId: "p1", periodTemplateId: "t1", shiftId: "sh1", branchId: "b1",
        weekday: 1, periodOrder: 1, code: "P1", label: "Period 1",
        startTime: "08:15", endTime: "09:00", startMinute: 495, endMinute: 540,
        slotType: "TEACHING", isSchedulableTeaching: true,
      },
      {
        periodSlotId: "p2", periodTemplateId: "t1", shiftId: "sh1", branchId: "b1",
        weekday: 1, periodOrder: 2, code: "P2", label: "Period 2",
        startTime: "09:00", endTime: "09:45", startMinute: 540, endMinute: 585,
        slotType: "TEACHING", isSchedulableTeaching: true,
      },
      {
        periodSlotId: "brk", periodTemplateId: "t1", shiftId: "sh1", branchId: "b1",
        weekday: 1, periodOrder: 3, code: "BRK", label: "Recess",
        startTime: "09:45", endTime: "10:00", startMinute: 585, endMinute: 600,
        slotType: "SHORT_BREAK", isSchedulableTeaching: false,
      },
    ];
    const entries: TimetableValidationEntry[] = [
      {
        id: "e1", branchId: "b1", shiftId: "sh1", periodTemplateId: "t1", periodSlotId: "p1",
        weekday: 1, startTime: "08:15", endTime: "09:00", startMinute: 495, endMinute: 540,
        academicClassId: "c-8", sectionId: "sec-8a", subjectId: "sub-math", subjectCode: "MATH", subjectName: "Mathematics",
        primaryTeacherEmployeeId: "t-math", classroomId: "r-101", roomPolicy: "FIXED_HOMEROOM",
        activityType: "THEORY", effectiveFrom: "2026-04-01", effectiveTo: "2027-03-31", isLocked: false,
      },
      {
        id: "e2", branchId: "b1", shiftId: "sh1", periodTemplateId: "t1", periodSlotId: "p1",
        weekday: 1, startTime: "08:15", endTime: "09:00", startMinute: 495, endMinute: 540,
        academicClassId: "c-8", sectionId: "sec-8b", subjectId: "sub-eng", subjectCode: "ENG", subjectName: "English",
        primaryTeacherEmployeeId: "t-math", classroomId: "r-102", roomPolicy: "FIXED_HOMEROOM",
        activityType: "THEORY", effectiveFrom: "2026-04-01", effectiveTo: "2027-03-31", isLocked: false,
      },
    ];

    const onPublish = vi.fn();
    render(
      <TimetableBuilder
        slots={slots}
        initialEntries={entries}
        teachers={[{ id: "t-math", label: "Meera Kulkarni" }]}
        rooms={[{ id: "r-101", label: "Room 101" }, { id: "r-102", label: "Room 102" }]}
        onPublish={onPublish}
      />,
    );

    // Hard conflict blocks publication initially
    const publishBtn = screen.getByRole("button", { name: /Publish Blocked/i });
    expect(publishBtn).toBeDisabled();
    expect(screen.getAllByText(/Recess \(SHORT_BREAK\)/i).length).toBeGreaterThan(0);

    // Move first entry to Period 2 via keyboard button (desktop grid or mobile view button)
    const moveBtns = screen.getAllByRole("button", { name: /Move selected here/i });
    fireEvent.click(moveBtns[0]!);

    // Now hard conflict is resolved!
    const activePublishBtn = screen.getByRole("button", { name: /Approve & Publish/i });
    expect(activePublishBtn).not.toBeDisabled();

    // Undo brings back hard conflict guard cleanly
    fireEvent.click(screen.getByRole("button", { name: /Undo schedule edit/i }));
    expect(screen.getByRole("button", { name: /Publish Blocked/i })).toBeDisabled();
  });

  it("renders SubstituteTeacherSelector disabling unavailable teachers and switches multi-school presets in DevAcademicsPlayground", () => {
    const onSelect = vi.fn();
    render(
      <SubstituteTeacherSelector
        candidates={[
          {
            employeeId: "sub-ok", displayName: "Ananya Iyer", score: 85,
            isQualifiedForSubject: true, isEligibleForGrade: true, isFreeAtSlot: true,
            respectsBranchTravel: true, currentDailyPeriods: 2, maxDailyPeriods: 6,
            currentWeeklyPeriods: 10, contractualMaxWeeklyPeriods: 24,
            rejectionReason: null, reasons: ["Qualified for subject"],
          },
          {
            employeeId: "sub-bad", displayName: "Rohan Bose", score: 0,
            isQualifiedForSubject: false, isEligibleForGrade: true, isFreeAtSlot: false,
            respectsBranchTravel: true, currentDailyPeriods: 6, maxDailyPeriods: 6,
            currentWeeklyPeriods: 20, contractualMaxWeeklyPeriods: 24,
            rejectionReason: "Teacher marked unavailable during this time range.", reasons: [],
          },
        ]}
        onSelectSubstitute={onSelect}
      />,
    );

    expect(screen.getByRole("button", { name: /Unavailable/i })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Assign \(85\)/i }));
    expect(onSelect).toHaveBeenCalledWith("sub-ok");

    render(<DevAcademicsPlayground />);
    expect(screen.getByText(/Solver: COMPLETED/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /School B/i }));
    expect(screen.getByRole("heading", { name: /Green Valley International/i })).toBeInTheDocument();
  });
});
