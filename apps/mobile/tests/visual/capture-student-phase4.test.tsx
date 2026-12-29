// @vitest-environment jsdom
import React, { act } from "react";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { MobileBootstrapPayload } from "@arclivo/api-client";

const req = createRequire(import.meta.url);
const { createRoot } = req(
  path.resolve(
    __dirname,
    "../../../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom/client.js",
  ),
) as typeof import("react-dom/client");

const routeParamsState: { current: Record<string, string> } = { current: {} };

vi.mock("expo-router", () => ({
  Redirect: ({ href }: { href: string }) =>
    React.createElement("div", { "data-testid": "redirect", "data-href": href }),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => routeParamsState.current,
  usePathname: () => "/(student)",
}));

import { StudentTheme } from "@/features/student/StudentTheme";
import { AppThemeProvider } from "@/design-system";
import { AppLocalizationProvider } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { scopedStudentKey, studentKeys } from "@/features/student/student-queries";
import type {
  StudentAcademicsResponse,
  StudentAttendanceResponse,
  StudentCampusResponse,
  StudentDashboardData,
  StudentExaminationItem,
  StudentExtendedProfile,
  StudentFeesResponse,
  StudentHomeworkItem,
  StudentIdCardAndCertsResponse,
  StudentLessonDetail,
  StudentNoticeItem,
  StudentEventItem,
  StudentResultsResponse,
  StudentTimetableResponse,
} from "@/features/student/student-types";

import StudentHomeScreen from "../../app/(student)/index";
import StudentClassesScreen from "../../app/(student)/learning";
import StudentCalendarScreen from "../../app/(student)/calendar";
import StudentTasksScreen from "../../app/(student)/homework";
import StudentHomeworkDetailScreen from "../../app/(student)/homework/[id]";
import StudentSubjectDetailScreen from "../../app/(student)/subjects/[id]";
import StudentLessonDetailScreen from "../../app/(student)/lessons/[id]";
import StudentMaterialsScreen from "../../app/(student)/materials";
import StudentAttendanceScreen from "../../app/(student)/attendance";
import StudentExaminationsScreen from "../../app/(student)/examinations";
import StudentExaminationDetailScreen from "../../app/(student)/examinations/[id]";
import StudentResultsScreen from "../../app/(student)/results";
import StudentIdCardScreen from "../../app/(student)/id-card";
import StudentCertificatesScreen from "../../app/(student)/certificates";
import StudentDocumentsScreen from "../../app/(student)/documents";
import StudentCampusScreen from "../../app/(student)/campus";
import StudentNoticesScreen from "../../app/(student)/notices";
import StudentTeachersScreen from "../../app/(student)/teachers";
import StudentSearchScreen from "../../app/(student)/search";
import StudentProfileScreen from "../../app/(student)/profile";

const STAGE = process.env.ARCLIVO_CAPTURE_STAGE ?? "pass1";
const SNAP_DIR = path.resolve(
  __dirname,
  "../../../../artifacts/qa/mobile-v2-phase4",
  STAGE,
  "html",
);

const SCHOOL_ID = "11111111-1111-4111-8111-111111111108";
const USER_ID = "user-student";

