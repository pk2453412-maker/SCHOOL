import "server-only";
import { planRoleFilter, roleAtCapacity } from "@arclivo/database/school-plan";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createSchoolInvitation } from "@arclivo/auth";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  activeNotificationCategories,
  buildDerivedNotificationSeeds,
  notificationCategoryRegistry,
  notificationListFilterSchema,
  notificationPreferenceInputSchema,
  sanitizeNotificationActionHref,
} from "@arclivo/notifications";
import {
  canDelegatePermissionInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import { getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";
import { z } from "zod";
import { invalidateDashboardCacheForSchool } from "@/server/dashboard/dashboard.service";
import {
  extractRegionalSettings,
  resolveSchoolWorkspaceContext,
  type ResolvedSchoolWorkspaceReady,
} from "@/server/workspace/workspace.service";

export class SchoolErpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "SchoolErpError";
  }
}

async function resolveReady(options?: {
  actor?: VerifiedSchoolActor;
  workspace?: ResolvedSchoolWorkspaceReady;
}): Promise<ResolvedSchoolWorkspaceReady> {
  const ws = options?.workspace ?? (await resolveSchoolWorkspaceContext({ actor: options?.actor }));
  if (ws.status !== "READY") {
    throw new SchoolErpError(ws.message, ws.status === "UNAUTHENTICATED" ? 401 : 403, ws.status);
  }
  return ws;
}

// ================================ 1. ACTIVITY TIMELINE ================================

export interface SafeActivityItem {
  id: string;
  action: string;
  summary: string;
  entityType: string;
  actorName: string;
  branchId: string | null;
  branchName: string | null;
  createdAt: string;
}

function presentAuditActionSummary(action: string, entityType: string): string {
  const map: Record<string, string> = {
    "workspace.school.switched": "Switched active school workspace",
    "workspace.branch.switched": "Changed active branch viewing scope",
    "workspace.session.switched": "Changed viewing academic session context",
    "school.profile.updated": "Updated school profile and regional settings",
    "branch.created": "Created a new school branch",
    "branch.updated": "Updated branch details",
    "academic_session.created": "Created academic session",
    "academic_session.updated": "Updated academic session status",
    "user.invited": "Invited an authorized user",
    "user.membership.updated": "Updated member account status or branches",
    "PUBLIC_ADMISSION_APPLICATION_SUBMITTED": "New admission application submitted",
    "PUBLIC_ADMISSION_ENQUIRY_SUBMITTED": "New admission enquiry received",
    "CMS_SCHOOL_PROFILE_DRAFT_SAVED": "Updated CMS school profile content",
    "CMS_NOTICE_APPROVED": "Approved and published a school notice",
  };
  return map[action] ?? `${action.replace(/[._]/g, " ")} (${entityType.replace(/_/g, " ")})`;
}

export async function getSchoolActivityTimeline(options?: {
  actor?: VerifiedSchoolActor;
  workspace?: ResolvedSchoolWorkspaceReady;
  page?: number;
  pageSize?: number;
}): Promise<{
  items: SafeActivityItem[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const ws = await resolveReady(options);
  const perms = new Set(ws.context.permissions);
  if (!perms.has("school.activity.view") && !perms.has("audit_logs.view")) {
    throw new SchoolErpError("You are not authorized to view school activity.", 403, "FORBIDDEN");
  }

  const page = Math.max(0, options?.page ?? 0);
  const pageSize = Math.min(50, Math.max(5, options?.pageSize ?? 20));
  const schoolId = ws.context.schoolId;
  const allowAdmissions =
    perms.has("school.admission_applications.view") || perms.has("school.admission_enquiries.view");
  const allowBilling = perms.has("school.billing.view");
  const singleBranchId =
    ws.context.branchScopeMode === "SINGLE_BRANCH" ? ws.context.branchId : null;

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId,
      branchId: singleBranchId ?? undefined,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      const branchWhere = singleBranchId
        ? { OR: [{ branchId: singleBranchId }, { branchId: null }] }
        : {};

      const [rows, branchRows] = await Promise.all([
        tx.auditLog.findMany({
          where: { schoolId, ...branchWhere },
          orderBy: { createdAt: "desc" },
          take: 150,
          select: {
            id: true,
            action: true,
            entityType: true,
            branchId: true,
            actorId: true,
            createdAt: true,
          },
        }),
        tx.branch.findMany({
          where: { schoolId },
          select: { id: true, name: true },
        }),
      ]);

      const branchMap = new Map(branchRows.map((b) => [b.id, b.name]));
      const filtered = rows.filter((log) => {
        if (!allowAdmissions && log.entityType.includes("admission")) return false;
        if (!allowBilling && (log.entityType.includes("billing") || log.entityType.includes("subscription"))) {
          return false;
        }
        return true;
      });

      const slice = filtered.slice(page * pageSize, (page + 1) * pageSize);
      const actorIds = [...new Set(slice.map((r) => r.actorId).filter((v): v is string => Boolean(v)))];
      const users =
        actorIds.length > 0
          ? await tx.user.findMany({
              where: { id: { in: actorIds } },
              select: { id: true, displayName: true },
            })
          : [];
      const userMap = new Map(users.map((u) => [u.id, u.displayName]));

      return {
        items: slice.map((r) => ({
          id: r.id,
          action: r.action,
          summary: presentAuditActionSummary(r.action, r.entityType),
          entityType: r.entityType,
          actorName: (r.actorId ? userMap.get(r.actorId) : undefined) ?? "System",
          branchId: r.branchId,
          branchName: r.branchId ? (branchMap.get(r.branchId) ?? null) : null,
          createdAt: r.createdAt.toISOString(),
        })),
        total: filtered.length,
        page,
        pageSize,
      };
    },
  );
}

// ================================ 2. CALENDAR INTEGRATION ================================

export interface CalendarEventItem {
  id: string;
  source:
    | "PUBLIC_EVENT"
    | "ACADEMIC_CALENDAR"
    | "INTERNAL_ACADEMIC_CALENDAR"
    | "ACADEMIC_HOLIDAY"
    | "EMPLOYEE_LEAVE";
  title: string;
  category: string;
  startAt: string;
  endAt: string | null;
  isAllDay: boolean;
  branchId: string | null;
  branchName: string | null;
  venue: string | null;
  status: string;
  description: string | null;
}

