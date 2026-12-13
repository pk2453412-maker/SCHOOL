import type { WidgetSize } from "./widget-registry";
import {
  dashboardWidgetRegistry,
  getDashboardWidgetDefinition,
  isWidgetPermittedForSubject,
} from "./widget-registry";

export type DashboardPresetKey =
  | "SCHOOL_OWNER"
  | "SCHOOL_ADMIN"
  | "PRINCIPAL"
  | "BRANCH_ADMIN"
  | "VICE_PRINCIPAL"
  | "ACADEMIC_COORDINATOR"
  | "EXAMINATION_CONTROLLER"
  | "TEACHER"
  | "CLASS_TEACHER"
  | "ACCOUNTANT"
  | "HR_MANAGER"
  | "RECEPTIONIST"
  | "ADMISSION_MANAGER"
  | "LIBRARIAN"
  | "TRANSPORT_MANAGER"
  | "HOSTEL_WARDEN"
  | "WEBSITE_MANAGER"
  | "STUDENT"
  | "PARENT"
  | "CUSTOM_ROLE";

export interface DashboardPresetWidgetItem {
  widgetKey: string;
  size: WidgetSize;
  order: number;
  visible: boolean;
}

export interface DashboardPresetDefinition {
  key: DashboardPresetKey;
  label: string;
  description: string;
  widgets: readonly DashboardPresetWidgetItem[];
}

const w = (widgetKey: string, size: WidgetSize, order: number): DashboardPresetWidgetItem => ({
  widgetKey,
  size,
  order,
  visible: true,
});

