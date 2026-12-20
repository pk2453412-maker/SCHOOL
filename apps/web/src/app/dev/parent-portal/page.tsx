"use client";

import { useEffect, useState } from "react";
import { QueryProvider } from "@/providers/query-provider";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { ParentPortalShell } from "@/features/parent-portal/ParentPortalShell";
import type { ParentShellContext } from "@/features/parent-portal/parent-portal-config";
import { ParentDashboardView } from "@/features/parent-portal/views/ParentDashboardView";
import { ParentChildrenView } from "@/features/parent-portal/views/ParentChildrenView";
import { ParentCalendarView } from "@/features/parent-portal/views/ParentCalendarView";
import { ParentTimetableView } from "@/features/parent-portal/views/ParentTimetableView";
import { ParentAttendanceView } from "@/features/parent-portal/views/ParentAttendanceView";
import { ParentSubjectsView } from "@/features/parent-portal/views/ParentSubjectsView";
import { ParentHomeworkView } from "@/features/parent-portal/views/ParentHomeworkView";
import { ParentExaminationsView } from "@/features/parent-portal/views/ParentExaminationsView";
import { ParentMessagesView } from "@/features/parent-portal/views/ParentMessagesView";
import { ParentAnnouncementsView } from "@/features/parent-portal/views/ParentAnnouncementsView";
import { ParentProfileView } from "@/features/parent-portal/views/ParentProfileView";
import { ParentSettingsView } from "@/features/parent-portal/views/ParentSettingsView";
import { ParentHelpView } from "@/features/parent-portal/views/ParentHelpView";

const SCHOOL_NAME = "Sunrise Public School";

const MULTI_CHILD_CONTEXT: ParentShellContext = {
  guardianName: "Priya Sharma",
  guardianEmail: "priya.sharma@example.com",
  guardianPhone: "+91 98201 00412",
  schoolLogoUrl: null,
  schoolTimezone: "Asia/Kolkata",
  children: [
    {
      id: "demo-child-aarav",
      relationshipId: "rel-aarav",
      relationshipType: "MOTHER",
      isPrimaryContact: true,
      name: "Aarav Sharma",
      admissionNumber: "SPS-2023-0142",
      rollNumber: "14",
      className: "8",
      sectionName: "A",
      branchName: "Main Campus",
      academicSessionId: "sess-2026-27",
      academicSessionName: "2026–27",
      enrollmentStatus: "ACTIVE",
      photoUrl: null,
      permissions: { academics: true, attendance: true, fees: true, documents: true, notifications: true },
    },
    {
      id: "demo-child-ananya",
      relationshipId: "rel-ananya",
      relationshipType: "MOTHER",
      isPrimaryContact: true,
      name: "Ananya Sharma",
      admissionNumber: "SPS-2025-0418",
      rollNumber: "06",
      className: "4",
      sectionName: "B",
      branchName: "Junior Wing",
      academicSessionId: "sess-2026-27",
      academicSessionName: "2026–27",
      enrollmentStatus: "ACTIVE",
      photoUrl: null,
      permissions: { academics: true, attendance: true, fees: false, documents: true, notifications: true },
    },
  ],
};

const EMPTY_CHILD_CONTEXT: ParentShellContext = {
  guardianName: "Priya Sharma",
  guardianEmail: "priya.sharma@example.com",
  guardianPhone: "+91 98201 00412",
  schoolLogoUrl: null,
  schoolTimezone: "Asia/Kolkata",
  children: [],
};

