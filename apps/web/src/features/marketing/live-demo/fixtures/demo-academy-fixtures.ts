import type {
  DemoAdmissionApplication,
  DemoAnnouncement,
  DemoExamResult,
  DemoFeeInvoice,
  DemoHomeworkItem,
  DemoLeaveRequest,
  DemoRoleDefinition,
  DemoStudentRecord,
  DemoTimetableSlot,
} from "../types/demo-types";

export const DEMO_ACADEMY_META = {
  schoolName: "Arclivo Demo Academy",
  schoolCode: "ADA-DEMO-01",
  academicSession: "2026–27 Academic Session",
  branches: ["Main Campus — North", "Junior Wing — East"] as const,
  teacherAssignedClassIds: ["cls-8a", "cls-9b"] as const,
  parentLinkedStudentIds: ["stu-aarav-01", "stu-ananya-02"] as const,
  demoStudentId: "stu-aarav-01",
  demoParentGuardianId: "grd-sharma-01",
} as const;

export const DEMO_ROLE_DEFINITIONS: readonly DemoRoleDefinition[] = [
  {
    id: "ADMIN",
    label: "School Administrator",
    personaName: "Mrs. Nandini Kulkarni",
    personaTitle: "Campus Administrator",
    scopeSummary:
      "Oversee applicant admissions conversion, class sections, attendance registers, fee ledgers, and operational reports.",
    permittedModules: [
      "Dashboard",
      "Student Directory",
      "Admissions",
      "Classes",
      "Teachers",
      "Attendance",
      "Fee Summaries",
      "Settings Preview",
    ],
    enforcedBoundary:
      "Scoped exclusively to fictional Arclivo Demo Academy; tenant & subscription controls locked.",
  },
  {
    id: "PRINCIPAL",
    label: "Principal",
    personaName: "Dr. Arvind Deshmukh",
    personaTitle: "Institutional Principal",
    scopeSummary:
      "Inspect school-wide attendance completion, class academic summaries, teacher workloads, and governance approvals.",
    permittedModules: [
      "School Overview",
      "Class Summaries",
      "Academic Performance",
      "Attendance Reports",
      "Faculty Overview",
    ],
    enforcedBoundary:
      "Principal governance view cannot expose platform infrastructure or billing mutations.",
  },
  {
    id: "TEACHER",
    label: "Teacher",
    personaName: "Ms. Kavita Rao",
    personaTitle: "Science Faculty (Grades 8-A & 9-B)",
    scopeSummary:
      "Mark homeroom attendance, assign homework, inspect assigned schedules, and preview marks entry for allocated classes only.",
    permittedModules: [
      "Teacher Dashboard",
      "Assigned Classes (8-A, 9-B)",
      "Timetable",
      "Attendance Register",
      "Homework Builder",
      "Marks Entry",
    ],
    enforcedBoundary:
      "Class allocation lock: blocked from altering unassigned sections (e.g. Grade 6-A) or staff payroll.",
  },
  {
    id: "STUDENT",
    label: "Student",
    personaName: "Aarav Sharma",
    personaTitle: "Learner · Grade 8-A",
    scopeSummary:
      "View today’s classes, active coursework assignments, own attendance status, study notes, notices, and published exam scores.",
    permittedModules: [
      "Student Dashboard",
      "Timetable",
      "Homework",
      "Attendance",
      "Resources",
      "Published Results",
      "Announcements",
    ],
    enforcedBoundary:
      "Strict self-only view: classmates’ grades and unpublished draft assessments stay inaccessible.",
  },
  {
    id: "PARENT",
    label: "Parent / Guardian",
    personaName: "Mr. Rajesh Sharma",
    personaTitle: "Verified Guardian (2 Children)",
    scopeSummary:
      "Switch between verified linked children, check daily attendance, review homework, inspect fee receipts, and view published scores.",
    permittedModules: [
      "Verified Child Switcher",
      "Attendance Summary",
      "Homework",
      "Fee Information",
      "Published Results",
      "Circulars",
    ],
    enforcedBoundary:
      "Verified guardian link only: third-party students hidden and real payment processing disabled.",
  },
  {
    id: "ACCOUNTANT",
    label: "Accountant",
    personaName: "Mr. Deepak Bansal",
    personaTitle: "Bursar & Accounts Desk",
    scopeSummary:
      "Inspect exact minor-unit student fee vouchers, generate illustrative payment receipts, and review balanced daily collections.",
    permittedModules: [
      "Fee Accounts",
      "Illustrative Invoices",
      "Receipt Previews",
      "Collection Summary",
      "Journal Preview",
    ],
    enforcedBoundary:
      "Payments are sandboxed illustrations only; real gateways, refunds, and tax filings are disabled.",
  },
  {
    id: "EMPLOYEE",
    label: "Employee",
    personaName: "Mr. Suresh Menon",
    personaTitle: "Operations Coordinator",
    scopeSummary:
      "Log daily shift check-in, submit illustrative leave requests, review assigned tasks, and open private salary slip preview.",
    permittedModules: [
      "Employee Dashboard",
      "Shift Attendance",
      "Leave Request Preview",
      "Tasks",
      "Payslip Preview",
    ],
    enforcedBoundary:
      "Private employee scope: cannot access student academics, tuition receipts, or peer payslips.",
  },
] as const;