export const dashboardPresetRegistry: readonly DashboardPresetDefinition[] = [
  {
    key: "SCHOOL_OWNER",
    label: "School Owner Executive",
    description: "Complete executive view across school setup, branches, admissions, website, billing, storage, and support.",
    widgets: [
      w("school.profile_overview", "sm", 1),
      w("students.active_total", "sm", 2),
      w("attendance.student_today", "sm", 3),
      w("hr.staff_attendance", "sm", 4),
      w("school.branch_count", "sm", 5),
      w("school.academic_session_status", "sm", 6),
      w("admissions.enquiry_count", "sm", 7),
      w("admissions.application_count", "sm", 8),
      w("leave.pending_approvals", "sm", 9),
      w("students.capacity_usage", "md", 10),
      w("support.open_tickets", "md", 11),
      w("attendance.monthly_trend", "md", 12),
      w("students.by_class", "md", 13),
      w("admissions.applications_over_time", "lg", 14),
      w("admissions.application_status_breakdown", "md", 15),
      w("website.status_overview", "md", 16),
      w("subscription.plan_overview", "md", 17),
      w("subscription.storage_usage", "md", 18),
      w("setup.school_checklist", "lg", 19),
      w("activity.recent_school_activity", "lg", 20),
    ],
  },
  {
    key: "SCHOOL_ADMIN",
    label: "School Admin Operations",
    description: "Daily administration across admission intake, notices, events, approvals, setup progress, and support.",
    widgets: [
      w("school.profile_overview", "sm", 1),
      w("students.active_total", "sm", 2),
      w("admissions.application_count", "sm", 3),
      w("admissions.enquiry_count", "sm", 4),
      w("students.capacity_usage", "md", 5),
      w("students.by_class", "md", 6),
      w("website.pending_content_approvals", "md", 7),
      w("admissions.application_status_breakdown", "md", 8),
      w("website.recent_cms_activity", "md", 9),
      w("calendar.upcoming_events", "md", 10),
      w("setup.school_checklist", "lg", 11),
      w("activity.recent_school_activity", "lg", 12),
      w("support.open_tickets", "md", 13),
    ],
  },
  {
    key: "PRINCIPAL",
    label: "Principal Academic Leadership",
    description: "Academic calendar, notices, pending website/CMS approvals, and upcoming Phase 17–23 academic indicators.",
    widgets: [
      w("school.academic_session_status", "sm", 1),
      w("school.branch_count", "sm", 2),
      w("admissions.application_count", "sm", 3),
      w("website.pending_content_approvals", "md", 4),
      w("calendar.upcoming_events", "md", 5),
      w("website.recent_cms_activity", "md", 6),
      w("activity.recent_school_activity", "lg", 7),
      w("students.active_total", "sm", 8),
      w("attendance.student_today", "sm", 9),
      w("hr.teacher_count", "sm", 10),
      w("leave.pending_approvals", "sm", 11),
      w("attendance.pending_submissions", "sm", 12),
      w("attendance.monthly_trend", "md", 13),
      w("exams.upcoming_schedules", "md", 14),
      w("academics.homework_status", "sm", 15),
    ],
  },
  {
    key: "BRANCH_ADMIN",
    label: "Branch Admin Workspace",
    description: "Strictly scoped to your authorized campus branch: branch users, branch admissions, notices, and events.",
    widgets: [
      w("school.branch_count", "sm", 1),
      w("school.user_memberships", "sm", 2),
      w("admissions.application_count", "sm", 3),
      w("admissions.enquiry_count", "sm", 4),
      w("admissions.application_status_breakdown", "md", 5),
      w("calendar.upcoming_events", "md", 6),
      w("website.recent_cms_activity", "md", 7),
      w("activity.recent_school_activity", "lg", 8),
      w("students.active_total", "sm", 9),
      w("attendance.student_today", "sm", 10),
    ],
  },
  {
    key: "WEBSITE_MANAGER",
    label: "Website & CMS Manager",
    description: "Website builder health, page counts, CMS workflow status, SEO/traffic analytics, and calendar.",
    widgets: [
      w("website.status_overview", "md", 1),
      w("website.page_count", "sm", 2),
      w("subscription.storage_usage", "md", 3),
      w("website.cms_content_status", "md", 4),
      w("website.traffic_summary", "md", 5),
      w("website.recent_cms_activity", "md", 6),
      w("calendar.upcoming_events", "md", 7),
      w("activity.recent_school_activity", "lg", 8),
    ],
  },
  {
    key: "ADMISSION_MANAGER",
    label: "Admission Manager",
    description: "Branch-scoped admission enquiries, submitted applications, status distribution, and trends.",
    widgets: [
      w("admissions.enquiry_count", "sm", 1),
      w("admissions.application_count", "sm", 2),
      w("admissions.enrolled_new", "sm", 3),
      w("admissions.converted_count", "sm", 4),
      w("school.academic_session_status", "sm", 5),
      w("admissions.applications_over_time", "lg", 6),
      w("admissions.application_status_breakdown", "md", 7),
      w("admissions.enquiries_by_branch", "md", 8),
      w("students.missing_documents", "sm", 9),
      w("calendar.upcoming_events", "md", 10),
    ],
  },
  {
    key: "RECEPTIONIST",
    label: "Front Desk & Enquiries",
    description: "Admission enquiries, contact enquiries, and school events calendar.",
    widgets: [
      w("admissions.enquiry_count", "sm", 1),
      w("calendar.upcoming_events", "md", 2),
      w("admissions.enquiries_by_branch", "md", 3),
    ],
  },
  {
    key: "VICE_PRINCIPAL",
    label: "Vice Principal",
    description: "Academic operations, calendar events, and upcoming student/attendance modules.",
    widgets: [
      w("school.academic_session_status", "sm", 1),
      w("calendar.upcoming_events", "md", 2),
      w("activity.recent_school_activity", "lg", 3),
      w("students.active_total", "sm", 4),
      w("attendance.student_today", "sm", 5),
    ],
  },
  {
    key: "ACADEMIC_COORDINATOR",
    label: "Academic Coordinator",
    description: "Academic classes, sections, subjects, teacher workloads, and automatic timetable planning.",
    widgets: [
      w("school.academic_session_status", "sm", 1),
      w("academics.class_count", "sm", 2),
      w("academics.section_count", "sm", 3),
      w("academics.subject_count", "sm", 4),
      w("academics.timetable_status", "sm", 5),
      w("hr.teacher_count", "sm", 6),
      w("academics.teacher_workload", "md", 7),
      w("calendar.upcoming_events", "md", 8),
      w("academics.homework_status", "sm", 9),
    ],
  },
  {
    key: "EXAMINATION_CONTROLLER",
    label: "Examination Controller",
    description: "Session readiness, school calendar, and planned examination schedule/results widgets.",
    widgets: [
      w("school.academic_session_status", "sm", 1),
      w("calendar.upcoming_events", "md", 2),
      w("exams.upcoming_schedules", "md", 3),
      w("exams.performance_overview", "md", 4),
    ],
  },
  {
    key: "TEACHER",
    label: "Teacher Workspace",
    description: "Academic session context, school calendar, and upcoming Phase 17–22 teaching widgets.",
    widgets: [
      w("school.academic_session_status", "sm", 1),
      w("calendar.upcoming_events", "md", 2),
      w("attendance.student_today", "sm", 3),
      w("academics.homework_status", "sm", 4),
    ],
  },
  {
    key: "CLASS_TEACHER",
    label: "Class Teacher Workspace",
    description: "Academic session context, calendar, and planned class attendance/homework widgets.",
    widgets: [
      w("school.academic_session_status", "sm", 1),
      w("calendar.upcoming_events", "md", 2),
      w("attendance.student_today", "sm", 3),
      w("academics.homework_status", "sm", 4),
    ],
  },
  {
    key: "ACCOUNTANT",
    label: "Accountant Workspace",
    description: "Platform billing visibility and planned student fee/expense accounting widgets.",
    widgets: [
      w("school.academic_session_status", "sm", 1),
      w("subscription.plan_overview", "md", 2),
      w("finance.fee_collection_today", "sm", 3),
      w("finance.outstanding_dues", "sm", 4),
      w("finance.monthly_collection", "md", 5),
    ],
  },
  {
    key: "HR_MANAGER",
    label: "HR Manager Workspace",
    description: "Active workforce overview, teachers, recruitment, onboarding, contracts, and planned Phase 20/21 slots.",
    widgets: [
      w("school.profile_overview", "sm", 1),
      w("hr.employee_count", "sm", 2),
      w("hr.teacher_count", "sm", 3),
      w("hr.recruitment_open_positions", "sm", 4),
      w("hr.pending_onboardings", "sm", 5),
      w("hr.expiring_contracts", "sm", 6),
      w("hr.department_breakdown", "md", 7),
      w("calendar.upcoming_events", "md", 8),
      w("hr.staff_attendance", "sm", 9),
      w("hr.incomplete_checkouts", "sm", 10),
      w("leave.pending_approvals", "sm", 11),
      w("attendance.pending_corrections", "sm", 12),
      w("hr.payroll_status", "sm", 13),
    ],
  },
  {
    key: "LIBRARIAN",
    label: "Librarian Workspace",
    description: "School calendar and planned library circulation widget.",
    widgets: [
      w("calendar.upcoming_events", "md", 1),
      w("operations.library_circulation", "sm", 2),
    ],
  },
  {
    key: "TRANSPORT_MANAGER",
    label: "Transport Manager Workspace",
    description: "School calendar and planned transport usage widget.",
    widgets: [
      w("calendar.upcoming_events", "md", 1),
      w("operations.transport_usage", "sm", 2),
    ],
  },
  {
    key: "HOSTEL_WARDEN",
    label: "Hostel Manager Workspace",
    description: "School calendar and planned hostel occupancy widget.",
    widgets: [
      w("calendar.upcoming_events", "md", 1),
      w("operations.hostel_occupancy", "sm", 2),
    ],
  },
  {
    key: "STUDENT",
    label: "Student Portal Preview",
    description: "School calendar and planned student self-service overview (full student portal in Phase 28).",
    widgets: [
      w("school.profile_overview", "sm", 1),
      w("calendar.upcoming_events", "md", 2),
    ],
  },
  {
    key: "PARENT",
    label: "Parent / Guardian Portal Preview",
    description: "School calendar and planned guardian self-service overview (full parent portal in Phase 28).",
    widgets: [
      w("school.profile_overview", "sm", 1),
      w("calendar.upcoming_events", "md", 2),
    ],
  },
  {
    key: "CUSTOM_ROLE",
    label: "Custom Role Workspace",
    description: "Dynamically derived from your effective role permissions and branch scope.",
    widgets: [
      w("school.profile_overview", "sm", 1),
      w("school.branch_count", "sm", 2),
      w("school.academic_session_status", "sm", 3),
      w("admissions.application_count", "sm", 4),
      w("admissions.enquiry_count", "sm", 5),
      w("website.status_overview", "md", 6),
      w("calendar.upcoming_events", "md", 7),
      w("support.open_tickets", "md", 8),
      w("activity.recent_school_activity", "lg", 9),
    ],
  },
];

