import type { CommChannelType, CommPurpose } from "../types/index.js";

export interface BuiltInTemplateDefinition {
  code: string;
  name: string;
  channel: CommChannelType;
  purpose: CommPurpose;
  language: "en" | "hi";
  subject?: string;
  bodyText: string;
  variables: string[];
  whatsappCategory?: "UTILITY" | "AUTHENTICATION" | "MARKETING";
}

const PLACEHOLDER_REGEX = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export function extractTemplateVariables(templateBody: string): string[] {
  const found = new Set<string>();
  for (const match of templateBody.matchAll(PLACEHOLDER_REGEX)) {
    if (match[1]) found.add(match[1]);
  }
  return [...found];
}

export function escapeHtmlForTemplate(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderSafeTemplate(input: {
  templateText: string;
  variables: Record<string, string | number | boolean | null | undefined>;
  allowedVariables?: string[];
  htmlEscapeValues?: boolean;
}): { rendered: string; missingVariables: string[] } {
  const requiredVars = extractTemplateVariables(input.templateText);
  const allowedSet = input.allowedVariables ? new Set(input.allowedVariables) : null;
  const missingVariables: string[] = [];

  const rendered = input.templateText.replace(PLACEHOLDER_REGEX, (_full, key: string) => {
    if (allowedSet && !allowedSet.has(key)) {
      throw new Error(`Disallowed template variable "{{${key}}}" referenced.`);
    }
    const rawVal = input.variables[key];
    if (rawVal === undefined || rawVal === null || rawVal === "") {
      missingVariables.push(key);
      return "";
    }
    const strVal = String(rawVal)
      .replace(/[\r\n]+/g, " ")
      .trim();
    return input.htmlEscapeValues ? escapeHtmlForTemplate(strVal) : strVal;
  });

  return { rendered, missingVariables };
}

export function renderResponsiveEmailHtml(input: {
  schoolName: string;
  subject: string;
  bodyText: string;
  footerText?: string;
}): string {
  const safeSchool = escapeHtmlForTemplate(input.schoolName);
  const safeSubject = escapeHtmlForTemplate(input.subject);
  const safeBodyParagraphs = input.bodyText
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 12px;line-height:1.55;color:#1e293b;">${escapeHtmlForTemplate(p).replace(/\n/g, "<br/>")}</p>`,
    )
    .join("");
  const safeFooter = escapeHtmlForTemplate(
    input.footerText ?? `Sent securely by ${input.schoolName} via Arclivo School Cloud.`,
  );

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"/><title>${safeSubject}</title></head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
    <div style="background:#0f172a;color:#ffffff;padding:18px 24px;font-size:16px;font-weight:600;">${safeSchool}</div>
    <div style="padding:24px;">
      <h2 style="margin:0 0 16px;font-size:18px;color:#0f172a;">${safeSubject}</h2>
      ${safeBodyParagraphs}
    </div>
    <div style="background:#f1f5f9;color:#64748b;padding:14px 24px;font-size:12px;">${safeFooter}</div>
  </div>
</body>
</html>`;
}

export const BUILT_IN_COMMUNICATION_TEMPLATES: readonly BuiltInTemplateDefinition[] = [
  // 1-3: Admissions
  {
    code: "admission.enquiry_received.en",
    name: "Admission Enquiry Acknowledgement (EN)",
    channel: "EMAIL",
    purpose: "GENERAL_SUPPORT",
    language: "en",
    subject: "Admission Enquiry Received - {{school_name}}",
    bodyText:
      "Dear {{guardian_name}}, thank you for submitting an admission enquiry ({{enquiry_ref}}) for {{applicant_name}}. Our admissions desk will contact you shortly.",
    variables: ["guardian_name", "school_name", "enquiry_ref", "applicant_name"],
  },
  {
    code: "admission.confirmed.en",
    name: "Admission Confirmed Welcome (EN)",
    channel: "WHATSAPP",
    purpose: "ANNOUNCEMENT",
    language: "en",
    bodyText:
      "Welcome to {{school_name}}! Admission for {{student_name}} (Admission No: {{admission_no}}, Class {{class_name}}) is confirmed.",
    variables: ["school_name", "student_name", "admission_no", "class_name"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "admission.confirmed.hi",
    name: "प्रवेश पुष्टि सूचना (HI)",
    channel: "WHATSAPP",
    purpose: "ANNOUNCEMENT",
    language: "hi",
    bodyText:
      "{{school_name}} में आपका स्वागत है! {{student_name}} (प्रवेश संख्या: {{admission_no}}, कक्षा {{class_name}}) का प्रवेश पक्का हो गया है।",
    variables: ["school_name", "student_name", "admission_no", "class_name"],
    whatsappCategory: "UTILITY",
  },
  // 4-8: Attendance
  {
    code: "attendance.absent_alert.en",
    name: "Confirmed Student Absence Alert (EN)",
    channel: "WHATSAPP",
    purpose: "ATTENDANCE",
    language: "en",
    bodyText:
      "{{school_name}}: {{student_name}} ({{class_name}}) was marked ABSENT on {{attendance_date}} in finalized attendance. Contact the school office if needed.",
    variables: ["school_name", "student_name", "class_name", "attendance_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "attendance.absent_alert.hi",
    name: "अनुपस्थिति सूचना (HI)",
    channel: "WHATSAPP",
    purpose: "ATTENDANCE",
    language: "hi",
    bodyText:
      "{{school_name}}: {{student_name}} (कक्षा {{class_name}}) दिनांक {{attendance_date}} को विद्यालय में अनुपस्थित दर्ज किए गए हैं।",
    variables: ["school_name", "student_name", "class_name", "attendance_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "attendance.correction_notice.en",
    name: "Attendance Record Corrected (EN)",
    channel: "WHATSAPP",
    purpose: "ATTENDANCE",
    language: "en",
    bodyText:
      "{{school_name}}: Attendance status for {{student_name}} on {{attendance_date}} has been corrected to {{corrected_status}}.",
    variables: ["school_name", "student_name", "attendance_date", "corrected_status"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "attendance.late_arrival.en",
    name: "Late Arrival Notice (EN)",
    channel: "IN_APP",
    purpose: "ATTENDANCE",
    language: "en",
    subject: "Late Arrival Recorded for {{student_name}}",
    bodyText:
      "{{student_name}} arrived at {{arrival_time}} on {{attendance_date}} at {{school_name}}.",
    variables: ["student_name", "arrival_time", "attendance_date", "school_name"],
  },
  {
    code: "attendance.monthly_summary.en",
    name: "Monthly Attendance Summary (EN)",
    channel: "EMAIL",
    purpose: "ATTENDANCE",
    language: "en",
    subject: "{{month_name}} Attendance Summary - {{student_name}}",
    bodyText:
      "Dear {{guardian_name}}, {{student_name}} attended {{present_days}} of {{working_days}} school days in {{month_name}} at {{school_name}}.",
    variables: [
      "guardian_name",
      "student_name",
      "present_days",
      "working_days",
      "month_name",
      "school_name",
    ],
  },
  // 9-16: Fees & Payroll
  {
    code: "fee.invoice_issued.en",
    name: "New Fee Invoice Issued (EN)",
    channel: "EMAIL",
    purpose: "FEE_FINANCE",
    language: "en",
    subject: "Fee Invoice {{invoice_no}} Issued - {{student_name}}",
    bodyText:
      "Dear {{guardian_name}}, fee invoice {{invoice_no}} of {{currency}} {{amount}} for {{student_name}} is due on {{due_date}}.",
    variables: ["guardian_name", "invoice_no", "currency", "amount", "student_name", "due_date"],
  },
  {
    code: "fee.invoice_issued.hi",
    name: "शुल्क चालान सूचना (HI)",
    channel: "WHATSAPP",
    purpose: "FEE_FINANCE",
    language: "hi",
    bodyText:
      "{{school_name}}: {{student_name}} के लिए शुल्क चालान {{invoice_no}} राशि {{currency}} {{amount}} अंतिम तिथि {{due_date}} तक देय है।",
    variables: ["school_name", "student_name", "invoice_no", "currency", "amount", "due_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "fee.reminder_due.en",
    name: "Fee Due Date Reminder (EN)",
    channel: "WHATSAPP",
    purpose: "FEE_FINANCE",
    language: "en",
    bodyText:
      "Reminder from {{school_name}}: Fee invoice {{invoice_no}} of {{currency}} {{amount}} for {{student_name}} is due on {{due_date}}.",
    variables: ["school_name", "invoice_no", "currency", "amount", "student_name", "due_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "fee.reminder_due.hi",
    name: "शुल्क देय तिथि अनुस्मारक (HI)",
    channel: "WHATSAPP",
    purpose: "FEE_FINANCE",
    language: "hi",
    bodyText:
      "{{school_name}} अनुस्मारक: {{student_name}} का शुल्क {{currency}} {{amount}} (चालान {{invoice_no}}) {{due_date}} तक जमा करें।",
    variables: ["school_name", "student_name", "currency", "amount", "invoice_no", "due_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "fee.overdue_notice.en",
    name: "Overdue Fee Notice (EN)",
    channel: "EMAIL",
    purpose: "FEE_FINANCE",
    language: "en",
    subject: "Overdue Fee Reminder ({{invoice_no}}) - {{student_name}}",
    bodyText:
      "Dear {{guardian_name}}, balance {{currency}} {{amount}} on invoice {{invoice_no}} for {{student_name}} became overdue after {{due_date}}.",
    variables: ["guardian_name", "currency", "amount", "invoice_no", "student_name", "due_date"],
  },
  {
    code: "fee.payment_receipt.en",
    name: "Verified Fee Payment Receipt (EN)",
    channel: "WHATSAPP",
    purpose: "FEE_FINANCE",
    language: "en",
    bodyText:
      "Thank you! {{school_name}} confirmed payment of {{currency}} {{amount}} for {{student_name}} (Receipt {{receipt_no}}). View details safely in the parent portal.",
    variables: ["school_name", "currency", "amount", "student_name", "receipt_no"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "fee.payment_receipt.hi",
    name: "शुल्क भुगतान रसीद सूचना (HI)",
    channel: "WHATSAPP",
    purpose: "FEE_FINANCE",
    language: "hi",
    bodyText:
      "धन्यवाद! {{school_name}} ने {{student_name}} हेतु {{currency}} {{amount}} (रसीद {{receipt_no}}) का भुगतान प्राप्त किया है।",
    variables: ["school_name", "student_name", "currency", "amount", "receipt_no"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "payroll.payslip_available.en",
    name: "Employee Payslip Available (EN)",
    channel: "EMAIL",
    purpose: "FEE_FINANCE",
    language: "en",
    subject: "Payslip Available for {{period_label}} - {{school_name}}",
    bodyText:
      "Dear {{employee_name}}, your approved payslip for {{period_label}} at {{school_name}} is ready in the Employee Portal.",
    variables: ["employee_name", "period_label", "school_name"],
  },
  // 17-22: Examinations
  {
    code: "exam.schedule_published.en",
    name: "Examination Schedule Published (EN)",
    channel: "WHATSAPP",
    purpose: "EXAM_RESULT",
    language: "en",
    bodyText:
      "{{school_name}}: The approved timetable for {{exam_name}} ({{class_name}}) is now published in the portal.",
    variables: ["school_name", "exam_name", "class_name"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "exam.schedule_published.hi",
    name: "परीक्षा समय-सारणी प्रकाशित (HI)",
    channel: "WHATSAPP",
    purpose: "EXAM_RESULT",
    language: "hi",
    bodyText:
      "{{school_name}}: {{exam_name}} (कक्षा {{class_name}}) की परीक्षा समय-सारणी पोर्टल पर प्रकाशित कर दी गई है।",
    variables: ["school_name", "exam_name", "class_name"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "exam.admit_card_ready.en",
    name: "Exam Admit Card Available (EN)",
    channel: "IN_APP",
    purpose: "EXAM_RESULT",
    language: "en",
    subject: "Admit Card Ready - {{exam_name}}",
    bodyText:
      "Admit card for {{student_name}} ({{exam_name}}) is available for download inside the portal.",
    variables: ["student_name", "exam_name"],
  },
  {
    code: "exam.result_published.en",
    name: "Published Examination Result Notice (EN)",
    channel: "EMAIL",
    purpose: "EXAM_RESULT",
    language: "en",
    subject: "Result Published: {{exam_name}} - {{student_name}}",
    bodyText:
      "Dear {{guardian_name}}, verified results for {{student_name}} in {{exam_name}} are now published. Sign in to view the official report card.",
    variables: ["guardian_name", "student_name", "exam_name"],
  },
  {
    code: "exam.result_published.hi",
    name: "परीक्षा परिणाम घोषित (HI)",
    channel: "WHATSAPP",
    purpose: "EXAM_RESULT",
    language: "hi",
    bodyText:
      "{{school_name}}: {{student_name}} का {{exam_name}} परिणाम पोर्टल पर घोषित कर दिया गया है।",
    variables: ["school_name", "student_name", "exam_name"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "exam.supplementary_notice.en",
    name: "Supplementary Exam Eligibility Notice (EN)",
    channel: "EMAIL",
    purpose: "EXAM_RESULT",
    language: "en",
    subject: "Supplementary Examination Window - {{exam_name}}",
    bodyText:
      "Dear {{guardian_name}}, supplementary examination schedule details for {{student_name}} are available via {{school_name}} examination desk.",
    variables: ["guardian_name", "student_name", "exam_name", "school_name"],
  },
  // 23-28: Homework & LMS
  {
    code: "lms.homework_assigned.en",
    name: "New Homework Assigned (EN)",
    channel: "WHATSAPP",
    purpose: "LMS_HOMEWORK",
    language: "en",
    bodyText:
      "{{school_name}}: New {{subject_name}} homework '{{homework_title}}' assigned for {{student_name}}, due {{due_date}}.",
    variables: ["school_name", "subject_name", "homework_title", "student_name", "due_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "lms.homework_assigned.hi",
    name: "नया गृहकार्य सूचनार्थ (HI)",
    channel: "WHATSAPP",
    purpose: "LMS_HOMEWORK",
    language: "hi",
    bodyText:
      "{{school_name}}: {{subject_name}} में नया गृहकार्य '{{homework_title}}' {{due_date}} तक जमा करने के लिए दिया गया है।",
    variables: ["school_name", "subject_name", "homework_title", "due_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "lms.assignment_due_tomorrow.en",
    name: "Assignment Due Tomorrow Reminder (EN)",
    channel: "WEB_PUSH",
    purpose: "LMS_HOMEWORK",
    language: "en",
    subject: "Homework Due Tomorrow",
    bodyText: "{{assignment_title}} ({{subject_name}}) is due on {{due_date}}.",
    variables: ["assignment_title", "subject_name", "due_date"],
  },
  {
    code: "lms.submission_graded.en",
    name: "Assignment Graded & Feedback Published (EN)",
    channel: "IN_APP",
    purpose: "LMS_HOMEWORK",
    language: "en",
    subject: "Assignment Feedback Published",
    bodyText: "Teacher published review & feedback for {{assignment_title}} ({{subject_name}}).",
    variables: ["assignment_title", "subject_name"],
  },
  {
    code: "lms.quiz_published.en",
    name: "Online Quiz Open (EN)",
    channel: "IN_APP",
    purpose: "LMS_HOMEWORK",
    language: "en",
    subject: "Quiz Available: {{quiz_title}}",
    bodyText: "{{subject_name}} quiz '{{quiz_title}}' is now open until {{due_date}}.",
    variables: ["subject_name", "quiz_title", "due_date"],
  },
  {
    code: "lms.lesson_published.en",
    name: "New Digital Lesson Published (EN)",
    channel: "IN_APP",
    purpose: "LMS_HOMEWORK",
    language: "en",
    subject: "New Lesson: {{lesson_title}}",
    bodyText: "A new digital lesson '{{lesson_title}}' has been published in {{subject_name}}.",
    variables: ["lesson_title", "subject_name"],
  },
  // 29-35: Transport, Hostel, Library
  {
    code: "transport.student_boarded.en",
    name: "School Transport Boarding Alert (EN)",
    channel: "WHATSAPP",
    purpose: "OPERATIONS_TRANSPORT",
    language: "en",
    bodyText:
      "{{school_name}} Transport: {{student_name}} boarded route {{route_code}} at {{event_time}}.",
    variables: ["school_name", "student_name", "route_code", "event_time"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "transport.student_dropped.en",
    name: "School Transport Drop Alert (EN)",
    channel: "WHATSAPP",
    purpose: "OPERATIONS_TRANSPORT",
    language: "en",
    bodyText:
      "{{school_name}} Transport: {{student_name}} dropped at {{stop_name}} on route {{route_code}} at {{event_time}}.",
    variables: ["school_name", "student_name", "stop_name", "route_code", "event_time"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "transport.bus_delay.en",
    name: "Transport Route Delay Update (EN)",
    channel: "WHATSAPP",
    purpose: "OPERATIONS_TRANSPORT",
    language: "en",
    bodyText:
      "{{school_name}} Transport Update: Route {{route_code}} is delayed by approximately {{delay_minutes}} minutes due to {{reason}}.",
    variables: ["school_name", "route_code", "delay_minutes", "reason"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "hostel.leave_approved.en",
    name: "Hostel Gate Pass Approved (EN)",
    channel: "WHATSAPP",
    purpose: "OPERATIONS_TRANSPORT",
    language: "en",
    bodyText:
      "{{school_name}} Hostel: Out-pass for {{student_name}} from {{from_date}} to {{to_date}} has been approved.",
    variables: ["school_name", "student_name", "from_date", "to_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "hostel.attendance_checkin.en",
    name: "Hostel Evening Roll Call Confirmed (EN)",
    channel: "IN_APP",
    purpose: "OPERATIONS_TRANSPORT",
    language: "en",
    subject: "Hostel Check-In Confirmed",
    bodyText: "{{student_name}} checked in at {{hostel_name}} at {{event_time}}.",
    variables: ["student_name", "hostel_name", "event_time"],
  },
  {
    code: "library.book_due_reminder.en",
    name: "Library Return Due Reminder (EN)",
    channel: "EMAIL",
    purpose: "OPERATIONS_TRANSPORT",
    language: "en",
    subject: "Library Book Due on {{due_date}} - {{book_title}}",
    bodyText:
      "Reminder: '{{book_title}}' borrowed by {{student_name}} is due for return on {{due_date}}.",
    variables: ["book_title", "student_name", "due_date"],
  },
  {
    code: "library.book_overdue.en",
    name: "Library Overdue Book Notice (EN)",
    channel: "WHATSAPP",
    purpose: "OPERATIONS_TRANSPORT",
    language: "en",
    bodyText:
      "{{school_name}} Library: '{{book_title}}' issued to {{student_name}} was due on {{due_date}}. Please return it promptly.",
    variables: ["school_name", "book_title", "student_name", "due_date"],
    whatsappCategory: "UTILITY",
  },
  // 36-44: HR, PTM, Announcements, Emergency & Security
  {
    code: "hr.employee_invite.en",
    name: "Staff Onboarding Invitation (EN)",
    channel: "EMAIL",
    purpose: "GENERAL_SUPPORT",
    language: "en",
    subject: "Welcome to {{school_name}} - Activate Staff Account",
    bodyText:
      "Hello {{employee_name}}, your staff account at {{school_name}} is ready. Please sign in through the official school portal.",
    variables: ["employee_name", "school_name"],
  },
  {
    code: "hr.leave_approved.en",
    name: "Staff Leave Decision Notice (EN)",
    channel: "IN_APP",
    purpose: "GENERAL_SUPPORT",
    language: "en",
    subject: "Leave Request {{decision}}",
    bodyText: "Your leave request from {{from_date}} to {{to_date}} has been {{decision}}.",
    variables: ["decision", "from_date", "to_date"],
  },
  {
    code: "inventory.stocktake_approved.en",
    name: "Inventory Stocktake Approval (EN)",
    channel: "IN_APP",
    purpose: "GENERAL_SUPPORT",
    language: "en",
    subject: "Inventory stocktake approved",
    bodyText:
      "Your inventory stocktake {{stocktake_reference}} has been approved. Open the inventory workspace to review the posted count.",
    variables: ["stocktake_reference"],
  },
  {
    code: "ptm.schedule_invite.en",
    name: "Parent-Teacher Meeting Invitation (EN)",
    channel: "WHATSAPP",
    purpose: "ANNOUNCEMENT",
    language: "en",
    bodyText:
      "{{school_name}}: You are invited to Parent-Teacher Meeting for {{class_name}} on {{ptm_date}} ({{time_window}}).",
    variables: ["school_name", "class_name", "ptm_date", "time_window"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "ptm.reminder.en",
    name: "PTM Same-Day Reminder (EN)",
    channel: "WEB_PUSH",
    purpose: "ANNOUNCEMENT",
    language: "en",
    subject: "PTM Today at {{school_name}}",
    bodyText:
      "Reminder: Parent-Teacher Meeting for {{class_name}} is scheduled today ({{time_window}}).",
    variables: ["school_name", "class_name", "time_window"],
  },
  {
    code: "announcement.general_circular.en",
    name: "School General Circular Notice (EN)",
    channel: "EMAIL",
    purpose: "ANNOUNCEMENT",
    language: "en",
    subject: "{{circular_title}} - {{school_name}}",
    bodyText:
      "Dear Parents and Staff, {{summary}} Please review the full circular inside {{school_name}} portal.",
    variables: ["circular_title", "school_name", "summary"],
  },
  {
    code: "announcement.holiday_notice.en",
    name: "School Holiday Announcement (EN)",
    channel: "WHATSAPP",
    purpose: "ANNOUNCEMENT",
    language: "en",
    bodyText:
      "{{school_name}} Notice: School will remain closed on {{holiday_date}} on account of {{occasion}}. Classes resume {{reopen_date}}.",
    variables: ["school_name", "holiday_date", "occasion", "reopen_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "announcement.holiday_notice.hi",
    name: "अवकाश सूचना (HI)",
    channel: "WHATSAPP",
    purpose: "ANNOUNCEMENT",
    language: "hi",
    bodyText:
      "{{school_name}} सूचना: {{occasion}} के अवसर पर दिनांक {{holiday_date}} को विद्यालय बंद रहेगा। नियमित कक्षाएं {{reopen_date}} से प्रारंभ होंगी।",
    variables: ["school_name", "occasion", "holiday_date", "reopen_date"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "emergency.urgent_closure.en",
    name: "Emergency Campus Alert (EN)",
    channel: "WHATSAPP",
    purpose: "EMERGENCY",
    language: "en",
    bodyText:
      "URGENT {{school_name}} ALERT: {{emergency_message}} Follow instructions from {{school_name}} administration.",
    variables: ["school_name", "emergency_message"],
    whatsappCategory: "UTILITY",
  },
  {
    code: "security.suspicious_login.en",
    name: "Security Alert Notice (EN)",
    channel: "EMAIL",
    purpose: "EMERGENCY",
    language: "en",
    subject: "Security Notice for your {{school_name}} Account",
    bodyText:
      "A security event ({{event_summary}}) was recorded at {{event_time}}. If this was not you, update your password immediately.",
    variables: ["school_name", "event_summary", "event_time"],
  },
];
