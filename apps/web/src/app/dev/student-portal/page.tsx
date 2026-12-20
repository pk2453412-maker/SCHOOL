"use client";

import { useState } from "react";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { StudentPortalShell } from "@/features/student-portal/StudentPortalShell";
import {
  AcademicPerformanceSummary,
  AnnouncementList,
  AssignmentList,
  AttendanceSummary,
  DailySchedule,
  NextClassPanel,
  StudentQuickActions,
  UpcomingExamList,
  type DashboardAssignment,
  type DashboardAttendance,
  type DashboardExam,
  type DashboardNotice,
  type DashboardResult,
  type DashboardTimetable,
} from "@/features/student-portal/StudentDashboardWidgets";
import { StudentMetric } from "@/features/student-portal/StudentPrimitives";
import { QueryProvider } from "@/providers/query-provider";

const SAMPLE_TIMETABLE: DashboardTimetable = {
  date: "2026-12-21",
  timezone: "Asia/Kolkata",
  currentTime: "10:15",
  currentMinutesOfDay: 615,
  className: "Class 8",
  sectionName: "A",
  isHoliday: false,
  holidayTitle: null,
  isWeekend: false,
  slots: [
    {
      id: "p1",
      periodOrder: 1,
      periodLabel: "Period 1",
      slotType: "TEACHING",
      isBreak: false,
      startTime: "08:30",
      endTime: "09:15",
      startMinute: 510,
      endMinute: 555,
      subjectName: "Mathematics",
      subjectCode: "MATH-8",
      colorHex: "#4338CA",
      teacherName: "Priya Nair",
      roomCode: "204",
      roomName: "Room 204",
      isCurrentPeriod: false,
      activeOverride: null,
    },
    {
      id: "p2",
      periodOrder: 2,
      periodLabel: "Period 2",
      slotType: "TEACHING",
      isBreak: false,
      startTime: "09:20",
      endTime: "10:05",
      startMinute: 560,
      endMinute: 605,
      subjectName: "English Literature",
      subjectCode: "ENG-8",
      colorHex: "#0F766E",
      teacherName: "Rohan Verma",
      roomCode: "204",
      roomName: "Room 204",
      isCurrentPeriod: false,
      activeOverride: null,
    },
    {
      id: "b1",
      periodOrder: 3,
      periodLabel: "Short Break",
      slotType: "SHORT_BREAK",
      isBreak: true,
      startTime: "10:05",
      endTime: "10:25",
      startMinute: 605,
      endMinute: 625,
      subjectName: "Short Break",
      subjectCode: null,
      colorHex: null,
      teacherName: null,
      roomCode: null,
      roomName: null,
      isCurrentPeriod: true,
      activeOverride: null,
    },
    {
      id: "p3",
      periodOrder: 4,
      periodLabel: "Period 3",
      slotType: "TEACHING",
      isBreak: false,
      startTime: "10:25",
      endTime: "11:10",
      startMinute: 625,
      endMinute: 670,
      subjectName: "Physics & Lab",
      subjectCode: "SCI-8",
      colorHex: "#2563EB",
      teacherName: "Dr. Meera Iyer",
      roomCode: "LAB-1",
      roomName: "Science Lab 1",
      isCurrentPeriod: false,
      activeOverride: null,
    },
    {
      id: "p4",
      periodOrder: 5,
      periodLabel: "Period 4",
      slotType: "TEACHING",
      isBreak: false,
      startTime: "11:15",
      endTime: "12:00",
      startMinute: 675,
      endMinute: 720,
      subjectName: "Hindi",
      subjectCode: "HIN-8",
      colorHex: "#B7791F",
      teacherName: "Kavita Joshi",
      roomCode: "204",
      roomName: "Room 204",
      isCurrentPeriod: false,
      activeOverride: {
        overrideType: "SUBSTITUTE",
        reason: "Cover teacher assigned",
        substituteTeacherName: "Sanjay Kulkarni",
      },
    },
    {
      id: "p5",
      periodOrder: 6,
      periodLabel: "Period 5",
      slotType: "TEACHING",
      isBreak: false,
      startTime: "12:40",
      endTime: "13:25",
      startMinute: 760,
      endMinute: 805,
      subjectName: "Computer Science",
      subjectCode: "CS-8",
      colorHex: "#16865D",
      teacherName: "Anil Mehta",
      roomCode: "CL-2",
      roomName: "Computer Lab 2",
      isCurrentPeriod: false,
      activeOverride: null,
    },
  ],
};