export async function getSchoolCalendarFeed(options?: {
  actor?: VerifiedSchoolActor;
  workspace?: ResolvedSchoolWorkspaceReady;
  monthIso?: string | null;
  category?: string | null;
  branchFilterId?: string | null;
}) {
  const ws = await resolveReady(options);
  const perms = new Set(ws.context.permissions);
  if (!perms.has("school.calendar.view") && !perms.has("school.cms.view")) {
    throw new SchoolErpError("Calendar viewing is not authorized.", 403, "FORBIDDEN");
  }

  const baseDate =
    options?.monthIso && /^\d{4}-\d{2}$/.test(options.monthIso)
      ? new Date(`${options.monthIso}-01T00:00:00.000Z`)
      : new Date();
  const windowStart = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() - 1, 1));
  const windowEnd = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() + 2, 0, 23, 59, 59));

  const authorizedIds = ws.context.authorizedBranchIds;
  let targetBranchId: string | null =
    ws.context.branchScopeMode === "SINGLE_BRANCH" ? ws.context.branchId : null;
  if (!targetBranchId && options?.branchFilterId && authorizedIds.includes(options.branchFilterId)) {
    targetBranchId = options.branchFilterId;
  }

  const branchNameMap = new Map(ws.authorizedBranches.map((b) => [b.id, b.name]));

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      branchId: targetBranchId ?? undefined,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      const [events, calEntries, academicItems, academicHolidays, extraLeaves] = await Promise.all([
        (targetBranchId
          ? tx.$queryRaw<
              Array<{
                id: string;
                branch_id: string | null;
                title: string;
                category: string;
                start_at: Date;
                end_at: Date | null;
                venue: string | null;
                summary: string | null;
                status: string;
              }>
            >`
              SELECT "id", "branch_id", "title", "category", "start_at", "end_at", "venue", "summary", "status"::text AS status
              FROM "school_events"
              WHERE "school_id" = ${ws.context.schoolId}::uuid
                AND "archived_at" IS NULL
                AND ("branch_id" IS NULL OR "branch_id" = ${targetBranchId}::uuid)
                AND "start_at" >= ${windowStart}::timestamptz
                AND "start_at" <= ${windowEnd}::timestamptz
              ORDER BY "start_at" ASC
              LIMIT 100
            `
          : tx.$queryRaw<
              Array<{
                id: string;
                branch_id: string | null;
                title: string;
                category: string;
                start_at: Date;
                end_at: Date | null;
                venue: string | null;
                summary: string | null;
                status: string;
              }>
            >`
              SELECT "id", "branch_id", "title", "category", "start_at", "end_at", "venue", "summary", "status"::text AS status
              FROM "school_events"
              WHERE "school_id" = ${ws.context.schoolId}::uuid
                AND "archived_at" IS NULL
                AND "start_at" >= ${windowStart}::timestamptz
                AND "start_at" <= ${windowEnd}::timestamptz
              ORDER BY "start_at" ASC
              LIMIT 100
            `
        ).catch(() => []),
        (targetBranchId
          ? tx.$queryRaw<
              Array<{
                id: string;
                branch_id: string | null;
                title: string;
                category: string;
                entry_date: Date;
                end_date: Date | null;
                is_all_day: boolean;
                description: string | null;
                status: string;
              }>
            >`
              SELECT "id", "branch_id", "title", "category", "entry_date", "end_date", "is_all_day", "description", "status"::text AS status
              FROM "school_calendar_entries"
              WHERE "school_id" = ${ws.context.schoolId}::uuid
                AND "archived_at" IS NULL
                AND ("branch_id" IS NULL OR "branch_id" = ${targetBranchId}::uuid)
                AND "entry_date" >= ${windowStart.toISOString().slice(0, 10)}::date
                AND "entry_date" <= ${windowEnd.toISOString().slice(0, 10)}::date
              ORDER BY "entry_date" ASC
              LIMIT 100
            `
          : tx.$queryRaw<
              Array<{
                id: string;
                branch_id: string | null;
                title: string;
                category: string;
                entry_date: Date;
                end_date: Date | null;
                is_all_day: boolean;
                description: string | null;
                status: string;
              }>
            >`
              SELECT "id", "branch_id", "title", "category", "entry_date", "end_date", "is_all_day", "description", "status"::text AS status
              FROM "school_calendar_entries"
              WHERE "school_id" = ${ws.context.schoolId}::uuid
                AND "archived_at" IS NULL
                AND "entry_date" >= ${windowStart.toISOString().slice(0, 10)}::date
                AND "entry_date" <= ${windowEnd.toISOString().slice(0, 10)}::date
              ORDER BY "entry_date" ASC
              LIMIT 100
            `
        ).catch(() => []),
        tx.$queryRaw<
          Array<{ id: string; branch_id: string | null; title: string; category: string; visibility: string; start_at: Date; end_at: Date; is_all_day: boolean; description: string | null }>
        >`
          SELECT "id"::text, "branch_id"::text, "title", "category"::text, "visibility"::text, "start_at", "end_at", "is_all_day", "description"
          FROM "academic_calendar_items"
          WHERE "school_id" = ${ws.context.schoolId}::uuid
            AND (${targetBranchId ?? null}::uuid IS NULL OR "branch_id" IS NULL OR "branch_id" = ${targetBranchId ?? null}::uuid)
            AND (
              ${perms.has("attendance.mark") || perms.has("employees.view") || perms.has("school.cms.events.manage") || perms.has("timetable.manage")}::boolean
              OR "visibility"::text <> 'INTERNAL'
            )
            AND "start_at" >= ${windowStart}::timestamptz
            AND "start_at" <= ${windowEnd}::timestamptz
          ORDER BY "start_at" ASC
          LIMIT 100
        `.catch(() => []),
        tx.$queryRaw<
          Array<{ id: string; branch_id: string | null; title: string; holiday_type: string; start_date: Date; end_date: Date; is_working_override: boolean; description: string | null }>
        >`
          SELECT "id"::text, "branch_id"::text, "title", "holiday_type", "start_date", "end_date", "is_working_override", "description"
          FROM "academic_holidays"
          WHERE "school_id" = ${ws.context.schoolId}::uuid
            AND (${targetBranchId ?? null}::uuid IS NULL OR "branch_id" IS NULL OR "branch_id" = ${targetBranchId ?? null}::uuid)
            AND "start_date" >= ${windowStart.toISOString().slice(0, 10)}::date
            AND "start_date" <= ${windowEnd.toISOString().slice(0, 10)}::date
          ORDER BY "start_date" ASC
          LIMIT 100
        `.catch(() => []),
        perms.has("leave.view")
          ? tx.$queryRaw<
              Array<{
                id: string;
                start_date: string;
                end_date: string;
                branch_id: string;
                leave_name: string;
                display_name: string;
              }>
            >`
              SELECT l."id"::text, l."start_date"::text, l."end_date"::text, l."branch_id"::text, lt."name" AS "leave_name", e."display_name"
              FROM "leave_applications" l
              JOIN "leave_types" lt ON lt."id" = l."leave_type_id" AND lt."school_id" = l."school_id"
              JOIN "employees" e ON e."id" = l."employee_id" AND e."school_id" = l."school_id"
              WHERE l."school_id" = ${ws.context.schoolId}::uuid
                AND l."applicant_kind" = 'EMPLOYEE'
                AND l."status" = 'APPROVED'
                AND (${targetBranchId ?? null}::uuid IS NULL OR l."branch_id" = ${targetBranchId ?? null}::uuid)
                AND l."start_date" <= ${windowEnd.toISOString().slice(0, 10)}::date
                AND l."end_date" >= ${windowStart.toISOString().slice(0, 10)}::date
              ORDER BY l."start_date" ASC
              LIMIT 50
            `.catch(() => [])
          : Promise.resolve([]),
      ]);

      const approvedLeaveItems = extraLeaves ?? [];

      const combined: CalendarEventItem[] = [
        ...events.map((e) => ({
          id: e.id,
          source: "PUBLIC_EVENT" as const,
          title: e.title,
          category: e.category,
          startAt: new Date(e.start_at).toISOString(),
          endAt: e.end_at ? new Date(e.end_at).toISOString() : null,
          isAllDay: false,
          branchId: e.branch_id,
          branchName: e.branch_id ? (branchNameMap.get(e.branch_id) ?? "Branch") : "All campuses",
          venue: e.venue,
          status: e.status,
          description: e.summary,
        })),
        ...calEntries.map((c) => ({
          id: c.id,
          source: "ACADEMIC_CALENDAR" as const,
          title: c.title,
          category: c.category,
          startAt: new Date(c.entry_date).toISOString(),
          endAt: c.end_date ? new Date(c.end_date).toISOString() : null,
          isAllDay: c.is_all_day,
          branchId: c.branch_id,
          branchName: c.branch_id ? (branchNameMap.get(c.branch_id) ?? "Branch") : "All campuses",
          venue: null,
          status: c.status,
          description: c.description,
        })),
        ...academicItems.map((item) => ({
          id: item.id,
          source: "INTERNAL_ACADEMIC_CALENDAR" as const,
          title: item.title,
          category: item.category,
          startAt: new Date(item.start_at).toISOString(),
          endAt: new Date(item.end_at).toISOString(),
          isAllDay: item.is_all_day,
          branchId: item.branch_id,
          branchName: item.branch_id ? (branchNameMap.get(item.branch_id) ?? "Branch") : "All campuses",
          venue: item.visibility === "INTERNAL" ? "Internal Staff/ERP Only" : "Campus",
          status: item.visibility,
          description: item.description,
        })),
        ...academicHolidays.map((h) => ({
          id: h.id,
          source: "ACADEMIC_HOLIDAY" as const,
          title: h.is_working_override ? `Special Working Day: ${h.title}` : h.title,
          category: h.holiday_type,
          startAt: new Date(h.start_date).toISOString(),
          endAt: new Date(h.end_date).toISOString(),
          isAllDay: true,
          branchId: h.branch_id,
          branchName: h.branch_id ? (branchNameMap.get(h.branch_id) ?? "Branch") : "All campuses",
          venue: null,
          status: h.is_working_override ? "WORKING_OVERRIDE" : "HOLIDAY",
          description: h.description,
        })),
        ...approvedLeaveItems.map((l) => ({
          id: `leave:${l.id}`,
          source: "EMPLOYEE_LEAVE" as const,
          title: `Approved Leave: ${l.display_name}`,
          category: l.leave_name,
          startAt: new Date(l.start_date).toISOString(),
          endAt: new Date(l.end_date).toISOString(),
          isAllDay: true,
          branchId: l.branch_id,
          branchName: branchNameMap.get(l.branch_id) ?? "Branch",
          venue: "Staff Leave",
          status: "APPROVED",
          description: null,
        })),
      ]
        .filter((item) => !options?.category || item.category.toLowerCase() === options.category.toLowerCase())
        .sort((a, b) => a.startAt.localeCompare(b.startAt));

      return {
        monthIso: `${baseDate.getUTCFullYear()}-${String(baseDate.getUTCMonth() + 1).padStart(2, "0")}`,
        items: combined,
        plannedSources: [
          { key: "exam_schedules", label: "Examination schedules", phase: "Phase 23" },
          { key: "homework_deadlines", label: "Homework deadlines", phase: "Phase 22" },
          { key: "fee_due_dates", label: "Fee installment due dates", phase: "Phase 21" },
        ],
      };
    },
  );
}

// ================================ 3. PENDING TASKS & SETUP CHECKLIST ================================

export interface PendingActionItem {
  id: string;
  category:
    | "ADMISSION_REVIEW"
    | "CMS_APPROVAL"
    | "WEBSITE_PUBLICATION"
    | "SUPPORT_RESPONSE"
    | "SUBSCRIPTION_RENEWAL"
    | "ATTENDANCE_SUBMISSION"
    | "LEAVE_APPROVAL"
    | "AUTOMATION_TASK"
    | "AUTOMATION_APPROVAL"
    | "SCHOOL_SETUP";
  title: string;
  description: string;
  priority: "HIGH" | "NORMAL";
  actionHref: string;
  actionLabel: string;
  createdAt: string | null;
}