export const INITIAL_DEMO_STUDENTS: readonly DemoStudentRecord[] = [
  {
    id: "stu-aarav-01",
    admissionNo: "ADA-2026-0101",
    name: "Aarav Sharma",
    classId: "cls-8a",
    className: "Grade 8-A",
    guardianId: "grd-sharma-01",
    guardianName: "Mr. Rajesh Sharma",
    attendancePercent: 96,
    todayAttendance: "PRESENT",
  },
  {
    id: "stu-ananya-02",
    admissionNo: "ADA-2026-0148",
    name: "Ananya Sharma",
    classId: "cls-6a",
    className: "Grade 6-A",
    guardianId: "grd-sharma-01",
    guardianName: "Mr. Rajesh Sharma",
    attendancePercent: 98,
    todayAttendance: "PRESENT",
  },
  {
    id: "stu-kabir-03",
    admissionNo: "ADA-2026-0112",
    name: "Kabir Verma",
    classId: "cls-8a",
    className: "Grade 8-A",
    guardianId: "grd-verma-02",
    guardianName: "Mrs. Shalini Verma",
    attendancePercent: 91,
    todayAttendance: "UNMARKED",
  },
  {
    id: "stu-diya-04",
    admissionNo: "ADA-2026-0119",
    name: "Diya Nair",
    classId: "cls-9b",
    className: "Grade 9-B",
    guardianId: "grd-nair-03",
    guardianName: "Mr. Harish Nair",
    attendancePercent: 94,
    todayAttendance: "PRESENT",
  },
  {
    id: "stu-rohan-05",
    admissionNo: "ADA-2026-0124",
    name: "Rohan Kulkarni",
    classId: "cls-9b",
    className: "Grade 9-B",
    guardianId: "grd-kulkarni-04",
    guardianName: "Mrs. Priya Kulkarni",
    attendancePercent: 89,
    todayAttendance: "LATE",
  },
  {
    id: "stu-zoya-06",
    admissionNo: "ADA-2026-0155",
    name: "Zoya Khan",
    classId: "cls-6a",
    className: "Grade 6-A",
    guardianId: "grd-khan-05",
    guardianName: "Mr. Tariq Khan",
    attendancePercent: 97,
    todayAttendance: "PRESENT",
  },
] as const;

export const INITIAL_DEMO_ADMISSIONS: readonly DemoAdmissionApplication[] = [
  {
    id: "adm-demo-01",
    applicantName: "Ishaan Chatterjee",
    targetClassId: "cls-6a",
    targetClassName: "Grade 6-A",
    guardianName: "Mrs. Poulomi Chatterjee",
    guardianContact: "parent.chatterjee@demo.example.invalid",
    status: "UNDER_REVIEW",
  },
  {
    id: "adm-demo-02",
    applicantName: "Meera Subramanian",
    targetClassId: "cls-8a",
    targetClassName: "Grade 8-A",
    guardianName: "Mr. Karthik Subramanian",
    guardianContact: "parent.subramanian@demo.example.invalid",
    status: "UNDER_REVIEW",
  },
] as const;

export const INITIAL_DEMO_HOMEWORK: readonly DemoHomeworkItem[] = [
  {
    id: "hw-demo-01",
    classId: "cls-8a",
    className: "Grade 8-A",
    subject: "Science",
    title: "Friction & Fluid Drag — Structured Worksheet #4",
    dueDate: "2026-12-18",
    assignedBy: "Ms. Kavita Rao",
    submissionsCount: 24,
    totalStudents: 30,
  },
  {
    id: "hw-demo-02",
    classId: "cls-9b",
    className: "Grade 9-B",
    subject: "Science",
    title: "Laws of Motion Numericals — Revision Set",
    dueDate: "2026-12-19",
    assignedBy: "Ms. Kavita Rao",
    submissionsCount: 21,
    totalStudents: 28,
  },
  {
    id: "hw-demo-03",
    classId: "cls-6a",
    className: "Grade 6-A",
    subject: "Mathematics",
    title: "Basic Geometrical Ideas — Compass Drawing",
    dueDate: "2026-12-20",
    assignedBy: "Mr. Vikram Joshi",
    submissionsCount: 26,
    totalStudents: 30,
  },
] as const;