const SAMPLE_HOMEWORK: DashboardAssignment[] = [
  {
    id: "hw-1",
    title: "Quadratic Equations — Worksheet 4",
    dueAt: "2026-12-20T18:00:00Z",
    subject: { name: "Mathematics" },
    submissions: [],
  },
  {
    id: "hw-2",
    title: "Refraction Lab Observation Notes",
    dueAt: "2026-12-21T16:00:00Z",
    subject: { name: "Physics & Lab" },
    submissions: [],
  },
  {
    id: "hw-3",
    title: "Poem Analysis: The Road Not Taken",
    dueAt: "2026-12-24T17:00:00Z",
    subject: { name: "English Literature" },
    submissions: [],
  },
  {
    id: "hw-4",
    title: "HTML Semantic Structure Exercise",
    dueAt: "2026-12-26T17:00:00Z",
    subject: { name: "Computer Science" },
    submissions: [],
  },
];

const SAMPLE_ATTENDANCE: DashboardAttendance = {
  overall: {
    percentage: 93.4,
    recordedDays: 106,
    presentDays: 99,
    absentDays: 4,
    leaveDays: 3,
    lateDays: 2,
    halfDays: 0,
    unmarkedDays: 0,
  },
  todayStatus: "PRESENT",
};

const SAMPLE_EXAMS: DashboardExam[] = [
  {
    id: "ex-1",
    name: "Winter Term Assessment",
    bucket: "UPCOMING",
    startDate: "2027-01-12",
    endDate: "2027-01-22",
    seatHall: "Hall B",
    admitCard: { id: "ac-1", pdfUrl: "#admit-card-preview" },
    schedule: [
      {
        id: "sc-1",
        subjectName: "Mathematics",
        examDate: "2027-01-12",
        startMinute: 540,
        endMinute: 660,
        roomName: "Hall B",
        roomCode: "HB",
      },
    ],
  },
];

const SAMPLE_RESULTS: DashboardResult[] = [
  {
    id: "res-1",
    obtainedMarksTotal: 438,
    maxMarksTotal: 500,
    percentage: 87.6,
    overallGrade: "A",
    examination: { name: "Mid-Term Examination", startDate: "2026-10-14" },
    subjectResults: [
      { id: "sr-1", subject: { name: "Mathematics", colorHex: "#4338CA" }, obtainedMarks: 92, maxMarks: 100, percentage: 92, grade: "A+" },
      { id: "sr-2", subject: { name: "Physics & Lab", colorHex: "#2563EB" }, obtainedMarks: 88, maxMarks: 100, percentage: 88, grade: "A" },
      { id: "sr-3", subject: { name: "English Literature", colorHex: "#0F766E" }, obtainedMarks: 86, maxMarks: 100, percentage: 86, grade: "A" },
      { id: "sr-4", subject: { name: "Hindi", colorHex: "#B7791F" }, obtainedMarks: 80, maxMarks: 100, percentage: 80, grade: "A" },
      { id: "sr-5", subject: { name: "Computer Science", colorHex: "#16865D" }, obtainedMarks: 92, maxMarks: 100, percentage: 92, grade: "A+" },
    ],
  },
];