function buildStudentBootstrap(): MobileBootstrapPayload {
  return {
    user: {
      id: USER_ID,
      fullName: "Aarav Sharma",
      email: "student@sunrise-demo.local",
      initials: "AS",
      twoFactorVerified: false,
      requiresTwoFactor: false,
      sessionId: "sess-student-demo-001",
      sessionExpiresAt: "2026-12-19T18:00:00.000Z",
    },
    school: {
      id: SCHOOL_ID,
      name: "Sunrise Public School",
      shortName: "Sunrise",
      code: "SPS-DEMO-001",
      slug: "sunrise-demo",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#1D4ED8",
      darkAccentColorHex: "#93C5FD",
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
      availableSessions: [
        { id: "as-2026", name: "2026-2027", isCurrent: true },
        { id: "as-2025", name: "2025-2026", isCurrent: false },
      ],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [
        {
          schoolId: SCHOOL_ID,
          schoolName: "Sunrise Public School",
          schoolCode: "SPS-DEMO-001",
          shortName: "SPS",
          logoUrl: null,
          membershipId: "mem-stu-1",
          isCurrent: true,
          roleNames: ["STUDENT"],
        },
      ],
      availableRoles: ["STUDENT"],
      roleKeys: ["STUDENT"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: {
        student: {
          id: "stu-1",
          admissionNumber: "SPS-STU-001",
          className: "Grade 8",
          sectionName: "A",
        },
        employee: null,
        children: [],
      },
      roleNames: ["Student"],
    },
    capabilities: {
      permissions: [
        "school.dashboard.view",
        "students.self.view",
        "academics.view",
        "timetables.view",
        "homework.view",
        "homework.submit",
        "school.lms.view",
        "school.lms.progress.view",
        "school.lms.assignments.submit",
        "school.lms.quizzes.take",
        "attendance.self.view",
        "leave.apply",
        "examinations.view",
        "results.view",
        "report_cards.view",
        "library.view",
        "library.reserve",
        "transport.view",
        "communication.view",
        "communication.acknowledge",
        "notifications.view",
      ],
      enabledFeatures: [
        "student-management",
        "academics",
        "timetable",
        "homework",
        "lms",
        "attendance",
        "examinations",
        "library",
        "transport",
        "notices",
      ],
      mobilePolicy: {
        biometricLockAllowed: false,
        offlineDraftsEnabled: true,
        lowBandwidthDefault: false,
        pushNotificationsEnabled: true,
      },
    },
    unreadNotificationCount: 2,
  };
}

function seedPhase4StudentQueries(
  qc: QueryClient,
  opts?: {
    scheduleState?: StudentDashboardData["scheduleState"];
    unavailableSections?: string[];
  },
) {
  const profile: StudentExtendedProfile = {
    studentId: "stu-1",
    schoolId: SCHOOL_ID,
    schoolName: "Sunrise Public School",
    schoolCode: "SPS-DEMO-001",
    schoolTimezone: "Asia/Kolkata",
    hasSchoolLogo: false,
    schoolLogoUrl: null,
    hasPhoto: false,
    photoUrl: null,
    name: "Aarav Sharma",
    admissionNumber: "SPS-STU-001",
    rollNumber: "01",
    studentStatus: "ACTIVE",
    admissionDate: "2023-04-03",
    branchId: "branch-main",
    branchName: "Main Campus",
    academicSessionId: "as-2026",
    academicSession: "2026-2027",
    isArchivedSession: false,
    availableSessions: [
      {
        id: "as-2026",
        name: "2026-2027",
        code: "AY-2026-27",
        status: "ACTIVE",
        isCurrent: true,
        isLocked: false,
        isArchived: false,
        className: "Grade 8",
        sectionName: "A",
        rollNumber: "01",
        enrollmentStatus: "ACTIVE",
      },
      {
        id: "as-2025",
        name: "2025-2026",
        code: "AY-2025-26",
        status: "ARCHIVED",
        isCurrent: false,
        isLocked: true,
        isArchived: true,
        className: "Grade 7",
        sectionName: "A",
        rollNumber: "01",
        enrollmentStatus: "PROMOTED",
      },
    ],
    classId: "cls-8",
    className: "Grade 8",
    sectionId: "sec-a",
    sectionName: "A",
    enrollmentStatus: "ACTIVE",
    email: "student@sunrise-demo.local",
    username: "SPS-STU-001",
    bloodGroup: "O+",
    guardians: [
      {
        fullName: "Priya Sharma",
        relationship: "Mother",
        isPrimaryContact: true,
        preferredContactMethod: "EMAIL",
      },
    ],
  };

  const slots = [
    {
      id: "slot-1",
      periodOrder: 1,
      periodLabel: "Period 1",
      slotType: "TEACHING",
      isBreak: false,
      startTime: "08:30",
      endTime: "09:15",
      startMinute: 510,
      endMinute: 555,
      subjectId: "sub-math",
      subjectName: "Mathematics",
      subjectCode: "MATH-8",
      colorHex: "#2563EB",
      teacherId: "emp-kavita",
      teacherName: "Kavita Rao",
      roomCode: "B-204",
      roomName: "Room 204",
      activityType: "CLASS",
      isCurrentPeriod: true,
      onlineJoinUrl: null,
      activeOverride: null,
      start_time: "08:30",
      end_time: "09:15",
      subject_name: "Mathematics",
      teacher_name: "Kavita Rao",
      room_code: "B-204",
    },
    {
      id: "slot-2",
      periodOrder: 2,
      periodLabel: "Period 2",
      slotType: "TEACHING",
      isBreak: false,
      startTime: "09:20",
      endTime: "10:05",
      startMinute: 560,
      endMinute: 605,
      subjectId: "sub-sci",
      subjectName: "Science",
      subjectCode: "SCI-8",
      colorHex: "#059669",
      teacherId: "emp-rajesh",
      teacherName: "Rajesh Iyer",
      roomCode: "LAB-1",
      roomName: "Physics Lab",
      activityType: "LAB",
      isCurrentPeriod: false,
      onlineJoinUrl: null,
      activeOverride: null,
      start_time: "09:20",
      end_time: "10:05",
      subject_name: "Science",
      teacher_name: "Rajesh Iyer",
      room_code: "LAB-1",
    },
    {
      id: "slot-break",
      periodOrder: 3,
      periodLabel: "Morning Break",
      slotType: "BREAK",
      isBreak: true,
      startTime: "10:05",
      endTime: "10:25",
      startMinute: 605,
      endMinute: 625,
      subjectId: null,
      subjectName: "Recess Break",
      subjectCode: null,
      colorHex: null,
      teacherId: null,
      teacherName: null,
      roomCode: null,
      roomName: null,
      activityType: "BREAK",
      isCurrentPeriod: false,
      onlineJoinUrl: null,
      activeOverride: null,
      start_time: "10:05",
      end_time: "10:25",
      subject_name: "Recess Break",
      teacher_name: null,
      room_code: null,
    },
    {
      id: "slot-3",
      periodOrder: 4,
      periodLabel: "Period 3",
      slotType: "TEACHING",
      isBreak: false,
      startTime: "10:25",
      endTime: "11:10",
      startMinute: 625,
      endMinute: 670,
      subjectId: "sub-eng",
      subjectName: "English",
      subjectCode: "ENG-8",
      colorHex: "#7C3AED",
      teacherId: "emp-meera",
      teacherName: "Meera Nair",
      roomCode: "B-108",
      roomName: "Room 108",
      activityType: "CLASS",
      isCurrentPeriod: false,
      onlineJoinUrl: null,
      activeOverride: null,
      start_time: "10:25",
      end_time: "11:10",
      subject_name: "English",
      teacher_name: "Meera Nair",
      room_code: "B-108",
    },
  ];

  const timetable: StudentTimetableResponse = {
    date: "2026-12-18",
    weekday: 5,
    timezone: "Asia/Kolkata",
    currentTime: "08:45",
    currentMinutesOfDay: 525,
    className: "Grade 8",
    sectionName: "A",
    isHoliday: false,
    holidayTitle: null,
    isWeekend: false,
    slots,
    examSchedules: [],
    weekDays: [
      { date: "2026-12-14", weekday: 1, isHoliday: false, holidayTitle: null, isWeekend: false, slots, examSchedules: [] },
      { date: "2026-12-15", weekday: 2, isHoliday: false, holidayTitle: null, isWeekend: false, slots, examSchedules: [] },
      { date: "2026-12-16", weekday: 3, isHoliday: false, holidayTitle: null, isWeekend: false, slots, examSchedules: [] },
      { date: "2026-12-17", weekday: 4, isHoliday: false, holidayTitle: null, isWeekend: false, slots, examSchedules: [] },
      { date: "2026-12-18", weekday: 5, isHoliday: false, holidayTitle: null, isWeekend: false, slots, examSchedules: [] },
      { date: "2026-12-19", weekday: 6, isHoliday: false, holidayTitle: null, isWeekend: false, slots: slots.slice(0, 2), examSchedules: [] },
    ],
  };

  const homeworkItems: StudentHomeworkItem[] = [
    {
      id: "hw-1",
      title: "Linear Equations Problem Set 1",
      instructions: "Solve all 10 two-variable linear equations and attach step-by-step working sheets in PDF or image format.",
      assignmentType: "HOMEWORK",
      isDailyHomework: true,
      submissionMode: "FILE_AND_TEXT",
      assignedDate: "2026-12-17",
      dueAt: "2026-12-20T18:00:00.000Z",
      availableFrom: "2026-12-17T08:00:00.000Z",
      maxMarks: 10,
      allowLateSubmission: true,
      allowResubmission: true,
      subject: { id: "sub-math", name: "Mathematics", code: "MATH-8" },
      academicClass: { id: "cls-8", name: "Grade 8" },
      attachments: [
        {
          id: "att-hw-1",
          label: "Worksheet PDF",
          fileAssetId: "fa-hw-1",
          fileAsset: {
            id: "fa-hw-1",
            originalFilename: "linear-equations-worksheet.pdf",
            mimeType: "application/pdf",
            sizeBytes: 184320,
          },
        },
      ],
      canSubmit:true,
      submissions: [{ id:"draft-1",status:"DRAFT",textResponse:"First equation",submittedAt:null,grade:null,feedbacks:[] }],
    },
    {
      id: "hw-2",
      title: "Force & Pressure Experiment Report",
      instructions: "Document pressure-area relationship observations with labelled diagrams.",
      assignmentType: "LAB_RECORD",
      isDailyHomework: false,
      submissionMode: "FILE_AND_TEXT",
      assignedDate: "2026-12-12",
      dueAt: "2026-12-16T18:00:00.000Z",
      availableFrom: "2026-12-12T08:00:00.000Z",
      maxMarks: 20,
      allowLateSubmission: false,
      allowResubmission: false,
      subject: { id: "sub-sci", name: "Science", code: "SCI-8" },
      academicClass: { id: "cls-8", name: "Grade 8" },
      attachments: [],
      submissions: [
        {
          id: "subm-2",
          status: "GRADED",
          textResponse: "Observed inverse relation between surface area and pressure.",
          submittedAt: "2026-12-15T14:20:00.000Z",
          attachments: [
            {
              id: "sa-2",
              fileAssetId: "fa-sa-2",
              fileAsset: {
                id: "fa-sa-2",
                originalFilename: "pressure-lab-report.pdf",
                mimeType: "application/pdf",
                sizeBytes: 245120,
              },
            },
          ],
          grade: {
            obtainedMarks: 19,
            maxMarksSnapshot: 20,
            letterGrade: "A+",
            isFeedbackPublished: true,
          },
          feedbacks: [
            {
              id: "fb-2",
              feedbackText: "Thorough tabular measurements and neat conclusions.",
              createdAt: "2026-12-17T10:15:00.000Z",
            },
          ],
        },
      ],
    },
  ];

  homeworkItems.push({
    ...homeworkItems[0]!,id:"hw-3",title:"English essay",instructions:"Write a short essay about your favourite book.",
    subject:{id:"english",name:"English",code:"ENG"},attachments:[],submissions:[],dueAt:"2027-01-08T14:00:00Z",
  });
  const examinations: StudentExaminationItem[] = [
    {
      id: "exam-ut3",
      code: "UT-3-2026",
      name: "Unit Test 3 · January 2027",
      status: "SCHEDULED",
      bucket: "UPCOMING",
      startDate: "2027-01-12",
      endDate: "2027-01-18",
      termName: "Term 2",
      examTypeName: "Unit Test",
      instructions: "Report to Examination Hall 15 minutes before scheduled start time with printed admit card.",
      eligible: true,
      seatNumber: "H1-04",
      seatHall: "Examination Hall A",
      admitCard: {
        id: "ac-ut3",
        cardNumber: "ADM-SPS-2027-001",
        issuedAt: "2026-12-18T09:00:00.000Z",
        pdfUrl: "/api/v1/school/self-service/student/examinations/admit-cards/ac-ut3/pdf",
      },
      hasPublishedResult: false,
      subjects: [
        { id: "sub-math", name: "Mathematics", code: "MATH-8", maxMarks: 50, passingMarks: 18 },
        { id: "sub-sci", name: "Science", code: "SCI-8", maxMarks: 50, passingMarks: 18 },
      ],
      schedule: [
        {
          id: "es-1",
          subjectId: "sub-math",
          subjectName: "Mathematics",
          subjectCode: "MATH-8",
          examDate: "2027-01-12",
          startMinute: 540,
          endMinute: 630,
          durationMinutes: 90,
          sessionSlot: "Morning",
          roomName: "Examination Hall A",
          roomCode: "HALL-A",
          instructions: "Graph paper provided by school.",
        },
        {
          id: "es-2",
          subjectId: "sub-sci",
          subjectName: "Science",
          subjectCode: "SCI-8",
          examDate: "2027-01-14",
          startMinute: 540,
          endMinute: 630,
          durationMinutes: 90,
          sessionSlot: "Morning",
          roomName: "Examination Hall A",
          roomCode: "HALL-A",
          instructions: null,
        },
      ],
      preparation: {
        syllabuses: [
          {
            id: "syl-math",
            title: "Mathematics Term 2 Syllabus",
            subjectName: "Mathematics",
            chapters: [
              { id: "ch-1", chapterNumber: 1, title: "Linear Equations in Two Variables" },
              { id: "ch-2", chapterNumber: 2, title: "Mensuration & Surface Area" },
            ],
          },
        ],
        materials: [
          {
            id: "mat-1",
            title: "Linear Equations Practice Set",
            materialKind: "PDF",
            subjectId: "sub-math",
            fileAssetId: "fa-mat-1",
          },
        ],
        practiceQuizzes: [
          {
            id: "quiz-1",
            title: "Algebra Quick Check",
            subjectId: "sub-math",
            durationMinutes: 15,
            maxMarks: 10,
          },
        ],
      },
    },
    {
      id: "exam-ut2",
      code: "UT-2-2026",
      name: "Unit Test 2 · Mid-Term Assessment",
      status: "PUBLISHED",
      bucket: "COMPLETED",
      startDate: "2026-10-10",
      endDate: "2026-10-15",
      termName: "Term 1",
      examTypeName: "Unit Test",
      instructions: null,
      eligible: true,
      seatNumber: "H1-04",
      seatHall: "Examination Hall A",
      admitCard: null,
      hasPublishedResult: true,
      subjects: [
        { id: "sub-math", name: "Mathematics", code: "MATH-8", maxMarks: 50, passingMarks: 18 },
        { id: "sub-sci", name: "Science", code: "SCI-8", maxMarks: 50, passingMarks: 18 },
        { id: "sub-eng", name: "English", code: "ENG-8", maxMarks: 50, passingMarks: 18 },
      ],
      schedule: [],
      preparation: { syllabuses: [], materials: [], practiceQuizzes: [] },
    },
  ];

  const resultsResp: StudentResultsResponse = {
    academicSessionId: "as-2026",
    isArchivedSession: false,
    availableSessions: profile.availableSessions,
    results: [
      {
        id: "res-ut2",
        examinationId: "exam-ut2",
        obtainedMarksTotal: 138,
        maxMarksTotal: 150,
        percentage: 92.0,
        overallGrade: "A+",
        gpa: null,
        status: "PASS",
        rankInClass: null,
        rankInSection: null,
        examination: {
          id: "exam-ut2",
          code: "UT-2-2026",
          name: "Unit Test 2 · Mid-Term Assessment",
          status: "PUBLISHED",
          termName: "Term 1",
          examTypeName: "Unit Test",
          startDate: "2026-10-10",
          rankingEnabled: false,
        },
        academicClass: { id: "cls-8", name: "Grade 8" },
        remarks: [{ id: "rem-1", role: "CLASS_TEACHER", text: "Consistent effort in analytical problem solving." }],
        subjectResults: [
          {
            id: "sr-math",
            subject: { id: "sub-math", code: "MATH-8", name: "Mathematics", colorHex: "#2563EB" },
            obtainedMarks: 48,
            maxMarks: 50,
            percentage: 96,
            grade: "A+",
            status: "PASS",
            remark: "Excellent conceptual clarity",
          },
          {
            id: "sr-sci",
            subject: { id: "sub-sci", code: "SCI-8", name: "Science", colorHex: "#059669" },
            obtainedMarks: 46,
            maxMarks: 50,
            percentage: 92,
            grade: "A+",
            status: "PASS",
            remark: null,
          },
          {
            id: "sr-eng",
            subject: { id: "sub-eng", code: "ENG-8", name: "English", colorHex: "#7C3AED" },
            obtainedMarks: 44,
            maxMarks: 50,
            percentage: 88,
            grade: "A",
            status: "PASS",
            remark: null,
          },
        ],
      },
    ],
    reportCards: [
      {
        id: "rc-ut2",
        issuedAt: "2026-10-25T10:00:00.000Z",
        examination: { id: "exam-ut2", name: "Unit Test 2 · Mid-Term Assessment", code: "UT-2-2026", startDate: "2026-10-10" },
        resultVersion: { isPublished: true },
        pdfUrl: "/api/v1/school/self-service/student/report-cards/rc-ut2/pdf",
      },
    ],
  };

  const academics: StudentAcademicsResponse = {
    academicSessionId: "as-2026",
    isArchivedSession: false,
    className: "Grade 8",
    sectionName: "A",
    subjects: [
      {
        id: "sub-math",
        code: "MATH-8",
        name: "Mathematics",
        shortName: "Math",
        category: "CORE",
        colorHex: "#2563EB",
        description: "Algebra, geometry, and mensuration for Grade 8.",
        teachers: [{ id: "emp-kavita", name: "Kavita Rao", officialEmail: "kavita.rao@sunrise-demo.local" }],
        courseId: "crs-math",
        coursesCount: 1,
        publishedLessonsCount: 4,
        studentCompletedLessonsCount: 3,
        materialsCount: 2,
        pendingAssignmentsCount: 1,
        totalAssignmentsCount: 2,
        quizzesCount: 1,
        syllabus: {
          id: "syl-math",
          title: "Grade 8 Mathematics Curriculum",
          teacherReportedPct: 68,
          chapters: [
            {
              id: "ch-1",
              chapterNumber: 1,
              title: "Linear Equations in Two Variables",
              description: "Graphical and algebraic solutions.",
              teacherStatus: "COMPLETED",
              teacherCompletedTopics: 4,
              totalTopics: 4,
              topics: [
                { id: "top-1", title: "Standard Form ax + by + c = 0" },
                { id: "top-2", title: "Substitution Method" },
              ],
            },
          ],
        },
      },
      {
        id: "sub-sci",
        code: "SCI-8",
        name: "Science",
        shortName: "Sci",
        category: "CORE",
        colorHex: "#059669",
        description: "Force, light, chemical reactions, and cell biology.",
        teachers: [{ id: "emp-rajesh", name: "Rajesh Iyer", officialEmail: "rajesh.iyer@sunrise-demo.local" }],
        courseId: "crs-sci",
        coursesCount: 1,
        publishedLessonsCount: 3,
        studentCompletedLessonsCount: 2,
        materialsCount: 1,
        pendingAssignmentsCount: 0,
        totalAssignmentsCount: 1,
        quizzesCount: 0,
        syllabus: null,
      },
      {
        id: "sub-eng",
        code: "ENG-8",
        name: "English",
        shortName: "Eng",
        category: "LANGUAGE",
        colorHex: "#7C3AED",
        description: "Reading comprehension, grammar, and literature.",
        teachers: [{ id: "emp-meera", name: "Meera Nair", officialEmail: "meera.nair@sunrise-demo.local" }],
        courseId: "crs-eng",
        coursesCount: 1,
        publishedLessonsCount: 2,
        studentCompletedLessonsCount: 2,
        materialsCount: 1,
        pendingAssignmentsCount: 0,
        totalAssignmentsCount: 0,
        quizzesCount: 0,
        syllabus: null,
      },
    ],
    teachers: [
      {
        id: "emp-kavita",
        name: "Kavita Rao",
        officialEmail: "kavita.rao@sunrise-demo.local",
        isClassTeacher: true,
        className: "Grade 8",
        sectionName: "A",
        subjects: [{ id: "sub-math", name: "Mathematics", code: "MATH-8" }],
      },
      {
        id: "emp-rajesh",
        name: "Rajesh Iyer",
        officialEmail: "rajesh.iyer@sunrise-demo.local",
        isClassTeacher: false,
        className: "Grade 8",
        sectionName: "A",
        subjects: [{ id: "sub-sci", name: "Science", code: "SCI-8" }],
      },
    ],
    courses: [
      {
        id: "crs-math",
        code: "CRS-MATH-8",
        title: "Grade 8 Mathematics Foundations",
        description: "Interactive lessons and practice worksheets.",
        subjectId: "sub-math",
        subject: { id: "sub-math", name: "Mathematics", code: "MATH-8" },
        lessons: [
          {
            id: "les-1",
            title: "Solving Linear Equations by Substitution",
            summary: "Isolating one variable and substituting back into the second equation.",
            displayOrder: 1,
            chapterId: "ch-1",
            publishedAt: "2026-12-10T08:00:00.000Z",
            opened: true,
            completed: false,
          },
          {
            id: "les-2",
            title: "Graphical Interpretation of Intersecting Lines",
            summary: "Plotting coordinate tables cleanly.",
            displayOrder: 2,
            chapterId: "ch-1",
            publishedAt: "2026-12-12T08:00:00.000Z",
            opened: true,
            completed: true,
          },
        ],
      },
    ],
    materials: [
      {
        id: "mat-1",
        title: "Linear Equations Worked Examples Pack",
        description: "8 solved problems with step annotations.",
        materialKind: "PDF",
        subjectId: "sub-math",
        subjectName: "Mathematics",
        subjectCode: "MATH-8",
        chapterId: "ch-1",
        chapterTitle: "Linear Equations in Two Variables",
        externalUrl: null,
        fileAssetId: "fa-mat-1",
        fileName: "linear-equations-examples.pdf",
        mimeType: "application/pdf",
        sizeBytes: 312000,
        publishedAt: "2026-12-11T08:00:00.000Z",
        streamUrl: "/api/v1/school/lms/materials/mat-1/stream",
      },
    ],
  };

  const lessonDetail: StudentLessonDetail = {
    id: "les-1",
    title: "Solving Linear Equations by Substitution",
    summary: "Learn how to express one unknown in terms of the other cleanly.",
    courseId: "crs-math",
    courseTitle: "Grade 8 Mathematics Foundations",
    subject: { id: "sub-math", name: "Mathematics", code: "MATH-8" },
    chapter: { id: "ch-1", title: "Linear Equations in Two Variables", chapterNumber: 1 },
    topic: { id: "top-2", title: "Substitution Method" },
    publishedAt: "2026-12-10T08:00:00.000Z",
    revisionNumber: 2,
    blocks: [
      {
        id: "blk-1",
        type: "TEXT",
        title: "Core Idea",
        body: "Select the simpler equation, isolate x or y on the left side, substitute into the second equation, and verify both roots.",
      },
      {
        id: "blk-2",
        type: "NOTE",
        title: "Worked Example",
        body: "Given x + y = 14 and x - y = 4, substituting x = y + 4 yields 2y + 4 = 14, so y = 5 and x = 9.",
      },
    ],
    resources: [
      {
        id: "lres-1",
        title: "Substitution Practice Sheet",
        resourceKind: "PDF",
        externalUrl: null,
        fileAssetId: "fa-lres-1",
        fileName: "substitution-sheet.pdf",
        mimeType: "application/pdf",
        sizeBytes: 145000,
        durationSeconds: null,
      },
    ],
    progress: {
      opened: true,
      firstOpenedAt: "2026-12-17T11:00:00.000Z",
      completed: false,
      completedAt: null,
    },
    prevLessonId: null,
    prevLessonTitle: null,
    nextLessonId: "les-2",
    nextLessonTitle: "Graphical Interpretation of Intersecting Lines",
  };

  const attendance: StudentAttendanceResponse = {
    availableSessions:profile.availableSessions,
    firstMonth:"2026-04", lastMonth:"2027-03",
    academicSessionId: "as-2026",
    isArchivedSession: false,
    yearMonth: "2026-12",
    todayDate: "2026-12-18",
    todayStatus: "PRESENT",
    policyName: "Daily Morning Register",
    correctionWindowDays: 7,
    canStudentApplyLeave: true,
    overall: {
      percentage: 94.6,
      recordedDays: 112,
      excusedDays: 0,
      presentDays: 106,
      absentDays: 3,
      leaveDays: 2,
      lateDays: 1,
      halfDays: 0,
      unmarkedDays: 2,
    },
    monthly: {
      percentage: 93.3,
      calendarDays: Array.from({ length: 31 }, (_, i) => {
        const day = String(i + 1).padStart(2, "0");
        const date = `2026-12-${day}`;
        const wd = new Date(`${date}T00:00:00Z`).getUTCDay();
        const status = wd === 0 ? "WEEKEND" : i>=18?"UPCOMING": i === 9 ? "ABSENT" : i === 13 ? "APPROVED_LEAVE" : "PRESENT";
        return {
          date,
          weekday: wd,
          status,
          recordId: wd === 0||i>=18 ? null : `att-${day}`,
          isLate: i === 6,
          lateMinutes: i === 6 ? 8 : 0,
          remarks: i === 9 ? "Medical rest" : null,
          holidayTitle: null,
          correctionPending:i===9,
          canRequestCorrection: status === "PRESENT" && i>=11,
        };
      }),
    },
    recent: [
      { id: "rec-1", date: "2026-12-18", status: "PRESENT", isLate: false, lateMinutes: 0, remarks: null },
      { id: "rec-2", date: "2026-12-17", status: "PRESENT", isLate: false, lateMinutes: 0, remarks: null },
      { id: "rec-3", date: "2026-12-10", status: "ABSENT", isLate: false, lateMinutes: 0, remarks: "Medical rest" },
    ],
    corrections: [
      {
        id: "cor-1",
        attendanceDate: "2026-12-10",
        previousStatus: "ABSENT",
        requestedStatus: "EXCUSED_ABSENCE",
        reason: "Medical clinic certificate submitted",
        status: "PENDING",
        reviewNotes: null,
        createdAt: "2026-12-12T08:00:00.000Z",
      },
    ],
    leaves: [],
  };

  const idCardCerts: StudentIdCardAndCertsResponse = {
    idCard: {
      id: "idc-1",
      cardNumber: "SPS-2026-STU-001",
      status: "ISSUED",
      qrReferenceCode: "ARCLIVO-ID-SPS-001",
      orientation: "LANDSCAPE",
      primaryColorHex: "#1E3A8A",
      accentColorHex: "#3B82F6",
      headerText: "SUNRISE PUBLIC SCHOOL · STUDENT IDENTITY CARD",
      footerText: "Valid for Academic Session 2026-2027 · Main Campus",
      schoolName: "Sunrise Public School",
      schoolLogoUrl: null,
      studentName: "Aarav Sharma",
      admissionNumber: "SPS-STU-001",
      rollNumber: "01",
      className: "Grade 8",
      sectionName: "A",
      branchName: "Main Campus",
      academicSession: "2026-2027",
      photoUrl: null,
      issuedAt: "2026-04-10T09:00:00.000Z",
      expiresAt: "2027-03-31T23:59:59.000Z",
      hasPdf: true,
      pdfUrl: "/api/v1/school/self-service/student/id-card/pdf",
    },
    certificates: [
      {
        id: "cert-1",
        certificateNumber: "BON-2026-014",
        certificateType: "BONAFIDE",
        status: "ISSUED",
        signatoryName: "Dr. Meenakshi Sharma",
        signatoryTitle: "Principal",
        issuedDate: "2026-11-18",
        hasPdf: true,
        pdfUrl: "/api/v1/school/self-service/student/certificates/cert-1/pdf",
      },
    ],
    certificateRequests: [],
  };

  const campus: StudentCampusResponse = {
    library: {
      memberId: "libm-1",
      loans: [
        {
          id: "loan-1",
          title: "NCERT Exemplar Mathematics Grade 8",
          barcode: "LIB-SPS-1042",
          issuedAt: "2026-12-08",
          dueAt: "2026-12-22",
          status: "ACTIVE",
          isOverdue: false,
          renewalCount: 0,
          maxRenewals: 2,
          canRenew: true,
        },
      ],
      reservations: [],
      catalog: [
        {
          id: "tit-1",
          title: "Concepts of Physics Foundation Vol. 1",
          authors: "H. C. Verma",
          categoryName: "Science",
          isbn13: "9788177091878",
          editionId: "ed-1",
          libraryId: "lib-main",
          editionCount: 1,
          totalCopies: 5,
          availableCopies: 3,
          canReserve: true,
        },
      ],
    },
    transport: {
      routeName: "Route 04 · Sector 15 Express",
      routeCode: "RT-04",
      vehicleNo: "DL-1C-4092",
      vehicleName: "School Coach #04",
      serviceMode: "TWO_WAY",
      pickupStopName: "Sector 15 Park Gate",
      dropStopName: "Sunrise Main Gate",
      pickupTime: "07:40",
      dropTime: "14:45",
      recentTrips: [{ id: "trip-1", tripDate: "2026-12-18", direction: "MORNING", status: "COMPLETED" }],
      lastTrackingUpdate: null,
    },
    hostel: null,
  };

  const notices: StudentNoticeItem[] = [
    {
      id: "not-1",
      source: "ANNOUNCEMENT",
      title: "Unit Test 3 Admit Cards Released",
      summary: "Download your January UT-3 admit card from Examinations and verify hall allocation.",
      content: "Admit cards are now active in the Student workspace.",
      category: "EXAMINATION",
      priority: "HIGH",
      requiresAck: true,
      isAcknowledged: false,
      publishedAt: "2026-12-18T08:15:00.000Z",
      attachments: [],
    },
  ];

  const events: StudentEventItem[] = [
    {
      id: "ev-1",
      title: "Annual Science Exhibition",
      summary: "Grade 6–10 working model showcase in Auditorium Wing B.",
      category: "ACADEMIC",
      venue: "Main Auditorium",
      timezone: "Asia/Kolkata",
      startAt: "2026-12-26T09:30:00.000Z",
      endAt: "2026-12-26T13:30:00.000Z",
      featured: true,
    },
  ];

  const fees: StudentFeesResponse = {
    allowedByPolicy: false,
    reason: "Fee management is restricted to parent and guardian accounts.",
    currency: "INR",
    outstandingMinor: 0,
    invoices: [],
    payments: [],
    receipts: [],
  };

  const scheduleMode = opts?.scheduleState ?? "IN_SCHOOL";
  const dashboard: StudentDashboardData = {
    profile,
    schoolTimezone: "Asia/Kolkata",
    todayDate: "2026-12-18",
    currentTime: "08:45",
    scheduleState: scheduleMode,
    todayHolidayName: scheduleMode === "HOLIDAY" ? "Winter Founders' Holiday" : null,
    activeExamPeriod: null,
    nextClass: scheduleMode === "HOLIDAY" ? null : slots[0]!,
    todayClasses: scheduleMode === "HOLIDAY" ? [] : slots,
    todayExamSchedules: [],
    pendingHomeworkCount: 2,
    pendingHomework: [homeworkItems[0]!,homeworkItems[2]!],
    upcomingExaminations: [
      {
        id: "exam-ut3",
        title: "Unit Test 3 · January 2027",
        startDate: "2027-01-12",
        endDate: "2027-01-18",
        bucket: "UPCOMING",
        hasAdmitCard: true,
      },
    ],
    upcomingEvents: events,
    attendanceSummary: {
      todayStatus: "PRESENT",
      recordedDays: 112,
      presentDays: 106,
      absentDays: 3,
      leaveDays: 2,
      lateDays: 1,
      unmarkedDays: 2,
      percentage: 94.6,
    },
    publishedResultsCount: 1,
    latestResults: resultsResp.results,
    announcements: notices,
    notifications: [],
    unreadNotificationCount: 2,
    libraryReminders: [
      {
        id: "loan-1",
        title: "NCERT Exemplar Mathematics Grade 8",
        dueAt: "2026-12-22",
        status: "ACTIVE",
      },
    ],
    hasTransport: true,
    hasHostel: false,
    hasFeesAccess: false,
    unavailableSections: opts?.unavailableSections,
  };

  const { bootstrap, workspaceEpoch } = useAuthStore.getState();
  const scoped = (key: readonly unknown[]) => scopedStudentKey(key, SCHOOL_ID, USER_ID,
    bootstrap?.workspaces.identities.student?.id, workspaceEpoch);
  qc.setQueryData(scoped(studentKeys.dashboard()), dashboard);
  qc.setQueryData(scoped(studentKeys.profile(null)), profile);
  qc.setQueryData(scoped(studentKeys.timetable(undefined)), timetable);
  qc.setQueryData(scoped(studentKeys.timetable("2026-12-18")), timetable);
  qc.setQueryData(scoped(studentKeys.academics(null)), academics);
  qc.setQueryData(scoped(studentKeys.lesson("les-1")), lessonDetail);
  qc.setQueryData(scoped(studentKeys.homework()), homeworkItems);
  qc.setQueryData(scoped(studentKeys.quizzes()), []);
  qc.setQueryData(scoped(studentKeys.attendance(undefined, null)), attendance);
  qc.setQueryData(scoped(studentKeys.attendance("2026-12", null)), attendance);
  qc.setQueryData(scoped(studentKeys.examinations(null)), {
    academicSessionId: "as-2026",
    isArchivedSession: false,
    todayDate: "2026-12-18",
    examinations,
  });
  const latestResult = resultsResp.results[0]!;
  qc.setQueryData(scoped(studentKeys.results(null)), {
    ...resultsResp,
    results: [latestResult, {
      ...latestResult, id:"res-ut1", examinationId:"exam-ut1", percentage:86, obtainedMarksTotal:129, overallGrade:"A",
      examination:{...latestResult.examination, id:"exam-ut1", code:"UT-1-2026", name:"Unit Test 1", startDate:"2026-08-10"},
      subjectResults:latestResult.subjectResults.map(subject=>({...subject, obtainedMarks:Number(subject.obtainedMarks)-3,percentage:Number(subject.percentage)-6,remark:null})),
      remarks:[],
    }],
  } satisfies StudentResultsResponse);
  qc.setQueryData(scoped(studentKeys.idCardAndCerts()), idCardCerts);
  qc.setQueryData(scoped(studentKeys.campus()), campus);
  qc.setQueryData(scoped(studentKeys.notices()), { notices, events });
  qc.setQueryData(scoped(studentKeys.fees()), fees);
  qc.setQueryData(scoped(studentKeys.documents()), [
    {
      id: "doc-1",
      title: "Transfer Admission Verification File",
      category: "ADMISSION",
      status: "VERIFIED",
      createdAt: "2026-04-03T10:00:00.000Z",
      fileAssetId: "fa-doc-1",
      fileName: "admission-verification.pdf",
    },
  ]);
}

function renderPhase4Html(
  title: string,
  scheme: "light" | "dark",
  language: "en" | "hi",
  renderNode: () => React.ReactNode,
  opts?: {
    scheduleState?: StudentDashboardData["scheduleState"];
    unavailableSections?: string[];
  },
) {
  const qc = new QueryClient({
    defaultOptions: { queries: { enabled: false, retry: false, staleTime: Infinity } },
  });
  seedPhase4StudentQueries(qc, opts);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <AppThemeProvider preference={scheme}>
          <AppLocalizationProvider userLanguage={language}><StudentTheme>{renderNode()}</StudentTheme></AppLocalizationProvider>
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

describe(`capture student phase4 snapshots (${STAGE})`, () => {
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    fs.mkdirSync(SNAP_DIR, { recursive: true });
    useAuthStore.getState().resetAll({ preserveSelectedSchool: false });
    useAuthStore.getState().setAccessToken("demo-student-token");
    useAuthStore.getState().setBootstrap(buildStudentBootstrap());
  });

  afterEach(() => {
    routeParamsState.current = {};
    document.body.innerHTML = "";
  });

  it("captures HTML snapshots for all primary Phase 4 Student screens", () => {
    const captures: Array<{
      file: string;
      scheme: "light" | "dark";
      lang: "en" | "hi";
      params?: Record<string, string>;
      scheduleState?: StudentDashboardData["scheduleState"];
      unavailableSections?: string[];
      render: () => React.ReactNode;
    }> = [
      { file: "01-student-home-light-en.html", scheme: "light", lang: "en", render: () => <StudentHomeScreen /> },
      { file: "01-student-home-dark-en.html", scheme: "dark", lang: "en", render: () => <StudentHomeScreen /> },
      { file: "01-student-home-light-hi.html", scheme: "light", lang: "hi", render: () => <StudentHomeScreen /> },
      { file: "01b-student-home-holiday-en.html", scheme: "light", lang: "en", scheduleState: "HOLIDAY", render: () => <StudentHomeScreen /> },
      { file: "01c-student-home-partial-data-en.html", scheme: "light", lang: "en", unavailableSections: ["attendance", "homework"], render: () => <StudentHomeScreen /> },
      { file: "02-student-classes-light-en.html", scheme: "light", lang: "en", render: () => <StudentClassesScreen /> },
      { file: "02-student-classes-dark-en.html", scheme: "dark", lang: "en", render: () => <StudentClassesScreen /> },
      { file: "03-student-calendar-light-en.html", scheme: "light", lang: "en", render: () => <StudentCalendarScreen /> },
      { file: "03-student-calendar-light-hi.html", scheme: "light", lang: "hi", render: () => <StudentCalendarScreen /> },
      { file: "04-student-tasks-light-en.html", scheme: "light", lang: "en", render: () => <StudentTasksScreen /> },
      { file: "04-student-tasks-light-hi.html", scheme:"light", lang:"hi",render:()=> <StudentTasksScreen/> },
      { file: "04-student-tasks-dark-en.html", scheme: "dark", lang: "en", render: () => <StudentTasksScreen /> },
      { file: "04b-student-homework-detail-light-en.html", scheme: "light", lang: "en", params: { id: "hw-1" }, render: () => <StudentHomeworkDetailScreen /> },
      { file: "05-student-subject-detail-light-en.html", scheme: "light", lang: "en", params: { id: "sub-math" }, render: () => <StudentSubjectDetailScreen /> },
      { file: "05b-student-lesson-detail-light-en.html", scheme: "light", lang: "en", params: { id: "les-1" }, render: () => <StudentLessonDetailScreen /> },
      { file: "06-student-materials-light-en.html", scheme: "light", lang: "en", render: () => <StudentMaterialsScreen /> },
      { file: "07-student-attendance-light-en.html", scheme: "light", lang: "en", render: () => <StudentAttendanceScreen /> },
      { file: "07-student-attendance-light-hi.html", scheme: "light", lang: "hi", render: () => <StudentAttendanceScreen /> },
      { file: "07-student-attendance-dark-en.html", scheme: "dark", lang: "en", render: () => <StudentAttendanceScreen /> },
      { file: "08-student-examinations-light-en.html", scheme: "light", lang: "en", render: () => <StudentExaminationsScreen /> },
      { file: "08b-student-examination-detail-light-en.html", scheme: "light", lang: "en", params: { id: "exam-ut3" }, render: () => <StudentExaminationDetailScreen /> },
      { file: "09-student-results-light-en.html", scheme: "light", lang: "en", render: () => <StudentResultsScreen /> },
      { file: "09-student-results-dark-en.html", scheme: "dark", lang: "en", render: () => <StudentResultsScreen /> },
      { file: "09-student-results-light-hi.html", scheme: "light", lang: "hi", render: () => <StudentResultsScreen /> },
      { file: "10-student-id-card-light-en.html", scheme: "light", lang: "en", render: () => <StudentIdCardScreen /> },
      { file: "10-student-id-card-dark-en.html", scheme: "dark", lang: "en", render: () => <StudentIdCardScreen /> },
      { file: "11-student-certificates-light-en.html", scheme: "light", lang: "en", render: () => <StudentCertificatesScreen /> },
      { file: "12-student-documents-light-en.html", scheme: "light", lang: "en", render: () => <StudentDocumentsScreen /> },
      { file: "13-student-campus-light-en.html", scheme: "light", lang: "en", render: () => <StudentCampusScreen /> },
      { file: "13-student-campus-dark-en.html", scheme: "dark", lang: "en", render: () => <StudentCampusScreen /> },
      { file: "14-student-notices-light-en.html", scheme: "light", lang: "en", render: () => <StudentNoticesScreen /> },
      { file: "15-student-teachers-light-en.html", scheme: "light", lang: "en", render: () => <StudentTeachersScreen /> },
      { file: "16-student-search-light-en.html", scheme: "light", lang: "en", render: () => <StudentSearchScreen /> },
      { file: "17-student-details-light-en.html", scheme: "light", lang: "en", params: {tab:"profile"}, render: () => <StudentProfileScreen /> },
      { file: "17-student-settings-dark-hi.html", scheme: "dark", lang: "hi", params: {tab:"settings"}, render: () => <StudentProfileScreen /> },
      { file: "17-student-profile-light-en.html", scheme: "light", lang: "en", render: () => <StudentProfileScreen /> },
      { file: "17-student-profile-dark-en.html", scheme: "dark", lang: "en", render: () => <StudentProfileScreen /> },
      { file: "17-student-profile-light-hi.html", scheme: "light", lang: "hi", render: () => <StudentProfileScreen /> },
    ];

    for (const c of captures) {
      routeParamsState.current = c.params ?? {};
      const html = renderPhase4Html(c.file, c.scheme, c.lang, c.render, {
        scheduleState: c.scheduleState,
        unavailableSections: c.unavailableSections,
      });
      if (c.file.startsWith("17-student-")) {
        expect(html).toContain("Aarav Sharma");
        expect(html).toContain(c.lang === "hi" ? "डिजिटल पहचान पत्र" : "Digital ID");
        if (c.params?.tab === "profile") {
          expect(html).toContain("Request correction");
          expect(html).toContain("2025-2026 · Archived");
          expect(html).toContain("Linked guardians");
        } else if (c.params?.tab === "settings") {
          expect(html).toContain("साइन आउट करें");
        } else {
          expect(html).toContain(c.lang === "hi" ? "प्रमाणपत्र" : "Certificates");
          expect(html).not.toContain("Request correction");
        }
      }
      if (c.file.startsWith("07-student-attendance")) {
        expect(html).toContain("94.6%");
        expect(html).toContain("93.3%");
        expect(html).toContain(c.lang==="hi"?"मासिक उपस्थिति":"Monthly attendance");
        expect(html).toContain(c.lang==="hi"?"2026-12-07, विलंब":"2026-12-07, Late");
      }
      if (c.file.startsWith("09-student-results")) {
        expect(html).toContain("Unit Test 2");
        expect(html).toContain("92%");
        expect(html).toContain(c.lang === "hi" ? "विषयवार प्रदर्शन" : "Subject Performance");
        expect(html).toContain(c.lang === "hi" ? "रिपोर्ट कार्ड" : "Report Card");
      }
      if(c.file.startsWith("04-student-tasks")){
        expect(html).toContain(c.lang==="hi"?"ड्राफ़्ट जारी रखें":"Continue draft");
        expect(html).toContain("English essay");
        expect(html).not.toContain("Force &amp; Pressure Experiment Report");
      }
      if (c.file.startsWith("01")) {
        const page = document.createElement("div");
        page.innerHTML = html;
        const content = page.textContent;
        expect(content).toContain(c.lang === "hi" ? "अवलोकन" : "Overview");
        if (c.scheduleState === "HOLIDAY") {
          expect(content).toContain("Winter Founders' Holiday");
          expect(content).not.toContain("In session");
        } else {
          expect(content).toContain(c.lang === "hi" ? "कक्षा जारी है" : "In session");
        }
        if (c.unavailableSections?.length) {
          expect(content).not.toContain("94.6%");
          expect(content).not.toContain("Linear Equations");
        }
      }
      if (c.unavailableSections?.length) {
        expect(html).toContain("Some dashboard information is temporarily unavailable.");
      }
      fs.writeFileSync(path.join(SNAP_DIR, c.file), html, "utf8");
    }

    expect(fs.readdirSync(SNAP_DIR).filter((f) => f.endsWith(".html")).length).toBeGreaterThanOrEqual(
      captures.length,
    );
  }, 60_000);
});
