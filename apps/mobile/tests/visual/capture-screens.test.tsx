// @vitest-environment jsdom
import React, { act } from "react";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";

const req = createRequire(import.meta.url);
const { createRoot } = req(
  path.resolve(
    __dirname,
    "../../../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom/client.js",
  ),
) as typeof import("react-dom/client");

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children, style }: { children?: React.ReactNode; style?: unknown }) =>
    React.createElement("div", { style: style as React.CSSProperties }, children),
}));

vi.mock("expo-router", () => ({
  Redirect: ({ href }: { href: string }) =>
    React.createElement("div", { "data-testid": "redirect", "data-href": href }),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    canGoBack: () => false,
  }),
  useLocalSearchParams: () => ({}),
}));

vi.mock("expo-modules-core", () => ({}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import {
  AppThemeProvider,
  BottomSheet,
  DashboardSkeleton,
  EmptyState,
  ListRow,
  ListSkeleton,
  NetworkErrorState,
  OfflineBanner,
  PermissionDeniedState,
  SearchEmptyState,
  SectionHeader,
  ServerErrorState,
  SessionRecoveryState,
  SurfaceGroup,
} from "@/design-system";

import SchoolSelectScreen from "../../app/(auth)/school-select";
import LoginScreen from "../../app/(auth)/login";
import ForgotPasswordScreen from "../../app/(auth)/forgot-password";
import AdminOverviewScreen from "../../app/(admin)/index";
import AdminPeopleScreen from "../../app/(admin)/people";
import AdminApprovalsScreen from "../../app/(admin)/approvals";
import AdminReportsScreen from "../../app/(admin)/reports";
import AdminMoreScreen from "../../app/(admin)/more";
import StudentHomeScreen from "../../app/(student)/index";
import StudentCalendarScreen from "../../app/(student)/calendar";
import StudentProfileScreen from "../../app/(student)/profile";
import ParentHomeScreen from "../../app/(parent)/index";
import TeacherHomeScreen from "../../app/(teacher)/index";
import EmployeeHomeScreen from "../../app/(employee)/index";
import PrincipalHomeScreen from "../../app/(principal)/index";
import PrincipalAcademicsScreen from "../../app/(principal)/academics";
import LeadershipFinanceScreen from "../../app/(leadership)/finance/index";
import NotificationsScreen from "../../app/(shared)/notifications";
import MobileSettingsScreen from "../../app/(shared)/settings";
import ServiceRequestsScreen from "../../app/(shared)/requests";

const STAGE = process.env.ARCLIVO_CAPTURE_STAGE ?? "before";
const SNAP_DIR = path.resolve(
  __dirname,
  "../../../../artifacts/qa/mobile-v2-phase2",
  STAGE,
  "html",
);

function buildBootstrap(
  role: MobileWorkspaceRole,
  opts?: { fullName?: string; email?: string; availableRoles?: MobileWorkspaceRole[]; roleKeys?: string[]; permissions?: string[] },
): MobileBootstrapPayload {
  const isParent = role === "PARENT";
  const isStudent = role === "STUDENT";
  const isTeacher = role === "TEACHER";
  const isEmployee = role === "EMPLOYEE" || isTeacher;
  const isPrincipal = Boolean(opts?.roleKeys?.includes("PRINCIPAL"));
  return {
    user: {
      id: `user-${role.toLowerCase()}`,
      fullName: opts?.fullName ?? "Sunrise Demo Admin",
      email: opts?.email ?? `${role.toLowerCase()}@sunrise-demo.local`,
      initials: "SD",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-demo-001",
      sessionExpiresAt: "2026-12-18T18:00:00.000Z",
    },
    school: {
      id: "11111111-1111-4111-8111-111111111108",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      code: "SPS-DEMO-001",
      slug: "sunrise-demo",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#4338CA",
      darkAccentColorHex: "#A5B4FC",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "branch-main", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "branch-main", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
      canViewAllBranches: false,
    },
    academicSession: {
      currentSession: { id: "as-2026", name: "2026-2027", isCurrent: true },
      availableSessions: [{ id: "as-2026", name: "2026-2027", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
      workspaces: {
        schools: [
          {
            schoolId: "11111111-1111-4111-8111-111111111108",
            schoolName: "Sunrise Public School",
            schoolCode: "SPS-DEMO-001",
            shortName: "SPS",
            logoUrl: null,
            membershipId: "mem-1",
            isCurrent: true,
            roleNames: opts?.availableRoles ?? [role],
          },
        ],
        availableRoles: opts?.availableRoles ?? [role],
        roleKeys: opts?.roleKeys ?? (role === "ADMIN" ? ["SCHOOL_OWNER"] : [role]),
        operationalRoles: {
        librarian: role === "ADMIN",
        transport: role === "ADMIN",
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: {
        student: isStudent
          ? { id: "stu-1", admissionNumber: "SPS-STU-001", className: "Grade 8", sectionName: "A" }
          : null,
        employee: isEmployee
          ? { id: "emp-1", employeeCode: "EMP-SPS-002", designation: "Senior Teacher", department: "Academics" }
          : null,
        children: isParent
          ? [
              { id: "stu-1", fullName: "Aarav Sharma", admissionNumber: "SPS-STU-001", className: "Grade 8", sectionName: "A", can_access_academics: true, can_access_fees: true, can_receive_notices: true, is_primary: true },
              { id: "stu-2", fullName: "Ananya Sharma", admissionNumber: "SPS-STU-002", className: "Grade 5", sectionName: "A", can_access_academics: true, can_access_fees: true, can_receive_notices: true, is_primary: false },
            ]
          : [],
      },
      roleNames: [isPrincipal ? "Principal" : role === "ADMIN" ? "School Admin" : role],
    },
    capabilities: {
      permissions:
        opts?.permissions ??
        (role === "ADMIN"
          ? [
              "school.dashboard.view",
              "students.view",
              "students.create",
              "hr.employees.view",
              "academics.classes.view",
              "academics.subjects.view",
              "academics.teachers.assign",
              "timetables.view",
              "timetables.substitutes.assign",
              "leave.view",
              "leave.approve",
              "attendance.view",
              "attendance.mark",
              "attendance.approve",
              "exams.view",
              "fees.view",
              "fees.collect",
              "finance.dashboard.view",
              "finance.reports.view",
              "school.reports.view",
              "school.reports.execute",
            ]
          : []),
      enabledFeatures: ["student-management", "teacher-management", "attendance", "fees", "examinations", "timetable", "homework", "library", "transport", "advanced-reports"],
      mobilePolicy: {
        biometricLockAllowed: true,
        offlineDraftsEnabled: true,
        lowBandwidthDefault: false,
        pushNotificationsEnabled: true,
      },
    },
    unreadNotificationCount: 3,
  };
}

function seedQueries(qc: QueryClient, epoch: number) {
  qc.setQueryData(["admin-dashboard", "11111111-1111-4111-8111-111111111108", "branch-main", epoch], {
    dashboard: {
      presetLabel: "School Owner Command",
      widgets: [
        { widgetKey: "students-total", title: "Total Students", metric: { status: "AVAILABLE", value: 428, displayValue: "428", subtitle: "Active enrollments" } },
        { widgetKey: "employees-total", title: "Staff & Faculty", metric: { status: "AVAILABLE", value: 36, displayValue: "36", subtitle: "Active employees" } },
        { widgetKey: "attendance-rate", title: "Today's Attendance", metric: { status: "AVAILABLE", displayValue: "94.2%", subtitle: "403 present" } },
        { widgetKey: "fees-collected", title: "Fee Collection", metric: { status: "AVAILABLE", displayValue: "₹8,42,500", subtitle: "This term" } },
      ],
      alerts: [{ id: "al-1", title: "3 leave approvals pending principal sign-off", severity: "WARNING" }],
    },
    pendingApprovalsCount: 2,
    pendingApprovals: [
      { id: "lv-1", category: "Leave", title: "Sunita Rao · Casual Leave", subtitle: "2026-12-20 to 2026-12-21" },
      { id: "cor-1", category: "Attendance", title: "Aarav Sharma · Correction Request", subtitle: "2026-12-18 · Requested PRESENT" },
    ],
    announcements: [
      { id: "ann-1", title: "Winter Term PTM Schedule Published", content: "Parent-teacher meetings run 09:30–13:00 on Saturday across Main Campus." },
    ],
    webPortalOrigin: "http://192.168.31.21:3000",
  });

  qc.setQueryData(["admin-students-directory", "11111111-1111-4111-8111-111111111108", "branch-main", "", 0, epoch], {
    items: [
      { id: "stu-1", admissionNumber: "SPS-STU-001", displayName: "Aarav Sharma", currentClassName: "Grade 8", currentSectionName: "A", currentRollNumber: "01", lifecycleStatus: "ACTIVE" },
      { id: "stu-2", admissionNumber: "SPS-STU-002", displayName: "Ananya Sharma", currentClassName: "Grade 5", currentSectionName: "A", currentRollNumber: "04", lifecycleStatus: "ACTIVE" },
      { id: "stu-3", admissionNumber: "SPS-STU-003", displayName: "Kabir Patel", currentClassName: "Grade 8", currentSectionName: "A", currentRollNumber: "12", lifecycleStatus: "ACTIVE" },
    ],
    totalCount: 3,
  });

  qc.setQueryData(["admin-pending-leaves", "11111111-1111-4111-8111-111111111108", epoch], {
    items: [
      { id: "lv-1", applicantKind: "EMPLOYEE", applicantName: "Sunita Rao", startDate: "2026-12-20", endDate: "2026-12-21", generalReason: "Family medical appointment", status: "PENDING_APPROVAL" },
    ],
  });
  qc.setQueryData(["admin-pending-corrections", "11111111-1111-4111-8111-111111111108", epoch], {
    items: [
      { id: "cor-1", targetDomain: "STUDENT", attendanceDate: "2026-12-18", requestedStatus: "PRESENT", reason: "Arrived with bus delayed by fog", status: "PENDING" },
    ],
  });

  qc.setQueryData(["admin-saved-reports", "11111111-1111-4111-8111-111111111108", epoch], {
    reports: [
      { id: "rep-1", name: "Student Enrollment by Grade", templateCode: "sps-student-headcount", datasetKey: "students", category: "STUDENT_ADMISSION", description: "Active students grouped by class and section." },
      { id: "rep-2", name: "Staff Directory & Attendance Summary", templateCode: "sps-staff-directory-summary", datasetKey: "employees", category: "HR_PAYROLL", description: "Active faculty and support roster." },
    ],
  });
  qc.setQueryData(["admin-report-templates", "11111111-1111-4111-8111-111111111108", epoch], {
    builtIn: [
      { templateCode: "DAILY_ATTENDANCE_SUMMARY", name: "Daily Attendance Register", description: "Daily student present/absent breakdown", datasetKey: "attendance", category: "ATTENDANCE_LEAVE" },
    ],
  });

  qc.setQueryData(["student-dashboard", "11111111-1111-4111-8111-111111111108", epoch], {
    profile: { fullName: "Aarav Sharma", admissionNumber: "SPS-STU-001", className: "Grade 8", sectionName: "A" },
    todayClasses: [
      { id: "p-1", subjectName: "Mathematics", startTime: "08:30", endTime: "09:15", teacherName: "Sunita Rao", classroomCode: "B-204" },
      { id: "p-2", subjectName: "Science", startTime: "09:20", endTime: "10:05", teacherName: "Rajesh Verma", classroomCode: "Lab-1" },
    ],
    weeklySchedule: [
      { id: "p-1", weekday: 1, subjectName: "Mathematics", startTime: "08:30", endTime: "09:15", teacherName: "Sunita Rao", classroomCode: "B-204" },
      { id: "p-2", weekday: 1, subjectName: "Science", startTime: "09:20", endTime: "10:05", teacherName: "Rajesh Verma", classroomCode: "Lab-1" },
      { id: "p-3", weekday: 2, subjectName: "English", startTime: "08:30", endTime: "09:15", teacherName: "Meera Nair", classroomCode: "B-108" },
    ],
    pendingHomeworkCount: 2,
    pendingHomework: [
      { id: "hw-1", title: "Linear Equations Worksheet #4", subjectName: "Mathematics", dueAt: "2026-12-20T00:00:00.000Z" },
      { id: "hw-2", title: "Force & Motion Summary", subjectName: "Science", dueAt: "2026-12-22T00:00:00.000Z" },
    ],
    upcomingExaminations: [{ id: "ex-1", title: "Unit Test 3", startDate: "2027-01-10", endDate: "2027-01-16" }],
    attendanceSummary: { recordedDays: 112, presentDays: 106, absentDays: 4, unmarkedDays: 2, percentage: 94.6 },
    publishedResultsCount: 2,
    announcements: [{ id: "a-1", title: "Winter Uniform Starts Monday" }],
    unreadNotificationCount: 1,
    libraryReminders: [{ id: "lib-1", title: "Physics Olympiad Prep", dueAt: "2026-12-24", status: "ISSUED" }],
  });

  qc.setQueryData(["student-timetable", "11111111-1111-4111-8111-111111111108", epoch], {
    date: "2026-12-18",
    className: "Grade 8",
    sectionName: "A",
    slots: [
      { id: "p-1", weekday: 5, subjectName: "Mathematics", startTime: "08:30", endTime: "09:15", teacherName: "Sunita Rao", classroomCode: "B-204" },
      { id: "p-2", weekday: 5, subjectName: "Science", startTime: "09:20", endTime: "10:05", teacherName: "Rajesh Verma", classroomCode: "Lab-1" },
      { id: "p-3", weekday: 5, subjectName: "English", startTime: "10:20", endTime: "11:05", teacherName: "Meera Nair", classroomCode: "B-108" },
    ],
    weeklySlots: [
      { id: "p-1", weekday: 1, subjectName: "Mathematics", startTime: "08:30", endTime: "09:15", teacherName: "Sunita Rao", classroomCode: "B-204" },
      { id: "p-2", weekday: 1, subjectName: "Science", startTime: "09:20", endTime: "10:05", teacherName: "Rajesh Verma", classroomCode: "Lab-1" },
      { id: "p-3", weekday: 2, subjectName: "English", startTime: "08:30", endTime: "09:15", teacherName: "Meera Nair", classroomCode: "B-108" },
    ],
  });

  qc.setQueryData(["student-profile", epoch], {
    fullName: "Aarav Sharma",
    admissionNumber: "SPS-STU-001",
    rollNumber: "01",
    className: "Grade 8",
    sectionName: "A",
    houseName: "Shivalik House",
    guardians: [{ name: "Priya Sharma", relationship: "Mother" }],
  });

  qc.setQueryData(["parent-dashboard", "11111111-1111-4111-8111-111111111108", "stu-1", epoch], {
    children: [
      { id: "stu-1", fullName: "Aarav Sharma", can_access_academics: true, can_access_fees: true },
      { id: "stu-2", fullName: "Ananya Sharma", can_access_academics: true, can_access_fees: true },
    ],
    selectedChild: { id: "stu-1", fullName: "Aarav Sharma", can_access_academics: true, can_access_fees: true },
    homeworkCount: 2,
    resultsCount: 2,
    feeSummary: { totals: { outstandingDecimal: "12500", overdueDecimal: "0" } },
    announcements: [{ id: "a-1", title: "Winter Term PTM on Saturday" }],
    transportHostel: {
      transport: { routeName: "Route 4 · Sector 15 Express", latestTripStatus: "ON_TIME", latestTripEvent: "Boarded at Gate 2 · 07:42 AM", liveLocation: { available: false } },
      hostel: null,
    },
  });

  qc.setQueryData(["teacher-dashboard", "11111111-1111-4111-8111-111111111108", epoch], {
    todayPeriods: [
      { id: "tp-1", startTime: "08:30", endTime: "09:15", subjectName: "Mathematics", className: "Grade 8", sectionName: "A", roomCode: "B-204" },
      { id: "tp-2", startTime: "10:15", endTime: "11:00", subjectName: "Mathematics", className: "Grade 7", sectionName: "B", roomCode: "B-102" },
    ],
    assignedClasses: [{ id: "ac-1", branchId: "branch-main", academicClassId: "c-8", className: "Grade 8", sectionId: "s-a", sectionName: "A", subjectId: "sub-m", subjectName: "Mathematics" }],
    digitalClassroomsCount: 2,
    pendingAttendanceDrafts: 1,
    pendingHomeworkReviews: 5,
    assignmentsCount: 4,
    lessonPlansCount: 6,
    meetingRequestsCount: 2,
  });

  qc.setQueryData(["employee-dashboard", "11111111-1111-4111-8111-111111111108", epoch], {
    profile: { id: "emp-1", fullName: "Sunita Rao", employeeCode: "EMP-SPS-002", designationName: "Front Office Coordinator", departmentName: "Administration", shiftName: "Morning 08:00–15:30" },
    todayAttendance: { status: "PRESENT", checkInAt: "2026-12-18T02:35:00.000Z" },
    leaveBalances: [
      { leaveType: "Casual Leave", code: "CL", availableDays: 6.5 },
      { leaveType: "Sick Leave", code: "SL", availableDays: 5.0 },
    ],
    pendingTasksCount: 2,
    publishedPayslipsCount: 6,
      announcements: [{ id: "a-1", title: "Annual Staff Compliance Briefing · Room 101" }],
    });

    qc.setQueryData(["principal-dashboard", "11111111-1111-4111-8111-111111111108", "branch-main", "as-2026", epoch], {
      date: "2026-12-18",
      studentAttendance: { totalRecords: 428, presentCount: 403, absentCount: 25, percentage: { value: 94.2 } },
      absentTeachersCount: 1,
      uncoveredSlotsCount: 1,
      absentTeachers: [{ displayName: "Meera Nair", status: "LEAVE" }],
      scheduledClassesToday: 42,
      pendingApprovalsCount: 2,
      pendingApprovals: [
        { id: "lv-1", category: "Leave", title: "Sunita Rao · Casual Leave", description: "2026-12-20 to 2026-12-21" },
        { id: "cor-1", category: "Attendance", title: "Aarav Sharma · Correction Request", description: "2026-12-18 · Requested PRESENT" },
      ],
      upcomingExams: [{ id: "ex-1", name: "Unit Test 3", status: "SCHEDULED", startDate: "2027-01-10" }],
      announcements: [{ id: "ann-1", title: "Winter Term PTM Schedule Published", summary: "Parent-teacher meetings run 09:30–13:00 on Saturday." }],
      assignedClasses: [{ id: "cls-8", name: "Grade 8", code: "G8", sectionCount: 2 }],
    });

    qc.setQueryData(["leadership-leaves", "11111111-1111-4111-8111-111111111108", "branch-main", epoch], {
      items: [
        { id: "lv-1", applicantKind: "EMPLOYEE", applicantName: "Sunita Rao", startDate: "2026-12-20", endDate: "2026-12-21", generalReason: "Family medical appointment", status: "PENDING_APPROVAL" },
      ],
    });
    qc.setQueryData(["leadership-corrections", "11111111-1111-4111-8111-111111111108", "branch-main", epoch], {
      items: [
        { id: "cor-1", targetDomain: "STUDENT", attendanceDate: "2026-12-18", requestedStatus: "PRESENT", reason: "Arrived with bus delayed by fog", status: "PENDING" },
      ],
    });
    qc.setQueryData(["leadership-tasks-inbox", "11111111-1111-4111-8111-111111111108", "branch-main", epoch], {
      items: [
        { id: "task-1", category: "ATTENDANCE_SUBMISSION", title: "Morning Attendance Review", description: "1 section awaiting final verification", priority: "HIGH", actionHref: "/attendance", actionLabel: "Open", createdAt: "2026-12-18T03:00:00.000Z" },
      ],
    });
    qc.setQueryData(["leadership-saved-reports", "11111111-1111-4111-8111-111111111108", "branch-main", "as-2026", epoch], {
      reports: [
        { id: "rep-1", name: "Student Enrollment by Grade", templateCode: "sps-student-headcount", datasetKey: "students", category: "STUDENT_ADMISSION", description: "Active students grouped by class and section." },
      ],
    });
    qc.setQueryData(["leadership-report-templates", "11111111-1111-4111-8111-111111111108", "branch-main", "as-2026", epoch], {
      builtIn: [
        { templateCode: "DAILY_ATTENDANCE_SUMMARY", name: "Daily Attendance Register", description: "Daily student present/absent breakdown", datasetKey: "attendance", category: "ATTENDANCE_LEAVE" },
      ],
    });
    qc.setQueryData(["leadership-finance-dash", "11111111-1111-4111-8111-111111111108", "branch-main", epoch], {
      feesCollectedTodayMinor: "2850000",
      feesCollectedThisMonthMinor: "84250000",
      totalOutstandingMinor: "12400000",
      totalOverdueMinor: "3100000",
      collectionPercentage: 87.2,
      currency: "INR",
    });
    qc.setQueryData(["leadership-finance-outstanding", "11111111-1111-4111-8111-111111111108", "branch-main", epoch], {
      currency: "INR",
      totalOutstandingMinor: "12400000",
      items: [
        { invoiceId: "inv-1", invoiceNumber: "INV-SPS-0014", studentId: "stu-1", studentName: "Aarav Sharma", admissionNumber: "SPS-STU-001", outstandingMinor: "1250000", daysOverdue: 5, status: "PARTIALLY_PAID" },
      ],
    });

  qc.setQueryData(["me-notifications", epoch], {
    items: [
      { id: "n-1", title: "Leave Request Assigned", body: "Sunita Rao submitted a 2-day Casual Leave request.", createdAt: "2026-12-18T08:30:00.000Z", readAt: null, actionPath: "/(admin)/approvals" },
      { id: "n-2", title: "Fee Receipt Available", body: "Term 3 tuition payment receipt #SPS-2026-014 is ready.", createdAt: "2026-12-17T14:15:00.000Z", readAt: "2026-12-17T15:00:00.000Z", actionPath: null },
    ],
    unreadCount: 1,
  });

  qc.setQueryData(["service-requests", epoch], {
    serviceRequests: [
      {
        id: "sr-1",
        category: "DOCUMENT_REQUEST",
        subject: "Bonafide certificate copy",
        description: "Required for scholarship renewal",
        priority: "NORMAL",
        status: "IN_PROGRESS",
        createdAt: "2026-12-16T09:00:00.000Z",
      },
    ],
  });
}

function SystemStatesGallery() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: 16 }}>
      <OfflineBanner isConnected={false} />
      <SectionHeader title="Loading Skeletons" />
      <DashboardSkeleton />
      <ListSkeleton rows={3} />
      <SectionHeader title="Empty States" />
      <EmptyState title="No students found" />
      <SearchEmptyState query="Aarav" entityLabel="students" onClear={() => {}} />
      <SectionHeader title="Error & Recovery States" />
      <NetworkErrorState onRetry={() => {}} />
      <ServerErrorState onRetry={() => {}} />
      <PermissionDeniedState />
      <SessionRecoveryState onSignIn={() => {}} />
    </div>
  );
}

function BottomSheetSample() {
  return (
    <div style={{ padding: 16 }}>
      <ServiceRequestsScreen />
      <BottomSheet visible title="Filter by class" onClose={() => {}}>
        <SurfaceGroup>
          <ListRow title="All grades" showDivider />
          <ListRow title="Grade 8 · Section A" showDivider />
          <ListRow title="Grade 5 · Section A" showDivider={false} />
        </SurfaceGroup>
      </BottomSheet>
    </div>
  );
}

function renderHtml(title: string, scheme: "light" | "dark", language: "en" | "hi", renderNode: () => React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { enabled: false, retry: false, staleTime: Infinity } } });
  const epoch = useAuthStore.getState().workspaceEpoch;
  seedQueries(qc, epoch);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <AppThemeProvider preference={scheme}>
          <AppLocalizationProvider userLanguage={language}>{renderNode()}</AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });
  const markup = container.innerHTML;
  act(() => {
    root.unmount();
  });
  container.remove();

  const bg = scheme === "dark" ? "#101114" : "#F7F8FA";
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; min-height: 100vh; background: ${bg}; font-family: Inter, 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif; -webkit-font-smoothing: antialiased; }
</style>
</head>
<body>${markup}</body>
</html>`;
}

describe(`capture visual snapshots (${STAGE})`, () => {
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    fs.mkdirSync(SNAP_DIR, { recursive: true });
    useAuthStore.getState().resetAll({ preserveSelectedSchool: false });
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("writes HTML snapshots for key authentication, dashboard, workflow, and system screens", () => {
    const school = {
      schoolCode: "SPS-DEMO-001",
      schoolName: "Sunrise Public School",
      logoUrl: null,
      supportedLoginMethods: ["school-code", "email"],
    };

    const captures: Array<{ file: string; scheme: "light" | "dark"; lang: "en" | "hi"; setup: () => void; render: () => React.ReactNode }> = [
      { file: "01-school-select-light-en.html", scheme: "light", lang: "en", setup: () => {}, render: () => <SchoolSelectScreen /> },
      { file: "02-login-light-en.html", scheme: "light", lang: "en", setup: () => useAuthStore.getState().setSelectedSchool(school), render: () => <LoginScreen /> },
      { file: "02-login-dark-en.html", scheme: "dark", lang: "en", setup: () => useAuthStore.getState().setSelectedSchool(school), render: () => <LoginScreen /> },
      { file: "02-login-light-hi.html", scheme: "light", lang: "hi", setup: () => useAuthStore.getState().setSelectedSchool(school), render: () => <LoginScreen /> },
      {
        file: "03-auth-recovery-light-en.html",
        scheme: "light",
        lang: "en",
        setup: () => {
          useAuthStore.getState().setSelectedSchool(school);
          useAuthStore.getState().setAuthState("session_expired", "Session expired. Sign in again.");
        },
        render: () => <ForgotPasswordScreen />,
      },
      { file: "04-admin-dashboard-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <AdminOverviewScreen /> },
      { file: "04-admin-dashboard-dark-en.html", scheme: "dark", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <AdminOverviewScreen /> },
      { file: "04-admin-dashboard-light-hi.html", scheme: "light", lang: "hi", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <AdminOverviewScreen /> },
      { file: "05-admin-people-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <AdminPeopleScreen /> },
      { file: "05b-profile-detail-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("STUDENT", { fullName: "Aarav Sharma" })); }, render: () => <StudentProfileScreen /> },
      { file: "06-admin-approvals-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <AdminApprovalsScreen /> },
      { file: "07-admin-reports-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <AdminReportsScreen /> },
      { file: "07-admin-reports-dark-en.html", scheme: "dark", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <AdminReportsScreen /> },
      { file: "08-admin-more-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <AdminMoreScreen /> },
      { file: "09-student-dashboard-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("STUDENT", { fullName: "Aarav Sharma" })); }, render: () => <StudentHomeScreen /> },
      { file: "09b-student-calendar-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("STUDENT", { fullName: "Aarav Sharma" })); }, render: () => <StudentCalendarScreen /> },
      { file: "10-parent-dashboard-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("PARENT", { fullName: "Priya Sharma" })); useAuthStore.getState().setSelectedChildId("stu-1"); }, render: () => <ParentHomeScreen /> },
      { file: "11-teacher-dashboard-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("TEACHER", { fullName: "Sunita Rao", availableRoles: ["TEACHER", "EMPLOYEE"] })); }, render: () => <TeacherHomeScreen /> },
      { file: "12-employee-dashboard-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("EMPLOYEE", { fullName: "Rajesh Verma" })); }, render: () => <EmployeeHomeScreen /> },
      { file: "17-principal-dashboard-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN", { fullName: "Dr. Meenakshi Sharma", roleKeys: ["PRINCIPAL"], availableRoles: ["EMPLOYEE", "ADMIN"], permissions: ["school.dashboard.view", "students.view", "hr.employees.view", "classes.view", "subjects.view", "academics.assign_teachers", "timetable.view", "timetable.manage_substitutions", "attendance.view", "attendance.approve", "leave.view", "leave.approve", "examinations.view", "school.reports.view"] })); }, render: () => <PrincipalHomeScreen /> },
      { file: "17-principal-dashboard-dark-en.html", scheme: "dark", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN", { fullName: "Dr. Meenakshi Sharma", roleKeys: ["PRINCIPAL"], availableRoles: ["EMPLOYEE", "ADMIN"], permissions: ["school.dashboard.view", "students.view", "hr.employees.view", "classes.view", "subjects.view", "academics.assign_teachers", "timetable.view", "timetable.manage_substitutions", "attendance.view", "attendance.approve", "leave.view", "leave.approve", "examinations.view", "school.reports.view"] })); }, render: () => <PrincipalHomeScreen /> },
      { file: "17-principal-dashboard-light-hi.html", scheme: "light", lang: "hi", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN", { fullName: "Dr. Meenakshi Sharma", roleKeys: ["PRINCIPAL"], availableRoles: ["EMPLOYEE", "ADMIN"], permissions: ["school.dashboard.view", "students.view", "hr.employees.view", "classes.view", "subjects.view", "academics.assign_teachers", "timetable.view", "timetable.manage_substitutions", "attendance.view", "attendance.approve", "leave.view", "leave.approve", "examinations.view", "school.reports.view"] })); }, render: () => <PrincipalHomeScreen /> },
      { file: "18-principal-academics-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN", { fullName: "Dr. Meenakshi Sharma", roleKeys: ["PRINCIPAL"], availableRoles: ["EMPLOYEE", "ADMIN"], permissions: ["school.dashboard.view", "students.view", "hr.employees.view", "classes.view", "subjects.view", "academics.assign_teachers", "timetable.view", "timetable.manage_substitutions", "attendance.view", "attendance.approve", "leave.view", "leave.approve", "examinations.view", "school.reports.view"] })); }, render: () => <PrincipalAcademicsScreen /> },
      { file: "19-leadership-finance-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <LeadershipFinanceScreen /> },
      { file: "19-leadership-finance-dark-en.html", scheme: "dark", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <LeadershipFinanceScreen /> },
      { file: "13-notifications-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <NotificationsScreen /> },
      { file: "14-settings-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <MobileSettingsScreen /> },
      { file: "14-settings-dark-en.html", scheme: "dark", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <MobileSettingsScreen /> },
      { file: "14-settings-light-hi.html", scheme: "light", lang: "hi", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <MobileSettingsScreen /> },
      { file: "15-forms-and-sheet-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("PARENT", { fullName: "Priya Sharma" })); }, render: () => <BottomSheetSample /> },
      { file: "16-states-gallery-light-en.html", scheme: "light", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <SystemStatesGallery /> },
      { file: "16-states-gallery-dark-en.html", scheme: "dark", lang: "en", setup: () => { useAuthStore.getState().setAccessToken("t"); useAuthStore.getState().setBootstrap(buildBootstrap("ADMIN")); }, render: () => <SystemStatesGallery /> },
    ];

    for (const c of captures) {
      useAuthStore.getState().resetAll({ preserveSelectedSchool: false });
      c.setup();
      const html = renderHtml(c.file, c.scheme, c.lang, c.render);
      fs.writeFileSync(path.join(SNAP_DIR, c.file), html, "utf8");
    }

    expect(fs.readdirSync(SNAP_DIR).length).toBeGreaterThanOrEqual(captures.length);
  });
});