const SAMPLE_NOTICES: DashboardNotice[] = [
  {
    id: "n-1",
    source: "ANNOUNCEMENT",
    title: "Winter Term Admit Cards Published",
    summary: "Download your verified admit card from Examinations before January 10.",
    category: "EXAMS",
    priority: "HIGH",
    requiresAck: true,
    isAcknowledged: false,
    publishedAt: "2026-12-19",
  },
  {
    id: "n-2",
    source: "NOTICE",
    title: "Science Exhibition Project Submissions",
    summary: "Submit final group project outlines to Science Lab 1 by Friday.",
    category: "ACADEMICS",
    priority: "NORMAL",
    requiresAck: false,
    isAcknowledged: true,
    publishedAt: "2026-12-17",
  },
];

export default function StudentPortalDevPreviewPage() {
  const [noop] = useState(0);
  void noop;

  return (
    <QueryProvider>
      <PortalLocaleProvider>
        <StudentPortalShell
          schoolName="Sunrise Public School"
          schoolLogoUrl={null}
          userEmail="aarav.sharma@sunrise-demo.local"
          userFullName="Aarav Sharma"
          userInitials="AS"
          unreadNotificationCount={2}
          currentPath="/portal/student"
          studentContext={{
            studentName: "Aarav Sharma",
            admissionNumber: "SPS-STU-001",
            rollNumber: "12",
            className: "Class 8",
            sectionName: "A",
            academicSessionName: "2026–27",
            branchName: "Main Campus",
            photoUrl: null,
            schoolLogoUrl: null,
            isArchivedSession: false,
            capabilities: {
              canViewFees: false,
              hasLibrary: true,
              hasTransport: true,
              hasHostel: false,
              hasDocuments: true,
            },
          }}
        >
          <div className="space-y-6">
            <header className="flex flex-col gap-1 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 space-y-1">
                <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-foreground sm:text-[30px]">
                  Good morning, Aarav
                </h1>
                <p className="truncate text-sm text-muted-foreground">
                  Class 8 A · Academic Session 2026–27 · Sunrise Public School
                </p>
              </div>
              <p className="shrink-0 text-xs font-medium text-muted-foreground sm:text-sm">
                Monday, 21 December 2026
              </p>
            </header>

            <section aria-label="Academic summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StudentMetric label="Classes today" value={5} meta="Scheduled periods" href="#schedule" />
              <StudentMetric label="Pending homework" value={4} meta="1 overdue" tone="error" href="#homework" />
              <StudentMetric label="Attendance" value="93.4%" meta="99 of 106 days" tone="success" href="#attendance" />
              <StudentMetric label="Upcoming Examinations" value={1} meta="Published schedules" href="#exams" />
            </section>

            <NextClassPanel timetable={SAMPLE_TIMETABLE} loading={false} error={null} onRetry={() => undefined} />

            <div className="grid gap-5 lg:grid-cols-12">
              <div id="schedule" className="min-w-0 space-y-5 lg:col-span-7">
                <DailySchedule timetable={SAMPLE_TIMETABLE} loading={false} error={null} onRetry={() => undefined} />
                <AcademicPerformanceSummary results={SAMPLE_RESULTS} loading={false} error={null} onRetry={() => undefined} />
              </div>
              <div id="homework" className="min-w-0 space-y-5 lg:col-span-5">
                <AssignmentList assignments={SAMPLE_HOMEWORK} todayIso="2026-12-21" loading={false} error={null} onRetry={() => undefined} />
                <AttendanceSummary attendance={SAMPLE_ATTENDANCE} loading={false} error={null} onRetry={() => undefined} />
                <UpcomingExamList exams={SAMPLE_EXAMS} todayIso="2026-12-21" loading={false} error={null} onRetry={() => undefined} />
                <AnnouncementList notices={SAMPLE_NOTICES} loading={false} error={null} onRetry={() => undefined} />
              </div>
            </div>

            <StudentQuickActions />
          </div>
        </StudentPortalShell>
      </PortalLocaleProvider>
    </QueryProvider>
  );
}
