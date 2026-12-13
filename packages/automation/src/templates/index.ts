import type {
  AutomationTemplateDefinition,
  WorkflowGraphEdge,
  WorkflowGraphNode,
} from "../types/index.js";

type DomainCategory = AutomationTemplateDefinition["domainCategory"];

interface TemplateSpec {
  code: string;
  name: string;
  domainCategory: DomainCategory;
  description: string;
  requiredPermissions: string[];
  requiredIntegrations: string[];
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
}

function buildTemplate(spec: TemplateSpec): AutomationTemplateDefinition {
  return {
    code: spec.code,
    name: spec.name,
    domainCategory: spec.domainCategory,
    description: spec.description,
    requiredPermissions: spec.requiredPermissions,
    requiredIntegrations: spec.requiredIntegrations,
    graph: {
      name: spec.name,
      version: 1,
      nodes: spec.nodes,
      edges: spec.edges,
    },
  };
}

function linearFlow(nodes: WorkflowGraphNode[], handles?: Array<string | undefined>): WorkflowGraphEdge[] {
  const edges: WorkflowGraphEdge[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const src = nodes[i]!;
    const tgt = nodes[i + 1]!;
    edges.push({
      id: `edge-${i + 1}`,
      source: src.id,
      sourceHandle: handles?.[i] ?? "default",
      target: tgt.id,
      targetHandle: "default",
    });
  }
  return edges;
}

