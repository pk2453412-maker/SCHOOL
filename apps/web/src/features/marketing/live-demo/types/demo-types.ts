export type DemoRoleId =
  | "ADMIN"
  | "PRINCIPAL"
  | "TEACHER"
  | "STUDENT"
  | "PARENT"
  | "ACCOUNTANT"
  | "EMPLOYEE";

export type DemoAttendanceStatus =
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "UNMARKED"
  | "LEAVE";

export interface DemoRoleDefinition {
  id: DemoRoleId;
  label: string;
  personaName: string;
  personaTitle: string;
  scopeSummary: string;
  permittedModules: readonly string[];
  enforcedBoundary: string;
}

export interface DemoStudentRecord {
  id: string;
  admissionNo: string;
  name: string;
  classId: string;
  className: string;
  guardianId: string;
  guardianName: string;
  attendancePercent: number;
  todayAttendance: DemoAttendanceStatus;
}

export interface DemoAdmissionApplication {
  id: string;
  applicantName: string;
  targetClassId: string;
  targetClassName: string;
  guardianName: string;
  guardianContact: string;
  status: "UNDER_REVIEW" | "CONVERTED";
}

export interface DemoHomeworkItem {
  id: string;
  classId: string;
  className: string;
  subject: string;
  title: string;
  dueDate: string;
  assignedBy: string;
  submissionsCount: number;
  totalStudents: number;
}

export interface DemoTimetableSlot {
  id: string;
  classId: string;
  className: string;
  timeRange: string;
  subject: string;
  teacherName: string;
  room: string;
}

export interface DemoFeeInvoice {
  id: string;
  invoiceNo: string;
  studentId: string;
  studentName: string;
  guardianId: string;
  termLabel: string;
  amountPaise: string;
  status: "PAID" | "DUE";
  receiptNo?: string;
}

export interface DemoExamResult {
  id: string;
  studentId: string;
  examTitle: string;
  subject: string;
  marksObtained: number | null;
  maxMarks: number;
  grade: string;
  published: boolean;
}

export interface DemoAnnouncement {
  id: string;
  title: string;
  publishedBy: string;
  dateLabel: string;
  audience: string;
  summary: string;
}

export interface DemoLeaveRequest {
  id: string;
  employeeName: string;
  days: number;
  reason: string;
  status: "PENDING_DEMO" | "APPROVED";
}

export interface DemoSandboxActionLog {
  id: string;
  timestamp: string;
  role: DemoRoleId | "SUPER_ADMIN";
  action: string;
  outcome: "ALLOWED" | "DENIED" | "BLOCKED_SIDE_EFFECT";
  detail: string;
}

export interface DemoSessionSnapshot {
  sessionId: string;
  createdAtMs: number;
  expiresAtMs: number;
  activeRole: DemoRoleId;
  activeParentChildId: string;
  schoolName: string;
  schoolCode: string;
  academicSession: string;
  teacherAssignedClassIds: readonly string[];
  parentLinkedStudentIds: readonly string[];
  students: DemoStudentRecord[];
  admissions: DemoAdmissionApplication[];
  homework: DemoHomeworkItem[];
  timetable: readonly DemoTimetableSlot[];
  feeInvoices: DemoFeeInvoice[];
  examResults: readonly DemoExamResult[];
  announcements: readonly DemoAnnouncement[];
  leaveRequests: DemoLeaveRequest[];
  employeeCheckedIn: boolean;
  actionLog: DemoSandboxActionLog[];
}

export type ExternalSideEffectKind =
  | "SEND_EMAIL"
  | "SEND_SMS"
  | "WHATSAPP_SEND"
  | "PAYMENT_GATEWAY"
  | "BUILD_APK"
  | "PUBLISH_WEBSITE"
  | "DNS_CHANGE"
  | "PRODUCTION_WRITE";

export interface DemoPolicyResult<T = unknown> {
  ok: boolean;
  code:
    | "OK"
    | "SUPER_ADMIN_ROLE_PROHIBITED"
    | "DEMO_SESSION_EXPIRED"
    | "ROLE_BOUNDARY_DENIED"
    | "SANDBOX_SIDE_EFFECT_BLOCKED"
    | "NOT_FOUND";
  message: string;
  data?: T;
}