function buildMockResponse(url: string): unknown {
  const isAnanya = url.includes("demo-child-ananya");
  if (url.includes("/timetable")) {
    const slots = isAnanya
      ? [
          { id: "p1", periodOrder: 1, periodLabel: "Period 1", isBreak: false, startTime: "08:30", endTime: "09:15", subjectId: "en", subjectName: "English Literature", subjectCode: "ENG", teacherName: "Ms. Kavita Rao", roomName: "Room 104", isCancelled: false, overrideReason: null, isCurrentPeriod: false },
          { id: "p2", periodOrder: 2, periodLabel: "Period 2", isBreak: false, startTime: "09:15", endTime: "10:00", subjectId: "ev", subjectName: "Environmental Studies", subjectCode: "EVS", teacherName: "Mr. Vivek Joshi", roomName: "Room 104", isCancelled: false, overrideReason: null, isCurrentPeriod: true },
          { id: "b1", periodOrder: 3, periodLabel: "Short Break", isBreak: true, startTime: "10:00", endTime: "10:20", subjectId: null, subjectName: "Short Break", subjectCode: "SHORT_BREAK", teacherName: null, roomName: null, isCancelled: false, overrideReason: null, isCurrentPeriod: false },
          { id: "p3", periodOrder: 4, periodLabel: "Period 3", isBreak: false, startTime: "10:20", endTime: "11:05", subjectId: "ma", subjectName: "Mathematics", subjectCode: "MAT", teacherName: "Ms. Neha Kulkarni", roomName: "Room 104", isCancelled: false, overrideReason: null, isCurrentPeriod: false },
        ]
      : [
          { id: "p1", periodOrder: 1, periodLabel: "Period 1", isBreak: false, startTime: "08:15", endTime: "09:00", subjectId: "ma", subjectName: "Mathematics", subjectCode: "MAT", teacherName: "Mr. Rajesh Nair", roomName: "Room 208", isCancelled: false, overrideReason: null, isCurrentPeriod: false },
          { id: "p2", periodOrder: 2, periodLabel: "Period 2", isBreak: false, startTime: "09:00", endTime: "09:45", subjectId: "ph", subjectName: "Physics", subjectCode: "PHY", teacherName: "Dr. Meera Iyer", roomName: "Science Lab 1", isCancelled: false, overrideReason: null, isCurrentPeriod: true },
          { id: "b1", periodOrder: 3, periodLabel: "Lunch Break", isBreak: true, startTime: "10:30", endTime: "11:00", subjectId: null, subjectName: "Lunch Break", subjectCode: "LUNCH", teacherName: null, roomName: null, isCancelled: false, overrideReason: null, isCurrentPeriod: false },
          { id: "p3", periodOrder: 4, periodLabel: "Period 3", isBreak: false, startTime: "11:00", endTime: "11:45", subjectId: "hi", subjectName: "Hindi", subjectCode: "HIN", teacherName: "Mr. Arvind Tiwari", roomName: "Room 208", isCancelled: false, overrideReason: "Substitute teacher assigned", isCurrentPeriod: false },
          { id: "p4", periodOrder: 5, periodLabel: "Period 4", isBreak: false, startTime: "11:45", endTime: "12:30", subjectId: "cs", subjectName: "Computer Science", subjectCode: "CSC", teacherName: "Ms. Ritu Verma", roomName: "Lab 2", isCancelled: false, overrideReason: null, isCurrentPeriod: false },
        ];
    return {
      dateIso: "2026-12-21",
      todayDate: "2026-12-21",
      className: isAnanya ? "4" : "8",
      sectionName: isAnanya ? "B" : "A",
      isHoliday: false,
      holidayTitle: null,
      isWeekend: false,
      slots,
      weekDays: [
        { dateIso: "2026-12-21", weekday: 1, isHoliday: false, holidayTitle: null, isWeekend: false, slots },
        { dateIso: "2026-12-22", weekday: 2, isHoliday: false, holidayTitle: null, isWeekend: false, slots: slots.map((s) => ({ ...s, isCurrentPeriod: false })) },
        { dateIso: "2026-12-23", weekday: 3, isHoliday: false, holidayTitle: null, isWeekend: false, slots: slots.map((s) => ({ ...s, isCurrentPeriod: false })) },
        { dateIso: "2026-12-24", weekday: 4, isHoliday: false, holidayTitle: null, isWeekend: false, slots: slots.map((s) => ({ ...s, isCurrentPeriod: false })) },
        { dateIso: "2026-12-25", weekday: 5, isHoliday: true, holidayTitle: "Winter Break", isWeekend: false, slots: [] },
        { dateIso: "2026-12-26", weekday: 6, isHoliday: false, holidayTitle: null, isWeekend: true, slots: [] },
        { dateIso: "2026-12-27", weekday: 0, isHoliday: false, holidayTitle: null, isWeekend: true, slots: [] },
      ],
    };
  }
  if (url.includes("/attendance/detail")) {
    const days = Array.from({ length: 16 }, (_, i) => {
      const d = String(i + 1).padStart(2, "0");
      return {
        date: `2026-12-${d}`,
        status: i === 6 ? "ABSENT" : i === 11 ? "LATE" : i === 14 ? "APPROVED_LEAVE" : "PRESENT",
        isLate: i === 11,
        lateMinutes: i === 11 ? 10 : null,
        remarks: i === 6 ? "Medical absence" : null,
      };
    });
    return {
      studentId: isAnanya ? "demo-child-ananya" : "demo-child-aarav",
      studentName: isAnanya ? "Ananya Sharma" : "Aarav Sharma",
      month: "2026-12",
      todayDate: "2026-12-21",
      todayStatus: "PRESENT",
      todayRemarks: null,
      todayIsLate: false,
      overallPercentage: isAnanya ? 96.4 : 92.8,
      monthSummary: { present: 13, absent: 1, leave: 1, late: 1, unmarked: 0, percentage: 93.8 },
      days,
      holidays: [{ title: "Winter Break", startDate: "2026-12-25", endDate: "2026-12-31", isWorkingOverride: false }],
    };
  }
  if (url.includes("/academics")) {
    return {
      studentId: isAnanya ? "demo-child-ananya" : "demo-child-aarav",
      academicSessionId: "sess-2026-27",
      subjects: [
        { id: "sub-ma", name: "Mathematics", code: "MAT-08", teacherName: "Mr. Rajesh Nair", syllabusCompletionPercent: 72, latestPercentage: 92, latestGrade: "A1" },
        { id: "sub-ph", name: "Physics", code: "PHY-08", teacherName: "Dr. Meera Iyer", syllabusCompletionPercent: 64, latestPercentage: 86, latestGrade: "A2" },
        { id: "sub-en", name: "English Literature", code: "ENG-08", teacherName: "Ms. Kavita Rao", syllabusCompletionPercent: 80, latestPercentage: 89, latestGrade: "A2" },
        { id: "sub-hi", name: "Hindi", code: "HIN-08", teacherName: "Mr. Arvind Tiwari", syllabusCompletionPercent: null, latestPercentage: 84, latestGrade: "B1" },
      ],
      assignmentStats: { total: 12, submitted: 9, reviewed: 7, overdue: 1 },
      recentRemarks: [
        { id: "rm-1", role: "CLASS_TEACHER", text: "Consistent participation in mathematics problem-solving workshops." },
      ],
    };
  }
  if (url.includes("/homework/")) {
    return {
      id: "hw-1",
      title: "Linear Equations Exercise 4.2",
      instructions: "Complete questions 1 through 10 in your ruled notebook showing every intermediate step. Attach a clear photograph if submitting digitally.",
      assignmentType: "HOMEWORK",
      submissionMode: "ONLINE",
      maxMarks: 20,
      assignedDate: "2026-12-14",
      dueAt: "2026-12-18T12:00:00Z",
      subject: { name: "Mathematics" },
      teacherName: "Mr. Rajesh Nair",
      attachments: [],
      submission: {
        status: "GRADED",
        submittedAt: "2026-12-17T16:30:00Z",
        isLate: false,
        textResponse: null,
        attachments: [],
        publishedGrade: { obtainedMarks: 18, maxMarks: 20, letterGrade: "A1", publishedAt: "2026-12-19T09:00:00Z" },
        publishedFeedback: [{ id: "fb-1", text: "Clear step-by-step solutions. Double-check question 8 sign change.", createdAt: "2026-12-19T09:00:00Z" }],
      },
    };
  }
  if (url.includes("/homework")) {
    return {
      assignments: [
        { id: "hw-1", title: "Linear Equations Exercise 4.2", status: "PUBLISHED", dueAt: "2026-12-18T12:00:00Z", subject: { name: "Mathematics" }, createdByEmployee: { displayName: "Mr. Rajesh Nair" }, submissions: [] },
        { id: "hw-2", title: "Force & Motion Lab Notes", status: "PUBLISHED", dueAt: "2026-12-24T12:00:00Z", subject: { name: "Physics" }, createdByEmployee: { displayName: "Dr. Meera Iyer" }, submissions: [] },
        { id: "hw-3", title: "Essay: Winter Morning", status: "PUBLISHED", dueAt: "2026-12-26T12:00:00Z", subject: { name: "Hindi" }, createdByEmployee: { displayName: "Mr. Arvind Tiwari" }, submissions: [{ status: "SUBMITTED" }] },
        { id: "hw-4", title: "Grammar Worksheet 7", status: "PUBLISHED", dueAt: "2026-12-10T12:00:00Z", subject: { name: "English" }, createdByEmployee: { displayName: "Ms. Kavita Rao" }, submissions: [{ status: "GRADED" }] },
      ],
    };
  }
  if (url.includes("/examinations")) {
    return {
      academicSessionId: "sess-2026-27",
      examinations: [
        {
          id: "ex-1",
          name: "Term 1 Assessment",
          code: "TERM1-2026",
          status: "PUBLISHED",
          termName: "Term 1",
          examTypeName: "Summative",
          startDate: "2026-10-12",
          endDate: "2026-10-20",
          instructions: null,
          schedules: [],
          admitCard: null,
          publishedResult: {
            obtainedMarksTotal: 441,
            maxMarksTotal: 500,
            percentage: 88.2,
            overallGrade: "A2",
            subjectResults: [
              { subjectId: "ma", subjectName: "Mathematics", obtainedMarks: 92, maxMarks: 100, grade: "A1" },
              { subjectId: "ph", subjectName: "Physics", obtainedMarks: 86, maxMarks: 100, grade: "A2" },
              { subjectId: "en", subjectName: "English", obtainedMarks: 89, maxMarks: 100, grade: "A2" },
              { subjectId: "hi", subjectName: "Hindi", obtainedMarks: 84, maxMarks: 100, grade: "B1" },
              { subjectId: "cs", subjectName: "Computer Science", obtainedMarks: 90, maxMarks: 100, grade: "A2" },
            ],
          },
          reportCard: { id: "rc-1", reportCardNumber: "RC-2026-0142", issuedAt: "2026-11-12", pdfUrl: "#" },
        },
        {
          id: "ex-2",
          name: "Unit Test 3",
          code: "UT3-2027",
          status: "SCHEDULED",
          termName: "Term 2",
          examTypeName: "Formative",
          startDate: "2027-01-08",
          endDate: "2027-01-12",
          instructions: "Arrive 15 minutes before scheduled start time.",
          schedules: [
            { id: "sc-1", subjectName: "Mathematics", subjectCode: "MAT", examDate: "2027-01-08", startMinute: 540, endMinute: 630, roomName: "Hall B" },
            { id: "sc-2", subjectName: "Physics", subjectCode: "PHY", examDate: "2027-01-10", startMinute: 540, endMinute: 630, roomName: "Hall B" },
          ],
          admitCard: { id: "ac-1", cardNumber: "AC-UT3-0142", downloadUrl: "#" },
          publishedResult: null,
          reportCard: null,
        },
      ],
    };
  }
  if (url.includes("/fees/students/")) {
    return {
      currency: "INR",
      totals: { totalOutstandingMinor: "1450000", totalOverdueMinor: "0" },
      invoices: [{ id: "inv-1", invoiceNumber: "INV-2026-Q3", dueDate: "2027-01-10", derivedStatus: "UNPAID", outstandingMinor: "1450000" }],
      payments: [],
      onlinePaymentOrders: [],
      onlinePaymentProviders: [],
    };
  }
  if (url.includes("/results")) {
    return {
      results: [
        {
          id: "res-1",
          createdAt: "2026-11-12T08:00:00Z",
          percentage: isAnanya ? 91.5 : 88.2,
          overallGrade: isAnanya ? "A1" : "A2",
          examination: { name: "Term 1 Assessment" },
          subjectResults: [
            { id: "s1", subject: { name: "Mathematics" }, marksObtained: 92, maximumMarks: 100, grade: "A1" },
            { id: "s2", subject: { name: "Physics" }, marksObtained: 86, maximumMarks: 100, grade: "A2" },
            { id: "s3", subject: { name: "English" }, marksObtained: 89, maximumMarks: 100, grade: "A2" },
            { id: "s4", subject: { name: "Hindi" }, marksObtained: 84, maximumMarks: 100, grade: "B1" },
          ],
        },
      ],
    };
  }
  if (url.includes("/messages/")) {
    return {
      id: "th-1",
      subject: "Science lab notebook",
      status: "OPEN",
      teacherName: "Dr. Meera Iyer",
      messages: [
        { id: "m1", senderKind: "PARENT", senderLabel: "Priya Sharma", body: "Hello Dr. Iyer, should Aarav bring his completed pendulum chart on Tuesday?", sentAt: "2026-12-19T10:15:00Z" },
        { id: "m2", senderKind: "TEACHER", senderLabel: "Dr. Meera Iyer", body: "Yes, please ask him to bring the chart along with the observation table. Thank you!", sentAt: "2026-12-19T14:20:00Z" },
      ],
    };
  }
  if (url.includes("/messages")) {
    return {
      studentId: isAnanya ? "demo-child-ananya" : "demo-child-aarav",
      teachers: [
        { employeeId: "emp-1", name: "Mr. Rajesh Nair", roleLabel: "Class Teacher", subjects: ["Mathematics"], officialEmail: null },
        { employeeId: "emp-2", name: "Dr. Meera Iyer", roleLabel: "Subject Teacher", subjects: ["Physics"], officialEmail: null },
      ],
      threads: [
        { id: "th-1", subject: "Science lab notebook", status: "OPEN", teacherName: "Dr. Meera Iyer", teacherEmployeeId: "emp-2", lastMessagePreview: "Yes, please ask him to bring the chart along with the observation table.", lastMessageAt: "2026-12-19T14:20:00Z", unreadCount: 1 },
      ],
    };
  }
  if (url.includes("/communication/announcements")) {
    return [
      { id: "an-1", title: "Winter Break Schedule", body: "School remains closed from 25 December 2026 to 3 January 2027. Classes resume on Monday, 4 January 2027 at regular timings.", category: "GENERAL", priority: "HIGH", publishedAt: "2026-12-18T09:00:00Z", createdAt: "2026-12-18T09:00:00Z", requiresAcknowledgement: true, acknowledgedByMe: false },
      { id: "an-2", title: "Annual Science Exhibition Registration", body: "Parents are invited to visit the Senior Wing Courtyard on 16 January 2027 between 10:00 AM and 1:00 PM.", category: "EVENT", priority: "NORMAL", publishedAt: "2026-12-15T11:30:00Z", createdAt: "2026-12-15T11:30:00Z", requiresAcknowledgement: false, acknowledgedByMe: false },
    ];
  }
  if (url.includes("/calendar")) {
    return {
      month: "2026-12",
      todayDate: "2026-12-21",
      items: [
        { id: "c1", kind: "PTM", title: "Term 1 Parent-Teacher Meeting", startDate: "2026-12-23", endDate: "2026-12-23", subtitle: "Main Auditorium · 09:00–13:00" },
        { id: "c2", kind: "HOLIDAY", title: "Winter Break", startDate: "2026-12-25", endDate: "2027-01-03", subtitle: "School Holiday" },
        { id: "c3", kind: "EXAMINATION", title: "Unit Test 3 — Mathematics", startDate: "2027-01-08", endDate: "2027-01-08", subtitle: "Scheduled examination" },
        { id: "c4", kind: "EVENT", title: "Annual Science Exhibition", startDate: "2027-01-16", endDate: "2027-01-16", subtitle: "Senior Wing Courtyard" },
      ],
    };
  }
  if (url.includes("/notifications")) {
    return { unreadCount: 2, items: [] };
  }
  return {};
}

