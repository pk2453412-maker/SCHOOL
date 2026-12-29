import "server-only";
import { hasTeacherRole, teacherDashboardAccess } from "@arclivo/portal-core";
import { isStudentInAssignmentAudience } from "@arclivo/lms/assignments";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import type { VerifiedSchoolActor } from "@arclivo/permissions/server";
import { erpModuleRegistry, evaluateERPModuleAccess } from "@/features/navigation/erp-module-registry";
import {
  resolveSchoolWorkspaceContext,
  type ResolvedSchoolWorkspaceReady,
} from "@/server/workspace/workspace.service";

export class SearchServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "SearchServiceError";
  }
}

export type GlobalSearchCategory =
  | "navigation"
  | "settings"
  | "branches"
  | "users"
  | "students"
  | "teachers"
  | "employees"
  | "pages"
  | "notices"
  | "events"
  | "admissions"
  | "classes"
  | "subjects"
  | "timetables"
  | "leave"
  | "examinations"
  | "lms"
  | "communication"
  | "automation"
  | "analytics"
  | "reports"
  | "library"
  | "documents"
  | "support"
  | "fees"
  | "billing";

export interface GlobalSearchResultItem {
  id: string;
  category: GlobalSearchCategory;
  categoryLabel: string;
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
}

export interface GlobalSearchResponse {
  query: string;
  totalCount: number;
  truncated: boolean;
  sensitiveQueryBlocked: boolean;
  groups: Array<{
    category: GlobalSearchCategory;
    label: string;
    items: GlobalSearchResultItem[];
  }>;
  plannedAdapters: Array<{
    key: string;
    label: string;
    phase: string;
  }>;
}

export interface SearchProviderRegistryEntry {
  key: string;
  category?: GlobalSearchCategory;
  label: string;
  status: "AVAILABLE" | "PLANNED";
  requiredPermissions: readonly string[];
  phase?: string;
}

// Explicit allowlisted search provider registry — prevents arbitrary table/field queries
export const globalSearchProviderRegistry: readonly SearchProviderRegistryEntry[] = [
  { key: "navigation", category: "navigation", label: "ERP Navigation & Modules", status: "AVAILABLE", requiredPermissions: [] },
  { key: "settings", category: "settings", label: "School Settings", status: "AVAILABLE", requiredPermissions: ["school.view", "settings.view"] },
  { key: "branches", category: "branches", label: "Authorized Branches", status: "AVAILABLE", requiredPermissions: ["branches.view"] },
  { key: "users", category: "users", label: "School Users", status: "AVAILABLE", requiredPermissions: ["users.view"] },
  { key: "pages", category: "pages", label: "Website Pages", status: "AVAILABLE", requiredPermissions: ["school.website.view"] },
  { key: "notices", category: "notices", label: "Public Notices", status: "AVAILABLE", requiredPermissions: ["school.cms.view"] },
  { key: "events", category: "events", label: "School Events", status: "AVAILABLE", requiredPermissions: ["school.cms.view", "school.calendar.view"] },
  { key: "admissions", category: "admissions", label: "Admission Applications", status: "AVAILABLE", requiredPermissions: ["school.admission_applications.view"] },
  { key: "support", category: "support", label: "Support Tickets", status: "AVAILABLE", requiredPermissions: ["school.support.view_own", "school.support.view_school"] },
  { key: "billing", category: "billing", label: "Subscription Invoices", status: "AVAILABLE", requiredPermissions: ["school.billing.view"] },
  { key: "students", category: "students", label: "Students", status: "AVAILABLE", requiredPermissions: ["students.view"] },
  { key: "teachers", category: "teachers", label: "Teachers", status: "AVAILABLE", requiredPermissions: ["teachers.view"] },
  { key: "employees", category: "employees", label: "Employees", status: "AVAILABLE", requiredPermissions: ["employees.view"] },
  { key: "classes", category: "classes", label: "Academic Classes", status: "AVAILABLE", requiredPermissions: ["classes.view"] },
  { key: "subjects", category: "subjects", label: "Subjects", status: "AVAILABLE", requiredPermissions: ["subjects.view"] },
  { key: "timetables", category: "timetables", label: "Timetables", status: "AVAILABLE", requiredPermissions: ["timetable.view"] },
  { key: "leave", category: "leave", label: "Leave Policies & Requests", status: "AVAILABLE", requiredPermissions: ["leave.view", "leave.apply"] },
  { key: "examinations", category: "examinations", label: "Examinations & Results", status: "AVAILABLE", requiredPermissions: ["examinations.view", "results.view"] },
  { key: "lms", category: "lms", label: "LMS Courses, Homework & Quizzes", status: "AVAILABLE", requiredPermissions: ["school.lms.view", "homework.view"] },
  { key: "communication", category: "communication", label: "Announcements & Message Templates", status: "AVAILABLE", requiredPermissions: ["school.communication.view", "communication.view"] },
  { key: "automation", category: "automation", label: "Automation Workflows & Templates", status: "AVAILABLE", requiredPermissions: ["school.automation.view", "automation.view"] },
  { key: "analytics", category: "analytics", label: "Custom BI Dashboards", status: "AVAILABLE", requiredPermissions: ["school.dashboards.view"] },
  { key: "reports", category: "reports", label: "Saved Reports & Exports", status: "AVAILABLE", requiredPermissions: ["school.reports.view"] },
] as const;

const searchRateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkGlobalSearchRateLimit(
  userId: string,
  schoolId: string,
  nowMs = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  const key = `${schoolId}:${userId}`;
  if (searchRateBuckets.size > 5000) {
    for (const [k, v] of searchRateBuckets.entries()) {
      if (v.resetAt <= nowMs) searchRateBuckets.delete(k);
    }
  }
  const existing = searchRateBuckets.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    searchRateBuckets.set(key, { count: 1, resetAt: nowMs + 60_000 });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (existing.count >= 45) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

const SENSITIVE_QUERY_PATTERN = /\b(password|passcode|otp|secret|token|jwt|api[_-]?key|aadhaar|passport|ssn|private[_-]?key)\b/i;

const CATEGORY_LABELS: Record<GlobalSearchCategory, string> = {
  navigation: "Navigation & Modules",
  settings: "School Settings",
  branches: "Branches",
  users: "School Users",
  pages: "Website Pages",
  notices: "Notices",
  events: "Events",
  admissions: "Admission Applications",
  students: "Students",
  teachers: "Teachers",
  employees: "Employees",
  classes: "Academic Classes",
  subjects: "School Subjects",
  timetables: "Timetables",
  leave: "Leave & Policies",
  examinations: "Examinations",
  lms: "Learning & LMS",
  communication: "Communication & Announcements",
  automation: "Workflow Automation",
  analytics: "Custom BI Dashboards",
  reports: "Saved Reports & Exports",
  library: "Library Catalog",
  documents: "Student Documents",
  support: "Support Tickets",
  fees: "Fees & Receipts",
  billing: "Subscription Invoices",
};

export async function executeGlobalErpSearch(options: {
  query: string;
  guardianStudentId?: string;
  category?: string | null;
  limitPerGroup?: number;
  portalScope?: "TEACHER";
  platform?: "web" | "mobile";
  actor?: VerifiedSchoolActor;
  workspace?: ResolvedSchoolWorkspaceReady;
  bypassRateLimit?: boolean;
}): Promise<GlobalSearchResponse> {
  const workspace =
    options.workspace ?? (await resolveSchoolWorkspaceContext({ actor: options.actor }));
  if (workspace.status !== "READY") {
    throw new SearchServiceError(workspace.message, 403, workspace.status);
  }

  const perms = new Set(workspace.context.permissions);
  const allPerms = new Set([
    ...workspace.context.permissions,
    ...workspace.context.scopedPermissions,
  ]);
  const isTeacherRoleHolder = hasTeacherRole(workspace.context.roleKeys);
  if (options.portalScope === "TEACHER" && !isTeacherRoleHolder) {
    throw new SearchServiceError("Teacher access required.", 403, "FORBIDDEN");
  }
  if (
    !perms.has("school.search.use") &&
    !perms.has("school.dashboard.view") &&
    !perms.has("school.view") &&
    !(isTeacherRoleHolder && (allPerms.has("school.search.use") || allPerms.has("school.dashboard.view") || allPerms.has("attendance.view") || allPerms.has("attendance.mark") || allPerms.has("homework.view") || allPerms.has("marks.view") || allPerms.has("school.exams.view")))
  ) {
    throw new SearchServiceError("You are not authorized to use global search.", 403, "FORBIDDEN");
  }

  if (!options.bypassRateLimit) {
    const rate = checkGlobalSearchRateLimit(workspace.context.userId, workspace.context.schoolId);
    if (!rate.allowed) {
      throw new SearchServiceError(
        `Search rate limit exceeded. Please wait ${rate.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED",
      );
    }
  }

  const trimmed = options.query.trim().slice(0, 80);
  const perGroupLimit = Math.min(8, Math.max(1, options.limitPerGroup ?? 5));
  const categoryFilter = options.category && options.category in CATEGORY_LABELS
    ? (options.category as GlobalSearchCategory)
    : null;

  const plannedAdapters = globalSearchProviderRegistry
    .filter((entry) => entry.status === "PLANNED")
    .map((entry) => ({
      key: entry.key,
      label: entry.label,
      phase: entry.phase ?? "Future",
    }));

  if (trimmed.length === 0 || (options.guardianStudentId && trimmed.length < 2)) {
    return {
      query: trimmed,
      totalCount: 0,
      truncated: false,
      sensitiveQueryBlocked: false,
      groups: [],
      plannedAdapters,
    };
  }

  if (SENSITIVE_QUERY_PATTERN.test(trimmed)) {
    return {
      query: trimmed,
      totalCount: 0,
      truncated: false,
      sensitiveQueryBlocked: true,
      groups: [],
      plannedAdapters,
    };
  }

  const needle = trimmed.toLowerCase();
  const enabledFeatures = new Set(workspace.context.enabledFeatures);
  const resultsByCategory = new Map<GlobalSearchCategory, GlobalSearchResultItem[]>();

  const pushResult = (item: GlobalSearchResultItem) => {
    if (categoryFilter && item.category !== categoryFilter) return;
    const list = resultsByCategory.get(item.category) ?? [];
    if (list.length >= perGroupLimit) return;
    list.push(item);
    resultsByCategory.set(item.category, list);
  };

  // 1. Navigation + Settings (permission & feature gated, never hits DB)
  for (const mod of erpModuleRegistry) {
    const evaluated = evaluateERPModuleAccess(mod, {
      schoolStatus: workspace.context.schoolStatus,
      permissions: perms,
      enabledFeatures,
      roleKeys: new Set(workspace.context.roleKeys.map((role) => role.toUpperCase())),
    });
    if (!evaluated.accessible) continue;
    const haystack = `${mod.label} ${mod.description} ${mod.groupLabel} ${(mod.keywords ?? []).join(" ")}`.toLowerCase();
    if (!haystack.includes(needle)) continue;
    const cat: GlobalSearchCategory = mod.group === "settings" ? "settings" : "navigation";
    pushResult({
      id: `mod:${mod.key}`,
      category: cat,
      categoryLabel: CATEGORY_LABELS[cat],
      title: mod.label,
      subtitle: mod.description,
      href: mod.route,
      badge: mod.groupLabel,
    });
  }

  // 2. Authorized Branches (already resolved safely in workspace)
  if ((perms.has("branches.view") || perms.has("school.view")) && (!categoryFilter || categoryFilter === "branches")) {
    for (const branch of workspace.authorizedBranches) {
      const hay = `${branch.name} ${branch.code} ${branch.city ?? ""}`.toLowerCase();
      if (hay.includes(needle)) {
        pushResult({
          id: `branch:${branch.id}`,
          category: "branches",
          categoryLabel: CATEGORY_LABELS.branches,
          title: branch.name,
          subtitle: `${branch.code}${branch.city ? ` · ${branch.city}` : ""}`,
          href: "/portal/settings/branches",
          badge: branch.isPrimary ? "Primary" : "Branch",
        });
      }
    }
  }

  // Require >= 2 chars before running indexed PostgreSQL queries
  if (trimmed.length >= 2) {
    const likePattern = `%${trimmed}%`;
    const schoolId = workspace.context.schoolId;
    const singleBranchId =
      workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : null;
    const authorizedBranchIds = workspace.context.authorizedBranchIds;
    const isSelfStudentActor =
      !options.guardianStudentId &&
      workspace.context.roleKeys.includes("STUDENT") &&
      !perms.has("students.create") &&
      !perms.has("students.update") &&
      !perms.has("employees.view") &&
      !perms.has("users.view") &&
      !perms.has("attendance.mark") &&
      !perms.has("school.lms.courses.create") &&
      !perms.has("school.exams.create");
    const isLinkedGuardianActor =
      options.portalScope !== "TEACHER" &&
      (Boolean(options.guardianStudentId) ||
        (!isSelfStudentActor &&
          workspace.context.roleKeys.includes("PARENT") &&
          !perms.has("students.create") &&
          !perms.has("students.update") &&
          !perms.has("employees.view") &&
          !perms.has("users.view") &&
          !perms.has("attendance.mark") &&
          !perms.has("school.lms.courses.create") &&
          !perms.has("school.exams.create")));
    const isTeacherScopedActor =
      options.portalScope === "TEACHER" ||
      (!isSelfStudentActor &&
        !isLinkedGuardianActor &&
        isTeacherRoleHolder &&
        !allPerms.has("students.create") &&
        !allPerms.has("students.update") &&
        !allPerms.has("users.view") &&
        !allPerms.has("school.update"));

    await withTenantTransaction(
      getPrismaClient(),
      {
        schoolId,
        branchId: singleBranchId ?? undefined,
        actorId: workspace.context.userId,
        actorMembershipId: workspace.context.membershipId,
      },
      async (tx) => {
        if (isSelfStudentActor) {
          resultsByCategory.clear();
          const studentLink = await tx.studentAccountLink.findFirst({
            where: {
              schoolId,
              userId: workspace.context.userId,
              membershipId: workspace.context.membershipId,
              status: "ACTIVE",
            },
            select: { studentId: true },
          });
          if (studentLink) {
            const rawEnroll = await tx.studentEnrollment.findFirst({
              where: {
                schoolId,
                studentId: studentLink.studentId,
                status: "ACTIVE",
                ...(workspace.context.academicSessionId
                  ? { academicSessionId: workspace.context.academicSessionId }
                  : {}),
              },
              select: {
                branchId: true,
                academicSessionId: true,
                className: true,
                sectionName: true,
              },
              orderBy: { createdAt: "desc" },
            });
            const resolvedClass = rawEnroll
              ? await tx.academicClass.findFirst({
                  where: {
                    schoolId,
                    branchId: rawEnroll.branchId,
                    academicSessionId: rawEnroll.academicSessionId,
                    name: rawEnroll.className,
                  },
                  select: { id: true },
                })
              : null;
            const enroll =
              rawEnroll && resolvedClass
                ? {
                    branchId: rawEnroll.branchId,
                    academicSessionId: rawEnroll.academicSessionId,
                    academicClassId: resolvedClass.id,
                  }
                : null;
            const studentTasks: Array<Promise<void>> = [];

            if (enroll) {
              // Enrolled Subjects
              if (!categoryFilter || categoryFilter === "subjects") {
                studentTasks.push(
                  tx.subject
                    .findMany({
                      where: {
                        schoolId,
                        OR: [
                          { name: { contains: trimmed, mode: "insensitive" } },
                          { code: { contains: trimmed, mode: "insensitive" } },
                        ],
                        studentEnrollments: {
                          some: {
                            schoolId,
                            studentId: studentLink.studentId,
                          },
                        },
                      },
                      take: perGroupLimit,
                      select: { id: true, name: true, code: true },
                    })
                    .then(async (direct) => {
                      const list =
                        direct.length > 0
                          ? direct
                          : await tx.subject.findMany({
                              where: {
                                schoolId,
                                OR: [
                                  { name: { contains: trimmed, mode: "insensitive" } },
                                  { code: { contains: trimmed, mode: "insensitive" } },
                                ],
                                curriculumSubjects: {
                                  some: {
                                    schoolId,
                                    curriculum: {
                                      schoolId,
                                      academicClassId: enroll.academicClassId,
                                    },
                                  },
                                },
                              },
                              take: perGroupLimit,
                              select: { id: true, name: true, code: true },
                            });
                      for (const s of list) {
                        pushResult({
                          id: `subject:${s.id}`,
                          category: "subjects",
                          categoryLabel: "Subjects",
                          title: s.name,
                          subtitle: s.code,
                          href: `/(student)/subjects/${s.id}`,
                          badge: "Subject",
                        });
                      }
                    })
                    .catch(() => undefined),
                );
              }

              // Published Lessons in Student's Class
              if (!categoryFilter || categoryFilter === "lms") {
                studentTasks.push(
                  tx.digitalLesson
                    .findMany({
                      where: {
                        schoolId,
                        status: "PUBLISHED",
                        course: {
                          status: "PUBLISHED",
                          academicClassId: enroll.academicClassId,
                        },
                        OR: [
                          { title: { contains: trimmed, mode: "insensitive" } },
                          { summary: { contains: trimmed, mode: "insensitive" } },
                        ],
                      },
                      take: perGroupLimit,
                      select: {
                        id: true,
                        title: true,
                        course: { select: { title: true } },
                      },
                    })
                    .then((lessons) => {
                      for (const l of lessons) {
                        pushResult({
                          id: `lesson:${l.id}`,
                          category: "lms",
                          categoryLabel: "Lessons",
                          title: l.title,
                          subtitle: l.course.title,
                          href: `/(student)/lessons/${l.id}`,
                          badge: "Lesson",
                        });
                      }
                    })
                    .catch(() => undefined),
                );

                // Published Study Materials in Student's Class
                studentTasks.push(
                  tx.learningMaterial
                    .findMany({
                      where: {
                        schoolId,
                        status: "PUBLISHED",
                        OR: [
                          { classroom: { academicClassId: enroll.academicClassId } },
                          { classroomId: null, branchId: enroll.branchId },
                        ],
                        title: { contains: trimmed, mode: "insensitive" },
                      },
                      take: perGroupLimit,
                      select: {
                        id: true,
                        title: true,
                        materialKind: true,
                        subject: { select: { name: true } },
                      },
                    })
                    .then((mats) => {
                      for (const m of mats) {
                        pushResult({
                          id: `material:${m.id}`,
                          category: "lms",
                          categoryLabel: "Study Materials",
                          title: m.title,
                          subtitle: `${m.subject?.name ?? "Material"} · ${m.materialKind}`,
                          href: "/(student)/materials",
                          badge: m.materialKind,
                        });
                      }
                    })
                    .catch(() => undefined),
                );

                // Published Homework for Student's Class
                studentTasks.push(
                  tx.assignment
                    .findMany({
                      where: {
                        schoolId,
                        status: "PUBLISHED",
                        academicClassId: enroll.academicClassId,
                        title: { contains: trimmed, mode: "insensitive" },
                      },
                      take: perGroupLimit,
                      select: {
                        id: true,
                        title: true,
                        dueAt: true,
                        subject: { select: { name: true } },
                      },
                    })
                    .then((hws) => {
                      for (const h of hws) {
                        pushResult({
                          id: `homework:${h.id}`,
                          category: "lms",
                          categoryLabel: "Homework",
                          title: h.title,
                          subtitle: `${h.subject?.name ?? "Task"}${h.dueAt ? ` · Due ${h.dueAt.toISOString().slice(0, 10)}` : ""}`,
                          href: `/(student)/homework/${h.id}`,
                          badge: "Homework",
                        });
                      }
                    })
                    .catch(() => undefined),
                );
              }
            }

            // Published Notices for Student's Branch
            if (!categoryFilter || categoryFilter === "notices") {
              studentTasks.push(
                  tx.schoolNotice
                  .findMany({
                    where: {
                      schoolId,
                      status: "APPROVED",
                      isVisible: true,
                      archivedAt: null,
                      ...(enroll
                        ? { OR: [{ branchId: null }, { branchId: enroll.branchId }] }
                        : {}),
                      OR: [
                        { title: { contains: trimmed, mode: "insensitive" } },
                        { summary: { contains: trimmed, mode: "insensitive" } },
                      ],
                    },
                    take: perGroupLimit,
                    select: { id: true, title: true, summary: true, category: true },
                  })
                  .then((notices) => {
                    for (const n of notices) {
                      pushResult({
                        id: `notice:${n.id}`,
                        category: "notices",
                        categoryLabel: "Notices",
                        title: n.title,
                        subtitle: n.summary,
                        href: "/(student)/notices",
                        badge: n.category,
                      });
                    }
                  })
                  .catch(() => undefined),
              );
            }

            // Library Books Catalog (school/branch scoped)
            if (!categoryFilter || categoryFilter === "library") {
              studentTasks.push(
                tx.libraryBookTitle
                  .findMany({
                    where: {
                      schoolId,
                      OR: [
                        { title: { contains: trimmed, mode: "insensitive" } },
                        { subtitle: { contains: trimmed, mode: "insensitive" } },
                      ],
                    },
                    take: perGroupLimit,
                    select: {
                      id: true,
                      title: true,
                      subtitle: true,
                      recommendedGrade: true,
                    },
                  })
                  .then((books) => {
                    for (const b of books) {
                      pushResult({
                        id: `book:${b.id}`,
                        category: "library",
                        categoryLabel: "Library Books",
                        title: b.title,
                        subtitle: b.subtitle ?? b.recommendedGrade ?? "Library Catalog",
                        href: "/(student)/campus",
                        badge: "Library",
                      });
                    }
                  })
                  .catch(() => undefined),
              );
            }

            // Own Student Documents only
            if (!categoryFilter || categoryFilter === "documents") {
              studentTasks.push(
                tx.studentDocument
                  .findMany({
                    where: {
                      schoolId,
                      studentId: studentLink.studentId,
                      title: { contains: trimmed, mode: "insensitive" },
                    },
                    take: perGroupLimit,
                    select: { id: true, title: true, category: true, fileAssetId: true },
                  })
                  .then((docs) => {
                    for (const d of docs) {
                      pushResult({
                        id: `doc:${d.id}`,
                        category: "documents",
                        categoryLabel: "Documents",
                        title: d.title,
                        subtitle: d.category,
                        href: "/(student)/documents",
                        badge: d.category,
                      });
                    }
                  })
                  .catch(() => undefined),
              );
            }

            await Promise.all(studentTasks);
          }
          perms.clear();
          return;
        }

        if (isLinkedGuardianActor) {
          resultsByCategory.clear();
          const guardianLink = await tx.guardianAccountLink.findFirst({
            where: {
              schoolId,
              userId: workspace.context.userId,
              membershipId: workspace.context.membershipId,
              status: "ACTIVE",
            },
            select: { guardianId: true },
          });
          if (guardianLink) {
            const rels = await tx.studentGuardianRelationship.findMany({
              where: {
                schoolId,
                guardianId: guardianLink.guardianId,
                ...(options.guardianStudentId ? { studentId: options.guardianStudentId } : {}),
                student: { archivedAt: null },
                status: "ACTIVE",
                verifiedAt: { not: null },
                revokedAt: null,
              },
              select: {
                studentId: true,
                canAccessAcademics: true,
                canAccessFees: true,
                canAccessDocuments: true,
                canReceiveNotifications: true,
              },
            });
            const academicStudentIds = rels
              .filter((r) => r.canAccessAcademics)
              .map((r) => r.studentId);
            const feeStudentIds = rels.filter((r) => r.canAccessFees).map((r) => r.studentId);
            const docStudentIds = rels.filter((r) => r.canAccessDocuments).map((r) => r.studentId);
            const noticeIds = rels.filter((r) => r.canReceiveNotifications).map((r) => r.studentId);
            const branches = noticeIds.length
              ? await tx.studentEnrollment.findMany({
                  where: { schoolId, studentId: { in: noticeIds }, status: "ACTIVE" },
                  select: { branchId: true },
                })
              : [];
            const branchScope = {
              OR: [{ branchId: null }, { branchId: { in: branches.map((row) => row.branchId) } }],
            };
            const now = new Date();

            const guardianTasks: Array<Promise<void>> = [];

            if (academicStudentIds.length > 0 && (!categoryFilter || categoryFilter === "lms")) {
              const childEnrollments = await tx.studentEnrollment.findMany({
                where: {
                  schoolId,
                  studentId: { in: academicStudentIds },
                  status: "ACTIVE",
                  ...(workspace.context.academicSessionId
                    ? { academicSessionId: workspace.context.academicSessionId }
                    : {}),
                },
                select: {
                  studentId: true,
                  className: true,
                  sectionName: true,
                  branchId: true,
                  academicSessionId: true,
                },
              });
              const classes = childEnrollments.length
                ? await tx.academicClass.findMany({
                    where: {
                      schoolId,
                      OR: childEnrollments.map((e) => ({
                        branchId: e.branchId,
                        academicSessionId: e.academicSessionId,
                        name: e.className,
                      })),
                    },
                    select: {
                      id: true,
                      branchId: true,
                      academicSessionId: true,
                      name: true,
                      sections: { select: { id: true, name: true } },
                    },
                  })
                : [];
              const scopes = childEnrollments.flatMap((e) => {
                const c = classes.find(
                  (c) =>
                    c.branchId === e.branchId &&
                    c.academicSessionId === e.academicSessionId &&
                    c.name === e.className,
                );
                if (!c) return [];
                const section = c.sections.find((section) => section.name === e.sectionName);
                return [
                  { studentId: e.studentId, academicClassId: c.id, sectionId: section?.id ?? null },
                ];
              });
              if (scopes.length) {
                guardianTasks.push(
                  tx.assignment
                    .findMany({
                      where: {
                        schoolId,
                        status: "PUBLISHED",
                        OR: scopes.map((scope) => ({
                          academicClassId: scope.academicClassId,
                          classroom: {
                            isActive: true,
                            OR: [{ classSectionId: null }, { classSectionId: scope.sectionId }],
                          },
                        })),
                        AND: [{ OR: [{ availableFrom: null }, { availableFrom: { lte: now } }] }],
                        title: { contains: trimmed, mode: "insensitive" },
                      },
                      take: perGroupLimit,
                      select: {
                        id: true,
                        title: true,
                        dueAt: true,
                        academicClassId: true,
                        classroomId: true,
                        classroom: { select: { classSectionId: true } },
                        audiences: {
                          select: { audienceType: true, targetId: true, studentIdsJson: true },
                        },
                        subject: { select: { name: true } },
                      },
                    })
                    .then((hws) => {
                      for (const h of hws) {
                        if (
                          !scopes.some(
                            (scope) =>
                              scope.academicClassId === h.academicClassId &&
                              (!h.classroom?.classSectionId ||
                                h.classroom.classSectionId === scope.sectionId) &&
                              isStudentInAssignmentAudience({ ...h, studentId: scope.studentId }),
                          )
                        )
                          continue;
                        pushResult({
                          id: `parent-hw:${h.id}`,
                          category: "lms",
                          categoryLabel: "Homework",
                          title: h.title,
                          subtitle: `${h.subject?.name ?? "Homework"} · Due ${h.dueAt.toISOString().slice(0, 10)}`,
                          href: `/(parent)/homework/${h.id}`,
                          badge: "Homework",
                        });
                      }
                    })
                    .catch(() => undefined),
                );
              }
            }

            if (feeStudentIds.length > 0 && (!categoryFilter || categoryFilter === "fees")) {
              guardianTasks.push(
                tx.studentFeeInvoice
                  .findMany({
                    where: {
                      schoolId,
                      studentId: { in: feeStudentIds },
                      status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE"] },
                      OR: [
                        { invoiceNumber: { contains: trimmed, mode: "insensitive" } },
                        { billingPeriodKey: { contains: trimmed, mode: "insensitive" } },
                      ],
                    },
                    take: perGroupLimit,
                    select: {
                      id: true,
                      invoiceNumber: true,
                      billingPeriodKey: true,
                      status: true,
                    },
                  })
                  .then((invs) => {
                    for (const inv of invs) {
                      pushResult({
                        id: `parent-inv:${inv.id}`,
                        category: "fees",
                        categoryLabel: "Fees",
                        title: inv.billingPeriodKey || inv.invoiceNumber,
                        subtitle: `${inv.invoiceNumber} · ${inv.status}`,
                        href: "/(parent)/fees",
                        badge: inv.status,
                      });
                    }
                  })
                  .catch(() => undefined),
              );
            }

            if (noticeIds.length && (!categoryFilter || categoryFilter === "notices")) {
              guardianTasks.push(
                tx.schoolNotice
                  .findMany({
                    where: {
                      schoolId,
                      status: "APPROVED",
                      isVisible: true,
                      AND: [
                        branchScope,
                        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
                        { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
                      ],
                      archivedAt: null,
                      OR: [
                        { title: { contains: trimmed, mode: "insensitive" } },
                        { summary: { contains: trimmed, mode: "insensitive" } },
                      ],
                    },
                    take: perGroupLimit,
                    select: { id: true, title: true, summary: true, category: true },
                  })
                  .then((notices) => {
                    for (const n of notices) {
                      pushResult({
                        id: `parent-notice:${n.id}`,
                        category: "notices",
                        categoryLabel: "Notices",
                        title: n.title,
                        subtitle: n.summary,
                        href: "/(parent)/messages",
                        badge: n.category,
                      });
                    }
                  })
                  .catch(() => undefined),
              );
            }
            if (noticeIds.length && (!categoryFilter || categoryFilter === "events")) {
              guardianTasks.push(
                tx.schoolEvent
                  .findMany({
                    where: {
                      schoolId,
                      status: "APPROVED",
                      AND: [branchScope],
                      archivedAt: null,
                      OR: [
                        { title: { contains: trimmed, mode: "insensitive" } },
                        { summary: { contains: trimmed, mode: "insensitive" } },
                      ],
                    },
                    take: perGroupLimit,
                    select: { id: true, title: true, category: true, startAt: true },
                  })
                  .then((events) => {
                    for (const ev of events) {
                      pushResult({
                        id: `parent-event:${ev.id}`,
                        category: "events",
                        categoryLabel: "Events",
                        title: ev.title,
                        subtitle: `${ev.category} · ${ev.startAt.toISOString().slice(0, 10)}`,
                        href: "/(parent)/calendar",
                        badge: "Event",
                      });
                    }
                  })
                  .catch(() => undefined),
              );
            }

            if (docStudentIds.length > 0 && (!categoryFilter || categoryFilter === "documents")) {
              guardianTasks.push(
                tx.studentDocument
                  .findMany({
                    where: {
                      schoolId,
                      studentId: { in: docStudentIds },
                      verificationStatus: "VERIFIED",
                      isArchived: false,
                      fileAsset: { visibility: "PRIVATE", lifecycleStatus: "ACTIVE" },
                      OR: [
                        { category: { in: ["TRANSFER_CERTIFICATE", "CERTIFICATE"] } },
                        { category: "REPORT_CARD", studentId: { in: academicStudentIds } },
                      ],
                      title: { contains: trimmed, mode: "insensitive" },
                    },
                    take: perGroupLimit,
                    select: { id: true, title: true, category: true },
                  })
                  .then((docs) => {
                    for (const d of docs) {
                      pushResult({
                        id: `parent-doc:${d.id}`,
                        category: "documents",
                        categoryLabel: "Documents",
                        title: d.title,
                        subtitle: d.category,
                        href: "/(parent)/documents",
                        badge: d.category,
                      });
                    }
                  })
                  .catch(() => undefined),
              );
            }

            await Promise.all(guardianTasks);
          }
          perms.clear();
          return;
        }

        if (isTeacherScopedActor) {
          resultsByCategory.clear();
          const teacherAccess = teacherDashboardAccess([...allPerms], workspace.context.enabledFeatures);
          const sessionId = workspace.context.academicSessionId ?? null;
          const teacherBranchIds = singleBranchId
            ? [singleBranchId]
            : workspace.context.hasSchoolWideAccess
              ? null
              : authorizedBranchIds;
          const branchWhere = teacherBranchIds ? { branchId: { in: teacherBranchIds } } : {};
          const sessionWhere = sessionId ? { academicSessionId: sessionId } : {};

          const [empLink, schoolRow] = await Promise.all([
            tx.employeeAccountLink.findFirst({
              where: {
                schoolId,
                userId: workspace.context.userId,
                membershipId: workspace.context.membershipId,
                status: "ACTIVE",
                employee: { status: "ACTIVE" },
              },
              select: { employeeId: true },
            }),
            tx.school.findFirstOrThrow({
              where: { id: schoolId },
              select: { defaultTimezone: true },
            }),
          ]);

          if (!empLink) {
            perms.clear();
            return;
          }

          const tz = workspace.context.timezone || schoolRow.defaultTimezone || "UTC";
          const localDateIso = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
          const todayDt = new Date(`${localDateIso}T00:00:00.000Z`);

          const [teachingAssignments, classTeacherAssigns, directSections] = await Promise.all([
            tx.teacherAcademicAssignment.findMany({
              where: {
                schoolId,
                employeeId: empLink.employeeId,
                status: "ACTIVE",
                effectiveFrom: { lte: todayDt },
                ...branchWhere,
                ...sessionWhere,
                AND: [
                  { OR: [{ effectiveTo: null }, { effectiveTo: { gte: todayDt } }] },
                  { academicClass: { status: "ACTIVE", archivedAt: null } },
                  { OR: [{ sectionId: null }, { section: { status: "ACTIVE" } }] },
                ],
              },
              include: {
                academicClass: { select: { id: true, name: true, code: true } },
                section: { select: { id: true, name: true, code: true } },
                subject: { select: { id: true, name: true, code: true } },
              },
              take: 80,
            }),
            tx.classTeacherAssignment.findMany({
              where: {
                schoolId,
                employeeId: empLink.employeeId,
                isActive: true,
                effectiveFrom: { lte: todayDt },
                OR: [{ effectiveTo: null }, { effectiveTo: { gte: todayDt } }],
                section: { status: "ACTIVE", academicClass: { status: "ACTIVE", archivedAt: null } },
                ...branchWhere,
                ...sessionWhere,
              },
              include: {
                section: { include: { academicClass: { select: { id: true, name: true, code: true } } } },
              },
              take: 30,
            }),
            tx.classSection.findMany({
              where: {
                schoolId,
                status: "ACTIVE",
                academicClass: { status: "ACTIVE", archivedAt: null },
                ...branchWhere,
                ...sessionWhere,
                OR: [
                  { classTeacherEmployeeId: empLink.employeeId },
                  { assistantClassTeacherEmployeeId: empLink.employeeId },
                ],
              },
              include: { academicClass: { select: { id: true, name: true, code: true } } },
              take: 30,
            }),
          ]);

          const isClassTeacher = classTeacherAssigns.length > 0 || directSections.length > 0;
          const isMobileTarget = options.platform === "mobile";
          const routeFor = (webHref: string, mobileHref: string) =>
            isMobileTarget ? mobileHref : webHref;

          if (!categoryFilter || categoryFilter === "navigation") {
            const teacherNavItems: Array<{
              key: string;
              title: string;
              subtitle: string;
              href: string;
              visible: boolean;
            }> = [
              { key: "dashboard", title: "Teacher Dashboard", subtitle: "Overview, timetable & tasks", href: routeFor("/portal/teacher", "/(teacher)"), visible: true },
              { key: "classes", title: "My Classes", subtitle: "Assigned classes & sections", href: routeFor("/portal/teacher/classes", "/(teacher)/classes"), visible: true },
              { key: "schedule", title: "My Timetable", subtitle: "Daily & weekly teaching schedule", href: routeFor("/portal/teacher/schedule", "/(teacher)/schedule"), visible: true },
              { key: "attendance", title: "Student Attendance", subtitle: "Mark daily register & drafts", href: routeFor("/portal/teacher/attendance", "/(teacher)/attendance"), visible: teacherAccess.attendance },
              { key: "students", title: "My Students", subtitle: "Students in assigned sections", href: routeFor("/portal/teacher/students", "/(teacher)/students"), visible: true },
              { key: "tasks", title: "My Tasks", subtitle: "Drafts, reviews & pending items", href: routeFor("/portal/teacher/tasks", "/(teacher)/tasks"), visible: true },
              { key: "homework", title: "Homework & Review", subtitle: "Assign homework & review submissions", href: routeFor("/portal/teacher/homework", "/(teacher)/homework"), visible: teacherAccess.homework || teacherAccess.reviews },
              { key: "lessons", title: "Lesson Plans", subtitle: "Weekly teaching plans", href: routeFor("/portal/teacher/lesson-plans", "/(teacher)/lesson-plans"), visible: teacherAccess.lessons },
              { key: "examinations", title: "Examinations", subtitle: "Upcoming exams & schedules", href: routeFor("/portal/teacher/examinations", "/(teacher)/classes"), visible: teacherAccess.exams },
              { key: "marks", title: "Marks Entry", subtitle: "Enter and submit assessment marks", href: routeFor("/portal/teacher/marks", "/(teacher)/marks"), visible: teacherAccess.marks },
              { key: "class-teacher", title: "Class Teacher Workspace", subtitle: "Homeroom roster, leaves & remarks", href: routeFor("/portal/teacher/class-teacher", "/(teacher)/class-teacher"), visible: isClassTeacher },
              { key: "announcements", title: "Announcements", subtitle: "School & class announcements", href: routeFor("/portal/teacher/announcements", "/(teacher)/more"), visible: true },
              { key: "meetings", title: "Parent Meetings", subtitle: "PTM requests & bookings", href: routeFor("/portal/teacher/meetings", "/(teacher)/meetings"), visible: teacherAccess.meetings },
            ];
            for (const nav of teacherNavItems) {
              if (!nav.visible) continue;
              const hay = `${nav.title} ${nav.subtitle}`.toLowerCase();
              if (hay.includes(needle)) {
                pushResult({
                  id: `t-nav:${nav.key}`,
                  category: "navigation",
                  categoryLabel: CATEGORY_LABELS.navigation,
                  title: nav.title,
                  subtitle: nav.subtitle,
                  href: nav.href,
                  badge: "Workspace",
                });
              }
            }
          }

          if (!categoryFilter || categoryFilter === "classes") {
            const seenClasses = new Set<string>();
            for (const a of teachingAssignments) {
              const label = `${a.subject.name} · ${a.academicClass.name}${a.section ? ` ${a.section.name}` : ""}`;
              if (!label.toLowerCase().includes(needle)) continue;
              const dedupe = `${a.academicClassId}:${a.sectionId ?? "all"}:${a.subjectId}`;
              if (seenClasses.has(dedupe)) continue;
              seenClasses.add(dedupe);
              pushResult({
                id: `t-class:${a.id}`,
                category: "classes",
                categoryLabel: CATEGORY_LABELS.classes,
                title: label,
                subtitle: "Assigned subject class",
                href: routeFor(
                  `/portal/teacher/classes/${encodeURIComponent(a.academicClassId)}${a.sectionId ? `?sectionId=${encodeURIComponent(a.sectionId)}` : ""}`,
                  `/(teacher)/classes/${encodeURIComponent(a.academicClassId)}${a.sectionId ? `?sectionId=${encodeURIComponent(a.sectionId)}` : ""}`,
                ),
                badge: "Class",
              });
            }
            for (const ds of directSections) {
              const label = `${ds.academicClass.name} ${ds.name}`;
              if (!label.toLowerCase().includes(needle)) continue;
              pushResult({
                id: `t-homeroom:${ds.id}`,
                category: "classes",
                categoryLabel: CATEGORY_LABELS.classes,
                title: label,
                subtitle: "Homeroom / Class Teacher",
                href: routeFor("/portal/teacher/class-teacher", "/(teacher)/class-teacher"),
                badge: "Homeroom",
              });
            }
          }

          const classScopes = [
            ...teachingAssignments.map((a) => ({
              academicClassId: a.academicClassId,
              classNames: [a.academicClass.name, a.academicClass.code],
              sectionId: a.sectionId,
              sectionName: a.section?.name ?? null,
              branchId: a.branchId,
              academicSessionId: a.academicSessionId,
            })),
            ...classTeacherAssigns.map((c) => ({
              academicClassId: c.section.academicClassId,
              classNames: [c.section.academicClass.name, c.section.academicClass.code],
              sectionId: c.sectionId,
              sectionName: c.section.name,
              branchId: c.branchId,
              academicSessionId: c.academicSessionId,
            })),
            ...directSections.map((ds) => ({
              academicClassId: ds.academicClassId,
              classNames: [ds.academicClass.name, ds.academicClass.code],
              sectionId: ds.id,
              sectionName: ds.name,
              branchId: ds.branchId,
              academicSessionId: ds.academicSessionId,
            })),
          ];

          const teacherTasks: Array<Promise<void>> = [];

          if (classScopes.length > 0 && (!categoryFilter || categoryFilter === "students")) {
            teacherTasks.push(
              tx.student
                .findMany({
                  where: {
                    schoolId,
                    archivedAt: null,
                    status: "ACTIVE",
                    OR: [
                      { preferredDisplayName: { contains: trimmed, mode: "insensitive" } },
                      { admissionNumber: { contains: trimmed, mode: "insensitive" } },
                    ],
                    enrollments: {
                      some: {
                        status: "ACTIVE",
                        OR: classScopes.map((cs) => ({
                          branchId: cs.branchId,
                          academicSessionId: cs.academicSessionId,
                          className: { in: cs.classNames },
                          ...(cs.sectionName ? { sectionName: cs.sectionName } : {}),
                        })),
                      },
                    },
                  },
                  take: perGroupLimit,
                  select: {
                    id: true,
                    preferredDisplayName: true,
                    admissionNumber: true,
                    enrollments: {
                      where: { status: "ACTIVE", ...sessionWhere, ...branchWhere },
                      take: 1,
                      select: { className: true, sectionName: true },
                    },
                  },
                })
                .then((rows) => {
                  for (const st of rows) {
                    const en = st.enrollments[0];
                    pushResult({
                      id: `t-stu:${st.id}`,
                      category: "students",
                      categoryLabel: CATEGORY_LABELS.students,
                      title: st.preferredDisplayName,
                      subtitle: [en?.className, en?.sectionName, st.admissionNumber]
                        .filter(Boolean)
                        .join(" · "),
                      href: routeFor(
                        `/portal/teacher/students/${st.id}`,
                        `/(teacher)/students/${st.id}`,
                      ),
                      badge: "Student",
                    });
                  }
                })
                .catch(() => undefined),
            );
          }

          if (
            (teacherAccess.homework || teacherAccess.reviews) &&
            teachingAssignments.length > 0 &&
            (!categoryFilter || categoryFilter === "lms")
          ) {
            teacherTasks.push(
              tx.assignment
                .findMany({
                  where: {
                    schoolId,
                    status: { in: ["PUBLISHED", "CLOSED"] },
                    title: { contains: trimmed, mode: "insensitive" },
                    OR: teachingAssignments.map((a) => ({
                      branchId: a.branchId,
                      academicSessionId: a.academicSessionId,
                      academicClassId: a.academicClassId,
                      subjectId: a.subjectId,
                      ...(a.sectionId
                        ? {
                            OR: [
                              { classroom: { classSectionId: a.sectionId } },
                              { classroomId: null },
                              { classroom: { classSectionId: null } },
                            ],
                          }
                        : {}),
                    })),
                  },
                  take: perGroupLimit,
                  select: {
                    id: true,
                    title: true,
                    academicClass: { select: { name: true } },
                    subject: { select: { name: true } },
                  },
                })
                .then((items) => {
                  for (const hw of items) {
                    pushResult({
                      id: `t-hw:${hw.id}`,
                      category: "lms",
                      categoryLabel: CATEGORY_LABELS.lms,
                      title: hw.title,
                      subtitle: `${hw.subject.name} · ${hw.academicClass.name}`,
                      href: routeFor("/portal/teacher/homework", "/(teacher)/homework"),
                      badge: "Homework",
                    });
                  }
                })
                .catch(() => undefined),
            );
          }

          if (
            teacherAccess.exams &&
            classScopes.length > 0 &&
            (!categoryFilter || categoryFilter === "examinations")
          ) {
            teacherTasks.push(
              tx.examination
                .findMany({
                  where: {
                    schoolId,
                    archivedAt: null,
                    ...branchWhere,
                    ...sessionWhere,
                    status: { in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "MARKS_ENTRY"] },
                    name: { contains: trimmed, mode: "insensitive" },
                    examClasses: {
                      some: {
                        OR: classScopes.map((cs) => ({
                          academicClassId: cs.academicClassId,
                          ...(cs.sectionId
                            ? { OR: [{ classSectionId: null }, { classSectionId: cs.sectionId }] }
                            : {}),
                        })),
                      },
                    },
                  },
                  take: perGroupLimit,
                  select: { id: true, name: true, status: true, startDate: true },
                })
                .then((exams) => {
                  for (const ex of exams) {
                    pushResult({
                      id: `t-exam:${ex.id}`,
                      category: "examinations",
                      categoryLabel: CATEGORY_LABELS.examinations,
                      title: ex.name,
                      subtitle: `${ex.status} · ${ex.startDate.toISOString().slice(0, 10)}`,
                      href: routeFor("/portal/teacher/examinations", "/(teacher)/marks"),
                      badge: "Exam",
                    });
                  }
                })
                .catch(() => undefined),
            );
          }

          if (!categoryFilter || categoryFilter === "communication" || categoryFilter === "notices") {
            const now = new Date();
            const teacherClassIds = new Set(classScopes.map((cs) => cs.academicClassId));
            const teacherSectionIds = new Set(
              classScopes.map((cs) => cs.sectionId).filter((id): id is string => Boolean(id)),
            );
            const allowedBranches = teacherBranchIds
              ? new Set(teacherBranchIds)
              : new Set(workspace.authorizedBranches.map((b) => b.id));
            teacherTasks.push(
              tx.schoolAnnouncement
                .findMany({
                  where: {
                    schoolId,
                    status: "PUBLISHED",
                    AND: [
                      { OR: [{ publishedAt: null }, { publishedAt: { lte: now } }] },
                      { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
                      ...(teacherBranchIds
                        ? [{ OR: [{ branchId: null }, { branchId: { in: teacherBranchIds } }] }]
                        : []),
                      ...(sessionId
                        ? [{ OR: [{ academicSessionId: null }, { academicSessionId: sessionId }] }]
                        : []),
                    ],
                    OR: [
                      { title: { contains: trimmed, mode: "insensitive" } },
                      { content: { contains: trimmed, mode: "insensitive" } },
                    ],
                  },
                  include: { audiences: true },
                  orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
                  take: perGroupLimit * 3,
                })
                .then((rows) => {
                  const visible = rows.filter((row) => {
                    if (row.branchId && teacherBranchIds && !allowedBranches.has(row.branchId)) {
                      return false;
                    }
                    if (row.audiences.length === 0) return true;
                    return row.audiences.some((a) => {
                      const kind = a.audienceKind.toUpperCase();
                      if (kind === "ALL" || kind === "ALL_SCHOOL" || kind === "SCHOOL") return true;
                      if (
                        kind === "TEACHERS" ||
                        kind === "TEACHER" ||
                        kind === "ALL_TEACHERS" ||
                        kind === "STAFF" ||
                        kind === "EMPLOYEES"
                      ) {
                        return true;
                      }
                      if (kind === "BRANCH" && a.targetId) {
                        return !teacherBranchIds || allowedBranches.has(a.targetId);
                      }
                      if (kind === "CLASS" && a.targetId) return teacherClassIds.has(a.targetId);
                      if ((kind === "SECTION" || kind === "CLASS_SECTION") && a.targetId) {
                        return teacherSectionIds.has(a.targetId);
                      }
                      if (kind === "EMPLOYEE" && a.targetId) return a.targetId === empLink.employeeId;
                      if (kind === "USER" && a.targetId) return a.targetId === workspace.context.userId;
                      return false;
                    });
                  });
                  for (const n of visible.slice(0, perGroupLimit)) {
                    const pub = n.publishedAt ?? n.createdAt;
                    pushResult({
                      id: `t-ann:${n.id}`,
                      category: "communication",
                      categoryLabel: CATEGORY_LABELS.communication,
                      title: n.title,
                      subtitle: pub.toISOString().slice(0, 10),
                      href: routeFor("/portal/teacher/announcements", "/(teacher)/more"),
                      badge: n.priority ?? "Notice",
                    });
                  }
                })
                .catch(() => undefined),
            );
          }

          await Promise.all(teacherTasks);
          perms.clear();
          return;
        }

        const tasks: Array<Promise<void>> = [];

        // Users
        if (perms.has("users.view") && (!categoryFilter || categoryFilter === "users")) {
          tasks.push(
            tx.schoolMembership
              .findMany({
                where: {
                  schoolId,
                  status: { in: ["ACTIVE", "INVITED"] },
                  ...(singleBranchId
                    ? { branches: { some: { branchId: singleBranchId, isActive: true } } }
                    : {}),
                  user: {
                    OR: [
                      { displayName: { contains: trimmed, mode: "insensitive" } },
                      { email: { contains: trimmed, mode: "insensitive" } },
                    ],
                  },
                },
                take: perGroupLimit,
                select: {
                  id: true,
                  membershipType: true,
                  status: true,
                  user: { select: { id: true, displayName: true, email: true } },
                },
              })
              .then((rows) => {
                for (const u of rows) {
                  pushResult({
                    id: `user:${u.user.id}`,
                    category: "users",
                    categoryLabel: CATEGORY_LABELS.users,
                    title: u.user.displayName,
                    subtitle: u.user.email ?? "",
                    href: `/portal/settings/users/${u.user.id}`,
                    badge: u.membershipType,
                  });
                }
              }),
          );
        }

        // Website Pages
        if (perms.has("school.website.view") && (!categoryFilter || categoryFilter === "pages")) {
          tasks.push(
            tx.websitePage
              .findMany({
                where: {
                  schoolId,
                  status: { not: "ARCHIVED" },
                  OR: [
                    { title: { contains: trimmed, mode: "insensitive" } },
                    { slug: { contains: trimmed, mode: "insensitive" } },
                  ],
                },
                take: perGroupLimit,
                select: { id: true, title: true, slug: true, status: true },
              })
              .then((rows) => {
                for (const p of rows) {
                  pushResult({
                    id: `page:${p.id}`,
                    category: "pages",
                    categoryLabel: CATEGORY_LABELS.pages,
                    title: p.title,
                    subtitle: `/${p.slug === "home" ? "" : p.slug}`,
                    href: `/portal/website/builder/${p.id}`,
                    badge: p.status,
                  });
                }
              }),
          );
        }

        // Public Notices
        if (perms.has("school.cms.view") && (!categoryFilter || categoryFilter === "notices")) {
          tasks.push(
            (singleBranchId
              ? tx.$queryRaw<Array<{ id: string; title: string; summary: string; status: string }>>`
                  SELECT "id", "title", LEFT("summary", 100) AS summary, "status"::text AS status
                  FROM "school_notices"
                  WHERE "school_id" = ${schoolId}::uuid
                    AND "archived_at" IS NULL
                    AND ("branch_id" IS NULL OR "branch_id" = ${singleBranchId}::uuid)
                    AND ("title" ILIKE ${likePattern} OR "summary" ILIKE ${likePattern})
                  ORDER BY "updated_at" DESC
                  LIMIT ${perGroupLimit}
                `
              : tx.$queryRaw<Array<{ id: string; title: string; summary: string; status: string }>>`
                  SELECT "id", "title", LEFT("summary", 100) AS summary, "status"::text AS status
                  FROM "school_notices"
                  WHERE "school_id" = ${schoolId}::uuid
                    AND "archived_at" IS NULL
                    AND ("title" ILIKE ${likePattern} OR "summary" ILIKE ${likePattern})
                  ORDER BY "updated_at" DESC
                  LIMIT ${perGroupLimit}
                `
            )
              .catch(() => [])
              .then((rows) => {
                for (const n of rows) {
                  pushResult({
                    id: `notice:${n.id}`,
                    category: "notices",
                    categoryLabel: CATEGORY_LABELS.notices,
                    title: n.title,
                    subtitle: n.summary,
                    href: "/portal/website/cms/notices",
                    badge: n.status,
                  });
                }
              }),
          );
        }

        // Public Events
        if (
          (perms.has("school.cms.view") || perms.has("school.calendar.view")) &&
          (!categoryFilter || categoryFilter === "events")
        ) {
          tasks.push(
            (singleBranchId
              ? tx.$queryRaw<Array<{ id: string; title: string; category: string; start_at: Date }>>`
                  SELECT "id", "title", "category", "start_at"
                  FROM "school_events"
                  WHERE "school_id" = ${schoolId}::uuid
                    AND "archived_at" IS NULL
                    AND ("branch_id" IS NULL OR "branch_id" = ${singleBranchId}::uuid)
                    AND ("title" ILIKE ${likePattern} OR "summary" ILIKE ${likePattern})
                  ORDER BY "start_at" DESC
                  LIMIT ${perGroupLimit}
                `
              : tx.$queryRaw<Array<{ id: string; title: string; category: string; start_at: Date }>>`
                  SELECT "id", "title", "category", "start_at"
                  FROM "school_events"
                  WHERE "school_id" = ${schoolId}::uuid
                    AND "archived_at" IS NULL
                    AND ("title" ILIKE ${likePattern} OR "summary" ILIKE ${likePattern})
                  ORDER BY "start_at" DESC
                  LIMIT ${perGroupLimit}
                `
            )
              .catch(() => [])
              .then((rows) => {
                for (const ev of rows) {
                  pushResult({
                    id: `event:${ev.id}`,
                    category: "events",
                    categoryLabel: CATEGORY_LABELS.events,
                    title: ev.title,
                    subtitle: `${ev.category} · ${new Date(ev.start_at).toISOString().slice(0, 10)}`,
                    href: "/portal/calendar",
                  });
                }
              }),
          );
        }

        // Admission Applications (strict permission + branch boundary; no phone/sensitive doc exposure)
        if (
          perms.has("school.admission_applications.view") &&
          (!categoryFilter || categoryFilter === "admissions")
        ) {
          const targetBranches = singleBranchId
            ? [singleBranchId]
            : workspace.context.hasSchoolWideAccess
              ? null
              : authorizedBranchIds;

          if (targetBranches === null || targetBranches.length > 0) {
            tasks.push(
              (targetBranches === null
                ? tx.$queryRaw<
                    Array<{
                      id: string;
                      reference_number: string;
                      student_name: string;
                      applying_class: string;
                      status: string;
                    }>
                  >`
                    SELECT "id", "reference_number", "student_name", "applying_class", "status"::text AS status
                    FROM "admission_applications"
                    WHERE "school_id" = ${schoolId}::uuid
                      AND (
                        "reference_number" ILIKE ${likePattern}
                        OR "student_name" ILIKE ${likePattern}
                        OR "applying_class" ILIKE ${likePattern}
                      )
                    ORDER BY "submitted_at" DESC
                    LIMIT ${perGroupLimit}
                  `
                : tx.$queryRaw<
                    Array<{
                      id: string;
                      reference_number: string;
                      student_name: string;
                      applying_class: string;
                      status: string;
                    }>
                  >`
                    SELECT "id", "reference_number", "student_name", "applying_class", "status"::text AS status
                    FROM "admission_applications"
                    WHERE "school_id" = ${schoolId}::uuid
                      AND "preferred_branch_id" = ANY(${targetBranches}::uuid[])
                      AND (
                        "reference_number" ILIKE ${likePattern}
                        OR "student_name" ILIKE ${likePattern}
                        OR "applying_class" ILIKE ${likePattern}
                      )
                    ORDER BY "submitted_at" DESC
                    LIMIT ${perGroupLimit}
                  `
              )
                .catch(() => [])
                .then((rows) => {
                  for (const app of rows) {
                    pushResult({
                      id: `admission:${app.id}`,
                      category: "admissions",
                      categoryLabel: CATEGORY_LABELS.admissions,
                      title: `${app.reference_number} · ${app.student_name}`,
                      subtitle: `Applying Class: ${app.applying_class}`,
                      href: "/portal/admissions",
                      badge: app.status.replace(/_/g, " "),
                    });
                  }
                }),
            );
          }
        }

        // Support Tickets
        if (
          (perms.has("school.support.view_school") || perms.has("school.support.view_own")) &&
          (!categoryFilter || categoryFilter === "support")
        ) {
          const canSchoolWideTickets = perms.has("school.support.view_school");
          tasks.push(
            tx.supportTicket
              .findMany({
                where: {
                  schoolId,
                  ...(canSchoolWideTickets ? {} : { createdByUserId: workspace.context.userId }),
                  ...(singleBranchId && canSchoolWideTickets
                    ? { OR: [{ branchId: singleBranchId }, { branchId: null }] }
                    : {}),
                  OR: [
                    { ticketNumber: { contains: trimmed, mode: "insensitive" } },
                    { subject: { contains: trimmed, mode: "insensitive" } },
                  ],
                },
                orderBy: { lastActivityAt: "desc" },
                take: perGroupLimit,
                select: { id: true, ticketNumber: true, subject: true, status: true },
              })
              .then((rows) => {
                for (const t of rows) {
                  pushResult({
                    id: `support:${t.id}`,
                    category: "support",
                    categoryLabel: CATEGORY_LABELS.support,
                    title: `${t.ticketNumber} · ${t.subject}`,
                    subtitle: `Support request status: ${t.status}`,
                    href: `/portal/support/tickets/${t.id}`,
                    badge: t.status,
                  });
                }
              }),
          );
        }

        // Students (strict permission + branch boundary; zero sensitive fields returned)
        if (perms.has("students.view") && (!categoryFilter || categoryFilter === "students")) {
          const targetBranches = singleBranchId
            ? [singleBranchId]
            : workspace.context.hasSchoolWideAccess
              ? null
              : authorizedBranchIds;
          if (targetBranches === null || targetBranches.length > 0) {
            tasks.push(
              tx.$queryRaw<
                Array<{
                  id: string;
                  admission_number: string;
                  preferred_display_name: string;
                  status: string;
                  class_name: string | null;
                  branch_name: string | null;
                }>
              >`
                SELECT s."id"::text, s."admission_number", s."preferred_display_name", s."status"::text,
                       e."class_name", b."name" AS "branch_name"
                FROM "students" s
                LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
                LEFT JOIN LATERAL (
                  SELECT e2."class_name"
                  FROM "student_enrollments" e2
                  WHERE e2."student_id" = s."id" AND e2."school_id" = s."school_id"
                    AND e2."status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
                  ORDER BY e2."created_at" DESC LIMIT 1
                ) e ON true
                WHERE s."school_id" = ${schoolId}::uuid
                  AND (${targetBranches}::text[] IS NULL OR s."current_branch_id"::text = ANY(${targetBranches}::text[]))
                  AND (
                    s."preferred_display_name" ILIKE ${likePattern}
                    OR s."admission_number" ILIKE ${likePattern}
                  )
                ORDER BY s."admission_date" DESC
                LIMIT ${perGroupLimit}
              `
                .catch(() => [])
                .then((rows) => {
                  for (const st of rows) {
                    pushResult({
                      id: `student:${st.id}`,
                      category: "students",
                      categoryLabel: CATEGORY_LABELS.students,
                      title: `${st.preferred_display_name} (${st.admission_number})`,
                      subtitle: [st.class_name, st.branch_name].filter(Boolean).join(" · ") || "Student record",
                      href: `/portal/students/${st.id}`,
                      badge: st.status,
                    });
                  }
                }),
            );
          }
        }

        // Teachers & Employees (strict permission + branch boundary; zero salary/bank/private PII)
        if (
          ((perms.has("teachers.view") && (!categoryFilter || categoryFilter === "teachers")) ||
            (perms.has("employees.view") && (!categoryFilter || categoryFilter === "employees")))
        ) {
          const targetBranches = singleBranchId
            ? [singleBranchId]
            : workspace.context.hasSchoolWideAccess
              ? null
              : authorizedBranchIds;
          if (targetBranches === null || targetBranches.length > 0) {
            tasks.push(
              tx.$queryRaw<
                Array<{
                  id: string;
                  employee_code: string;
                  display_name: string;
                  is_teacher: boolean;
                  status: string;
                  designation_name: string | null;
                  branch_name: string | null;
                }>
              >`
                SELECT e."id"::text, e."employee_code", e."display_name", e."is_teacher", e."status"::text,
                       g."name" AS "designation_name", b."name" AS "branch_name"
                FROM "employees" e
                LEFT JOIN "branches" b ON b."id" = e."current_branch_id" AND b."school_id" = e."school_id"
                LEFT JOIN "hr_designations" g ON g."id" = e."current_designation_id" AND g."school_id" = e."school_id"
                WHERE e."school_id" = ${schoolId}::uuid
                  AND e."archived_at" IS NULL
                  AND (${targetBranches}::text[] IS NULL OR e."current_branch_id"::text = ANY(${targetBranches}::text[]))
                  AND (
                    e."display_name" ILIKE ${likePattern}
                    OR e."employee_code" ILIKE ${likePattern}
                  )
                ORDER BY e."joining_date" DESC
                LIMIT ${perGroupLimit}
              `
                .catch(() => [])
                .then((rows) => {
                  for (const emp of rows) {
                    const useTeacherCat = emp.is_teacher && perms.has("teachers.view") && (!categoryFilter || categoryFilter === "teachers");
                    const useEmpCat = perms.has("employees.view") && (!categoryFilter || categoryFilter === "employees");
                    if (useTeacherCat) {
                      pushResult({
                        id: `teacher:${emp.id}`,
                        category: "teachers",
                        categoryLabel: CATEGORY_LABELS.teachers,
                        title: `${emp.display_name} (${emp.employee_code})`,
                        subtitle: [emp.designation_name, emp.branch_name].filter(Boolean).join(" · ") || "Teacher",
                        href: `/portal/employees/${emp.id}`,
                        badge: emp.status,
                      });
                    } else if (useEmpCat) {
                      pushResult({
                        id: `employee:${emp.id}`,
                        category: "employees",
                        categoryLabel: CATEGORY_LABELS.employees,
                        title: `${emp.display_name} (${emp.employee_code})`,
                        subtitle: [emp.designation_name, emp.branch_name].filter(Boolean).join(" · ") || "Employee",
                        href: `/portal/employees/${emp.id}`,
                        badge: emp.status,
                      });
                    }
                  }
                }),
            );
          }
        }

        // Academic Classes, Subjects & Timetables (strict permission & branch boundaries)
        if (perms.has("classes.view") && (!categoryFilter || categoryFilter === "classes")) {
          const targetBranches = singleBranchId
            ? [singleBranchId]
            : workspace.context.hasSchoolWideAccess
              ? null
              : authorizedBranchIds;
          if (targetBranches === null || targetBranches.length > 0) {
            tasks.push(
              tx.$queryRaw<Array<{ id: string; code: string; name: string; status: string; branch_name: string }>>`
                SELECT c."id"::text, c."code", c."name", c."status", b."name" AS "branch_name"
                FROM "academic_classes" c
                JOIN "branches" b ON b."id" = c."branch_id" AND b."school_id" = c."school_id"
                WHERE c."school_id" = ${schoolId}::uuid AND c."archived_at" IS NULL
                  AND (${targetBranches}::text[] IS NULL OR c."branch_id"::text = ANY(${targetBranches}::text[]))
                  AND (c."name" ILIKE ${likePattern} OR c."code" ILIKE ${likePattern})
                ORDER BY c."display_order" ASC
                LIMIT ${perGroupLimit}
              `
                .catch(() => [])
                .then((rows) => {
                  for (const cls of rows) {
                    pushResult({
                      id: `class:${cls.id}`,
                      category: "classes",
                      categoryLabel: CATEGORY_LABELS.classes,
                      title: `${cls.name} (${cls.code})`,
                      subtitle: cls.branch_name,
                      href: `/portal/academics/classes/${cls.id}`,
                      badge: cls.status,
                    });
                  }
                }),
            );
          }
        }

        if (perms.has("subjects.view") && (!categoryFilter || categoryFilter === "subjects")) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; code: string; name: string; category: string }>>`
              SELECT "id"::text, "code", "name", "category"::text
              FROM "subjects"
              WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL AND "is_active" = true
                AND ("name" ILIKE ${likePattern} OR "code" ILIKE ${likePattern})
              ORDER BY "name" ASC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const sub of rows) {
                  pushResult({
                    id: `subject:${sub.id}`,
                    category: "subjects",
                    categoryLabel: CATEGORY_LABELS.subjects,
                    title: `${sub.name} (${sub.code})`,
                    subtitle: `Subject · ${sub.category}`,
                    href: "/portal/subjects",
                    badge: sub.category,
                  });
                }
              }),
          );
        }

        if (perms.has("timetable.view") && (!categoryFilter || categoryFilter === "timetables")) {
          const targetBranches = singleBranchId
            ? [singleBranchId]
            : workspace.context.hasSchoolWideAccess
              ? null
              : authorizedBranchIds;
          if (targetBranches === null || targetBranches.length > 0) {
            tasks.push(
              tx.$queryRaw<Array<{ id: string; code: string; name: string; lifecycle_status: string; branch_name: string }>>`
                SELECT t."id"::text, t."code", t."name", t."lifecycle_status"::text, b."name" AS "branch_name"
                FROM "timetables" t
                JOIN "branches" b ON b."id" = t."branch_id" AND b."school_id" = t."school_id"
                WHERE t."school_id" = ${schoolId}::uuid AND t."archived_at" IS NULL
                  AND (${targetBranches}::text[] IS NULL OR t."branch_id"::text = ANY(${targetBranches}::text[]))
                  AND (t."name" ILIKE ${likePattern} OR t."code" ILIKE ${likePattern})
                ORDER BY t."created_at" DESC
                LIMIT ${perGroupLimit}
              `
                .catch(() => [])
                .then((rows) => {
                  for (const tt of rows) {
                    pushResult({
                      id: `timetable:${tt.id}`,
                      category: "timetables",
                      categoryLabel: CATEGORY_LABELS.timetables,
                      title: `${tt.name} (${tt.code})`,
                      subtitle: tt.branch_name,
                      href: `/portal/academics/timetables/${tt.id}`,
                      badge: tt.lifecycle_status,
                    });
                  }
                }),
            );
          }
        }

        // Leave Policies & Types
        if ((perms.has("leave.view") || perms.has("leave.apply")) && (!categoryFilter || categoryFilter === "leave")) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; code: string; name: string; is_paid: boolean }>>`
              SELECT "id"::text, "code", "name", "is_paid"
              FROM "leave_types"
              WHERE "school_id" = ${schoolId}::uuid AND "is_active" = TRUE
                AND ("name" ILIKE ${likePattern} OR "code" ILIKE ${likePattern})
              ORDER BY "code" ASC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const lt of rows) {
                  pushResult({
                    id: `leave-type:${lt.id}`,
                    category: "leave",
                    categoryLabel: CATEGORY_LABELS.leave,
                    title: `${lt.name} (${lt.code})`,
                    subtitle: lt.is_paid ? "Paid Leave Policy" : "Unpaid Leave Policy",
                    href: "/portal/leave",
                    badge: lt.is_paid ? "PAID" : "UNPAID",
                  });
                }
              }),
          );
        }

        // Examinations & Published Publications (Phase 22)
        if (
          (perms.has("examinations.view") || perms.has("school.exams.view")) &&
          (!categoryFilter || categoryFilter === "examinations")
        ) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; code: string; name: string; status: string }>>`
              SELECT "id"::text, "code", "name", "status"::text
              FROM "examinations"
              WHERE "school_id" = ${schoolId}::uuid
                AND "archived_at" IS NULL
                AND ("code" ILIKE ${likePattern} OR "name" ILIKE ${likePattern})
              ORDER BY "start_date" DESC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const ex of rows) {
                  pushResult({
                    id: `exam:${ex.id}`,
                    category: "examinations",
                    categoryLabel: CATEGORY_LABELS.examinations,
                    title: `${ex.code} — ${ex.name}`,
                    subtitle: "School Examination",
                    href: `/portal/examinations/${ex.id}`,
                    badge: ex.status,
                  });
                }
              }),
          );
        }

        // LMS Courses & Assignments (Phase 23)
        if (
          (perms.has("school.lms.view") || perms.has("homework.view")) &&
          (!categoryFilter || categoryFilter === "lms")
        ) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; code: string; title: string; status: string }>>`
              SELECT "id"::text, "code", "title", "status"::text
              FROM "lms_learning_courses"
              WHERE "school_id" = ${schoolId}::uuid
                AND ("code" ILIKE ${likePattern} OR "title" ILIKE ${likePattern})
              ORDER BY "updated_at" DESC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const course of rows) {
                  pushResult({
                    id: `lms-course:${course.id}`,
                    category: "lms",
                    categoryLabel: CATEGORY_LABELS.lms,
                    title: `${course.code} — ${course.title}`,
                    subtitle: "LMS Course",
                    href: `/portal/lms/courses`,
                    badge: course.status,
                  });
                }
              }),
          );
        }

        // Communication Announcements & Templates (Phase 25)
        if (
          (perms.has("school.communication.view") || perms.has("communication.view")) &&
          (!categoryFilter || categoryFilter === "communication")
        ) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; title: string; status: string; priority: string }>>`
              SELECT "id"::text, "title", "status", "priority"::text
              FROM "comm_announcements"
              WHERE "school_id" = ${schoolId}::uuid
                AND "title" ILIKE ${likePattern}
              ORDER BY "created_at" DESC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const ann of rows) {
                  pushResult({
                    id: `comm-ann:${ann.id}`,
                    category: "communication",
                    categoryLabel: CATEGORY_LABELS.communication,
                    title: ann.title,
                    subtitle: `${ann.priority} announcement`,
                    href: "/portal/announcements",
                    badge: ann.status,
                  });
                }
              }),
          );
        }

        // Automation Workflows (Phase 26)
        if (
          (perms.has("school.automation.view") || perms.has("automation.view")) &&
          (!categoryFilter || categoryFilter === "automation")
        ) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; name: string; status: string; category: string }>>`
              SELECT "id"::text, "name", "status"::text, "category"
              FROM "auto_workflows"
              WHERE "school_id" = ${schoolId}::uuid
                AND "archived_at" IS NULL
                AND ("name" ILIKE ${`%${trimmed}%`} OR "code" ILIKE ${`%${trimmed}%`} OR "category" ILIKE ${`%${trimmed}%`})
              ORDER BY "updated_at" DESC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const wf of rows) {
                  pushResult({
                    id: `auto-wf:${wf.id}`,
                    category: "automation",
                    categoryLabel: CATEGORY_LABELS.automation,
                    title: wf.name,
                    subtitle: `${wf.category} workflow`,
                    href: `/portal/automation/builder/${wf.id}`,
                    badge: wf.status,
                  });
                }
              }),
          );
        }

        // Billing Invoices (school-level permission only)
        if (
          perms.has("school.billing.view") &&
          (!categoryFilter || categoryFilter === "billing")
        ) {
          tasks.push(
            tx.billingInvoice
              .findMany({
                where: {
                  schoolId,
                  invoiceNumber: { contains: trimmed, mode: "insensitive" },
                },
                orderBy: { createdAt: "desc" },
                take: perGroupLimit,
                select: { id: true, invoiceNumber: true, status: true, currency: true, totalMinor: true },
              })
              .then((rows) => {
                for (const inv of rows) {
                  pushResult({
                    id: `invoice:${inv.id}`,
                    category: "billing",
                    categoryLabel: CATEGORY_LABELS.billing,
                    title: inv.invoiceNumber,
                    subtitle: `${inv.currency} ${inv.totalMinor} minor units`,
                    href: "/portal/billing",
                    badge: inv.status,
                  });
                }
              }),
          );
        }

        // Student Fee Invoices, Receipts & Chart of Accounts (Phase 21)
        if (
          (perms.has("school.fees.view") || perms.has("fees.view")) &&
          (!categoryFilter || categoryFilter === "billing")
        ) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; invoice_number: string; status: string; total_minor: bigint }>>`
              SELECT "id"::text, "invoice_number", "status"::text, "total_minor"
              FROM "student_fee_invoices"
              WHERE "school_id" = ${schoolId}::uuid
                AND ("invoice_number" ILIKE ${likePattern} OR "billing_period_key" ILIKE ${likePattern})
              ORDER BY "created_at" DESC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const inv of rows) {
                  pushResult({
                    id: `fee-inv:${inv.id}`,
                    category: "billing",
                    categoryLabel: CATEGORY_LABELS.billing,
                    title: inv.invoice_number,
                    subtitle: `Fee Invoice • ${(Number(inv.total_minor) / 100).toFixed(2)}`,
                    href: "/portal/finance/fees/invoices",
                    badge: inv.status,
                  });
                }
              }),
          );
        }

        if (
          (perms.has("school.accounting.view") || perms.has("accounts.view")) &&
          (!categoryFilter || categoryFilter === "billing")
        ) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; code: string; name: string; account_type: string }>>`
              SELECT "id"::text, "code", "name", "account_type"::text
              FROM "chart_of_accounts"
              WHERE "school_id" = ${schoolId}::uuid
                AND ("code" ILIKE ${likePattern} OR "name" ILIKE ${likePattern})
              ORDER BY "code" ASC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const acc of rows) {
                  pushResult({
                    id: `coa:${acc.id}`,
                    category: "billing",
                    categoryLabel: CATEGORY_LABELS.billing,
                    title: `${acc.code} · ${acc.name}`,
                    subtitle: "Chart of Accounts",
                    href: "/portal/finance/accounting/chart-of-accounts",
                    badge: acc.account_type,
                  });
                }
              }),
          );
        }

        if (
          perms.has("school.reports.view") &&
          (!categoryFilter || categoryFilter === "reports")
        ) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; name: string; dataset_key: string; category: string }>>`
              SELECT "id"::text, "name", "dataset_key", "category"
              FROM "bi_saved_reports"
              WHERE "school_id" = ${schoolId}::uuid
                AND "archived_at" IS NULL
                AND ("name" ILIKE ${likePattern} OR "dataset_key" ILIKE ${likePattern})
              ORDER BY "updated_at" DESC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const rpt of rows) {
                  pushResult({
                    id: `bi-rpt:${rpt.id}`,
                    category: "reports",
                    categoryLabel: CATEGORY_LABELS.reports,
                    title: rpt.name,
                    subtitle: `Dataset: ${rpt.dataset_key}`,
                    href: `/portal/reports/builder/${rpt.id}`,
                    badge: rpt.category,
                  });
                }
              }),
          );
        }

        if (
          perms.has("school.dashboards.view") &&
          (!categoryFilter || categoryFilter === "analytics")
        ) {
          tasks.push(
            tx.$queryRaw<Array<{ id: string; name: string; preset_role_key: string | null }>>`
              SELECT "id"::text, "name", "preset_role_key"
              FROM "bi_custom_dashboards"
              WHERE "school_id" = ${schoolId}::uuid
                AND "archived_at" IS NULL
                AND ("name" ILIKE ${likePattern} OR COALESCE("preset_role_key", '') ILIKE ${likePattern})
              ORDER BY "updated_at" DESC
              LIMIT ${perGroupLimit}
            `
              .catch(() => [])
              .then((rows) => {
                for (const dash of rows) {
                  pushResult({
                    id: `bi-dash:${dash.id}`,
                    category: "analytics",
                    categoryLabel: CATEGORY_LABELS.analytics,
                    title: dash.name,
                    subtitle: dash.preset_role_key ? `Preset: ${dash.preset_role_key}` : "Custom Dashboard",
                    href: `/portal/analytics/dashboards/${dash.id}`,
                    badge: "BI Dashboard",
                  });
                }
              }),
          );
        }

        await Promise.all(tasks);
      },
    );
  }

  // Filter notices query cleanly when singleBranchId is present (note: let's add branch filtering check cleanly)
  let totalCount = 0;
  let truncated = false;
  const groups: GlobalSearchResponse["groups"] = [];
  for (const [cat, items] of resultsByCategory.entries()) {
    if (totalCount >= 30) {
      truncated = true;
      break;
    }
    const remaining = 30 - totalCount;
    const sliced = items.slice(0, remaining);
    if (items.length > sliced.length) truncated = true;
    totalCount += sliced.length;
    groups.push({
      category: cat,
      label: CATEGORY_LABELS[cat],
      items: sliced,
    });
  }

  return {
    query: trimmed,
    totalCount,
    truncated,
    sensitiveQueryBlocked: false,
    groups,
    plannedAdapters,
  };
}