export const BUILTIN_AUTOMATION_TEMPLATES: readonly AutomationTemplateDefinition[] = [
  // =========================================================================
  // 1-5: STUDENT & ADMISSION AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-admission-application-acknowledgement",
    name: "New Admission Application Acknowledgement",
    domainCategory: "STUDENT_ADMISSION",
    description: "Sends verified acknowledgement via Email/WhatsApp and assigns counselor review on submission.",
    requiredPermissions: ["school.automation.view", "school.communication.send", "school.admission_applications.review"],
    requiredIntegrations: ["communication.email", "admissions"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Application Submitted", config: { eventName: "student.admission.application_submitted" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_email", label: "Send Parent Acknowledgement", config: { templateCode: "ADMISSION_ACK_EMAIL", channel: "EMAIL" }, position: { x: 340, y: 80 } },
      { id: "action-2", type: "erp.create_admission_review_task", label: "Assign Counselor Review", config: { department: "ADMISSIONS", priority: "NORMAL", title: "Review new admission application" }, position: { x: 600, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" },
      { id: "e-2", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),
  buildTemplate({
    code: "tpl-admission-incomplete-document-followup",
    name: "Incomplete Document Follow-Up Reminder",
    domainCategory: "STUDENT_ADMISSION",
    description: "Waits 48 hours after submission, checks pending documents, and requests applicant completion.",
    requiredPermissions: ["school.automation.view", "school.communication.send", "school.automation.execute"],
    requiredIntegrations: ["admissions", "communication.whatsapp"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Application Submitted", config: { eventName: "student.admission.application_submitted" }, position: { x: 80, y: 140 } },
      { id: "delay-1", type: "delay.wait", label: "Wait 48 Hours", config: { mode: "HOURS", value: 48 }, position: { x: 320, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Missing Documents?", config: { combinator: "AND", rules: [{ field: "application.documentsComplete", operator: "EQUALS", value: false }] }, position: { x: 560, y: 140 } },
      { id: "action-1", type: "communication.send_whatsapp_template", label: "Send Document Reminder", config: { templateCode: "ADMISSION_DOC_REMINDER" }, position: { x: 820, y: 80 } },
      { id: "stop-1", type: "flow.stop", label: "All Documents Verified", config: {}, position: { x: 820, y: 220 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "delay-1" },
      { id: "e-2", source: "delay-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-3", source: "cond-1", sourceHandle: "true", target: "action-1" },
      { id: "e-4", source: "cond-1", sourceHandle: "false", target: "stop-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-admission-confirmed-onboarding-welcome",
    name: "Admission Confirmation Onboarding & Welcome",
    domainCategory: "STUDENT_ADMISSION",
    description: "Sends welcome kit notification and creates orientation checklist task when admission is confirmed.",
    requiredPermissions: ["school.automation.view", "school.communication.send", "school.automation.execute"],
    requiredIntegrations: ["admissions", "communication.email", "tasks"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Admission Confirmed", config: { eventName: "student.admission.confirmed" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_email", label: "Send Onboarding Kit Email", config: { templateCode: "ADMISSION_CONFIRMED_WELCOME" }, position: { x: 340, y: 140 } },
      { id: "action-2", type: "task.create", label: "Create ID & Section Checklist", config: { title: "Complete student onboarding & ID card checklist", priority: "HIGH", department: "ACADEMIC_OFFICE" }, position: { x: 600, y: 140 } },
    ],
    edges: linearFlow([
      { id: "trigger-1", type: "trigger.erp_event", label: "", config: {} },
      { id: "action-1", type: "communication.send_email", label: "", config: {} },
      { id: "action-2", type: "task.create", label: "", config: {} },
    ]),
  }),
  buildTemplate({
    code: "tpl-student-new-student-document-verification",
    name: "New Student Mandatory Document Verification",
    domainCategory: "STUDENT_ADMISSION",
    description: "Queues compliance verification review for transfer certificates and identity records upon enrollment.",
    requiredPermissions: ["school.automation.view", "school.automation.execute"],
    requiredIntegrations: ["students", "tasks"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Enrollment Updated", config: { eventName: "student.enrollment.updated" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Unverified TC Present?", config: { combinator: "AND", rules: [{ field: "student.tcVerified", operator: "EQUALS", value: false }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "erp.request_document_review", label: "Create Verification Task", config: { documentType: "TRANSFER_CERTIFICATE", assigneeRole: "ADMISSIONS_COUNSELOR" }, position: { x: 600, y: 80 } },
      { id: "stop-1", type: "flow.stop", label: "Skip Verified", config: {}, position: { x: 600, y: 220 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
      { id: "e-3", source: "cond-1", sourceHandle: "false", target: "stop-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-student-birthday-greeting",
    name: "Student Birthday Greeting Notification",
    domainCategory: "STUDENT_ADMISSION",
    description: "Runs daily at 08:00 school timezone to celebrate active students with consenting guardian alerts.",
    requiredPermissions: ["school.automation.view", "school.automation.manage_schedules", "notifications.send"],
    requiredIntegrations: ["students", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 08:00 Trigger", config: { dailyTimeHm: "08:00" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Active Birthday Students", config: { entity: "students_birthday_today", limit: 100 }, position: { x: 320, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Birthday Student", config: { collectionPath: "lookup.items", maxItems: 100 }, position: { x: 560, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Send Birthday Wish", config: { templateCode: "STUDENT_BIRTHDAY_WISH", category: "students" }, position: { x: 800, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),

  // =========================================================================
  // 6-10: ATTENDANCE AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-attendance-daily-absent-parent-alert",
    name: "Daily Finalized Absentee Parent Notification",
    domainCategory: "ATTENDANCE",
    description: "Notifies guardians exclusively after daily attendance session finalization confirms absence.",
    requiredPermissions: ["school.automation.view", "attendance.view", "school.communication.send"],
    requiredIntegrations: ["attendance", "communication.whatsapp"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Confirmed Absent", config: { eventName: "student.attendance.confirmed_absent" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Verify Finalized Session", config: { combinator: "AND", rules: [{ field: "attendance.isAttendanceFinalized", operator: "EQUALS", value: true }, { field: "student.hasApprovedLeave", operator: "EQUALS", value: false }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "communication.send_whatsapp_template", label: "Notify Guardian", config: { templateCode: "ABSENCE_ALERT_VERIFIED" }, position: { x: 620, y: 80 } },
      { id: "stop-1", type: "flow.stop", label: "Ignore Unfinalized or Approved Leave", config: {}, position: { x: 620, y: 220 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
      { id: "e-3", source: "cond-1", sourceHandle: "false", target: "stop-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-attendance-consecutive-3day-counselor-alert",
    name: "Consecutive 3-Day Absence Counselor Follow-Up",
    domainCategory: "ATTENDANCE",
    description: "Flags 3+ consecutive unexplained absences and assigns class teacher/counselor welfare follow-up.",
    requiredPermissions: ["school.automation.view", "attendance.view", "school.automation.execute"],
    requiredIntegrations: ["attendance", "tasks"],
    nodes: [
      { id: "trigger-1", type: "trigger.threshold", label: "Consecutive Absence >= 3", config: { thresholdMetric: "consecutive_absences", thresholdValue: 3 }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "No Approved Medical Leave?", config: { combinator: "AND", rules: [{ field: "attendance.consecutiveAbsences", operator: "GREATER_OR_EQUAL", value: 3 }, { field: "student.hasApprovedLeave", operator: "EQUALS", value: false }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "task.create", label: "Create Counselor Welfare Task", config: { title: "Follow up on 3-day consecutive absence", priority: "HIGH", department: "WELLNESS_COUNSELOR" }, position: { x: 620, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-attendance-chronic-low-attendance-warning",
    name: "Weekly Low Attendance Threshold Warning",
    domainCategory: "ATTENDANCE",
    description: "Identifies students below configurable monthly attendance percentage and creates review advisory.",
    requiredPermissions: ["school.automation.view", "attendance.view", "notifications.send"],
    requiredIntegrations: ["attendance", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.cron", label: "Weekly Friday 16:00", config: { cronExpression: "0 16 * * 5" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Below 75% Attendance", config: { entity: "students_low_attendance", minPercent: 75, limit: 150 }, position: { x: 330, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each At-Risk Student", config: { collectionPath: "lookup.items", maxItems: 150 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "erp.request_attendance_correction", label: "Queue Coordinator Review", config: { reviewReason: "LOW_ATTENDANCE_POLICY_REVIEW" }, position: { x: 830, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-attendance-teacher-unmarked-escalation",
    name: "Class Attendance Unmarked Morning Escalation",
    domainCategory: "ATTENDANCE",
    description: "Checks sections without morning finalized attendance at 10:15 AM and reminds class teacher.",
    requiredPermissions: ["school.automation.view", "attendance.view", "notifications.send"],
    requiredIntegrations: ["attendance", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 10:15 Reminder", config: { dailyTimeHm: "10:15" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Unmarked Sections", config: { entity: "attendance_unmarked_sections", limit: 60 }, position: { x: 320, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Section", config: { collectionPath: "lookup.items", maxItems: 60 }, position: { x: 560, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Notify Class Teacher", config: { title: "Daily attendance unmarked", category: "attendance" }, position: { x: 800, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-attendance-monthly-summary-dispatch",
    name: "Monthly Student Attendance Summary Report",
    domainCategory: "ATTENDANCE",
    description: "Generates monthly summary metrics on the 1st of each month for coordinator and parent visibility.",
    requiredPermissions: ["school.automation.view", "school.automation.reports.view", "school.communication.send"],
    requiredIntegrations: ["attendance", "communication.email"],
    nodes: [
      { id: "trigger-1", type: "schedule.cron", label: "Monthly 1st 09:00", config: { cronExpression: "0 9 1 * *" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "erp.prepare_report_export", label: "Generate Monthly Digest", config: { reportType: "MONTHLY_ATTENDANCE_SUMMARY" }, position: { x: 350, y: 140 } },
      { id: "action-2", type: "communication.send_email", label: "Email Authorized Coordinators", config: { templateCode: "MONTHLY_ATTENDANCE_REPORT" }, position: { x: 630, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" },
      { id: "e-2", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),

  // =========================================================================
  // 11-17: FEES & FINANCE AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-finance-invoice-issued-alert",
    name: "Fee Invoice Issued Guardian Notification",
    domainCategory: "FEES_FINANCE",
    description: "Notifies parents immediately when a verified student fee invoice is officially issued.",
    requiredPermissions: ["school.automation.view", "school.fees.view", "school.communication.send"],
    requiredIntegrations: ["finance", "communication.email"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Invoice Issued", config: { eventName: "finance.invoice.issued" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.fee_outstanding", label: "Verify Balance > 0", config: { minOutstandingMinor: 1 }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "communication.send_email", label: "Send Invoice Demand Email", config: { templateCode: "FEE_INVOICE_ISSUED" }, position: { x: 600, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-finance-due-3day-pre-reminder",
    name: "Fee Due Date 3-Day Pre-Reminder",
    domainCategory: "FEES_FINANCE",
    description: "Checks unpaid invoices due within 3 days, re-verifies live balance, and reminds guardians.",
    requiredPermissions: ["school.automation.view", "school.fees.view", "school.communication.send"],
    requiredIntegrations: ["finance", "communication.whatsapp"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 09:00 Schedule", config: { dailyTimeHm: "09:00" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Lookup Invoices Due in 3d", config: { entity: "unpaid_invoices", dueWithinDays: 3, limit: 200 }, position: { x: 320, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Eligible Invoice", config: { collectionPath: "lookup.items", maxItems: 200 }, position: { x: 560, y: 140 } },
      { id: "cond-1", type: "condition.fee_outstanding", label: "Re-verify Unpaid Balance", config: { minOutstandingMinor: 1 }, position: { x: 800, y: 140 } },
      { id: "action-1", type: "communication.send_whatsapp_template", label: "Send Pre-Due WhatsApp", config: { templateCode: "FEE_DUE_3_DAY_REMINDER" }, position: { x: 1050, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "cond-1" },
      { id: "e-4", source: "cond-1", sourceHandle: "true", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-finance-overdue-fee-followup-escalation",
    name: "Overdue Fee Multi-Stage Follow-Up & Accounts Task",
    domainCategory: "FEES_FINANCE",
    description: "Sends guardian notice on overdue invoice, waits 7 days, rechecks balance, then notifies accountant.",
    requiredPermissions: ["school.automation.view", "school.fees.view", "school.communication.send", "school.automation.execute"],
    requiredIntegrations: ["finance", "communication.email", "tasks"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Invoice Overdue", config: { eventName: "finance.invoice.overdue" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.fee_outstanding", label: "Confirm Still Overdue", config: { minOutstandingMinor: 100 }, position: { x: 320, y: 140 } },
      { id: "action-1", type: "communication.send_email", label: "Send Overdue Notice", config: { templateCode: "FEE_OVERDUE_NOTICE" }, position: { x: 560, y: 80 } },
      { id: "delay-1", type: "delay.wait", label: "Wait 7 Business Days", config: { mode: "DAYS", value: 7 }, position: { x: 800, y: 80 } },
      { id: "cond-2", type: "condition.fee_outstanding", label: "Recheck Balance After 7d", config: { minOutstandingMinor: 100 }, position: { x: 1040, y: 80 } },
      { id: "action-2", type: "task.create", label: "Assign Accounts Follow-Up", config: { title: "Manual overdue fee follow-up", department: "ACCOUNTS", priority: "HIGH" }, position: { x: 1280, y: 40 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
      { id: "e-3", source: "action-1", sourceHandle: "default", target: "delay-1" },
      { id: "e-4", source: "delay-1", sourceHandle: "default", target: "cond-2" },
      { id: "e-5", source: "cond-2", sourceHandle: "true", target: "action-2" },
    ],
  }),
  buildTemplate({
    code: "tpl-finance-payment-verified-receipt-confirmation",
    name: "Verified Payment Receipt Confirmation",
    domainCategory: "FEES_FINANCE",
    description: "Fires strictly after payment receipt verification to deliver secure portal receipt links.",
    requiredPermissions: ["school.automation.view", "school.fees.view", "school.communication.send"],
    requiredIntegrations: ["finance", "communication.whatsapp", "communication.email"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Payment Verified", config: { eventName: "finance.payment.verified" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Payment State Verified?", config: { combinator: "AND", rules: [{ field: "payment.isPaymentVerified", operator: "EQUALS", value: true }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "communication.send_whatsapp_template", label: "Send Receipt WhatsApp", config: { templateCode: "FEE_RECEIPT_VERIFIED" }, position: { x: 600, y: 80 } },
      { id: "action-2", type: "communication.send_email", label: "Send Receipt Email", config: { templateCode: "FEE_RECEIPT_EMAIL" }, position: { x: 860, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
      { id: "e-3", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),
  buildTemplate({
    code: "tpl-finance-cheque-clearance-review-reminder",
    name: "Cheque Clearance Monitoring Reminder",
    domainCategory: "FEES_FINANCE",
    description: "Alerts accountants daily if deposited fee cheques stay uncleared beyond 4 days.",
    requiredPermissions: ["school.automation.view", "school.fees.view", "school.automation.execute"],
    requiredIntegrations: ["finance", "tasks"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 11:00 Check", config: { dailyTimeHm: "11:00" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Pending Cheques > 4d", config: { entity: "uncleared_cheques", ageDays: 4, limit: 100 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Cheque", config: { collectionPath: "lookup.items", maxItems: 100 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "task.create", label: "Assign Bank Reconciliation Check", config: { title: "Verify deposited fee cheque status", department: "ACCOUNTS", priority: "HIGH" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-finance-refund-approval-escalation",
    name: "Fee Refund Request Escalation Gate",
    domainCategory: "FEES_FINANCE",
    description: "Routes student refund review requests through authorized finance manager approval (never auto-approved).",
    requiredPermissions: ["school.automation.view", "school.fees.view", "school.automation.approve"],
    requiredIntegrations: ["finance", "approvals"],
    nodes: [
      { id: "trigger-1", type: "trigger.record_event", label: "Refund Request Logged", config: { entityType: "FeeRefundRequest" }, position: { x: 80, y: 140 } },
      { id: "approval-1", type: "approval.human_review", label: "Principal & Finance Approval", config: { mode: "SEQUENTIAL", approverRole: "PRINCIPAL", escalationHours: 48, timeoutBehavior: "EXPIRE_DO_NOT_APPROVE" }, position: { x: 360, y: 140 } },
      { id: "action-1", type: "task.create", label: "Notify Cashier Approved Voucher", config: { title: "Execute verified approved refund voucher", department: "ACCOUNTS" }, position: { x: 640, y: 80 } },
      { id: "action-2", type: "communication.send_in_app", label: "Notify Applicant Rejected", config: { title: "Refund request declined", category: "finance" }, position: { x: 640, y: 220 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "approval-1" },
      { id: "e-2", source: "approval-1", sourceHandle: "approved", target: "action-1" },
      { id: "e-3", source: "approval-1", sourceHandle: "rejected", target: "action-2" },
    ],
  }),
  buildTemplate({
    code: "tpl-finance-daily-collection-executive-summary",
    name: "Daily Verified Fee Collection Digest",
    domainCategory: "FEES_FINANCE",
    description: "Compiles daily verified receipt totals at 17:30 for school principal and finance controller.",
    requiredPermissions: ["school.automation.view", "school.automation.reports.view", "school.communication.send"],
    requiredIntegrations: ["finance", "communication.email"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 17:30 Summary", config: { dailyTimeHm: "17:30" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "erp.prepare_report_export", label: "Compile Verified Daily Total", config: { reportType: "DAILY_VERIFIED_COLLECTION" }, position: { x: 350, y: 140 } },
      { id: "action-2", type: "communication.send_email", label: "Send Principal Digest", config: { templateCode: "DAILY_FINANCE_DIGEST" }, position: { x: 630, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" },
      { id: "e-2", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),

  // =========================================================================
  // 18-22: TEACHER, STAFF & HR AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-hr-employee-onboarding-checklist",
    name: "New Employee Onboarding Task Workflow",
    domainCategory: "HR_PAYROLL",
    description: "Creates HR orientation, compliance document review, and IT account readiness tasks on join.",
    requiredPermissions: ["school.automation.view", "employees.view", "school.automation.execute"],
    requiredIntegrations: ["hrms", "tasks"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Employee Joined", config: { eventName: "employee.joined" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "task.create", label: "Create HR Orientation Task", config: { title: "Complete staff onboarding & HR checklist", department: "HR", priority: "HIGH" }, position: { x: 350, y: 140 } },
      { id: "action-2", type: "erp.request_document_review", label: "Verify Staff Credentials", config: { documentType: "QUALIFICATION_AND_ID" }, position: { x: 630, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" },
      { id: "e-2", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),
  buildTemplate({
    code: "tpl-hr-leave-approval-chain",
    name: "Leave Request Multi-Level Approval Workflow",
    domainCategory: "HR_PAYROLL",
    description: "Routes long employee leave requests to HOD then Principal approval without automatic approval.",
    requiredPermissions: ["school.automation.view", "leave.view", "school.automation.approve"],
    requiredIntegrations: ["leave", "approvals", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Leave Requested", config: { eventName: "employee.leave.requested" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Duration >= 3 Days?", config: { combinator: "AND", rules: [{ field: "leave.daysCount", operator: "GREATER_OR_EQUAL", value: 3 }] }, position: { x: 320, y: 140 } },
      { id: "approval-1", type: "approval.human_review", label: "HOD & Principal Sequential Gate", config: { mode: "SEQUENTIAL", approverRoles: ["HOD", "PRINCIPAL"], timeoutBehavior: "EXPIRE_DO_NOT_APPROVE" }, position: { x: 580, y: 80 } },
      { id: "action-1", type: "communication.send_in_app", label: "Notify Employee Result", config: { title: "Leave workflow updated", category: "leave" }, position: { x: 840, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "approval-1" },
      { id: "e-3", source: "approval-1", sourceHandle: "approved", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-hr-teacher-leave-substitute-alert",
    name: "Approved Teacher Leave Substitute Coordinator Alert",
    domainCategory: "HR_PAYROLL",
    description: "Automatically requests substitute teacher coverage tasks upon teacher leave approval.",
    requiredPermissions: ["school.automation.view", "leave.view", "timetable.manage_substitutions"],
    requiredIntegrations: ["leave", "academics", "tasks"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Leave Approved", config: { eventName: "employee.leave.approved" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Employee Is Teacher?", config: { combinator: "AND", rules: [{ field: "employee.isTeacher", operator: "EQUALS", value: true }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "erp.request_substitute_teacher", label: "Create Substitute Coverage Request", config: { notifyCoordinator: true }, position: { x: 620, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-hr-expiring-contract-compliance-alert",
    name: "Expiring Staff Document & Contract Alert",
    domainCategory: "HR_PAYROLL",
    description: "Scans weekly for employee background checks or contracts expiring within 30 days.",
    requiredPermissions: ["school.automation.view", "employees.view", "school.automation.execute"],
    requiredIntegrations: ["hrms", "tasks"],
    nodes: [
      { id: "trigger-1", type: "schedule.cron", label: "Weekly Monday 08:30", config: { cronExpression: "30 8 * * 1" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Expiring Contracts (30d)", config: { entity: "staff_expiring_documents", windowDays: 30, limit: 100 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Staff Record", config: { collectionPath: "lookup.items", maxItems: 100 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "erp.request_document_review", label: "Assign HR Renewal Task", config: { documentType: "CONTRACT_OR_COMPLIANCE" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-hr-payroll-cut-off-attendance-reminder",
    name: "Monthly Payroll Cut-Off & Attendance Lock Reminder",
    domainCategory: "HR_PAYROLL",
    description: "Reminds HR and department heads on the 25th of each month to verify staff attendance snapshots.",
    requiredPermissions: ["school.automation.view", "notifications.send", "school.automation.execute"],
    requiredIntegrations: ["payroll", "attendance", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.cron", label: "Monthly 25th 10:00", config: { cronExpression: "0 10 25 * *" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Remind HR Payroll Cut-Off", config: { title: "Verify monthly staff attendance before payroll cut-off", category: "payroll" }, position: { x: 360, y: 140 } },
      { id: "action-2", type: "task.create", label: "Create Attendance Lock Verification", config: { title: "Finalize monthly employee attendance snapshots", department: "HR_PAYROLL", priority: "HIGH" }, position: { x: 640, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" },
      { id: "e-2", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),

  // =========================================================================
  // 23-27: EXAMINATION AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-exam-schedule-published-notification",
    name: "Exam Schedule Published Multi-Channel Notification",
    domainCategory: "EXAMINATIONS",
    description: "Notifies eligible students, guardians, and teachers once an examination schedule is published.",
    requiredPermissions: ["school.automation.view", "examinations.view", "school.communication.send"],
    requiredIntegrations: ["examinations", "communication.email", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Exam Schedule Published", config: { eventName: "exam.schedule.published" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Notify Students & Teachers", config: { title: "Examination timetable published", category: "examinations" }, position: { x: 350, y: 140 } },
      { id: "action-2", type: "communication.send_email", label: "Email Guardians Exam Timetable", config: { templateCode: "EXAM_SCHEDULE_PUBLISHED" }, position: { x: 630, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" },
      { id: "e-2", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),
  buildTemplate({
    code: "tpl-exam-admit-card-ready-notification",
    name: "Examination Admit Card Availability Alert",
    domainCategory: "EXAMINATIONS",
    description: "Alerts guardians via portal and WhatsApp when verified exam admit cards are available.",
    requiredPermissions: ["school.automation.view", "examinations.view", "school.communication.send"],
    requiredIntegrations: ["examinations", "communication.whatsapp"],
    nodes: [
      { id: "trigger-1", type: "trigger.record_event", label: "Admit Card Batch Generated", config: { entityType: "ExaminationAdmitCardBatch" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_whatsapp_template", label: "Send Admit Card Portal Link", config: { templateCode: "EXAM_ADMIT_CARD_READY" }, position: { x: 360, y: 140 } },
    ],
    edges: [{ id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" }],
  }),
  buildTemplate({
    code: "tpl-exam-marks-deadline-teacher-reminder",
    name: "Pending Marks Submission Teacher Reminder",
    domainCategory: "EXAMINATIONS",
    description: "Checks daily for pending subject marks close to deadline and notifies assigned evaluators.",
    requiredPermissions: ["school.automation.view", "examinations.view", "notifications.send"],
    requiredIntegrations: ["examinations", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 16:00 Marks Check", config: { dailyTimeHm: "16:00" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Pending Marks Submissions", config: { entity: "pending_marks_submissions", limit: 100 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Subject Assignment", config: { collectionPath: "lookup.items", maxItems: 100 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Remind Subject Teacher", config: { title: "Pending marks submission approaching deadline", category: "examinations" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-exam-result-published-portal-notification",
    name: "Verified Result Published Report Card Notification",
    domainCategory: "EXAMINATIONS",
    description: "Notifies parents strictly when an approved exam result version reaches RESULT_PUBLISHED.",
    requiredPermissions: ["school.automation.view", "results.view", "school.communication.send"],
    requiredIntegrations: ["examinations", "communication.email", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Result Published", config: { eventName: "exam.result.published" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Confirm Published Flag", config: { combinator: "AND", rules: [{ field: "result.isResultPublished", operator: "EQUALS", value: true }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Notify Report Card Portal", config: { title: "Term report card is now available", category: "examinations" }, position: { x: 600, y: 80 } },
      { id: "action-2", type: "communication.send_email", label: "Send Result Summary Link", config: { templateCode: "RESULT_PUBLISHED_LINK" }, position: { x: 860, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
      { id: "e-3", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),
  buildTemplate({
    code: "tpl-exam-rechecking-window-closing-alert",
    name: "Re-Checking Window Closing Advisory",
    domainCategory: "EXAMINATIONS",
    description: "Reminds students 24 hours before supplementary/rechecking application deadlines close.",
    requiredPermissions: ["school.automation.view", "results.view", "notifications.send"],
    requiredIntegrations: ["examinations", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 09:30 Window Check", config: { dailyTimeHm: "09:30" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Closing Rechecking Windows", config: { entity: "rechecking_windows_closing", hoursRemaining: 24, limit: 50 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Eligible Student", config: { collectionPath: "lookup.items", maxItems: 50 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Notify Portal Deadline", config: { title: "Examination re-checking window closes in 24h", category: "examinations" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),

  // =========================================================================
  // 28-32: HOMEWORK & LMS AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-lms-assignment-published-notification",
    name: "New Assignment Published Student Notification",
    domainCategory: "LMS",
    description: "Sends portal & web push alerts to enrolled classroom students when an assignment publishes.",
    requiredPermissions: ["school.automation.view", "school.lms.view", "school.communication.send"],
    requiredIntegrations: ["lms", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Assignment Published", config: { eventName: "lms.assignment.published" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Notify Enrolled Students", config: { title: "New digital assignment posted", category: "lms" }, position: { x: 360, y: 140 } },
    ],
    edges: [{ id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" }],
  }),
  buildTemplate({
    code: "tpl-lms-assignment-24h-due-reminder",
    name: "Assignment 24-Hour Due Reminder",
    domainCategory: "LMS",
    description: "Notifies students with pending unsubmitted assignments 24 hours ahead of deadline.",
    requiredPermissions: ["school.automation.view", "school.lms.view", "notifications.send"],
    requiredIntegrations: ["lms", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Deadline Approaching", config: { eventName: "lms.assignment.deadline_approaching" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Not Yet Submitted?", config: { combinator: "AND", rules: [{ field: "submission.isSubmitted", operator: "EQUALS", value: false }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Send Submission Reminder", config: { title: "Assignment due within 24 hours", category: "lms" }, position: { x: 600, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-lms-missed-homework-parent-summary",
    name: "Weekly Missed Homework Guardian Summary",
    domainCategory: "LMS",
    description: "Compiles student unsubmitted homework counts on Saturdays and dispatches guardian digest.",
    requiredPermissions: ["school.automation.view", "school.lms.view", "school.communication.send"],
    requiredIntegrations: ["lms", "communication.email"],
    nodes: [
      { id: "trigger-1", type: "schedule.cron", label: "Weekly Saturday 12:00", config: { cronExpression: "0 12 * * 6" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Missed Homework Summary", config: { entity: "lms_missed_homework", limit: 150 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Guardian Summary", config: { collectionPath: "lookup.items", maxItems: 150 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "communication.send_email", label: "Email Weekly Homework Digest", config: { templateCode: "LMS_WEEKLY_HOMEWORK_DIGEST" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-lms-submission-teacher-grading-reminder",
    name: "Teacher Pending Grading Queue Reminder",
    domainCategory: "LMS",
    description: "Reminds subject teachers of student submissions awaiting grading for over 4 days.",
    requiredPermissions: ["school.automation.view", "school.lms.view", "school.automation.execute"],
    requiredIntegrations: ["lms", "tasks"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 15:00 Grading Check", config: { dailyTimeHm: "15:00" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Ungraded Submissions > 4d", config: { entity: "lms_pending_grading", ageDays: 4, limit: 100 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Assignment Batch", config: { collectionPath: "lookup.items", maxItems: 100 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "task.create", label: "Create Grading Reminder Task", config: { title: "Review pending LMS student submissions", department: "ACADEMICS" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-lms-weekly-syllabus-lag-alert",
    name: "Weekly Syllabus Progress Lag Alert",
    domainCategory: "LMS",
    description: "Alerts Academic Coordinator when planned vs actual chapter syllabus completion lags behind target.",
    requiredPermissions: ["school.automation.view", "school.lms.view", "notifications.send"],
    requiredIntegrations: ["lms", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.cron", label: "Weekly Friday 17:00", config: { cronExpression: "0 17 * * 5" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Lagging Syllabus Chapters", config: { entity: "lms_syllabus_lag", lagPercent: 15, limit: 100 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Lagging Subject", config: { collectionPath: "lookup.items", maxItems: 100 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Notify Academic Coordinator", config: { title: "Syllabus schedule variance detected", category: "lms" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),

  // =========================================================================
  // 33-36: TRANSPORT AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-transport-route-delay-parent-alert",
    name: "Transport Trip Delay Parent Notification",
    domainCategory: "TRANSPORT",
    description: "Alerts guardians enrolled on a bus route when an authorized coordinator confirms trip delay.",
    requiredPermissions: ["school.automation.view", "transport.view", "school.communication.send"],
    requiredIntegrations: ["transport", "communication.whatsapp", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Trip Delayed Event", config: { eventName: "transport.trip.delayed" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Delay >= 10 Minutes?", config: { combinator: "AND", rules: [{ field: "trip.delayMinutes", operator: "GREATER_OR_EQUAL", value: 10 }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "communication.send_whatsapp_template", label: "Alert Route Guardians", config: { templateCode: "TRANSPORT_DELAY_ALERT" }, position: { x: 600, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-transport-vehicle-document-expiry",
    name: "Vehicle Insurance & Fitness Expiry Reminder",
    domainCategory: "TRANSPORT",
    description: "Checks bus permits, PUC, fitness, and insurance 30 days ahead and assigns transport renewal tasks.",
    requiredPermissions: ["school.automation.view", "transport.view", "school.automation.execute"],
    requiredIntegrations: ["transport", "tasks"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 07:30 Compliance Scan", config: { dailyTimeHm: "07:30" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Expiring Vehicle Docs", config: { entity: "transport_expiring_documents", windowDays: 30, limit: 50 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Vehicle", config: { collectionPath: "lookup.items", maxItems: 50 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "erp.request_document_review", label: "Create Transport Renewal Task", config: { department: "TRANSPORT", documentType: "VEHICLE_PERMIT_INSURANCE" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-transport-driver-license-expiry-warning",
    name: "Driver License Expiry Renewal Alert",
    domainCategory: "TRANSPORT",
    description: "Flags school transport driver licenses expiring within 30 days to transport manager and HR.",
    requiredPermissions: ["school.automation.view", "transport.view", "school.automation.execute"],
    requiredIntegrations: ["transport", "tasks"],
    nodes: [
      { id: "trigger-1", type: "schedule.cron", label: "Weekly Monday 08:00", config: { cronExpression: "0 8 * * 1" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Expiring Driver Licenses", config: { entity: "transport_driver_license_expiries", windowDays: 30, limit: 50 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Driver", config: { collectionPath: "lookup.items", maxItems: 50 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "task.create", label: "Assign Driver License Check", config: { title: "Verify driver license renewal prior to duty", department: "TRANSPORT", priority: "URGENT" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-transport-vehicle-service-schedule-task",
    name: "Bus Scheduled Maintenance Task Creator",
    domainCategory: "TRANSPORT",
    description: "Automatically opens fleet servicing work orders when vehicle maintenance intervals arrive.",
    requiredPermissions: ["school.automation.view", "assets.manage_work_orders"],
    requiredIntegrations: ["transport", "assets"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Maintenance Due", config: { eventName: "asset.maintenance.due" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Category Is Fleet Vehicle?", config: { combinator: "AND", rules: [{ field: "asset.category", operator: "EQUALS", value: "VEHICLE" }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "erp.create_maintenance_request", label: "Open Fleet Service Request", config: { team: "FLEET_MAINTENANCE", priority: "HIGH" }, position: { x: 600, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
    ],
  }),

  // =========================================================================
  // 37-40: LIBRARY AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-library-book-due-pre-reminder",
    name: "Library Book Due 2-Day Pre-Reminder",
    domainCategory: "LIBRARY",
    description: "Reminds students/staff 2 days before borrowed library book return dates.",
    requiredPermissions: ["school.automation.view", "library.view", "notifications.send"],
    requiredIntegrations: ["library", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 09:00 Library Scan", config: { dailyTimeHm: "09:00" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Loans Due in 2 Days", config: { entity: "library_loans_due_soon", days: 2, limit: 150 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Active Loan", config: { collectionPath: "lookup.items", maxItems: 150 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Send Book Return Reminder", config: { title: "Library book return due in 2 days", category: "library" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-library-overdue-book-escalation",
    name: "Overdue Library Book Fine & Librarian Escalation",
    domainCategory: "LIBRARY",
    description: "Notifies borrower on overdue book, waits 5 days, and notifies librarian if unreturned.",
    requiredPermissions: ["school.automation.view", "library.view", "school.communication.send", "school.automation.execute"],
    requiredIntegrations: ["library", "communication.email", "tasks"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Loan Overdue", config: { eventName: "library.loan.overdue" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_email", label: "Email Return Notice", config: { templateCode: "LIBRARY_OVERDUE_NOTICE" }, position: { x: 340, y: 140 } },
      { id: "delay-1", type: "delay.wait", label: "Wait 5 Days", config: { mode: "DAYS", value: 5 }, position: { x: 600, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Still Unreturned?", config: { combinator: "AND", rules: [{ field: "loan.isReturned", operator: "EQUALS", value: false }] }, position: { x: 840, y: 140 } },
      { id: "action-2", type: "task.create", label: "Assign Librarian Recovery Task", config: { title: "Follow up on overdue library item", department: "LIBRARY" }, position: { x: 1100, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" },
      { id: "e-2", source: "action-1", sourceHandle: "default", target: "delay-1" },
      { id: "e-3", source: "delay-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-4", source: "cond-1", sourceHandle: "true", target: "action-2" },
    ],
  }),
  buildTemplate({
    code: "tpl-library-reserved-book-pickup-alert",
    name: "Reserved Book Available Pickup Notification",
    domainCategory: "LIBRARY",
    description: "Notifies the next member on hold queue when a reserved library title returns.",
    requiredPermissions: ["school.automation.view", "library.view", "notifications.send"],
    requiredIntegrations: ["library", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "trigger.record_event", label: "Reservation Ready", config: { entityType: "LibraryReservationReady" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Notify Borrower Hold Ready", config: { title: "Your reserved library book is ready for pickup", category: "library" }, position: { x: 360, y: 140 } },
    ],
    edges: [{ id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" }],
  }),
  buildTemplate({
    code: "tpl-library-lost-book-replacement-review",
    name: "Lost Library Item Fee Review Draft",
    domainCategory: "LIBRARY",
    description: "Creates an accountant review voucher draft after human confirmation of lost library item.",
    requiredPermissions: ["school.automation.view", "library.view", "school.fees.assign", "school.automation.approve"],
    requiredIntegrations: ["library", "finance", "approvals"],
    nodes: [
      { id: "trigger-1", type: "trigger.record_event", label: "Book Marked Lost", config: { entityType: "LibraryBookLostReport" }, position: { x: 80, y: 140 } },
      { id: "approval-1", type: "approval.human_review", label: "Librarian & Accounts Verification", config: { mode: "SINGLE", approverRole: "ACCOUNTANT" }, position: { x: 350, y: 140 } },
      { id: "action-1", type: "erp.prepare_fee_invoice_draft", label: "Draft Replacement Charge", config: { feeCategoryCode: "LIBRARY_REPLACEMENT", draftOnly: true }, position: { x: 640, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "approval-1" },
      { id: "e-2", source: "approval-1", sourceHandle: "approved", target: "action-1" },
    ],
  }),

  // =========================================================================
  // 41-43: HOSTEL AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-hostel-leave-gatepass-guardian-alert",
    name: "Approved Hostel Leave Guardian Check-Out Alert",
    domainCategory: "HOSTEL",
    description: "Notifies parents strictly after hostel warden approves gate pass; never auto-releases students.",
    requiredPermissions: ["school.automation.view", "hostel.view", "school.communication.send"],
    requiredIntegrations: ["hostel", "communication.whatsapp"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Hostel Leave Approved", config: { eventName: "hostel.leave.approved" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_whatsapp_template", label: "Notify Guardian Gate Pass", config: { templateCode: "HOSTEL_GATEPASS_APPROVED" }, position: { x: 360, y: 140 } },
    ],
    edges: [{ id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" }],
  }),
  buildTemplate({
    code: "tpl-hostel-overdue-return-warden-escalation",
    name: "Hostel Late Return Warden Escalation Alert",
    domainCategory: "HOSTEL",
    description: "Escalates immediately to hostel warden and chief security if an approved pass passes return time.",
    requiredPermissions: ["school.automation.view", "hostel.view", "school.automation.execute", "notifications.send"],
    requiredIntegrations: ["hostel", "tasks", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.cron", label: "Every 30 Minutes Check", config: { cronExpression: "*/30 * * * *" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Overdue Return Passes", config: { entity: "hostel_overdue_returns", limit: 50 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Overdue Pass", config: { collectionPath: "lookup.items", maxItems: 50 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "task.create", label: "Alert Hostel Warden Urgent", config: { title: "Hostel student overdue on approved gate pass", department: "HOSTEL_WARDEN", priority: "URGENT" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-hostel-night-rollcall-variance-alert",
    name: "Night Hostel Roll-Call Variance Alert",
    domainCategory: "HOSTEL",
    description: "Alerts Warden & Vice Principal when evening finalized hostel attendance reveals unexpected absence.",
    requiredPermissions: ["school.automation.view", "hostel.view", "notifications.send"],
    requiredIntegrations: ["hostel", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "trigger.threshold", label: "Unaccounted Boarder Threshold", config: { thresholdMetric: "hostel_unaccounted", thresholdValue: 1 }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "communication.send_in_app", label: "Alert Hostel Warden", config: { title: "Evening hostel roll-call variance requires verification", category: "hostel" }, position: { x: 360, y: 140 } },
      { id: "action-2", type: "task.create", label: "Log Verification Task", config: { title: "Verify boarder location after roll-call variance", department: "HOSTEL_WARDEN", priority: "URGENT" }, position: { x: 640, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" },
      { id: "e-2", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),

  // =========================================================================
  // 44-48: INVENTORY, PROCUREMENT & ASSET AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-inventory-low-stock-reorder-draft",
    name: "Low-Stock Threshold Reorder Requisition Draft",
    domainCategory: "INVENTORY_PROCUREMENT",
    description: "Prepares a non-committed purchase requisition draft whenever stock crosses reorder floor.",
    requiredPermissions: ["school.automation.view", "inventory.view", "procurement.create", "notifications.send"],
    requiredIntegrations: ["inventory", "procurement", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Stock Below Reorder Point", config: { eventName: "inventory.stock.below_threshold" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Available <= Reorder Point?", config: { combinator: "AND", rules: [{ field: "inventory.availableQty", operator: "LESS_OR_EQUAL", value: 10 }] }, position: { x: 340, y: 140 } },
      { id: "action-1", type: "erp.create_purchase_requisition_draft", label: "Draft Purchase Requisition", config: { draftOnly: true, requireProcurementApproval: true }, position: { x: 620, y: 80 } },
      { id: "action-2", type: "communication.send_in_app", label: "Notify Storekeeper", config: { title: "Reorder requisition draft created", category: "inventory" }, position: { x: 900, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "action-1" },
      { id: "e-3", source: "action-1", sourceHandle: "default", target: "action-2" },
    ],
  }),
  buildTemplate({
    code: "tpl-procurement-requisition-approval-routing",
    name: "Purchase Requisition Tiered Approval Routing",
    domainCategory: "INVENTORY_PROCUREMENT",
    description: "Routes requisitions above threshold through Principal and Finance Controller approval.",
    requiredPermissions: ["school.automation.view", "procurement.view", "school.automation.approve"],
    requiredIntegrations: ["procurement", "approvals"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Requisition Submitted", config: { eventName: "procurement.request.submitted" }, position: { x: 80, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Amount >= INR 25,000?", config: { combinator: "AND", rules: [{ field: "requisition.estimatedMinor", operator: "GREATER_OR_EQUAL", value: 2500000 }] }, position: { x: 340, y: 140 } },
      { id: "approval-1", type: "approval.human_review", label: "Finance & Principal Sign-Off", config: { mode: "SEQUENTIAL", approverRoles: ["ACCOUNTANT", "PRINCIPAL"] }, position: { x: 620, y: 80 } },
      { id: "action-1", type: "erp.update_operational_status", label: "Mark Ready For PO Issuance", config: { entityType: "PurchaseRequisition", targetStatus: "APPROVED_FOR_PO" }, position: { x: 900, y: 40 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-2", source: "cond-1", sourceHandle: "true", target: "approval-1" },
      { id: "e-3", source: "approval-1", sourceHandle: "approved", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-procurement-po-delivery-followup",
    name: "Pending PO Delivery Verification Reminder",
    domainCategory: "INVENTORY_PROCUREMENT",
    description: "Alerts storekeeper daily when open purchase orders pass their expected vendor delivery date.",
    requiredPermissions: ["school.automation.view", "procurement.view", "school.automation.execute"],
    requiredIntegrations: ["procurement", "tasks"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 10:00 PO Scan", config: { dailyTimeHm: "10:00" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Overdue Open POs", config: { entity: "overdue_purchase_orders", limit: 80 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Overdue PO", config: { collectionPath: "lookup.items", maxItems: 80 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "task.create", label: "Follow Up With Vendor", config: { title: "Follow up on overdue vendor PO delivery", department: "PROCUREMENT" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-asset-preventive-maintenance-reminder",
    name: "Lab & IT Asset Scheduled Maintenance Workflow",
    domainCategory: "INVENTORY_PROCUREMENT",
    description: "Opens maintenance work orders when equipment calibration or preventive servicing dates fall due.",
    requiredPermissions: ["school.automation.view", "assets.manage_work_orders"],
    requiredIntegrations: ["assets"],
    nodes: [
      { id: "trigger-1", type: "trigger.erp_event", label: "Asset Service Due", config: { eventName: "asset.maintenance.due" }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "erp.create_maintenance_request", label: "Open Maintenance Work Order", config: { team: "ESTATES_AND_IT" }, position: { x: 360, y: 140 } },
    ],
    edges: [{ id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" }],
  }),
  buildTemplate({
    code: "tpl-inventory-audit-variance-escalation",
    name: "Physical Inventory Variance Escalation",
    domainCategory: "INVENTORY_PROCUREMENT",
    description: "Escalates high stock count discrepancies to school auditor and principal for review.",
    requiredPermissions: ["school.automation.view", "inventory.view", "school.automation.execute"],
    requiredIntegrations: ["inventory", "tasks"],
    nodes: [
      { id: "trigger-1", type: "trigger.threshold", label: "Stock Count Variance > 5%", config: { thresholdMetric: "audit_variance_percent", thresholdValue: 5 }, position: { x: 80, y: 140 } },
      { id: "action-1", type: "task.create", label: "Assign Physical Re-Count Review", config: { title: "Investigate inventory physical count variance", department: "ACCOUNTS", priority: "URGENT" }, position: { x: 360, y: 140 } },
    ],
    edges: [{ id: "e-1", source: "trigger-1", sourceHandle: "default", target: "action-1" }],
  }),

  // =========================================================================
  // 49-50: FRONT OFFICE & ADMINISTRATIVE AUTOMATIONS
  // =========================================================================
  buildTemplate({
    code: "tpl-admin-front-office-enquiry-followup",
    name: "Walk-In & Web Enquiry Follow-Up Reminder",
    domainCategory: "ADMINISTRATION",
    description: "Assigns follow-up reminder task if a front-office enquiry stays open beyond 24 hours.",
    requiredPermissions: ["school.automation.view", "school.automation.execute", "notifications.send"],
    requiredIntegrations: ["front_office", "tasks"],
    nodes: [
      { id: "trigger-1", type: "trigger.record_event", label: "Enquiry Logged", config: { entityType: "FrontOfficeEnquiry" }, position: { x: 80, y: 140 } },
      { id: "delay-1", type: "delay.wait", label: "Wait 24 Hours", config: { mode: "HOURS", value: 24 }, position: { x: 320, y: 140 } },
      { id: "cond-1", type: "condition.if_else", label: "Still Unresolved?", config: { combinator: "AND", rules: [{ field: "enquiry.status", operator: "EQUALS", value: "OPEN" }] }, position: { x: 560, y: 140 } },
      { id: "action-1", type: "task.create", label: "Assign Front Desk Callback", config: { title: "Complete follow-up call on open enquiry", department: "FRONT_OFFICE", priority: "HIGH" }, position: { x: 820, y: 80 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "delay-1" },
      { id: "e-2", source: "delay-1", sourceHandle: "default", target: "cond-1" },
      { id: "e-3", source: "cond-1", sourceHandle: "true", target: "action-1" },
    ],
  }),
  buildTemplate({
    code: "tpl-admin-overdue-task-sla-escalation",
    name: "School Administrative Task SLA Escalation",
    domainCategory: "ADMINISTRATION",
    description: "Monitors overdue operational tasks daily and escalates stalled items to department heads.",
    requiredPermissions: ["school.automation.view", "school.automation.execute", "notifications.send"],
    requiredIntegrations: ["tasks", "communication.in_app"],
    nodes: [
      { id: "trigger-1", type: "schedule.daily", label: "Daily 09:00 SLA Monitor", config: { dailyTimeHm: "09:00" }, position: { x: 80, y: 140 } },
      { id: "lookup-1", type: "lookup.erp_records", label: "Find Overdue Open Tasks", config: { entity: "overdue_admin_tasks", limit: 100 }, position: { x: 340, y: 140 } },
      { id: "loop-1", type: "loop.for_each", label: "For Each Overdue Task", config: { collectionPath: "lookup.items", maxItems: 100 }, position: { x: 580, y: 140 } },
      { id: "action-1", type: "task.escalate", label: "Escalate Priority & Notify Lead", config: { bumpToPriority: "URGENT" }, position: { x: 840, y: 140 } },
    ],
    edges: [
      { id: "e-1", source: "trigger-1", sourceHandle: "default", target: "lookup-1" },
      { id: "e-2", source: "lookup-1", sourceHandle: "default", target: "loop-1" },
      { id: "e-3", source: "loop-1", sourceHandle: "item", target: "action-1" },
    ],
  }),
];

const TEMPLATE_BY_CODE = new Map(BUILTIN_AUTOMATION_TEMPLATES.map((t) => [t.code, t]));

export function listBuiltinAutomationTemplates(domainCategory?: DomainCategory): AutomationTemplateDefinition[] {
  if (!domainCategory) return [...BUILTIN_AUTOMATION_TEMPLATES];
  return BUILTIN_AUTOMATION_TEMPLATES.filter((t) => t.domainCategory === domainCategory);
}

export function getBuiltinAutomationTemplate(code: string): AutomationTemplateDefinition | undefined {
  return TEMPLATE_BY_CODE.get(code);
}