const VIEWS = [
  "dashboard",
  "children",
  "calendar",
  "timetable",
  "attendance",
  "subjects",
  "homework",
  "examinations",
  "messages",
  "announcements",
  "profile",
  "settings",
  "help",
] as const;

type PreviewView = (typeof VIEWS)[number];

export default function ParentPortalDevPreviewPage() {
  const [scenario, setScenario] = useState<"multi" | "empty">("multi");
  const [view, setView] = useState<PreviewView>("dashboard");
  const [mockReady, setMockReady] = useState(false);

  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (
        url.includes("/api/v1/school/self-service/parent/") ||
        url.includes("/api/v1/school/fees/students/") ||
        url.includes("/api/v1/school/communication/announcements") ||
        url.includes("/api/v1/notifications")
      ) {
        const data = buildMockResponse(url);
        return new Response(JSON.stringify({ success: true, data }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return originalFetch(input, init);
    };
    void Promise.resolve().then(() => setMockReady(true));
    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  const currentPathMap: Record<PreviewView, string> = {
    dashboard: "/portal/parent",
    children: "/portal/parent/children",
    calendar: "/portal/parent/calendar",
    timetable: "/portal/parent/timetable",
    attendance: "/portal/parent/attendance",
    subjects: "/portal/parent/subjects",
    homework: "/portal/parent/homework",
    examinations: "/portal/parent/examinations",
    messages: "/portal/parent/messages",
    announcements: "/portal/parent/announcements",
    profile: "/portal/parent/profile",
    settings: "/portal/parent/settings",
    help: "/portal/parent/help",
  };

  const context = scenario === "multi" ? MULTI_CHILD_CONTEXT : EMPTY_CHILD_CONTEXT;

  return (
    <QueryProvider>
      <PortalLocaleProvider>
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-muted px-3 py-1.5 text-[11px]">
          <span className="font-semibold text-foreground">DEV:</span>
          <button type="button" onClick={() => setScenario("multi")} className={`rounded px-2 py-0.5 ${scenario === "multi" ? "bg-foreground text-background" : "bg-background text-foreground"}`}>Multi-child</button>
          <button type="button" onClick={() => setScenario("empty")} className={`rounded px-2 py-0.5 ${scenario === "empty" ? "bg-foreground text-background" : "bg-background text-foreground"}`}>No child</button>
          <span className="mx-1 text-muted-foreground">|</span>
          {VIEWS.map((k) => (
            <button key={k} type="button" onClick={() => setView(k)} className={`rounded px-1.5 py-0.5 capitalize ${view === k ? "bg-foreground text-background" : "bg-background text-foreground"}`}>
              {k}
            </button>
          ))}
        </div>
        {mockReady ? (
          <ParentPortalShell
            schoolId="dev-school"
            schoolName={SCHOOL_NAME}
            schoolLogoUrl={null}
            userEmail="priya.sharma@example.com"
            userFullName="Priya Sharma"
            userInitials="PS"
            unreadNotificationCount={2}
            parentContext={context}
            currentPath={currentPathMap[view]}
          >
            {view === "dashboard" ? (
              <ParentDashboardView schoolName={SCHOOL_NAME} />
            ) : view === "children" ? (
              <ParentChildrenView />
            ) : view === "calendar" ? (
              <ParentCalendarView />
            ) : view === "timetable" ? (
              <ParentTimetableView />
            ) : view === "attendance" ? (
              <ParentAttendanceView />
            ) : view === "subjects" ? (
              <ParentSubjectsView />
            ) : view === "homework" ? (
              <ParentHomeworkView />
            ) : view === "examinations" ? (
              <ParentExaminationsView />
            ) : view === "messages" ? (
              <ParentMessagesView />
            ) : view === "announcements" ? (
              <ParentAnnouncementsView />
            ) : view === "profile" ? (
              <ParentProfileView fallbackName="Priya Sharma" fallbackEmail="priya.sharma@example.com" />
            ) : view === "settings" ? (
              <ParentSettingsView userEmail="priya.sharma@example.com" />
            ) : (
              <ParentHelpView schoolName={SCHOOL_NAME} />
            )}
          </ParentPortalShell>
        ) : null}
      </PortalLocaleProvider>
    </QueryProvider>
  );
}
