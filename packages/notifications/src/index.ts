import { z } from "zod";

export const activeNotificationCategories = [
  "account_security",
  "school_admin",
  "academics",
  "timetable",
  "attendance",
  "leave",
  "fees",
  "finance",
  "payroll",
  "examinations",
  "library",
  "homework",
  "lms",
  "transport",
  "hostel",
  "communication",
  "announcements",
  "automation",
  "analytics",
  "reports",
  "admissions",
  "cms_approvals",
  "website_publication",
  "billing",
  "support",
  "platform_announcements",
] as const;

export const plannedNotificationCategories = [] as const;

export type ActiveNotificationCategory = (typeof activeNotificationCategories)[number];
export type PlannedNotificationCategory = (typeof plannedNotificationCategories)[number];
export type NotificationCategory = ActiveNotificationCategory | PlannedNotificationCategory;
export type NotificationSeverity = "INFO" | "SUCCESS" | "WARNING" | "URGENT";

export interface NotificationCategoryDefinition {
  key: NotificationCategory;
  label: string;
  description: string;
  status: "AVAILABLE" | "PLANNED";
  requiredPermissions: readonly string[];
}

export const notificationCategoryRegistry: readonly NotificationCategoryDefinition[] = [
  {
    key: "account_security",
    label: "Account & Security",
    description: "Session logins, password updates, two-factor reminders, and security notices.",
    status: "AVAILABLE",
    requiredPermissions: [],
  },
  {
    key: "school_admin",
    label: "School Administration",
    description: "Branch updates, academic session transitions, and role governance alerts.",
    status: "AVAILABLE",
    requiredPermissions: ["school.view"],
  },
  {
    key: "academics",
    label: "Academic Operations",
    description: "Section allocations, curriculum copies, class-teacher assignments, and academic calendar events.",
    status: "AVAILABLE",
    requiredPermissions: ["academics.view", "classes.view"],
  },
  {
    key: "timetable",
    label: "Timetables & Substitutes",
    description: "Timetable generation status, approval workflows, publications, overrides, and substitute notifications.",
    status: "AVAILABLE",
    requiredPermissions: ["timetable.view"],
  },
  {
    key: "admissions",
    label: "Admissions Intake",
    description: "New online admission applications and prospective family enquiries.",
    status: "AVAILABLE",
    requiredPermissions: ["school.admission_applications.view", "school.admission_enquiries.view"],
  },
  {
    key: "cms_approvals",
    label: "CMS Approvals",
    description: "Website content items awaiting editorial review or approval.",
    status: "AVAILABLE",
    requiredPermissions: ["school.cms.content.review", "school.cms.content.approve"],
  },
  {
    key: "website_publication",
    label: "Website Publication",
    description: "Website release submissions, publication results, and SEO alerts.",
    status: "AVAILABLE",
    requiredPermissions: ["school.website.view"],
  },
  {
    key: "billing",
    label: "Subscription & Billing",
    description: "Plan renewals, issued invoices, and storage or usage alerts.",
    status: "AVAILABLE",
    requiredPermissions: ["school.billing.view"],
  },
  {
    key: "support",
    label: "Support Tickets",
    description: "Replies and status updates on authorized support requests.",
    status: "AVAILABLE",
    requiredPermissions: ["school.support.view_own", "school.support.view_school"],
  },
  {
    key: "platform_announcements",
    label: "Platform Announcements",
    description: "Scheduled maintenance windows and published Arclivo platform updates.",
    status: "AVAILABLE",
    requiredPermissions: [],
  },
  {
    key: "attendance",
    label: "Attendance & Corrections",
    description: "Submitted student absence alerts, correction reviews, missing check-out alerts, and period finalization.",
    status: "AVAILABLE",
    requiredPermissions: ["attendance.view"],
  },
  {
    key: "leave",
    label: "Leave Management",
    description: "Employee & student leave submissions, multi-level approvals, cancellations, and substitute needs.",
    status: "AVAILABLE",
    requiredPermissions: ["leave.view"],
  },
  {
    key: "fees",
    label: "Student Fees & Receipts",
    description: "Fee invoices, payment verifications, receipts, due reminders, and refunds.",
    status: "AVAILABLE",
    requiredPermissions: ["fees.view", "school.fees.view"],
  },
  {
    key: "finance",
    label: "Accounting & Expenses",
    description: "Expense submissions, approvals, reconciliations, and ledger notifications.",
    status: "AVAILABLE",
    requiredPermissions: ["accounts.view", "school.accounting.view"],
  },
  {
    key: "payroll",
    label: "Employee Payroll & Payslips",
    description: "Payroll calculation runs, approvals, salary disbursements, and payslips.",
    status: "AVAILABLE",
    requiredPermissions: ["payroll.view", "school.payroll.view"],
  },
  {
    key: "homework",
    label: "Homework & Assignments",
    description: "Assigned homework, assignment deadlines, feedback publication, and submission alerts.",
    status: "AVAILABLE",
    requiredPermissions: ["homework.view", "school.lms.view"],
  },
  {
    key: "lms",
    label: "Digital Classroom & LMS",
    description: "Course publications, lessons, online quizzes, quiz results, and moderated classroom discussions.",
    status: "AVAILABLE",
    requiredPermissions: ["school.lms.view", "study_materials.view"],
  },
  {
    key: "examinations",
    label: "Examinations & Results",
    description: "Exam schedule releases, admit cards, invigilation duties, marks workflow, published results, and report cards.",
    status: "AVAILABLE",
    requiredPermissions: ["examinations.view", "results.view", "report_cards.view", "school.exams.view"],
  },
  {
    key: "library",
    label: "Library",
    description: "Book availability, reservations, and due-date reminders.",
    status: "AVAILABLE",
    requiredPermissions: ["library.view"],
  },
  {
    key: "transport",
    label: "Transport & Pickup Alerts",
    description: "Verified route changes, boarding/drop events, and trip delay or cancellation notices.",
    status: "AVAILABLE",
    requiredPermissions: ["transport.view", "school.communication.view"],
  },
  {
    key: "hostel",
    label: "Hostel & Resident Care",
    description: "Verified hostel leave approvals, departures, return alerts, and resident notices.",
    status: "AVAILABLE",
    requiredPermissions: ["hostel.view", "school.communication.view"],
  },
  {
    key: "communication",
    label: "Messages & Unified Inbox",
    description: "Authorized guardian replies, staff internal messages, and conversation assignments.",
    status: "AVAILABLE",
    requiredPermissions: ["school.communication.view", "communication.view"],
  },
  {
    key: "announcements",
    label: "School & Emergency Announcements",
    description: "Official school, branch, class, staff, and priority emergency notices.",
    status: "AVAILABLE",
    requiredPermissions: ["school.dashboard.view"],
  },
  {
    key: "automation",
    label: "Workflow Automation & Approvals",
    description: "Workflow approval prompts, scheduled run recoveries, and failed node alerts.",
    status: "AVAILABLE",
    requiredPermissions: ["school.automation.view", "automation.view"],
  },
  {
    key: "analytics",
    label: "Business Intelligence & KPI Alerts",
    description: "KPI threshold breach notices, metric reconciliation alerts, and smart insights.",
    status: "AVAILABLE",
    requiredPermissions: ["school.analytics.view"],
  },
  {
    key: "reports",
    label: "Scheduled Reports & Exports",
    description: "Completed report exports and secure portal report delivery notifications.",
    status: "AVAILABLE",
    requiredPermissions: ["school.reports.view", "reports.view"],
  },
] as const;