export async function getSchoolSetupChecklistData(options?: {
  actor?: VerifiedSchoolActor;
  workspace?: ResolvedSchoolWorkspaceReady;
}) {
  const ws = await resolveReady(options);
  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      const [
        profile,
        website,
        subscription,
        verifiedDomains,
        twoFactorCount,
        membershipCount,
        schoolApp,
        acCountRows,
        subjCountRows,
        pubTtRows,
        calendarRows,
        studentRows,
        attendanceRows,
        feeStructureRows,
        examRows,
      ] = await Promise.all([
        tx.schoolProfile.findUnique({ where: { schoolId: ws.context.schoolId } }),
        tx.website.findUnique({ where: { schoolId: ws.context.schoolId } }),
        tx.schoolSubscription.findFirst({ where: { schoolId: ws.context.schoolId }, orderBy: { createdAt: "desc" } }),
        tx.domain.count({ where: { schoolId: ws.context.schoolId, verificationStatus: "VERIFIED" } }),
        tx.twoFactorMethod.count({ where: { userId: ws.context.userId, isEnabled: true } }),
        tx.schoolMembership.count({ where: { schoolId: ws.context.schoolId, status: "ACTIVE" } }),
        tx.schoolApplication.findFirst({ where: { schoolId: ws.context.schoolId }, select: { id: true, status: true } }),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS "cnt" FROM "academic_classes" WHERE "school_id" = ${ws.context.schoolId}::uuid AND "archived_at" IS NULL`.catch(() => [{ cnt: 0n }]),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS "cnt" FROM "subjects" WHERE "school_id" = ${ws.context.schoolId}::uuid AND "archived_at" IS NULL`.catch(() => [{ cnt: 0n }]),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS "cnt" FROM "timetable_publications" WHERE "school_id" = ${ws.context.schoolId}::uuid AND "is_active" = true`.catch(() => [{ cnt: 0n }]),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS "cnt" FROM "school_calendar_events" WHERE "school_id" = ${ws.context.schoolId}::uuid`.catch(() => [{ cnt: 0n }]),
        tx.student.count({ where: { schoolId: ws.context.schoolId, archivedAt: null } }),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS "cnt" FROM "attendance_records" WHERE "school_id" = ${ws.context.schoolId}::uuid`.catch(() => [{ cnt: 0n }]),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS "cnt" FROM "fee_structures" WHERE "school_id" = ${ws.context.schoolId}::uuid AND "archived_at" IS NULL`.catch(() => [{ cnt: 0n }]),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS "cnt" FROM "examinations" WHERE "school_id" = ${ws.context.schoolId}::uuid`.catch(() => [{ cnt: 0n }]),
      ]);

      const currentSteps = [
        {
          key: "school_profile",
          label: "Complete school profile",
          description: "Legal school name, education board, and verified contact email or phone.",
          completed: Boolean(profile?.legalName && profile?.educationBoard && (profile?.email || profile?.phone)),
          required: true,
          href: "/portal/settings/school",
        },
        {
          key: "branding",
          label: "Upload school logo branding",
          description: "Upload a public BRANDING logo asset for portal header identity.",
          completed: Boolean(profile?.logoAssetId),
          required: true,
          href: "/portal/settings/branding",
        },
        {
          key: "primary_branch",
          label: "Verify primary branch",
          description: "At least one active primary campus branch configured.",
          completed: ws.authorizedBranches.some((b) => b.isPrimary),
          required: true,
          href: "/portal/settings/branches",
        },
        {
          key: "academic_session",
          label: "Confirm active academic session",
          description: "Configure and designate the school's current academic session.",
          completed: Boolean(ws.availableSessions.some((s) => s.isCurrent)),
          required: true,
          href: "/portal/settings/academic-sessions",
        },
        {
          key: "owner_role",
          label: "School Owner / Admin governance",
          description: "Authorized leadership role active on this school.",
          completed: ws.context.roleKeys.length > 0,
          required: true,
          href: "/portal/settings/roles",
        },
        {
          key: "account_security",
          label: "Account two-factor & security",
          description: "Configure authenticator security on privileged accounts.",
          completed: twoFactorCount > 0 || !ws.user.requiresTwoFactor,
          required: true,
          href: "/portal/settings/security",
        },
        {
          key: "website_setup",
          label: "School website configuration",
          description: "Initialize public website pages and navigation in Website Studio.",
          completed: Boolean(website),
          required: false,
          href: "/portal/website",
        },
        {
          key: "subscription",
          label: "Subscription status",
          description: "Ensure active subscription or valid trial coverage.",
          completed: Boolean(subscription && subscription.status !== "SUSPENDED"),
          required: true,
          href: "/portal/billing",
        },
        {
          key: "custom_domain",
          label: "Optional custom domain verification",
          description: "Point and verify a custom school domain with TLS.",
          completed: verifiedDomains > 0,
          required: false,
          href: "/portal/settings/domains",
        },
        {
          key: "classes",
          label: "Configure classes & sections",
          description: "Set up session academic classes, sections, and room capacities.",
          completed: Number(acCountRows[0]?.cnt ?? 0) > 0,
          required: false,
          href: "/portal/classes",
        },
        {
          key: "subjects",
          label: "Define curriculum subjects",
          description: "Create reusable subjects and session curriculum allocations.",
          completed: Number(subjCountRows[0]?.cnt ?? 0) > 0,
          required: false,
          href: "/portal/subjects",
        },
        {
          key: "timetable",
          label: "Generate class timetable",
          description: "Generate or build and publish conflict-free timetables.",
          completed: Number(pubTtRows[0]?.cnt ?? 0) > 0,
          required: false,
          href: "/portal/timetable",
        },
        {
          key: "school_calendar",
          label: "Set up academic calendar & holidays",
          description: "Add term dates, holidays, and school calendar events.",
          completed: Number(calendarRows[0]?.cnt ?? 0) > 0,
          required: false,
          href: "/portal/calendar",
        },
        {
          key: "team_invitations",
          label: "Invite staff & assign branch roles",
          description: "Invite School Admin, teachers, accountants, and staff with branch access.",
          completed: membershipCount > 1,
          required: false,
          href: "/portal/settings/users/invite",
        },
        {
          key: "student_onboarding",
          label: "Enroll or bulk-import students",
          description: "Add students or import verified CSV/Excel rosters without auto-enabling logins.",
          completed: studentRows > 0,
          required: false,
          href: "/portal/students/import",
        },
        {
          key: "mobile_pwa_access",
          label: "Configure PWA & mobile app access",
          description: "Review school branding colors, offline policy, PWA install links, and APK readiness.",
          completed: Boolean(schoolApp && ["CONFIGURED", "READY", "PUBLISHED"].includes(schoolApp.status)),
          required: false,
          href: "/portal/settings/mobile",
        },
      ];

      const futureSteps = [
        {
          key: "attendance_daily",
          label: "Daily student & staff attendance",
          phase: Number(attendanceRows[0]?.cnt ?? 0) > 0 ? "Active" : "Ready to configure",
        },
        {
          key: "fee_structure",
          label: "Configure fee structure & payroll",
          phase: Number(feeStructureRows[0]?.cnt ?? 0) > 0 ? "Active" : "Ready to configure",
        },
        { key: "homework", label: "Homework & study materials", phase: "Enabled via LMS" },
        {
          key: "examinations",
          label: "Examinations & report cards",
          phase: Number(examRows[0]?.cnt ?? 0) > 0 ? "Active" : "Ready to configure",
        },
      ];

      const requiredDone = currentSteps.filter((s) => s.required && s.completed).length;
      const requiredTotal = currentSteps.filter((s) => s.required).length;
      return {
        completionPercent: requiredTotal > 0 ? Math.round((requiredDone / requiredTotal) * 100) : 100,
        requiredDone,
        requiredTotal,
        currentSteps,
        futureSteps,
      };
    },
  );
}

export async function getSchoolPendingTasks(options?: {
  actor?: VerifiedSchoolActor;
  workspace?: ResolvedSchoolWorkspaceReady;
}) {
  const ws = await resolveReady(options);
  const perms = new Set(ws.context.permissions);
  if (!perms.has("school.tasks.view") && !perms.has("school.dashboard.view")) {
    throw new SchoolErpError("Pending tasks view is not authorized.", 403, "FORBIDDEN");
  }

  const singleBranchId = ws.context.branchScopeMode === "SINGLE_BRANCH" ? ws.context.branchId : null;
  const tasks: PendingActionItem[] = [];

  await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      branchId: singleBranchId ?? undefined,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      if (perms.has("school.admission_applications.review") || perms.has("school.admission_applications.view")) {
        const targetBranches = singleBranchId
          ? [singleBranchId]
          : ws.context.hasSchoolWideAccess
            ? null
            : ws.context.authorizedBranchIds;
        if (targetBranches === null || targetBranches.length > 0) {
          const apps = await (
            targetBranches === null
              ? tx.$queryRaw<Array<{ id: string; reference_number: string; student_name: string; applying_class: string; submitted_at: Date }>>`
                  SELECT "id", "reference_number", "student_name", "applying_class", "submitted_at"
                  FROM "admission_applications"
                  WHERE "school_id" = ${ws.context.schoolId}::uuid AND "status" IN ('SUBMITTED', 'UNDER_REVIEW')
                  ORDER BY "submitted_at" ASC
                  LIMIT 15
                `
              : tx.$queryRaw<Array<{ id: string; reference_number: string; student_name: string; applying_class: string; submitted_at: Date }>>`
                  SELECT "id", "reference_number", "student_name", "applying_class", "submitted_at"
                  FROM "admission_applications"
                  WHERE "school_id" = ${ws.context.schoolId}::uuid
                    AND "preferred_branch_id" = ANY(${targetBranches}::uuid[])
                    AND "status" IN ('SUBMITTED', 'UNDER_REVIEW')
                  ORDER BY "submitted_at" ASC
                  LIMIT 15
                `
          ).catch(() => []);
          for (const app of apps) {
            tasks.push({
              id: `admission:${app.id}`,
              category: "ADMISSION_REVIEW",
              title: `Review admission application ${app.reference_number}`,
              description: `${app.student_name} applied for ${app.applying_class}.`,
              priority: "NORMAL",
              actionHref: "/portal/admissions",
              actionLabel: "Review application",
              createdAt: new Date(app.submitted_at).toISOString(),
            });
          }
        }
      }

      if (perms.has("school.cms.content.review") || perms.has("school.cms.content.approve")) {
        const cmsApprovals = await tx.$queryRaw<
          Array<{ id: string; title: string; module_key: string; created_at: Date }>
        >`
          SELECT e."id", e."title", e."module_key", r."created_at"
          FROM "cms_approval_requests" r
          JOIN "cms_content_entries" e ON e."id" = r."entry_id" AND e."school_id" = r."school_id"
          WHERE r."school_id" = ${ws.context.schoolId}::uuid AND r."status" = 'IN_REVIEW'
          ORDER BY r."created_at" ASC
          LIMIT 10
        `.catch(() => []);
        for (const c of cmsApprovals) {
          tasks.push({
            id: `cms:${c.id}`,
            category: "CMS_APPROVAL",
            title: `Approve CMS draft: ${c.title}`,
            description: `Module: ${c.module_key}`,
            priority: "NORMAL",
            actionHref: "/portal/website/cms/approvals",
            actionLabel: "Open approvals",
            createdAt: new Date(c.created_at).toISOString(),
          });
        }
      }

      if (perms.has("school.website.publish")) {
        const pubApprovals = await tx.$queryRaw<
          Array<{ id: string; release_number: number | null; created_at: Date }>
        >`
          SELECT a."id", r."version" AS "release_number", a."created_at"
          FROM "website_publication_approvals" a
          LEFT JOIN "website_releases" r ON r."id" = a."release_id" AND r."school_id" = a."school_id"
          WHERE a."school_id" = ${ws.context.schoolId}::uuid AND a."status" = 'PENDING'
          ORDER BY a."created_at" ASC
          LIMIT 5
        `.catch(() => []);
        for (const p of pubApprovals) {
          tasks.push({
            id: `pub:${p.id}`,
            category: "WEBSITE_PUBLICATION",
            title: `Approve website release v${p.release_number ?? "?"}`,
            description: "Website snapshot is queued for publication sign-off.",
            priority: "HIGH",
            actionHref: "/portal/website/versions",
            actionLabel: "Review release",
            createdAt: new Date(p.created_at).toISOString(),
          });
        }
      }

      if (perms.has("school.support.view_school") || perms.has("school.support.view_own")) {
        const canSchool = perms.has("school.support.view_school");
        const waitingTickets = await tx.supportTicket.findMany({
          where: {
            schoolId: ws.context.schoolId,
            status: "WAITING_FOR_CUSTOMER",
            ...(canSchool ? {} : { createdByUserId: ws.context.userId }),
          },
          orderBy: { lastActivityAt: "desc" },
          take: 10,
          select: { id: true, ticketNumber: true, subject: true, lastActivityAt: true },
        });
        for (const t of waitingTickets) {
          tasks.push({
            id: `ticket:${t.id}`,
            category: "SUPPORT_RESPONSE",
            title: `Reply to ${t.ticketNumber}: ${t.subject}`,
            description: "Platform support is waiting for your confirmation or reply.",
            priority: "HIGH",
            actionHref: `/portal/support/tickets/${t.id}`,
            actionLabel: "Open ticket",
            createdAt: t.lastActivityAt.toISOString(),
          });
        }
      }

      if (perms.has("school.billing.view")) {
        const sub = await tx.schoolSubscription.findFirst({
          where: { schoolId: ws.context.schoolId },
          orderBy: { createdAt: "desc" },
          include: { planVersion: { select: { configuration: true, plan: { select: { code: true } } } } },
        });
        if (sub?.currentPeriodEnd) {
          const daysLeft = Math.ceil((sub.currentPeriodEnd.getTime() - Date.now()) / 86_400_000);
          if (daysLeft <= 21 || sub.status === "PAST_DUE" || sub.status === "SUSPENDED") {
            const planName = (sub.planVersion.configuration as { name?: string } | null)?.name ?? sub.planVersion.plan.code;
            tasks.push({
              id: `renewal:${sub.id}`,
              category: "SUBSCRIPTION_RENEWAL",
              title: sub.status === "SUSPENDED" ? `Resolve suspended ${planName} subscription` : `Subscription renewal in ${Math.max(0, daysLeft)} day(s)`,
              description: `Plan status: ${sub.status} (${sub.billingCycle}).`,
              priority: "HIGH",
              actionHref: "/portal/billing",
              actionLabel: "View billing",
              createdAt: sub.currentPeriodEnd.toISOString(),
            });
          }
        }
      }

      if (perms.has("students.manage_enrollment") || perms.has("students.view")) {
        const unplacedRows = await tx.$queryRaw<
          Array<{ id: string; preferred_display_name: string; admission_number: string; created_at: Date }>
        >`
          SELECT s."id"::text, s."preferred_display_name", s."admission_number", s."created_at"
          FROM "student_enrollments" e
          INNER JOIN "students" s ON s."id" = e."student_id" AND s."school_id" = e."school_id"
          WHERE e."school_id" = ${ws.context.schoolId}::uuid
            AND e."status" = 'PENDING_PLACEMENT'::"StudentEnrollmentStatus"
            AND (${singleBranchId ?? null}::uuid IS NULL OR e."branch_id" = ${singleBranchId ?? null}::uuid)
          ORDER BY e."created_at" ASC
          LIMIT 10
        `.catch(() => []);
        for (const st of unplacedRows) {
          tasks.push({
            id: `placement:${st.id}`,
            category: "ADMISSION_REVIEW",
            title: `Assign class placement for ${st.preferred_display_name}`,
            description: `Admission #${st.admission_number} has PENDING_PLACEMENT status.`,
            priority: "NORMAL",
            actionHref: `/portal/students/${st.id}`,
            actionLabel: "Assign class",
            createdAt: new Date(st.created_at).toISOString(),
          });
        }
      }

      if (perms.has("hr.contracts.manage")) {
        const expiringContracts = await tx.$queryRaw<
          Array<{ id: string; contract_number: string; end_date: string; display_name: string }>
        >`
          SELECT c."id"::text, c."contract_number", c."end_date"::text, e."display_name"
          FROM "employment_contracts" c
          INNER JOIN "employees" e ON e."id" = c."employee_id" AND e."school_id" = c."school_id"
          WHERE c."school_id" = ${ws.context.schoolId}::uuid
            AND c."status" = 'ACTIVE'
            AND c."end_date" IS NOT NULL
            AND c."end_date" <= (CURRENT_DATE + INTERVAL '45 days')
          ORDER BY c."end_date" ASC
          LIMIT 8
        `.catch(() => []);
        for (const c of expiringContracts) {
          tasks.push({
            id: `contract:${c.id}`,
            category: "SCHOOL_SETUP",
            title: `Renew contract ${c.contract_number} for ${c.display_name}`,
            description: `Contract ends on ${c.end_date}.`,
            priority: "HIGH",
            actionHref: "/portal/hr/contracts",
            actionLabel: "Review contract",
            createdAt: null,
          });
        }
      }

      if (perms.has("hr.onboarding.manage")) {
        const pendingOnb = await tx.$queryRaw<Array<{ id: string; display_name: string; started_at: Date }>>`
          SELECT o."id"::text, e."display_name", o."started_at"
          FROM "employee_onboardings" o
          INNER JOIN "employees" e ON e."id" = o."employee_id" AND e."school_id" = o."school_id"
          WHERE o."school_id" = ${ws.context.schoolId}::uuid AND o."status" = 'IN_PROGRESS'
          ORDER BY o."started_at" ASC
          LIMIT 8
        `.catch(() => []);
        for (const o of pendingOnb) {
          tasks.push({
            id: `onboarding:${o.id}`,
            category: "SCHOOL_SETUP",
            title: `Complete onboarding checklist for ${o.display_name}`,
            description: "New employee onboarding has open required checklist tasks.",
            priority: "NORMAL",
            actionHref: "/portal/hr/onboarding",
            actionLabel: "Open onboarding",
            createdAt: new Date(o.started_at).toISOString(),
          });
        }
      }

      if (perms.has("attendance.approve") || perms.has("attendance.submit")) {
        const pendingAttSessions = await tx.$queryRaw<Array<{ id: string; attendance_date: string }>>`
          SELECT "id"::text, "attendance_date"::text
          FROM "student_attendance_sessions"
          WHERE "school_id" = ${ws.context.schoolId}::uuid
            AND "submission_state" = 'DRAFT'
            AND (${singleBranchId ?? null}::uuid IS NULL OR "branch_id" = ${singleBranchId ?? null}::uuid)
          ORDER BY "attendance_date" DESC
          LIMIT 6
        `.catch(() => []);
        for (const s of pendingAttSessions) {
          tasks.push({
            id: `att-sub:${s.id}`,
            category: "ATTENDANCE_SUBMISSION",
            title: `Submit draft attendance register (${s.attendance_date})`,
            description: "Class daily or period attendance remains in draft status.",
            priority: "HIGH",
            actionHref: "/portal/attendance",
            actionLabel: "Open register",
            createdAt: null,
          });
        }
      }

      if (perms.has("leave.approve")) {
        const pendingLeaves = await tx.$queryRaw<Array<{ id: string; start_date: string; created_at: Date }>>`
          SELECT "id"::text, "start_date"::text, "created_at"
          FROM "leave_applications"
          WHERE "school_id" = ${ws.context.schoolId}::uuid
            AND "status" IN ('SUBMITTED', 'PENDING_APPROVAL')
            AND (${singleBranchId ?? null}::uuid IS NULL OR "branch_id" = ${singleBranchId ?? null}::uuid)
          ORDER BY "created_at" ASC
          LIMIT 8
        `.catch(() => []);
        for (const lv of pendingLeaves) {
          tasks.push({
            id: `leave-app:${lv.id}`,
            category: "LEAVE_APPROVAL",
            title: `Review leave request starting ${lv.start_date}`,
            description: "Employee or student leave application is awaiting workflow approval.",
            priority: "HIGH",
            actionHref: "/portal/leave",
            actionLabel: "Review leave",
            createdAt: new Date(lv.created_at).toISOString(),
          });
        }
      }

      if (perms.has("school.automation.view") || perms.has("school.automation.approve")) {
        const autoApprovals = await tx.$queryRaw<
          Array<{ id: string; title: string; description: string | null; created_at: Date }>
        >`
          SELECT "id"::text, "title", "description", "created_at"
          FROM "auto_approval_requests"
          WHERE "school_id" = ${ws.context.schoolId}::uuid
            AND "status" = 'PENDING'::"AutomationApprovalStatus"
            AND (${singleBranchId ?? null}::uuid IS NULL OR "branch_id" = ${singleBranchId ?? null}::uuid)
          ORDER BY "created_at" ASC
          LIMIT 8
        `.catch(() => []);
        for (const ap of autoApprovals) {
          tasks.push({
            id: `auto-app:${ap.id}`,
            category: "AUTOMATION_APPROVAL",
            title: ap.title,
            description: ap.description ?? "Automation workflow step requires human sign-off.",
            priority: "HIGH",
            actionHref: "/portal/automation/approvals",
            actionLabel: "Review approval",
            createdAt: new Date(ap.created_at).toISOString(),
          });
        }
      }

      if (perms.has("school.automation.view") || perms.has("school.tasks.view")) {
        const autoTasks = await tx.$queryRaw<
          Array<{ id: string; title: string; description: string | null; priority: string; created_at: Date }>
        >`
          SELECT "id"::text, "title", "description", "priority", "created_at"
          FROM "auto_tasks"
          WHERE "school_id" = ${ws.context.schoolId}::uuid
            AND "status" = 'OPEN'
            AND (${singleBranchId ?? null}::uuid IS NULL OR "branch_id" = ${singleBranchId ?? null}::uuid)
          ORDER BY "created_at" DESC
          LIMIT 8
        `.catch(() => []);
        for (const at of autoTasks) {
          tasks.push({
            id: `auto-task:${at.id}`,
            category: "AUTOMATION_TASK",
            title: at.title,
            description: at.description ?? "Task generated by workflow automation.",
            priority: at.priority === "URGENT" || at.priority === "HIGH" ? "HIGH" : "NORMAL",
            actionHref: "/portal/automation/executions",
            actionLabel: "Open workflow task",
            createdAt: new Date(at.created_at).toISOString(),
          });
        }
      }
    },
  );

  if (perms.has("school.update") || perms.has("settings.update")) {
    const setup = await getSchoolSetupChecklistData({ workspace: ws });
    for (const step of setup.currentSteps.filter((s) => s.required && !s.completed)) {
      tasks.push({
        id: `setup:${step.key}`,
        category: "SCHOOL_SETUP",
        title: step.label,
        description: step.description,
        priority: "NORMAL",
        actionHref: step.href,
        actionLabel: "Complete step",
        createdAt: null,
      });
    }
  }

  return {
    items: tasks,
    plannedWorkflows: [
      { key: "exam_marks_entry", label: "Examination marks entry & moderation", phase: "Phase 23" },
      { key: "homework_review", label: "Homework submission review", phase: "Phase 22" },
      { key: "fee_followups", label: "Overdue student fee follow-ups", phase: "Phase 21" },
    ],
  };
}