const presetByKey = new Map(dashboardPresetRegistry.map((preset) => [preset.key, preset]));

export function resolveDefaultPresetKey(roleKeys: readonly string[]): DashboardPresetKey {
  const priority: readonly DashboardPresetKey[] = [
    "SCHOOL_OWNER",
    "SCHOOL_ADMIN",
    "PRINCIPAL",
    "BRANCH_ADMIN",
    "VICE_PRINCIPAL",
    "ADMISSION_MANAGER",
    "WEBSITE_MANAGER",
    "ACADEMIC_COORDINATOR",
    "EXAMINATION_CONTROLLER",
    "ACCOUNTANT",
    "HR_MANAGER",
    "RECEPTIONIST",
    "LIBRARIAN",
    "TRANSPORT_MANAGER",
    "HOSTEL_WARDEN",
    "CLASS_TEACHER",
    "TEACHER",
    "PARENT",
    "STUDENT",
  ];
  for (const key of priority) {
    if (roleKeys.includes(key)) return key;
  }
  return "CUSTOM_ROLE";
}

export function getDashboardPresetDefinition(key: string): DashboardPresetDefinition {
  return presetByKey.get(key as DashboardPresetKey) ?? presetByKey.get("CUSTOM_ROLE")!;
}

export function resolvePermittedDashboardLayout(input: {
  presetKey: string;
  savedWidgets?: readonly {
    widgetKey: string;
    size: WidgetSize;
    order: number;
    visible: boolean;
  }[];
  permissions: ReadonlySet<string>;
  enabledFeatures: ReadonlySet<string>;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  hasSchoolWideAccess: boolean;
}): {
  preset: DashboardPresetDefinition;
  widgets: DashboardPresetWidgetItem[];
} {
  const preset = getDashboardWidgetPresetSafe(input.presetKey);
  const source =
    input.savedWidgets && input.savedWidgets.length > 0
      ? input.savedWidgets
      : preset.widgets;

  const seen = new Set<string>();
  const resolved: DashboardPresetWidgetItem[] = [];
  for (const item of source.slice().sort((a, b) => a.order - b.order)) {
    if (seen.has(item.widgetKey)) continue;
    const def = getDashboardWidgetDefinition(item.widgetKey);
    if (!def) continue;
    const access = isWidgetPermittedForSubject(def, {
      permissions: input.permissions,
      enabledFeatures: input.enabledFeatures,
      branchScopeMode: input.branchScopeMode,
      hasSchoolWideAccess: input.hasSchoolWideAccess,
    });
    if (!access.allowed) continue;
    // Planned widgets appear in default role presets only when explicitly part of the preset
    // (or in the customizer catalog) and render strictly as MetricUnavailableState — never fake data.
    const validSize = def.supportedSizes.includes(item.size) ? item.size : def.defaultSize;
    seen.add(item.widgetKey);
    resolved.push({
      widgetKey: def.key,
      size: validSize,
      order: resolved.length + 1,
      visible: item.visible,
    });
  }

  return { preset, widgets: resolved };
}

function getDashboardWidgetPresetSafe(key: string): DashboardPresetDefinition {
  return presetByKey.get(key as DashboardPresetKey) ?? presetByKey.get("CUSTOM_ROLE")!;
}

export function getPermittedAvailableWidgets(ctx: {
  permissions: ReadonlySet<string>;
  enabledFeatures: ReadonlySet<string>;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  hasSchoolWideAccess: boolean;
}) {
  return dashboardWidgetRegistry.filter(
    (widget) => isWidgetPermittedForSubject(widget, ctx).allowed,
  );
}