export const DEMO_TIMETABLE: readonly DemoTimetableSlot[] = [
  {
    id: "tt-1",
    classId: "cls-8a",
    className: "Grade 8-A",
    timeRange: "08:30 – 09:15",
    subject: "Mathematics",
    teacherName: "Mr. Vikram Joshi",
    room: "Room 201",
  },
  {
    id: "tt-2",
    classId: "cls-8a",
    className: "Grade 8-A",
    timeRange: "09:20 – 10:05",
    subject: "Science (Physics Lab)",
    teacherName: "Ms. Kavita Rao",
    room: "Science Wing B",
  },
  {
    id: "tt-3",
    classId: "cls-8a",
    className: "Grade 8-A",
    timeRange: "10:25 – 11:10",
    subject: "English Literature",
    teacherName: "Mrs. Sunita Sen",
    room: "Room 201",
  },
  {
    id: "tt-4",
    classId: "cls-9b",
    className: "Grade 9-B",
    timeRange: "11:15 – 12:00",
    subject: "Integrated Science",
    teacherName: "Ms. Kavita Rao",
    room: "Room 304",
  },
  {
    id: "tt-5",
    classId: "cls-6a",
    className: "Grade 6-A",
    timeRange: "08:30 – 09:15",
    subject: "Hindi Literature",
    teacherName: "Mrs. Reena Mishra",
    room: "Room 104",
  },
] as const;

export const INITIAL_DEMO_INVOICES: readonly DemoFeeInvoice[] = [
  {
    id: "inv-demo-101",
    invoiceNo: "ADA-INV-2026-101",
    studentId: "stu-aarav-01",
    studentName: "Aarav Sharma",
    guardianId: "grd-sharma-01",
    termLabel: "Term I Tuition & Lab (Illustrative)",
    amountPaise: "1850000",
    status: "PAID",
    receiptNo: "ADA-REC-00841",
  },
  {
    id: "inv-demo-102",
    invoiceNo: "ADA-INV-2026-102",
    studentId: "stu-aarav-01",
    studentName: "Aarav Sharma",
    guardianId: "grd-sharma-01",
    termLabel: "Term II Tuition Installment (Illustrative)",
    amountPaise: "1850000",
    status: "DUE",
  },
  {
    id: "inv-demo-103",
    invoiceNo: "ADA-INV-2026-103",
    studentId: "stu-ananya-02",
    studentName: "Ananya Sharma",
    guardianId: "grd-sharma-01",
    termLabel: "Term I & II Combined Junior Voucher",
    amountPaise: "2400000",
    status: "PAID",
    receiptNo: "ADA-REC-00892",
  },
  {
    id: "inv-demo-104",
    invoiceNo: "ADA-INV-2026-104",
    studentId: "stu-kabir-03",
    studentName: "Kabir Verma",
    guardianId: "grd-verma-02",
    termLabel: "Term II Tuition Installment (Illustrative)",
    amountPaise: "1850000",
    status: "DUE",
  },
] as const;

export const DEMO_EXAM_RESULTS: readonly DemoExamResult[] = [
  {
    id: "ex-1",
    studentId: "stu-aarav-01",
    examTitle: "Mid-Term Evaluation 2026",
    subject: "Mathematics",
    marksObtained: 91,
    maxMarks: 100,
    grade: "A1",
    published: true,
  },
  {
    id: "ex-2",
    studentId: "stu-aarav-01",
    examTitle: "Mid-Term Evaluation 2026",
    subject: "Science",
    marksObtained: 88,
    maxMarks: 100,
    grade: "A2",
    published: true,
  },
  {
    id: "ex-3",
    studentId: "stu-aarav-01",
    examTitle: "Term-End Draft Moderation (Unpublished)",
    subject: "Mathematics",
    marksObtained: 95,
    maxMarks: 100,
    grade: "DRAFT",
    published: false,
  },
  {
    id: "ex-4",
    studentId: "stu-ananya-02",
    examTitle: "Mid-Term Evaluation 2026",
    subject: "Hindi & Environment",
    marksObtained: 93,
    maxMarks: 100,
    grade: "A1",
    published: true,
  },
  {
    id: "ex-5",
    studentId: "stu-kabir-03",
    examTitle: "Mid-Term Evaluation 2026",
    subject: "Mathematics",
    marksObtained: 78,
    maxMarks: 100,
    grade: "B1",
    published: true,
  },
] as const;

export const DEMO_ANNOUNCEMENTS: readonly DemoAnnouncement[] = [
  {
    id: "ann-1",
    title: "Annual Inter-House Science Exhibition",
    publishedBy: "Principal Office",
    dateLabel: "18 Dec 2026",
    audience: "All Students & Guardians",
    summary:
      "Exhibits setup opens at 8:30 AM in Assembly Hall North. Guardians may visit between 10:30 AM and 1:00 PM.",
  },
  {
    id: "ann-2",
    title: "Library Inventory & Holiday Issue Schedule",
    publishedBy: "Library Desk",
    dateLabel: "21 Dec 2026",
    audience: "Grades 5–10",
    summary:
      "Students may borrow two fiction or reference volumes prior to winter break using their school smart ID.",
  },
] as const;

export const INITIAL_DEMO_LEAVES: readonly DemoLeaveRequest[] = [
  {
    id: "lv-1",
    employeeName: "Mr. Suresh Menon",
    days: 2,
    reason: "Family obligation (Illustrative sample record)",
    status: "APPROVED",
  },
] as const;
