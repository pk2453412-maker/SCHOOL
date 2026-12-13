export interface ErpTriggerEventDefinition {
  eventName: string;
  domain: string;
  description: string;
  requiredPermission: string;
  sampleFields: readonly string[];
}

export const ERP_TRIGGER_EVENT_REGISTRY: readonly ErpTriggerEventDefinition[] = [
  {
    eventName: "student.admission.application_submitted",
    domain: "ADMISSIONS",
    description: "Fires when an online admission application is submitted.",
    requiredPermission: "school.admission_applications.view",
    sampleFields: ["applicationId", "applicantName", "targetClass"],
  },
  {
    eventName: "student.admission.confirmed",
    domain: "ADMISSIONS",
    description: "Fires when a student admission is officially confirmed.",
    requiredPermission: "admissions.view",
    sampleFields: ["studentId", "studentName", "admissionNumber"],
  },
  {
    eventName: "student.enrollment.updated",
    domain: "STUDENTS",
    description: "Fires when a student section or enrollment status transitions.",
    requiredPermission: "students.view",
    sampleFields: ["studentId", "className", "sectionName"],
  },
  {
    eventName: "student.attendance.confirmed_absent",
    domain: "ATTENDANCE",
    description: "Fires only after student daily attendance session is finalized as ABSENT.",
    requiredPermission: "attendance.view",
    sampleFields: ["studentId", "attendanceDate", "isAttendanceFinalized"],
  },
  {
    eventName: "student.attendance.corrected",
    domain: "ATTENDANCE",
    description: "Fires when finalized student attendance receives an authorized correction.",
    requiredPermission: "attendance.view",
    sampleFields: ["studentId", "attendanceDate", "correctedStatus"],
  },
  {
    eventName: "finance.invoice.issued",
    domain: "FINANCE",
    description: "Fires when a student fee invoice is officially issued.",
    requiredPermission: "school.fees.view",
    sampleFields: ["invoiceId", "studentId", "dueDate", "totalMinor"],
  },
  {
    eventName: "finance.invoice.overdue",
    domain: "FINANCE",
    description: "Fires when an unpaid invoice crosses its due date grace window.",
    requiredPermission: "school.fees.view",
    sampleFields: ["invoiceId", "studentId", "outstandingMinor"],
  },
  {
    eventName: "finance.payment.verified",
    domain: "FINANCE",
    description: "Fires strictly after payment receipt verification completes.",
    requiredPermission: "school.fees.view",
    sampleFields: ["paymentId", "invoiceId", "studentId", "isPaymentVerified"],
  },
  {
    eventName: "employee.joined",
    domain: "HRMS",
    description: "Fires when a new staff/teacher profile is activated.",
    requiredPermission: "employees.view",
    sampleFields: ["employeeId", "department", "designation"],
  },
  {
    eventName: "employee.leave.requested",
    domain: "LEAVE",
    description: "Fires when an employee submits a leave application for approval.",
    requiredPermission: "leave.view",
    sampleFields: ["leaveRequestId", "employeeId", "daysCount"],
  },
  {
    eventName: "employee.leave.approved",
    domain: "LEAVE",
    description: "Fires when an employee leave request is approved by authorized authority.",
    requiredPermission: "leave.view",
    sampleFields: ["leaveRequestId", "employeeId", "fromDate", "toDate"],
  },
  {
    eventName: "exam.schedule.published",
    domain: "EXAMINATIONS",
    description: "Fires when an examination timetable is published.",
    requiredPermission: "examinations.view",
    sampleFields: ["examinationId", "examName"],
  },
  {
    eventName: "exam.result.published",
    domain: "EXAMINATIONS",
    description: "Fires strictly when a verified examination result version is published.",
    requiredPermission: "results.view",
    sampleFields: ["examinationId", "resultVersionId", "isResultPublished"],
  },
  {
    eventName: "lms.assignment.published",
    domain: "LMS",
    description: "Fires when a teacher publishes homework or assignments.",
    requiredPermission: "school.lms.view",
    sampleFields: ["assignmentId", "subjectId", "dueAtIso"],
  },
  {
    eventName: "lms.assignment.deadline_approaching",
    domain: "LMS",
    description: "Fires when a published assignment deadline is within configured reminder window.",
    requiredPermission: "school.lms.view",
    sampleFields: ["assignmentId", "hoursRemaining"],
  },
  {
    eventName: "library.loan.overdue",
    domain: "LIBRARY",
    description: "Fires when an active book loan passes its due return date.",
    requiredPermission: "library.view",
    sampleFields: ["loanId", "memberId", "bookTitle"],
  },
  {
    eventName: "transport.trip.delayed",
    domain: "TRANSPORT",
    description: "Fires when an authorized transport coordinator logs a route delay.",
    requiredPermission: "transport.view",
    sampleFields: ["tripId", "routeCode", "delayMinutes"],
  },
  {
    eventName: "hostel.leave.approved",
    domain: "HOSTEL",
    description: "Fires when a residential student gate pass is approved.",
    requiredPermission: "hostel.view",
    sampleFields: ["leavePassId", "studentId", "returnAtIso"],
  },
  {
    eventName: "inventory.stock.below_threshold",
    domain: "INVENTORY",
    description: "Fires when verified stock balance falls at or below configured reorder point.",
    requiredPermission: "inventory.view",
    sampleFields: ["itemId", "warehouseId", "availableQty", "reorderPoint"],
  },
  {
    eventName: "procurement.request.submitted",
    domain: "PROCUREMENT",
    description: "Fires when a purchase requisition awaits multi-level review.",
    requiredPermission: "procurement.view",
    sampleFields: ["requisitionId", "department", "estimatedMinor"],
  },
  {
    eventName: "asset.maintenance.due",
    domain: "ASSETS",
    description: "Fires when a tracked school asset or vehicle reaches scheduled servicing date.",
    requiredPermission: "assets.view",
    sampleFields: ["assetId", "assetTag", "dueDate"],
  },
] as const;

const REGISTERED_ERP_EVENT_MAP = new Map(ERP_TRIGGER_EVENT_REGISTRY.map((e) => [e.eventName, e]));

export function isAllowlistedErpTriggerEvent(eventName: string): boolean {
  return REGISTERED_ERP_EVENT_MAP.has(eventName);
}

export function getErpTriggerEventDefinition(eventName: string): ErpTriggerEventDefinition | undefined {
  return REGISTERED_ERP_EVENT_MAP.get(eventName);
}