const allowedInternalPathPrefixes = [
  "/portal",
  "/settings",
  "/billing",
  "/support",
  "/website",
  "/help",
  "/status",
] as const;

export function sanitizeNotificationActionHref(href: string | null | undefined): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (/[\r\n\0\\]/.test(trimmed)) return null;
  const pathname = trimmed.split(/[?#]/)[0] ?? "";
  const allowed = allowedInternalPathPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  return allowed ? trimmed.slice(0, 300) : null;
}

export const notificationListFilterSchema = z
  .object({
    category: z.enum(activeNotificationCategories).optional(),
    unreadOnly: z.coerce.boolean().optional().default(false),
    page: z.coerce.number().int().min(0).max(500).default(0),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const notificationPreferenceInputSchema = z
  .object({
    inAppEnabled: z.boolean(),
    emailEnabled: z.boolean(),
    categories: z.partialRecord(z.enum(activeNotificationCategories), z.boolean()).default({}),
  })
  .strict();

export interface NotificationRecordView {
  id: string;
  category: ActiveNotificationCategory;
  severity: NotificationSeverity;
  title: string;
  body: string;
  actionHref: string | null;
  readAt: string | null;
  createdAt: string;
  sourceKind: "PERSISTED" | "SYSTEM_DERIVED";
}

export interface DerivedActionableNotificationSeed {
  dedupeKey: string;
  category: ActiveNotificationCategory;
  severity: NotificationSeverity;
  title: string;
  body: string;
  actionHref: string | null;
  entityType: string;
  entityId: string | null;
  branchId?: string | null;
}

export function buildDerivedNotificationSeeds(input: {
  pendingApplicationsCount: number;
  pendingCmsApprovalsCount: number;
  pendingPublicationApprovalsCount: number;
  waitingSupportTicketsCount: number;
  subscriptionRenewalSoon?: { renewalAtIso: string; planName: string } | null;
  announcements: Array<{ id: string; title: string; body: string; priority: string }>;
}): DerivedActionableNotificationSeed[] {
  const seeds: DerivedActionableNotificationSeed[] = [];

  if (input.pendingApplicationsCount > 0) {
    seeds.push({
      dedupeKey: `admissions:pending:${input.pendingApplicationsCount}`,
      category: "admissions",
      severity: "INFO",
      title: `${input.pendingApplicationsCount} admission application${input.pendingApplicationsCount === 1 ? "" : "s"} awaiting review`,
      body: "Review submitted online admission applications and update their review status.",
      actionHref: "/portal/website/cms/admissions/applications",
      entityType: "AdmissionApplication",
      entityId: null,
    });
  }

  if (input.pendingCmsApprovalsCount > 0) {
    seeds.push({
      dedupeKey: `cms:pending:${input.pendingCmsApprovalsCount}`,
      category: "cms_approvals",
      severity: "INFO",
      title: `${input.pendingCmsApprovalsCount} CMS content approval${input.pendingCmsApprovalsCount === 1 ? "" : "s"} pending`,
      body: "Draft website content has been submitted for editorial review.",
      actionHref: "/portal/website/cms/approvals",
      entityType: "CMSApprovalRequest",
      entityId: null,
    });
  }

  if (input.pendingPublicationApprovalsCount > 0) {
    seeds.push({
      dedupeKey: `website:pub-pending:${input.pendingPublicationApprovalsCount}`,
      category: "website_publication",
      severity: "WARNING",
      title: `${input.pendingPublicationApprovalsCount} website release${input.pendingPublicationApprovalsCount === 1 ? "" : "s"} pending publication approval`,
      body: "Verify release validation checks and approve or schedule publication.",
      actionHref: "/portal/website/publishing",
      entityType: "WebsitePublicationApproval",
      entityId: null,
    });
  }

  if (input.waitingSupportTicketsCount > 0) {
    seeds.push({
      dedupeKey: `support:waiting:${input.waitingSupportTicketsCount}`,
      category: "support",
      severity: "WARNING",
      title: `${input.waitingSupportTicketsCount} support ticket${input.waitingSupportTicketsCount === 1 ? "" : "s"} awaiting your response`,
      body: "Arclivo support has responded and is waiting on your follow-up.",
      actionHref: "/portal/support",
      entityType: "SupportTicket",
      entityId: null,
    });
  }

  if (input.subscriptionRenewalSoon) {
    seeds.push({
      dedupeKey: `billing:renewal:${input.subscriptionRenewalSoon.renewalAtIso.slice(0, 10)}`,
      category: "billing",
      severity: "WARNING",
      title: `Subscription renewal upcoming (${input.subscriptionRenewalSoon.planName})`,
      body: `Current subscription period renews on ${input.subscriptionRenewalSoon.renewalAtIso.slice(0, 10)}.`,
      actionHref: "/portal/billing",
      entityType: "SchoolSubscription",
      entityId: null,
    });
  }

  for (const announcement of input.announcements.slice(0, 5)) {
    seeds.push({
      dedupeKey: `platform_announcement:${announcement.id}`,
      category: "platform_announcements",
      severity: announcement.priority === "URGENT" || announcement.priority === "HIGH" ? "WARNING" : "INFO",
      title: announcement.title.slice(0, 200),
      body: announcement.body.slice(0, 800),
      actionHref: "/portal/notifications",
      entityType: "PlatformAnnouncement",
      entityId: announcement.id,
    });
  }

  return seeds.map((seed) => ({
    ...seed,
    actionHref: sanitizeNotificationActionHref(seed.actionHref),
  }));
}

export interface StudentNotificationInput {
  eventType:
    | "ADMISSION_APPROVED"
    | "ADMISSION_CONFIRMED"
    | "STUDENT_INVITED"
    | "GUARDIAN_INVITED"
    | "DOCUMENT_MISSING"
    | "DOCUMENT_VERIFIED"
    | "ENROLLMENT_ASSIGNED"
    | "TRANSFER_APPROVED"
    | "PROMOTION_COMPLETED"
    | "CERTIFICATE_ISSUED";
  entityId: string;
  branchId?: string | null;
  referenceCode?: string | null;
  documentLabel?: string | null;
  certificateType?: string | null;
  targetPath?: string | null;
}

/**
 * Generates privacy-minimized notifications for Phase 17 student lifecycle events.
 * Sensitive student PII (DOB, address, contact details) is intentionally excluded.
 */
export function buildStudentNotificationSeeds(
  events: StudentNotificationInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events.slice(0, 25)) {
    const ref = event.referenceCode ? ` (${event.referenceCode})` : "";
    let title = "Student record update";
    let body = "A student lifecycle action was recorded.";
    let category: ActiveNotificationCategory = "school_admin";
    let severity: NotificationSeverity = "INFO";
    let actionHref = event.targetPath ?? "/portal/students";

    switch (event.eventType) {
      case "ADMISSION_APPROVED":
        category = "admissions";
        title = `Admission application approved${ref}`;
        body = "An admission application is ready for student conversion.";
        actionHref = event.targetPath ?? `/portal/admissions/applications/${event.entityId}`;
        break;
      case "ADMISSION_CONFIRMED":
        category = "admissions";
        title = `Student admission confirmed${ref}`;
        body = "A permanent student record has been created in the school workspace.";
        actionHref = event.targetPath ?? `/portal/students/${event.entityId}`;
        break;
      case "STUDENT_INVITED":
        category = "account_security";
        title = `Student account invitation issued${ref}`;
        body = "An expiring activation invitation was sent for a student portal account.";
        actionHref = event.targetPath ?? `/portal/students/${event.entityId}`;
        break;
      case "GUARDIAN_INVITED":
        category = "account_security";
        title = `Guardian account invitation issued${ref}`;
        body = "An expiring activation invitation was prepared for a verified guardian.";
        actionHref = event.targetPath ?? "/portal/guardians";
        break;
      case "DOCUMENT_MISSING":
        category = "admissions";
        severity = "WARNING";
        title = `Required student document pending${ref}`;
        body = event.documentLabel
          ? `${event.documentLabel} verification is pending.`
          : "A required student document has not been uploaded yet.";
        actionHref = event.targetPath ?? `/portal/students/${event.entityId}`;
        break;
      case "DOCUMENT_VERIFIED":
        category = "school_admin";
        title = `Student document verified${ref}`;
        body = event.documentLabel
          ? `${event.documentLabel} passed school document review.`
          : "Document verification completed.";
        actionHref = event.targetPath ?? `/portal/students/${event.entityId}`;
        break;
      case "ENROLLMENT_ASSIGNED":
        category = "school_admin";
        title = `Academic enrollment assigned${ref}`;
        body = "Student class placement has been updated for the academic session.";
        actionHref = event.targetPath ?? `/portal/students/${event.entityId}`;
        break;
      case "TRANSFER_APPROVED":
        category = "school_admin";
        title = `Student transfer recorded${ref}`;
        body = "A branch or school transfer workflow completed with historical preservation.";
        actionHref = event.targetPath ?? "/portal/students/transfers";
        break;
      case "PROMOTION_COMPLETED":
        category = "school_admin";
        title = `Student promotion processed${ref}`;
        body = "Academic session promotion placement has been recorded.";
        actionHref = event.targetPath ?? "/portal/students/promotions";
        break;
      case "CERTIFICATE_ISSUED":
        category = "school_admin";
        title = `Student certificate issued${ref}`;
        body = event.certificateType
          ? `${event.certificateType} certificate PDF has been archived privately.`
          : "A certificate PDF snapshot has been archived privately.";
        actionHref = event.targetPath ?? "/portal/students/certificates";
        break;
    }

    results.push({
      dedupeKey: `student_event:${event.eventType}:${event.entityId}`,
      category,
      severity,
      title: title.slice(0, 200),
      body: body.slice(0, 800),
      actionHref: sanitizeNotificationActionHref(actionHref),
      entityType: "StudentLifecycleEvent",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}


export interface HrmsNotificationInput {
  eventType:
    | "CAREER_APPLICATION_RECEIVED"
    | "CANDIDATE_SHORTLISTED"
    | "INTERVIEW_SCHEDULED"
    | "OFFER_ISSUED"
    | "EMPLOYEE_CONFIRMED"
    | "ONBOARDING_DUE"
    | "EMPLOYEE_INVITED"
    | "CONTRACT_EXPIRING"
    | "DOCUMENT_EXPIRING"
    | "COMPENSATION_REVISED"
    | "PROMOTION_APPROVED"
    | "TRANSFER_APPROVED"
    | "SEPARATION_APPROVED"
    | "CERTIFICATE_ISSUED";
  entityId: string;
  branchId?: string | null;
  referenceCode?: string | null;
  targetPath?: string | null;
}

/**
 * Generates privacy-minimized HRMS notifications excluding salary amounts, banking data, and credentials.
 */
export function buildHrmsNotificationSeeds(
  events: HrmsNotificationInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events.slice(0, 25)) {
    const ref = event.referenceCode ? ` (${event.referenceCode})` : "";
    let category: ActiveNotificationCategory = "school_admin";
    let severity: NotificationSeverity = "INFO";
    let title = `HRMS event${ref}`;
    let body = "An authorized HRMS record update was logged.";
    let actionHref = event.targetPath ?? "/portal/employees";

    switch (event.eventType) {
      case "CAREER_APPLICATION_RECEIVED":
        title = `New career application${ref}`;
        body = "A candidate application was submitted to an active school job opening.";
        actionHref = event.targetPath ?? "/portal/hr/recruitment/candidates";
        break;
      case "CANDIDATE_SHORTLISTED":
        title = `Candidate shortlisted${ref}`;
        body = "Recruitment pipeline candidate advanced to shortlisting.";
        actionHref = event.targetPath ?? "/portal/hr/recruitment/candidates";
        break;
      case "INTERVIEW_SCHEDULED":
        title = `Interview scheduled${ref}`;
        body = "A structured recruitment interview round has been scheduled.";
        actionHref = event.targetPath ?? "/portal/hr/recruitment/interviews";
        break;
      case "OFFER_ISSUED":
        title = `Employment offer issued${ref}`;
        body = "An approved employment offer letter snapshot was issued.";
        actionHref = event.targetPath ?? "/portal/hr/recruitment/offers";
        break;
      case "EMPLOYEE_CONFIRMED":
        title = `Employee record activated${ref}`;
        body = "New employee master identity and tenure placement were recorded.";
        actionHref = event.targetPath ?? `/portal/employees/${event.entityId}`;
        break;
      case "ONBOARDING_DUE":
        severity = "WARNING";
        title = `Onboarding checklist pending${ref}`;
        body = "One or more employee onboarding steps remain awaiting verification.";
        actionHref = event.targetPath ?? "/portal/hr/onboarding";
        break;
      case "EMPLOYEE_INVITED":
        category = "account_security";
        title = `Employee ERP invitation issued${ref}`;
        body = "An expiring portal activation invitation was issued with explicit RBAC scope.";
        actionHref = event.targetPath ?? `/portal/employees/${event.entityId}`;
        break;
      case "CONTRACT_EXPIRING":
        severity = "WARNING";
        title = `Employment contract approaching end date${ref}`;
        body = "Review renewal terms and authorization before contract expiry.";
        actionHref = event.targetPath ?? "/portal/hr/contracts";
        break;
      case "DOCUMENT_EXPIRING":
        severity = "WARNING";
        title = `Employee compliance document expiring${ref}`;
        body = "A private employee document is approaching its expiration date.";
        actionHref = event.targetPath ?? `/portal/employees/${event.entityId}`;
        break;
      case "COMPENSATION_REVISED":
        category = "account_security";
        title = `Effective-dated salary structure updated${ref}`;
        body = "An authorized compensation configuration record took effect.";
        actionHref = event.targetPath ?? "/portal/hr/compensation";
        break;
      case "PROMOTION_APPROVED":
        title = `Employee designation promotion recorded${ref}`;
        body = "Designation transition completed; evaluate ERP role changes separately.";
        actionHref = event.targetPath ?? `/portal/employees/${event.entityId}`;
        break;
      case "TRANSFER_APPROVED":
        title = `Employee transfer completed${ref}`;
        body = "Branch or department reassignment recorded preserving employment history.";
        actionHref = event.targetPath ?? "/portal/hr/transfers";
        break;
      case "SEPARATION_APPROVED":
        category = "account_security";
        severity = "WARNING";
        title = `Employee separation & offboarding recorded${ref}`;
        body = "Separation clearance started and applicable school ERP access reconciled.";
        actionHref = event.targetPath ?? "/portal/hr/separation";
        break;
      case "CERTIFICATE_ISSUED":
        title = `Employee letter/certificate archived${ref}`;
        body = "An immutable PDF letter or certificate was stored privately on VPS disk.";
        actionHref = event.targetPath ?? "/portal/hr/certificates";
        break;
    }

    results.push({
      dedupeKey: `hrms_event:${event.eventType}:${event.entityId}`,
      category,
      severity,
      title: title.slice(0, 200),
      body: body.slice(0, 800),
      actionHref: sanitizeNotificationActionHref(actionHref),
      entityType: "HrmsEvent",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}


export interface AcademicNotificationInput {
  eventType:
    | "TIMETABLE_GENERATED"
    | "TIMETABLE_INFEASIBLE"
    | "TIMETABLE_PUBLISHED"
    | "TIMETABLE_OVERRIDE_APPLIED"
    | "SUBSTITUTE_TEACHER_ASSIGNED"
    | "CLASS_TEACHER_ASSIGNED"
    | "ACADEMIC_CALENDAR_EVENT";
  entityId: string;
  branchId?: string | null;
  referenceCode?: string | null;
  targetPath?: string | null;
}

/**
 * Generates privacy-minimized academic & timetable notification seeds without student/teacher PII.
 */
export function buildAcademicNotificationSeeds(
  events: AcademicNotificationInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events.slice(0, 25)) {
    const ref = event.referenceCode ? ` (${event.referenceCode})` : "";
    let category: ActiveNotificationCategory = "timetable";
    let severity: NotificationSeverity = "INFO";
    let title = `Academic update${ref}`;
    let body = "An authorized academic or timetable update was recorded.";
    let actionHref = event.targetPath ?? "/portal/academics/timetables";

    switch (event.eventType) {
      case "TIMETABLE_GENERATED":
        severity = "SUCCESS";
        title = `Timetable draft generated${ref}`;
        body = "Automatic constraint solver finished creating a candidate timetable version.";
        break;
      case "TIMETABLE_INFEASIBLE":
        severity = "WARNING";
        title = `Timetable constraints infeasible${ref}`;
        body = "Scheduling constraints cannot all be satisfied; review bottleneck diagnostics.";
        break;
      case "TIMETABLE_PUBLISHED":
        severity = "SUCCESS";
        title = `Timetable version published${ref}`;
        body = "An approved zero-hard-conflict timetable snapshot was published.";
        break;
      case "TIMETABLE_OVERRIDE_APPLIED":
        severity = "INFO";
        title = `Date-specific timetable override${ref}`;
        body = "A single-day timetable override was applied without mutating the base version.";
        actionHref = event.targetPath ?? "/portal/academics/timetables/daily";
        break;
      case "SUBSTITUTE_TEACHER_ASSIGNED":
        severity = "INFO";
        title = `Substitute teacher assigned${ref}`;
        body = "An eligible free substitute teacher was assigned for an approved slot override.";
        actionHref = event.targetPath ?? "/portal/academics/timetables/daily";
        break;
      case "CLASS_TEACHER_ASSIGNED":
        category = "academics";
        title = `Class teacher assignment updated${ref}`;
        body = "Section class-teacher leadership assignment was updated without changing RBAC roles.";
        actionHref = event.targetPath ?? "/portal/academics/classes";
        break;
      case "ACADEMIC_CALENDAR_EVENT":
        category = "academics";
        title = `Academic calendar entry updated${ref}`;
        body = "An internal academic calendar event or holiday exception was scheduled.";
        actionHref = event.targetPath ?? "/portal/academics/calendar";
        break;
    }

    results.push({
      dedupeKey: `academic_event:${event.eventType}:${event.entityId}`,
      category,
      severity,
      title: title.slice(0, 200),
      body: body.slice(0, 800),
      actionHref: sanitizeNotificationActionHref(actionHref),
      entityType: "AcademicEvent",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}


export interface AttendanceNotificationInput {
  eventType:
    | "STUDENT_ABSENCE_SUBMITTED"
    | "STUDENT_ATTENDANCE_CORRECTED"
    | "ATTENDANCE_SUBMISSION_PENDING"
    | "EMPLOYEE_MISSING_CHECKOUT"
    | "LEAVE_APPLICATION_SUBMITTED"
    | "LEAVE_APPLICATION_APPROVED"
    | "LEAVE_APPLICATION_REJECTED"
    | "LEAVE_APPLICATION_CANCELLED"
    | "ATTENDANCE_CORRECTION_REQUESTED"
    | "ATTENDANCE_CORRECTION_APPROVED"
    | "ATTENDANCE_PERIOD_FINALIZED"
    | "LEAVE_SUBSTITUTE_REQUIRED";
  entityId: string;
  branchId?: string | null;
  referenceCode?: string | null;
  targetPath?: string | null;
}

/**
 * Privacy-safe Attendance & Leave notification builder excluding medical details or raw credentials.
 */
export function buildAttendanceNotificationSeeds(
  events: AttendanceNotificationInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events.slice(0, 25)) {
    const ref = event.referenceCode ? ` (${event.referenceCode})` : "";
    let category: ActiveNotificationCategory = "attendance";
    let severity: NotificationSeverity = "INFO";
    let title = `Attendance notification${ref}`;
    let body = "An authorized attendance update was recorded.";
    let actionHref = event.targetPath ?? "/portal/attendance";

    switch (event.eventType) {
      case "STUDENT_ABSENCE_SUBMITTED":
        severity = "WARNING";
        title = `Confirmed student absence recorded${ref}`;
        body = "Submitted class attendance marked an absence for this date.";
        actionHref = event.targetPath ?? "/portal/attendance/students";
        break;
      case "STUDENT_ATTENDANCE_CORRECTED":
        title = `Student attendance corrected${ref}`;
        body = "An authorized attendance correction updated a submitted date.";
        actionHref = event.targetPath ?? "/portal/attendance/corrections";
        break;
      case "ATTENDANCE_SUBMISSION_PENDING":
        severity = "WARNING";
        title = `Attendance submission reminder${ref}`;
        body = "Section attendance draft awaits review and official submission.";
        actionHref = event.targetPath ?? "/portal/attendance/students/mark";
        break;
      case "EMPLOYEE_MISSING_CHECKOUT":
        severity = "WARNING";
        title = `Incomplete employee check-out${ref}`;
        body = "An employee shift ended without a recorded check-out punch.";
        actionHref = event.targetPath ?? "/portal/attendance/employees";
        break;
      case "LEAVE_APPLICATION_SUBMITTED":
        category = "leave";
        title = `Leave request submitted${ref}`;
        body = "A leave application is awaiting workflow approval.";
        actionHref = event.targetPath ?? "/portal/leave/approvals";
        break;
      case "LEAVE_APPLICATION_APPROVED":
        category = "leave";
        severity = "SUCCESS";
        title = `Leave request approved${ref}`;
        body = "An authorized approver completed leave workflow approval.";
        actionHref = event.targetPath ?? "/portal/leave/applications";
        break;
      case "LEAVE_APPLICATION_REJECTED":
        category = "leave";
        severity = "WARNING";
        title = `Leave request declined${ref}`;
        body = "A leave request was declined during authorized review.";
        actionHref = event.targetPath ?? "/portal/leave/applications";
        break;
      case "LEAVE_APPLICATION_CANCELLED":
        category = "leave";
        title = `Leave cancelled & balance reconciled${ref}`;
        body = "Approved leave cancellation and balance restoration were processed.";
        actionHref = event.targetPath ?? "/portal/leave/balances";
        break;
      case "ATTENDANCE_CORRECTION_REQUESTED":
        title = `Attendance correction requested${ref}`;
        body = "A submitted correction request awaits authorized verification.";
        actionHref = event.targetPath ?? "/portal/attendance/corrections";
        break;
      case "ATTENDANCE_CORRECTION_APPROVED":
        severity = "SUCCESS";
        title = `Attendance correction approved${ref}`;
        body = "An audited attendance adjustment has been applied.";
        actionHref = event.targetPath ?? "/portal/attendance/corrections";
        break;
      case "ATTENDANCE_PERIOD_FINALIZED":
        severity = "SUCCESS";
        title = `Monthly attendance period finalized${ref}`;
        body = "Immutable attendance summary locked for payroll handoff.";
        actionHref = event.targetPath ?? "/portal/attendance/finalization";
        break;
      case "LEAVE_SUBSTITUTE_REQUIRED":
        category = "timetable";
        severity = "WARNING";
        title = `Substitute teacher assignment needed${ref}`;
        body = "Approved teacher leave impacts published teaching periods.";
        actionHref = event.targetPath ?? "/portal/academics/timetables/daily";
        break;
    }

    results.push({
      dedupeKey: `attendance_event:${event.eventType}:${event.entityId}`,
      category,
      severity,
      title: title.slice(0, 200),
      body: body.slice(0, 800),
      actionHref: sanitizeNotificationActionHref(actionHref),
      entityType: "AttendanceEvent",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}


export interface FinanceAndPayrollNotificationInput {
  eventType:
    | "FEE_INVOICE_ISSUED"
    | "PAYMENT_VERIFIED"
    | "RECEIPT_GENERATED"
    | "FEE_DUE_UPCOMING"
    | "FEE_OVERDUE_REMINDER"
    | "REFUND_APPROVED"
    | "REFUND_COMPLETED"
    | "EXPENSE_SUBMITTED"
    | "EXPENSE_APPROVED"
    | "PAYROLL_CALCULATED"
    | "PAYROLL_APPROVAL_REQUIRED"
    | "SALARY_PAYMENT_RECORDED"
    | "PAYSLIP_AVAILABLE"
    | "ADVANCE_RECOVERY_RECORDED";
  entityId: string;
  branchId?: string | null;
  referenceCode?: string | null;
  targetPath?: string | null;
}

/**
 * Generates privacy-minimized notifications for Phase 21 finance and payroll events.
 * Salary figures, student financial ledgers, and bank details are excluded from alerts.
 */
export function buildFinanceAndPayrollNotificationSeeds(
  events: FinanceAndPayrollNotificationInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events.slice(0, 50)) {
    const ref = event.referenceCode ? ` (${event.referenceCode})` : "";
    let category: ActiveNotificationCategory = "fees";
    let severity: NotificationSeverity = "INFO";
    let title = `Finance update${ref}`;
    let body = "A verified school finance record was updated.";
    let actionHref = event.targetPath ?? "/portal/finance";

    switch (event.eventType) {
      case "FEE_INVOICE_ISSUED":
        category = "fees";
        title = `Fee invoice issued${ref}`;
        body = "A new fee demand invoice is available in the student fee portal.";
        actionHref = event.targetPath ?? "/portal/finance/fees/invoices";
        break;
      case "PAYMENT_VERIFIED":
        category = "fees";
        severity = "SUCCESS";
        title = `Fee payment verified${ref}`;
        body = "Submitted fee payment passed server verification and allocation.";
        actionHref = event.targetPath ?? "/portal/finance/fees/receipts";
        break;
      case "RECEIPT_GENERATED":
        category = "fees";
        severity = "SUCCESS";
        title = `Fee receipt available${ref}`;
        body = "An official immutable PDF fee receipt has been generated.";
        actionHref = event.targetPath ?? "/portal/finance/fees/receipts";
        break;
      case "FEE_DUE_UPCOMING":
        category = "fees";
        severity = "INFO";
        title = `Upcoming fee due date${ref}`;
        body = "An assigned fee installment is approaching its scheduled due date.";
        actionHref = event.targetPath ?? "/portal/finance/fees/outstanding";
        break;
      case "FEE_OVERDUE_REMINDER":
        category = "fees";
        severity = "WARNING";
        title = `Overdue fee reminder${ref}`;
        body = "An issued fee invoice has passed its grace period and awaits settlement.";
        actionHref = event.targetPath ?? "/portal/finance/fees/outstanding";
        break;
      case "REFUND_APPROVED":
        category = "fees";
        severity = "INFO";
        title = `Fee refund approved${ref}`;
        body = "An authorized approver approved a student fee refund request.";
        actionHref = event.targetPath ?? "/portal/finance/fees/refunds";
        break;
      case "REFUND_COMPLETED":
        category = "fees";
        severity = "SUCCESS";
        title = `Fee refund completed${ref}`;
        body = "Refund disbursement confirmation has been posted to the ledger.";
        actionHref = event.targetPath ?? "/portal/finance/fees/refunds";
        break;
      case "EXPENSE_SUBMITTED":
        category = "finance";
        severity = "INFO";
        title = `Expense submitted for review${ref}`;
        body = "An operational expense voucher awaits departmental or accounts approval.";
        actionHref = event.targetPath ?? "/portal/finance/expenses";
        break;
      case "EXPENSE_APPROVED":
        category = "finance";
        severity = "SUCCESS";
        title = `Expense approved${ref}`;
        body = "An expense record cleared authorized approval and is ready for settlement.";
        actionHref = event.targetPath ?? "/portal/finance/expenses";
        break;
      case "PAYROLL_CALCULATED":
        category = "payroll";
        severity = "INFO";
        title = `Payroll run calculated${ref}`;
        body = "Deterministic salary run calculation completed and is ready for review.";
        actionHref = event.targetPath ?? "/portal/payroll/runs";
        break;
      case "PAYROLL_APPROVAL_REQUIRED":
        category = "payroll";
        severity = "WARNING";
        title = `Payroll approval required${ref}`;
        body = "A reviewed payroll run awaits authorized executive approval.";
        actionHref = event.targetPath ?? "/portal/payroll/approvals";
        break;
      case "SALARY_PAYMENT_RECORDED":
        category = "payroll";
        severity = "SUCCESS";
        title = `Salary disbursement recorded${ref}`;
        body = "Authorized payroll disbursement reference was recorded in the ledger.";
        actionHref = event.targetPath ?? "/portal/payroll/payments";
        break;
      case "PAYSLIP_AVAILABLE":
        category = "payroll";
        severity = "SUCCESS";
        title = `Monthly payslip available${ref}`;
        body = "Your private finalized payslip PDF is ready for download.";
        actionHref = event.targetPath ?? "/portal/payroll/payslips";
        break;
      case "ADVANCE_RECOVERY_RECORDED":
        category = "payroll";
        severity = "INFO";
        title = `Advance recovery recorded${ref}`;
        body = "A scheduled salary advance recovery entry was posted during payroll.";
        actionHref = event.targetPath ?? "/portal/payroll/advances";
        break;
    }

    results.push({
      dedupeKey: `finance_payroll_event:${event.eventType}:${event.entityId}`,
      category,
      severity,
      title: title.slice(0, 200),
      body: body.slice(0, 800),
      actionHref: sanitizeNotificationActionHref(actionHref),
      entityType: "FinancePayrollEvent",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}


export interface ExaminationNotificationInput {
  eventType:
    | "EXAM_SCHEDULE_PUBLISHED"
    | "EXAM_SCHEDULE_CHANGED"
    | "ADMIT_CARD_AVAILABLE"
    | "INVIGILATOR_DUTY_ASSIGNED"
    | "MARKS_ENTRY_REMINDER"
    | "MARKS_SUBMISSION_RECEIVED"
    | "MARKS_CHANGES_REQUESTED"
    | "RESULT_APPROVAL_REQUIRED"
    | "RESULT_PUBLISHED"
    | "CORRECTED_RESULT_PUBLISHED"
    | "SUPPLEMENTARY_EXAM_SCHEDULED"
    | "REPORT_CARD_AVAILABLE";
  entityId: string;
  branchId?: string | null;
  referenceCode?: string | null;
  targetPath?: string | null;
}

/**
 * Generates privacy-safe notifications for Phase 22 examinations and results.
 * Never includes numerical marks, grades, or confidential student rankings in titles or email previews.
 */
export function buildExaminationNotificationSeeds(
  events: ExaminationNotificationInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events.slice(0, 50)) {
    const ref = event.referenceCode ? ` (${event.referenceCode})` : "";
    let severity: NotificationSeverity = "INFO";
    let title = `Examination update${ref}`;
    let body = "An examination record was updated in the school portal.";
    let actionHref = event.targetPath ?? "/portal/examinations";

    switch (event.eventType) {
      case "EXAM_SCHEDULE_PUBLISHED":
        severity = "SUCCESS";
        title = `Examination schedule published${ref}`;
        body = "The approved examination timetable is now available in your portal.";
        actionHref = event.targetPath ?? "/portal/examinations/schedules";
        break;
      case "EXAM_SCHEDULE_CHANGED":
        severity = "WARNING";
        title = `Examination schedule updated${ref}`;
        body = "A published examination timetable revision has been issued. Please check updated dates and rooms.";
        actionHref = event.targetPath ?? "/portal/examinations/schedules";
        break;
      case "ADMIT_CARD_AVAILABLE":
        severity = "SUCCESS";
        title = `Examination admit card ready${ref}`;
        body = "Your examination admit card PDF is ready to download inside the authenticated portal.";
        actionHref = event.targetPath ?? "/portal/examinations/admit-cards";
        break;
      case "INVIGILATOR_DUTY_ASSIGNED":
        title = `Invigilator duty assigned${ref}`;
        body = "An examination hall invigilation schedule has been assigned to you.";
        actionHref = event.targetPath ?? "/portal/examinations/invigilators";
        break;
      case "MARKS_ENTRY_REMINDER":
        severity = "WARNING";
        title = `Marks entry due${ref}`;
        body = "Assigned examination marks await entry or submission.";
        actionHref = event.targetPath ?? "/portal/examinations/marks-entry";
        break;
      case "MARKS_SUBMISSION_RECEIVED":
        title = `Marks submitted for review${ref}`;
        body = "A teacher submitted subject marks for examination controller review.";
        actionHref = event.targetPath ?? "/portal/examinations/marks-review";
        break;
      case "MARKS_CHANGES_REQUESTED":
        severity = "WARNING";
        title = `Marks submission returned${ref}`;
        body = "Examination reviewers requested changes on a submitted marks sheet.";
        actionHref = event.targetPath ?? "/portal/examinations/marks-entry";
        break;
      case "RESULT_APPROVAL_REQUIRED":
        severity = "WARNING";
        title = `Result approval required${ref}`;
        body = "Calculated examination results await authorized executive approval prior to publication.";
        actionHref = event.targetPath ?? "/portal/examinations/results/approvals";
        break;
      case "RESULT_PUBLISHED":
        severity = "SUCCESS";
        title = `Examination results published${ref}`;
        body = "Official examination results are now released. Sign in to view student performance securely.";
        actionHref = event.targetPath ?? "/portal/examinations/results";
        break;
      case "CORRECTED_RESULT_PUBLISHED":
        severity = "INFO";
        title = `Revised examination result published${ref}`;
        body = "An approved revised result version has been published in the portal.";
        actionHref = event.targetPath ?? "/portal/examinations/results";
        break;
      case "SUPPLEMENTARY_EXAM_SCHEDULED":
        severity = "INFO";
        title = `Supplementary examination scheduled${ref}`;
        body = "Supplementary or improvement examination schedule details are available in the portal.";
        actionHref = event.targetPath ?? "/portal/examinations/supplementary";
        break;
      case "REPORT_CARD_AVAILABLE":
        severity = "SUCCESS";
        title = `Report card available${ref}`;
        body = "An official printable PDF report card is ready inside your authenticated portal.";
        actionHref = event.targetPath ?? "/portal/examinations/report-cards";
        break;
    }

    results.push({
      dedupeKey: `examination_event:${event.eventType}:${event.entityId}`,
      category: "examinations",
      severity,
      title: title.slice(0, 200),
      body: body.slice(0, 800),
      actionHref: sanitizeNotificationActionHref(actionHref),
      entityType: "ExaminationEvent",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}


export interface LmsNotificationInput {
  eventType:
    | "HOMEWORK_ASSIGNED"
    | "ASSIGNMENT_PUBLISHED"
    | "ASSIGNMENT_DEADLINE_APPROACHING"
    | "ASSIGNMENT_DEADLINE_CHANGED"
    | "SUBMISSION_RECEIVED"
    | "ASSIGNMENT_RETURNED"
    | "ASSIGNMENT_GRADED"
    | "QUIZ_AVAILABLE"
    | "QUIZ_DEADLINE_APPROACHING"
    | "QUIZ_RESULT_PUBLISHED"
    | "DISCUSSION_REPLY"
    | "LESSON_PUBLISHED";
  entityId: string;
  branchId?: string | null;
  referenceTitle?: string | null;
  targetPath?: string | null;
}

/**
 * Generates privacy-safe LMS notifications across homework, assignments, quizzes, lessons, and discussions.
 * Never exposes student submission text, answer keys, or numerical marks in notification previews.
 */
export function buildLmsNotificationSeeds(
  events: LmsNotificationInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events.slice(0, 50)) {
    const label = event.referenceTitle ? `: ${event.referenceTitle}` : "";
    let category: NotificationCategory = "lms";
    let severity: NotificationSeverity = "INFO";
    let title = `LMS update${label}`;
    let body = "New academic activity is ready in your digital classroom.";
    let actionHref = event.targetPath ?? "/portal/lms";

    switch (event.eventType) {
      case "HOMEWORK_ASSIGNED":
        category = "homework";
        title = `New homework assigned${label}`;
        body = "Daily homework instructions and due date are posted in your classroom.";
        actionHref = event.targetPath ?? "/portal/lms/homework";
        break;
      case "ASSIGNMENT_PUBLISHED":
        category = "homework";
        title = `Assignment published${label}`;
        body = "A digital assignment is now available in the LMS workspace.";
        actionHref = event.targetPath ?? "/portal/lms/assignments";
        break;
      case "ASSIGNMENT_DEADLINE_APPROACHING":
        category = "homework";
        severity = "WARNING";
        title = `Assignment deadline approaching${label}`;
        body = "An upcoming assignment deadline is approaching. Review instructions and submit on time.";
        actionHref = event.targetPath ?? "/portal/lms/assignments";
        break;
      case "ASSIGNMENT_DEADLINE_CHANGED":
        category = "homework";
        severity = "WARNING";
        title = `Assignment deadline updated${label}`;
        body = "Due date or instructions for an active assignment were updated.";
        actionHref = event.targetPath ?? "/portal/lms/assignments";
        break;
      case "SUBMISSION_RECEIVED":
        category = "homework";
        severity = "SUCCESS";
        title = `Submission received${label}`;
        body = "A student assignment submission was saved and timestamped for review.";
        actionHref = event.targetPath ?? "/portal/lms/submissions";
        break;
      case "ASSIGNMENT_RETURNED":
        category = "homework";
        severity = "WARNING";
        title = `Assignment returned for revision${label}`;
        body = "Teacher review comments have been shared on your assignment submission.";
        actionHref = event.targetPath ?? "/portal/lms/submissions";
        break;
      case "ASSIGNMENT_GRADED":
        category = "homework";
        severity = "SUCCESS";
        title = `Assignment feedback published${label}`;
        body = "Published feedback is ready to view inside your authenticated LMS portal.";
        actionHref = event.targetPath ?? "/portal/lms/grading";
        break;
      case "QUIZ_AVAILABLE":
        title = `Online quiz available${label}`;
        body = "An online learning quiz window is now open inside your classroom.";
        actionHref = event.targetPath ?? "/portal/lms/quizzes";
        break;
      case "QUIZ_DEADLINE_APPROACHING":
        severity = "WARNING";
        title = `Quiz deadline approaching${label}`;
        body = "Please complete your authorized quiz attempt before the closing window.";
        actionHref = event.targetPath ?? "/portal/lms/quizzes";
        break;
      case "QUIZ_RESULT_PUBLISHED":
        severity = "SUCCESS";
        title = `Quiz results released${label}`;
        body = "Official quiz scores and explanations are available inside the portal.";
        actionHref = event.targetPath ?? "/portal/lms/quiz-results";
        break;
      case "DISCUSSION_REPLY":
        title = `Teacher replied to classroom question${label}`;
        body = "A new faculty response was posted in a moderated classroom thread.";
        actionHref = event.targetPath ?? "/portal/lms/discussions";
        break;
      case "LESSON_PUBLISHED":
        severity = "SUCCESS";
        title = `New digital lesson published${label}`;
        body = "Structured lesson materials and resources are now published in your course.";
        actionHref = event.targetPath ?? "/portal/lms/lessons";
        break;
    }

    results.push({
      dedupeKey: `lms_event:${event.eventType}:${event.entityId}`,
      category,
      severity,
      title: title.slice(0, 200),
      body: body.slice(0, 800),
      actionHref: sanitizeNotificationActionHref(actionHref),
      entityType: "LmsEvent",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}


export function buildLibraryNotificationSeeds(input: {
  reservationId: string;
  bookTitle: string;
  collectionPath?: string;
}): Array<{
  title: string;
  body: string;
  actionHref: string;
  entityType: string;
  entityId: string;
  dedupeKey: string;
}> {
  const title = input.bookTitle.trim().slice(0, 180) || "Reserved book";
  const actionHref = sanitizeNotificationActionHref(input.collectionPath ?? "/portal/library/reservations")
    ?? "/portal/library/reservations";
  return [{
    title: "Reserved book is ready",
    body: `${title} is ready for collection. Please check the library's collection deadline.`,
    actionHref,
    entityType: "LibraryReservation",
    entityId: input.reservationId,
    dedupeKey: `library-reservation-ready:${input.reservationId}`,
  }];
}

export interface CommunicationNotificationSeedInput {
  eventType:
    | "CAMPAIGN_APPROVAL_REQUESTED"
    | "CONVERSATION_ASSIGNED"
    | "INBOUND_REPLY_RECEIVED"
    | "SCHOOL_ANNOUNCEMENT_PUBLISHED"
    | "EMERGENCY_ANNOUNCEMENT"
    | "TRANSPORT_EVENT"
    | "HOSTEL_EVENT";
  entityId: string;
  branchId?: string | null;
  referenceTitle?: string | null;
  targetPath?: string | null;
}

/**
 * Generates privacy-safe notifications for unified inbox replies, campaigns, announcements,
 * and transport/hostel outbox dispatches without exposing private phone/email credentials or child location details.
 */
export function buildCommunicationNotificationSeeds(
  events: CommunicationNotificationSeedInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events.slice(0, 50)) {
    const label = event.referenceTitle ? `: ${event.referenceTitle.trim().slice(0, 90)}` : "";
    let category: ActiveNotificationCategory = "communication";
    let severity: NotificationSeverity = "INFO";
    let title = `Communication notice${label}`;
    let body = "Open the authenticated portal communication center to view details.";
    let actionHref = event.targetPath ?? "/portal/communication";

    switch (event.eventType) {
      case "CAMPAIGN_APPROVAL_REQUESTED":
        severity = "WARNING";
        title = `Campaign approval requested${label}`;
        body = "A multi-recipient communication campaign awaits authorized review before dispatch.";
        actionHref = event.targetPath ?? "/portal/communication/approvals";
        break;
      case "CONVERSATION_ASSIGNED":
        title = `Inbox conversation assigned${label}`;
        body = "An incoming message thread has been assigned to you inside the unified inbox.";
        actionHref = event.targetPath ?? "/portal/communication/inbox";
        break;
      case "INBOUND_REPLY_RECEIVED":
        title = `New inbox reply${label}`;
        body = "A verified recipient reply arrived in your school's communication inbox.";
        actionHref = event.targetPath ?? "/portal/communication/inbox";
        break;
      case "SCHOOL_ANNOUNCEMENT_PUBLISHED":
        category = "announcements";
        title = `School announcement${label}`;
        body = "A new school or class announcement has been posted inside the portal.";
        actionHref = event.targetPath ?? "/portal/communication/announcements";
        break;
      case "EMERGENCY_ANNOUNCEMENT":
        category = "announcements";
        severity = "URGENT";
        title = `Priority school alert${label}`;
        body = "Important verified school notice. Open the portal immediately for instructions.";
        actionHref = event.targetPath ?? "/portal/communication/announcements";
        break;
      case "TRANSPORT_EVENT":
        category = "transport";
        title = `Transport update${label}`;
        body = "Verified transport event update is available in your portal.";
        actionHref = event.targetPath ?? "/portal/transport";
        break;
      case "HOSTEL_EVENT":
        category = "hostel";
        title = `Hostel care notice${label}`;
        body = "Verified hostel leave or attendance update recorded.";
        actionHref = event.targetPath ?? "/portal/hostel";
        break;
    }

    results.push({
      dedupeKey: `comm_event:${event.eventType}:${event.entityId}`,
      category,
      severity,
      title: title.slice(0, 200),
      body: body.slice(0, 800),
      actionHref: sanitizeNotificationActionHref(actionHref),
      entityType: "CommunicationEvent",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}


export interface AutomationNotificationEventInput {
  eventType:
    | "APPROVAL_REQUESTED"
    | "EXECUTION_FAILED"
    | "SCHEDULE_MISSED_REVIEW"
    | "QUOTA_WARNING";
  entityId: string;
  workflowName?: string;
  branchId?: string | null;
}

export function buildAutomationNotificationSeeds(
  events: AutomationNotificationEventInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events) {
    const label = event.workflowName ? ` (${event.workflowName.trim()})` : "";
    let severity: NotificationSeverity = "INFO";
    let title = `Automation notice${label}`;
    let body = "Open the Automation workspace inside the portal to review details.";
    let actionHref = "/portal/automation";

    switch (event.eventType) {
      case "APPROVAL_REQUESTED":
        severity = "WARNING";
        title = `Workflow approval required${label}`;
        body = "An automated workflow action awaits authorized human approval before continuing.";
        actionHref = "/portal/automation/approvals";
        break;
      case "EXECUTION_FAILED":
        severity = "URGENT";
        title = `Automation step failed${label}`;
        body = "An eligible workflow execution entered dead-letter review. Inspect sanitized errors safely.";
        actionHref = "/portal/automation/failed";
        break;
      case "SCHEDULE_MISSED_REVIEW":
        severity = "WARNING";
        title = `Missed schedule awaiting recovery${label}`;
        body = "A scheduled automation run missed its execution window during downtime and needs review.";
        actionHref = "/portal/automation/schedules";
        break;
      case "QUOTA_WARNING":
        severity = "WARNING";
        title = `Automation usage limit notice${label}`;
        body = "School monthly automation quota or loop threshold is approaching configured limits.";
        actionHref = "/portal/automation/usage";
        break;
    }

    results.push({
      dedupeKey: `auto_event:${event.eventType}:${event.entityId}`,
      category: "automation",
      severity,
      title: title.slice(0, 200),
      body: body.slice(0, 800),
      actionHref: sanitizeNotificationActionHref(actionHref),
      entityType: "AutomationExecution",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}
export interface AnalyticsReportNotificationInput {
  eventType: "REPORT_EXPORT_READY" | "SCHEDULED_REPORT_DELIVERED" | "KPI_THRESHOLD_ALERT";
  entityId: string;
  label?: string;
  branchId?: string | null;
}

export function buildAnalyticsNotificationSeeds(
  events: AnalyticsReportNotificationInput[],
): DerivedActionableNotificationSeed[] {
  const results: DerivedActionableNotificationSeed[] = [];
  for (const event of events) {
    const label = event.label ? ` (${event.label.trim()})` : "";
    const isInsight = event.eventType === "KPI_THRESHOLD_ALERT";
    results.push({
      dedupeKey: `bi_event:${event.eventType}:${event.entityId}`,
      category: isInsight ? "analytics" : "reports",
      severity: isInsight ? "WARNING" : "SUCCESS",
      title: (isInsight
        ? `KPI insight requires review${label}`
        : event.eventType === "REPORT_EXPORT_READY"
          ? `Report export ready${label}`
          : `Scheduled report ready${label}`).slice(0, 200),
      body: isInsight
        ? "An operational KPI crossed a configured school review threshold inside Analytics."
        : "Your authorized report export is ready for private authenticated download in the Export Center.",
      actionHref: sanitizeNotificationActionHref(
        isInsight ? "/portal/analytics/insights" : "/portal/reports/exports",
      ),
      entityType: isInsight ? "AnalyticsInsight" : "ReportExport",
      entityId: event.entityId,
      branchId: event.branchId ?? null,
    });
  }
  return results;
}