// ================================ 4. NOTIFICATIONS INBOX & PREFS ================================

export async function listSchoolNotifications(
  actor: VerifiedSchoolActor,
  rawQuery?: unknown,
) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("school.notifications.view") && !perms.has("school.dashboard.view")) {
    throw new SchoolErpError("Notifications access denied.", 403, "FORBIDDEN");
  }
  const filter = notificationListFilterSchema.parse(rawQuery ?? {});

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      // Load user notification preferences and authoritative counts to idempotently upsert derived inbox items
      const [prefRows, announcements] = await Promise.all([
        tx.$queryRaw<Array<{ in_app_enabled: boolean; categories: unknown }>>`
          SELECT "in_app_enabled", "categories" FROM "notification_preferences"
          WHERE "school_id" = ${ws.context.schoolId}::uuid AND "user_id" = ${ws.context.userId}::uuid
          LIMIT 1
        `.catch(() => []),
        tx.platformAnnouncement.findMany({
          where: {
            status: "PUBLISHED",
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          orderBy: { publishedAt: "desc" },
          take: 5,
          select: { id: true, title: true, body: true, priority: true },
        }),
      ]);

      const inAppEnabled = prefRows[0]?.in_app_enabled ?? true;
      const categoryPrefs = (prefRows[0]?.categories && typeof prefRows[0].categories === "object"
        ? prefRows[0].categories
        : {}) as Record<string, boolean>;

      if (inAppEnabled) {
        const [appRows, cmsRows, pubRows, ticketCount] = await Promise.all([
          perms.has("school.admission_applications.view")
            ? tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS cnt FROM "admission_applications" WHERE "school_id" = ${ws.context.schoolId}::uuid AND "status" IN ('SUBMITTED', 'UNDER_REVIEW')`.catch(() => [{ cnt: 0n }])
            : Promise.resolve([{ cnt: 0n }]),
          perms.has("school.cms.content.review") || perms.has("school.cms.content.approve")
            ? tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS cnt FROM "cms_approval_requests" WHERE "school_id" = ${ws.context.schoolId}::uuid AND "status" = 'IN_REVIEW'`.catch(() => [{ cnt: 0n }])
            : Promise.resolve([{ cnt: 0n }]),
          perms.has("school.website.publish")
            ? tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS cnt FROM "website_publication_approvals" WHERE "school_id" = ${ws.context.schoolId}::uuid AND "status" = 'PENDING'`.catch(() => [{ cnt: 0n }])
            : Promise.resolve([{ cnt: 0n }]),
          perms.has("school.support.view_school") || perms.has("school.support.view_own")
            ? tx.supportTicket.count({
                where: {
                  schoolId: ws.context.schoolId,
                  status: "WAITING_FOR_CUSTOMER",
                  ...(perms.has("school.support.view_school") ? {} : { createdByUserId: ws.context.userId }),
                },
              })
            : Promise.resolve(0),
        ]);

        const seeds = buildDerivedNotificationSeeds({
          pendingApplicationsCount: Number(appRows[0]?.cnt ?? 0n),
          pendingCmsApprovalsCount: Number(cmsRows[0]?.cnt ?? 0n),
          pendingPublicationApprovalsCount: Number(pubRows[0]?.cnt ?? 0n),
          waitingSupportTicketsCount: ticketCount,
          announcements: announcements.map((a) => ({
            id: a.id,
            title: a.title,
            body: a.body,
            priority: a.priority,
          })),
        });

        for (const seed of seeds) {
          if (categoryPrefs[seed.category] === false) continue;
          await tx.$executeRaw`
            INSERT INTO "school_notifications" (
              "id", "school_id", "branch_id", "recipient_user_id", "category", "severity",
              "title", "body", "action_href", "entity_type", "entity_id", "dedupe_key"
            ) VALUES (
              ${randomUUID()}::uuid, ${ws.context.schoolId}::uuid, ${seed.branchId ?? null}::uuid, ${ws.context.userId}::uuid,
              ${seed.category}, ${seed.severity}, ${seed.title}, ${seed.body},
              ${sanitizeNotificationActionHref(seed.actionHref)}, ${seed.entityType}, ${seed.entityId}, ${seed.dedupeKey}
            )
            ON CONFLICT ("school_id", "recipient_user_id", "dedupe_key") DO NOTHING
          `.catch(() => undefined);
        }
      }

      const libraryOnly = filter.category === "library";
      const [rows, unreadRows] = await Promise.all([
        tx.$queryRaw<
          Array<{
            id: string;
            category: string;
            severity: string;
            title: string;
            body: string;
            action_href: string | null;
            read_at: Date | null;
            created_at: Date;
          }>
        >`
          SELECT "id", "category", "severity", "title", "body", "action_href", "read_at", "created_at"
          FROM "school_notifications"
          WHERE "school_id" = ${ws.context.schoolId}::uuid
            AND "recipient_user_id" = ${ws.context.userId}::uuid
            AND (NOT ${libraryOnly} OR LOWER("category") = 'library')
            AND (NOT ${libraryOnly && filter.unreadOnly} OR "read_at" IS NULL)
          ORDER BY "created_at" DESC, "id" DESC
          LIMIT ${libraryOnly ? filter.pageSize : 100}
          OFFSET ${libraryOnly ? filter.page * filter.pageSize : 0}
        `.catch(() => []),
        tx.$queryRaw<Array<{ cnt: bigint; total:bigint }>>`
          SELECT COUNT(*) FILTER (WHERE "read_at" IS NULL)::bigint AS cnt, COUNT(*)::bigint AS total
          FROM "school_notifications"
          WHERE "school_id" = ${ws.context.schoolId}::uuid
            AND "recipient_user_id" = ${ws.context.userId}::uuid
            AND (NOT ${libraryOnly} OR LOWER("category") = 'library')
        `.catch(() => [{ cnt: 0n,total:0n }]),
      ]);

      const filtered = rows.filter((n) => {
        if (filter.unreadOnly && n.read_at !== null) return false;
        if (filter.category && n.category.toLowerCase() !== filter.category) return false;
        return true;
      });

      const paged = libraryOnly ? filtered : filtered.slice(filter.page * filter.pageSize, (filter.page + 1) * filter.pageSize);
      return {
        items: paged.map((n) => ({
          id: n.id,
          category: n.category,
          severity: n.severity,
          title: n.title,
          body: n.body,
          actionHref: sanitizeNotificationActionHref(n.action_href),
          isRead: n.read_at !== null,
          readAt: n.read_at ? new Date(n.read_at).toISOString() : null,
          createdAt: new Date(n.created_at).toISOString(),
        })),
        total: libraryOnly ? Number(filter.unreadOnly ? unreadRows[0]?.cnt : unreadRows[0]?.total) : filtered.length,
        unreadCount: Number(unreadRows[0]?.cnt ?? 0n),
        page: filter.page,
        pageSize: filter.pageSize,
      };
    },
  );
}

export async function markSchoolNotificationRead(actor: VerifiedSchoolActor, notificationId: string) {
  const ws = await resolveReady({ actor });
  if (!z.uuid().safeParse(notificationId).success) {
    throw new SchoolErpError("Invalid notification ID.", 400, "INVALID_INPUT");
  }
  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      const updated = await tx.$executeRaw`
        UPDATE "school_notifications"
        SET "read_at" = COALESCE("read_at", CURRENT_TIMESTAMP)
        WHERE "id" = ${notificationId}::uuid
          AND "school_id" = ${ws.context.schoolId}::uuid
          AND "recipient_user_id" = ${ws.context.userId}::uuid
      `;
      if (updated === 0) {
        throw new SchoolErpError("Notification not found.", 404, "NOT_FOUND");
      }
      return { updated: true, notificationId };
    },
  );
}

export async function markAllSchoolNotificationsRead(actor: VerifiedSchoolActor) {
  const ws = await resolveReady({ actor });
  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      const updated = await tx.$executeRaw`
        UPDATE "school_notifications"
        SET "read_at" = CURRENT_TIMESTAMP
        WHERE "school_id" = ${ws.context.schoolId}::uuid
          AND "recipient_user_id" = ${ws.context.userId}::uuid
          AND "read_at" IS NULL
      `;
      return { markedReadCount: Number(updated) };
    },
  );
}

export async function getSchoolNotificationPreferences(actor: VerifiedSchoolActor) {
  const ws = await resolveReady({ actor });
  const rows = await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) =>
      tx.$queryRaw<Array<{ in_app_enabled: boolean; email_enabled: boolean; categories: unknown }>>`
        SELECT "in_app_enabled", "email_enabled", "categories"
        FROM "notification_preferences"
        WHERE "school_id" = ${ws.context.schoolId}::uuid AND "user_id" = ${ws.context.userId}::uuid
        LIMIT 1
      `.catch(() => []),
  );
  const existing = rows[0];
  const categoryMap = (existing?.categories && typeof existing.categories === "object"
    ? existing.categories
    : {}) as Record<string, boolean>;
  const defaults: Record<string, boolean> = {};
  for (const cat of activeNotificationCategories) {
    defaults[cat] = categoryMap[cat] ?? true;
  }

  return {
    inAppEnabled: existing?.in_app_enabled ?? true,
    emailEnabled: existing?.email_enabled ?? true,
    categories: defaults,
    registry: notificationCategoryRegistry,
  };
}

export async function updateSchoolNotificationPreferences(actor: VerifiedSchoolActor, rawBody: unknown) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (
    !perms.has("school.notifications.manage_preferences") &&
    !perms.has("school.notifications.view") &&
    !perms.has("school.dashboard.view")
  ) {
    throw new SchoolErpError("Updating notification preferences is not authorized.", 403, "FORBIDDEN");
  }
  const parsed = notificationPreferenceInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new SchoolErpError("Invalid notification preferences payload.", 400, "INVALID_INPUT");
  }

  await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      await tx.$executeRaw`
        INSERT INTO "notification_preferences" (
          "id", "school_id", "user_id", "in_app_enabled", "email_enabled", "categories", "updated_at"
        ) VALUES (
          ${randomUUID()}::uuid, ${ws.context.schoolId}::uuid, ${ws.context.userId}::uuid,
          ${parsed.data.inAppEnabled}, ${parsed.data.emailEnabled},
          ${JSON.stringify(parsed.data.categories)}::jsonb, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("school_id", "user_id") DO UPDATE SET
          "in_app_enabled" = EXCLUDED."in_app_enabled",
          "email_enabled" = EXCLUDED."email_enabled",
          "categories" = EXCLUDED."categories",
          "updated_at" = CURRENT_TIMESTAMP
      `;
    },
  );
  return getSchoolNotificationPreferences(actor);
}

// ================================ 5. SCHOOL PROFILE, BRANCHES, SESSIONS & USERS ================================

export async function getSchoolSettingsOverview(actor: VerifiedSchoolActor) {
  const ws = await resolveReady({ actor });
  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      const [school, profile, settings, brandingAssets] = await Promise.all([
        tx.school.findUnique({ where: { id: ws.context.schoolId } }),
        tx.schoolProfile.findUnique({ where: { schoolId: ws.context.schoolId } }),
        tx.schoolSettings.findUnique({ where: { schoolId: ws.context.schoolId } }),
        tx.fileAsset.findMany({
          where: {
            schoolId: ws.context.schoolId,
            visibility: "PUBLIC",
            lifecycleStatus: "ACTIVE",
            category: { in: ["BRANDING", "WEBSITE"] },
          },
          orderBy: { createdAt: "desc" },
          take: 25,
          select: { id: true, originalFilename: true, mimeType: true, category: true, createdAt: true },
        }),
      ]);
      const regional = extractRegionalSettings(settings?.settings);
      return {
        school: school
          ? {
              id: school.id,
              name: school.name,
              schoolCode: school.schoolCode,
              slug: school.slug,
              status: school.status,
              primaryCountryCode: profile?.countryCode ?? null,
            }
          : null,
        profile,
        regional,
        brandingAssets: brandingAssets.map((a) => ({
          id: a.id,
          filename: a.originalFilename,
          mimeType: a.mimeType,
          category: a.category,
          url: `/api/v1/school/branding/logo?assetId=${a.id}`,
        })),
      };
    },
  );
}

const updateProfileSchema = z
  .object({
    schoolName: z.string().trim().min(2).max(200).optional(),
    legalName: z.string().trim().max(240).nullable().optional(),
    educationBoard: z.string().trim().max(160).nullable().optional(),
    affiliationNumber: z.string().trim().max(100).nullable().optional(),
    email: z.email().max(254).nullable().optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    addressLine1: z.string().trim().max(200).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
    stateProvince: z.string().trim().max(120).nullable().optional(),
    postalCode: z.string().trim().max(24).nullable().optional(),
    logoAssetId: z.uuid().nullable().optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine((v) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: v });
          return true;
        } catch {
          return false;
        }
      })
      .optional(),
    language: z.string().trim().min(2).max(16).optional(),
    currency: z.string().trim().regex(/^[A-Z]{3}$/).optional(),
  })
  .strict();

export async function updateSchoolProfileAndRegional(actor: VerifiedSchoolActor, rawBody: unknown) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("school.update") && !perms.has("settings.update")) {
    throw new SchoolErpError("Updating school settings is not permitted.", 403, "FORBIDDEN");
  }
  const parsed = updateProfileSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new SchoolErpError("Invalid school settings input.", 400, "INVALID_INPUT");
  }
  const input = parsed.data;

  await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: ws.context.schoolId,
      actorId: ws.context.userId,
      actorMembershipId: ws.context.membershipId,
    },
    async (tx) => {
      if (input.logoAssetId) {
        const validLogo = await tx.fileAsset.findFirst({
          where: {
            id: input.logoAssetId,
            schoolId: ws.context.schoolId,
            visibility: "PUBLIC",
            lifecycleStatus: "ACTIVE",
            category: { in: ["BRANDING", "WEBSITE"] },
          },
          select: { id: true },
        });
        if (!validLogo) {
          throw new SchoolErpError("Selected logo must be an active public BRANDING asset owned by this school.", 400, "INVALID_LOGO_ASSET");
        }
      }

      if (input.schoolName) {
        await tx.school.update({
          where: { id: ws.context.schoolId },
          data: { name: input.schoolName },
        });
      }

      await tx.schoolProfile.upsert({
        where: { schoolId: ws.context.schoolId },
        create: {
          id: randomUUID(),
          schoolId: ws.context.schoolId,
          legalName: input.legalName ?? null,
          educationBoard: input.educationBoard ?? null,
          affiliationNumber: input.affiliationNumber ?? null,
          email: input.email ?? null,
          phone: input.phone ?? null,
          addressLine1: input.addressLine1 ?? null,
          city: input.city ?? null,
          stateProvince: input.stateProvince ?? null,
          postalCode: input.postalCode ?? null,
          logoAssetId: input.logoAssetId ?? null,
        },
        update: {
          ...(input.legalName !== undefined ? { legalName: input.legalName } : {}),
          ...(input.educationBoard !== undefined ? { educationBoard: input.educationBoard } : {}),
          ...(input.affiliationNumber !== undefined ? { affiliationNumber: input.affiliationNumber } : {}),
          ...(input.email !== undefined ? { email: input.email } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.addressLine1 !== undefined ? { addressLine1: input.addressLine1 } : {}),
          ...(input.city !== undefined ? { city: input.city } : {}),
          ...(input.stateProvince !== undefined ? { stateProvince: input.stateProvince } : {}),
          ...(input.postalCode !== undefined ? { postalCode: input.postalCode } : {}),
          ...(input.logoAssetId !== undefined ? { logoAssetId: input.logoAssetId } : {}),
        },
      });

      if (input.timezone || input.language || input.currency) {
        const existingSettings = await tx.schoolSettings.findUnique({ where: { schoolId: ws.context.schoolId } });
        const currentObj =
          existingSettings?.settings && typeof existingSettings.settings === "object"
            ? (existingSettings.settings as Record<string, unknown>)
            : {};
        const prevRegional = extractRegionalSettings(currentObj);
        const merged = {
          ...currentObj,
          regional: {
            timezone: input.timezone ?? prevRegional.timezone,
            language: input.language ?? prevRegional.locale,
            currency: input.currency ?? prevRegional.currency,
          },
        };
        await tx.schoolSettings.upsert({
          where: { schoolId: ws.context.schoolId },
          create: { id: randomUUID(), schoolId: ws.context.schoolId, settings: merged as Prisma.InputJsonValue },
          update: { settings: merged as Prisma.InputJsonValue },
        });
      }

      await writeAuditEvent(tx, {
        schoolId: ws.context.schoolId,
        actorId: ws.context.userId,
        actorMembershipId: ws.context.membershipId,
        action: "school.profile.updated",
        entityType: "school_profile",
        entityId: ws.context.schoolId,
        metadata: { updatedFields: Object.keys(input).join(",") },
      });
    },
  );

  await invalidateDashboardCacheForSchool(ws.context.schoolId);
  return getSchoolSettingsOverview(actor);
}

export async function listSchoolBranchesAdmin(actor: VerifiedSchoolActor) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("branches.view") && !perms.has("school.view")) {
    throw new SchoolErpError("Viewing branches is not authorized.", 403, "FORBIDDEN");
  }
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) =>
      tx.branch.findMany({
        where: {
          schoolId: ws.context.schoolId,
          ...(ws.context.hasSchoolWideAccess ? {} : { id: { in: ws.context.authorizedBranchIds } }),
        },
        orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
      }),
  );
}

const createBranchSchema = z
  .object({
    code: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/),
    name: z.string().trim().min(2).max(200),
    email: z.email().max(254).nullable().optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
    stateProvince: z.string().trim().max(120).nullable().optional(),
    timezone: z.string().trim().min(1).max(64).default("UTC"),
  })
  .strict();

export async function createSchoolBranchAdmin(actor: VerifiedSchoolActor, rawBody: unknown) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("branches.create") && !perms.has("branches.manage")) {
    throw new SchoolErpError("Creating school branches is not authorized.", 403, "FORBIDDEN");
  }
  const parsed = createBranchSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new SchoolErpError("Invalid branch configuration.", 400, "INVALID_INPUT");
  }

  const branch = await withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) => {
      const [activeBranches, sub] = await Promise.all([
        tx.branch.count({ where: { schoolId: ws.context.schoolId, isActive: true } }),
        tx.schoolSubscription.findFirst({
          where: { schoolId: ws.context.schoolId, status: { in: ["TRIALING", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"] } },
          orderBy: { createdAt: "desc" },
          include: { planVersion: true },
        }),
      ]);
      const branchLimitRaw = (sub?.planVersion?.configuration as { limits?: Record<string, string | null> } | undefined)?.limits?.branches;
      if (branchLimitRaw && activeBranches >= Number(branchLimitRaw)) {
        throw new SchoolErpError("Branch quota reached for your active subscription plan.", 409, "LIMIT_REACHED");
      }

      const created = await tx.branch.create({
        data: {
          id: randomUUID(),
          schoolId: ws.context.schoolId,
          code: parsed.data.code.toUpperCase(),
          name: parsed.data.name,
          email: parsed.data.email ?? null,
          phone: parsed.data.phone ?? null,
          city: parsed.data.city ?? null,
          stateProvince: parsed.data.stateProvince ?? null,
          timezone: parsed.data.timezone,
          isPrimary: activeBranches === 0,
          isActive: true,
        },
      });

      await writeAuditEvent(tx, {
        schoolId: ws.context.schoolId,
        branchId: created.id,
        actorId: ws.context.userId,
        actorMembershipId: ws.context.membershipId,
        action: "branch.created",
        entityType: "branch",
        entityId: created.id,
        metadata: { code: created.code, name: created.name },
      });

      return created;
    },
  );

  await invalidateDashboardCacheForSchool(ws.context.schoolId);
  return branch;
}

export async function listAcademicSessionsAdmin(actor: VerifiedSchoolActor) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("academic_sessions.view") && !perms.has("school.view")) {
    throw new SchoolErpError("Viewing academic sessions is not authorized.", 403, "FORBIDDEN");
  }
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) =>
      tx.academicSession.findMany({
        where: { schoolId: ws.context.schoolId },
        orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }],
      }),
  );
}

const createSessionSchema = z
  .object({
    code: z.string().trim().min(2).max(32),
    name: z.string().trim().min(2).max(100),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    setCurrent: z.boolean().default(false),
  })
  .strict();

export async function createAcademicSessionAdmin(actor: VerifiedSchoolActor, rawBody: unknown) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("academic_sessions.create") && !perms.has("academic_sessions.manage")) {
    throw new SchoolErpError("Creating academic sessions is not authorized.", 403, "FORBIDDEN");
  }
  const parsed = createSessionSchema.safeParse(rawBody);
  if (!parsed.success || parsed.data.endDate <= parsed.data.startDate) {
    throw new SchoolErpError("Invalid academic session date boundaries.", 400, "INVALID_INPUT");
  }

  const created = await withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) => {
      if (parsed.data.setCurrent) {
        await tx.academicSession.updateMany({
          where: { schoolId: ws.context.schoolId, isCurrent: true },
          data: { isCurrent: false },
        });
      }
      const row = await tx.academicSession.create({
        data: {
          id: randomUUID(),
          schoolId: ws.context.schoolId,
          code: parsed.data.code,
          name: parsed.data.name,
          startDate: new Date(parsed.data.startDate),
          endDate: new Date(parsed.data.endDate),
          isCurrent: parsed.data.setCurrent,
          status: parsed.data.setCurrent ? "ACTIVE" : "PLANNED",
          isLocked: false,
        },
      });
      await writeAuditEvent(tx, {
        schoolId: ws.context.schoolId,
        academicSessionId: row.id,
        actorId: ws.context.userId,
        actorMembershipId: ws.context.membershipId,
        action: "academic_session.created",
        entityType: "academic_session",
        entityId: row.id,
        metadata: { code: row.code, setCurrent: row.isCurrent },
      });
      return row;
    },
  );
  await invalidateDashboardCacheForSchool(ws.context.schoolId);
  return created;
}

export async function updateAcademicSessionAction(
  actor: VerifiedSchoolActor,
  rawBody: unknown,
) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("academic_sessions.update") && !perms.has("academic_sessions.manage")) {
    throw new SchoolErpError("Updating academic sessions is not authorized.", 403, "FORBIDDEN");
  }
  const parsed = z
    .object({
      sessionId: z.uuid(),
      action: z.enum(["SET_CURRENT", "LOCK", "UNLOCK", "ARCHIVE"]),
    })
    .strict()
    .safeParse(rawBody);
  if (!parsed.success) {
    throw new SchoolErpError("Invalid academic session action.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) => {
      const target = await tx.academicSession.findFirst({
        where: { id: parsed.data.sessionId, schoolId: ws.context.schoolId },
      });
      if (!target) {
        throw new SchoolErpError("Academic session not found.", 404, "NOT_FOUND");
      }
      if (parsed.data.action === "SET_CURRENT") {
        await tx.academicSession.updateMany({
          where: { schoolId: ws.context.schoolId, isCurrent: true },
          data: { isCurrent: false },
        });
        return tx.academicSession.update({
          where: { id: target.id },
          data: { isCurrent: true, status: "ACTIVE" },
        });
      }
      if (parsed.data.action === "LOCK") {
        return tx.academicSession.update({ where: { id: target.id }, data: { isLocked: true } });
      }
      if (parsed.data.action === "UNLOCK") {
        return tx.academicSession.update({ where: { id: target.id }, data: { isLocked: false } });
      }
      if (target.isCurrent) {
        throw new SchoolErpError("Cannot archive the globally active academic session.", 409, "CONFLICT");
      }
      return tx.academicSession.update({
        where: { id: target.id },
        data: { status: "ARCHIVED", isLocked: true },
      });
    },
  );
}

export async function listSchoolUsersDirectory(actor: VerifiedSchoolActor) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("users.view")) {
    throw new SchoolErpError("Viewing school users is not authorized.", 403, "FORBIDDEN");
  }
  const singleBranchId =
    ws.context.branchScopeMode === "SINGLE_BRANCH" ? ws.context.branchId : null;

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) =>
      tx.schoolMembership.findMany({
        where: {
          schoolId: ws.context.schoolId,
          ...(singleBranchId
            ? { branches: { some: { branchId: singleBranchId, isActive: true } } }
            : {}),
        },
        orderBy: [{ createdAt: "desc" }],
        take: 100,
        include: {
          user: { select: { id: true, displayName: true, email: true, status: true, lastLoginAt: true } },
          branches: {
            where: { isActive: true },
            include: { branch: { select: { id: true, name: true, code: true } } },
          },
          roleAssignments: {
            where: { status: "ACTIVE" },
            include: { role: { select: { id: true, key: true, displayName: true, context: true } } },
          },
        },
      }),
  );
}

export async function getSchoolUserDetail(actor: VerifiedSchoolActor, targetUserId: string) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("users.view") && actor.userId !== targetUserId) {
    throw new SchoolErpError("User profile view is not authorized.", 403, "FORBIDDEN");
  }
  if (!z.uuid().safeParse(targetUserId).success) {
    throw new SchoolErpError("Invalid user identifier.", 400, "INVALID_INPUT");
  }

  const membership = await withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) =>
      tx.schoolMembership.findFirst({
        where: { schoolId: ws.context.schoolId, userId: targetUserId },
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              status: true,
              preferredLanguage: true,
              timezone: true,
              lastLoginAt: true,
            },
          },
          branches: {
            include: { branch: { select: { id: true, name: true, code: true } } },
          },
          roleAssignments: {
            where: { status: "ACTIVE" },
            include: { role: { select: { id: true, key: true, displayName: true, context: true } } },
          },
        },
      }),
  );

  if (!membership) {
    throw new SchoolErpError("School member not found.", 404, "NOT_FOUND");
  }
  return membership;
}

const inviteUserSchema = z
  .object({
    email: z.email().max(254),
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    membershipType: z.enum(["SCHOOL_EMPLOYEE", "SCHOOL_OWNER"]).default("SCHOOL_EMPLOYEE"),
    roleId: z.uuid(),
    branchIds: z.array(z.uuid()).max(20).default([]),
  })
  .strict();

export async function inviteSchoolUserWithScope(actor: VerifiedSchoolActor, rawBody: unknown) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  if (!perms.has("users.invite") && !perms.has("users.manage")) {
    throw new SchoolErpError("Inviting users is not authorized.", 403, "FORBIDDEN");
  }
  const parsed = inviteUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new SchoolErpError("Invalid user invitation data.", 400, "INVALID_INPUT");
  }

  // Strictly block delegating platform roles or any permission the inviter cannot delegate
  await withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) => {
      const role = await tx.role.findFirst({
        where: {
          ...(await planRoleFilter(tx, ws.context.schoolId)),
          id: parsed.data.roleId,
          context: "SCHOOL",
          isActive: true,
          archivedAt: null,
          OR: [{ schoolId: null }, { schoolId: ws.context.schoolId }],
        },
        include: {
          permissions: { include: { permission: { select: { key: true } } } },
        },
      });
      if (!role || role.key.startsWith("PLATFORM_") || role.key === "SUPER_ADMIN") {
        throw new SchoolErpError("Selected role cannot be assigned inside a school workspace.", 403, "FORBIDDEN");
      }

      if (await roleAtCapacity(tx, ws.context.schoolId, role.isCustom ? role.id : role.key)) {
        throw new SchoolErpError("The selected role has reached its user limit.", 409, "ROLE_LIMIT_REACHED");
      }
      const requestedScope: "BRANCH" | "SCHOOL" = parsed.data.branchIds.length > 0 ? "BRANCH" : "SCHOOL";
      for (const rp of role.permissions) {
        if (!rp.allowedScopes.includes(requestedScope)) {
          throw new SchoolErpError(
            "The selected role does not grant the requested membership scope.",
            403,
            "ROLE_SCOPE_MISMATCH",
          );
        }
        const branchesToAuthorize = requestedScope === "BRANCH" ? parsed.data.branchIds : [undefined];
        for (const branchId of branchesToAuthorize) {
          const canDelegate = await canDelegatePermissionInTransaction(tx, {
            actor,
            permission: rp.permission.key,
            scope: requestedScope,
            branchId,
          });
          if (!canDelegate) {
            throw new SchoolErpError(
              "You cannot invite a user with permissions you are not authorized to delegate.",
              403,
              "DELEGATION_DENIED",
            );
          }
        }
      }

      if (parsed.data.branchIds.length > 0) {
        const validBranches = await tx.branch.findMany({
          where: { id: { in: parsed.data.branchIds }, schoolId: ws.context.schoolId, isActive: true },
          select: { id: true },
        });
        if (validBranches.length !== parsed.data.branchIds.length) {
          throw new SchoolErpError("One or more selected branches are invalid.", 400, "INVALID_BRANCH");
        }
      }
    },
  );

  // Create user + invitation cleanly via Phase 04 auth service (never returning verificationToken)
  await createSchoolInvitation({
    schoolId: ws.context.schoolId,
    email: parsed.data.email,
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    membershipType: parsed.data.membershipType,
  });

  // Attach initial role & authorized branches inside tenant transaction
  await withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) => {
      const invitedMembership = await tx.schoolMembership.findFirst({
        where: {
          schoolId: ws.context.schoolId,
          user: { normalizedEmail: parsed.data.email.trim().toLowerCase() },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, userId: true },
      });
      if (!invitedMembership) return;

      for (let i = 0; i < parsed.data.branchIds.length; i += 1) {
        await tx.branchMembership.create({
          data: {
            id: randomUUID(),
            schoolId: ws.context.schoolId,
            branchId: parsed.data.branchIds[i]!,
            membershipId: invitedMembership.id,
            userId: invitedMembership.userId,
            isPrimary: i === 0,
            isActive: true,
          },
        });
      }

      const invitedRoleAssignment = await tx.schoolRoleAssignment.create({
        data: {
          id: randomUUID(),
          schoolId: ws.context.schoolId,
          membershipId: invitedMembership.id,
           roleId: parsed.data.roleId,
          assignedByMembershipId: ws.context.membershipId,
          status: "ACTIVE",
           reason: "Assigned through an authorized school invitation.",
        },
      });
      await tx.roleAssignmentScope.createMany({
        data: parsed.data.branchIds.length > 0
          ? parsed.data.branchIds.map((branchId) => ({
              id: randomUUID(),
              assignmentId: invitedRoleAssignment.id,
              schoolId: ws.context.schoolId,
              scope: "BRANCH" as const,
              branchId,
            }))
          : [{
              id: randomUUID(),
              assignmentId: invitedRoleAssignment.id,
              schoolId: ws.context.schoolId,
              scope: "SCHOOL" as const,
            }],
      });

      await tx.authorizationVersion.upsert({
        where: { schoolId: ws.context.schoolId },
        create: {
          schoolId: ws.context.schoolId,
          context: "SCHOOL",
          scopeKey: `school:${ws.context.schoolId}`,
          version: 2,
        },
        update: { version: { increment: 1 } },
      });

      await writeAuditEvent(tx, {
        schoolId: ws.context.schoolId,
        actorId: ws.context.userId,
        actorMembershipId: ws.context.membershipId,
        action: "user.invited",
        entityType: "school_membership",
        entityId: invitedMembership.id,
        metadata: { membershipType: parsed.data.membershipType, branchCount: parsed.data.branchIds.length },
      });
    },
  );

  await invalidateDashboardCacheForSchool(ws.context.schoolId);
  return { invited: true, email: parsed.data.email };
}

export async function updateSchoolUserMembership(actor: VerifiedSchoolActor, rawBody: unknown) {
  const ws = await resolveReady({ actor });
  const perms = new Set(ws.context.permissions);
  const parsed = z
    .object({
      membershipId: z.uuid(),
      status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
    })
    .strict()
    .safeParse(rawBody);
  if (!parsed.success) {
    throw new SchoolErpError("Invalid user update request.", 400, "INVALID_INPUT");
  }
  if (parsed.data.status === "SUSPENDED" && !perms.has("users.suspend") && !perms.has("users.manage")) {
    throw new SchoolErpError("Suspending users is not authorized.", 403, "FORBIDDEN");
  }
  if (!perms.has("users.update") && !perms.has("users.manage") && !perms.has("users.suspend")) {
    throw new SchoolErpError("Updating users is not authorized.", 403, "FORBIDDEN");
  }
  if (parsed.data.membershipId === ws.context.membershipId && parsed.data.status === "SUSPENDED") {
    throw new SchoolErpError("You cannot suspend your own active membership.", 409, "CONFLICT");
  }

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: ws.context.schoolId, actorId: ws.context.userId, actorMembershipId: ws.context.membershipId },
    async (tx) => {
      const target = await tx.schoolMembership.findFirst({
        where: { id: parsed.data.membershipId, schoolId: ws.context.schoolId },
      });
      if (!target) throw new SchoolErpError("Membership not found.", 404, "NOT_FOUND");
      const updated = await tx.schoolMembership.update({
        where: { id: target.id },
        data: {
          ...(parsed.data.status
            ? {
                status: parsed.data.status,
                suspendedAt: parsed.data.status === "SUSPENDED" ? new Date() : null,
              }
            : {}),
        },
      });
      await writeAuditEvent(tx, {
        schoolId: ws.context.schoolId,
        actorId: ws.context.userId,
        actorMembershipId: ws.context.membershipId,
        action: "user.membership.updated",
        entityType: "school_membership",
        entityId: target.id,
        metadata: { status: updated.status },
      });
      return { id: updated.id, status: updated.status };
    },
  );
}

export async function getSchoolBrandingLogoFile(
  actor: VerifiedSchoolActor,
  assetId: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!actor.schoolId || !z.uuid().safeParse(assetId).success) return null;
  const asset = await withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId! },
    async (tx) =>
      tx.fileAsset.findFirst({
        where: {
          id: assetId,
          schoolId: actor.schoolId!,
          visibility: "PUBLIC",
          lifecycleStatus: "ACTIVE",
          category: { in: ["BRANDING", "WEBSITE"] },
        },
        select: { storageKey: true, mimeType: true },
      }),
  );
  if (!asset) return null;
  try {
    const absPath = resolveSafeStoragePath(getStorageRoot(), asset.storageKey);
    const buffer = await readFile(absPath);
    return { buffer, mimeType: asset.mimeType };
  } catch {
    return null;
  }
}
