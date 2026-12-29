import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import {
  getAuthSessionFromRawToken,
  listUserSchoolWorkspaces,
  listUserSchoolWorkspacesByUserId,
  SESSION_COOKIE_NAME,
  type AvailableSchoolWorkspace,
} from "@arclivo/auth";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient } from "@arclivo/database/client";
import { TenantAccessError, withTenantTransaction } from "@arclivo/database/tenant";
import {
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import { z } from "zod";
import {
  erpModuleRegistry,
  resolveAuthorizedERPNavigation,
  type NavigationResolutionSection,
} from "@/features/navigation/erp-module-registry";
import type {
  SchoolWebsiteSidebarSummary,
  SchoolWebsiteStatusCode,
} from "@/features/workspace/workspace-types";
import type { AuthorizationGrant } from "@arclivo/permissions";
import { getVerifiedSchoolActor } from "@/server/authorization-context";

export class WorkspaceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "WorkspaceError";
  }
}

export interface SchoolWorkspaceContext {
  userId: string;
  schoolId: string;
  branchId: string | null;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  authorizedBranchIds: string[];
  academicSessionId: string | null;
  membershipId: string;
  roleIds: string[];
  roleKeys: string[];
  roleNames: string[];
  permissions: string[];
  scopedPermissions: string[];
  schoolWidePermissions: string[];
  enabledFeatures: string[];
  timezone: string;
  locale: string;
  currency: string;
  schoolStatus: string;
  hasSchoolWideAccess: boolean;
  policyVersion: number;
  planVersion?: number;
}

export interface SchoolBrandingInfo {
  schoolId: string;
  schoolName: string;
  shortName: string;
  schoolCode: string;
  schoolSlug: string;
  schoolStatus: string;
  monogram: string;
  logoAssetId: string | null;
  logoUrl: string | null;
  tagline: string | null;
  boardAffiliation: string | null;
  mediumOfInstruction: string | null;
  websiteUrl: string | null;
}

export interface AuthorizedBranchSummary {
  id: string;
  code: string;
  name: string;
  isPrimary: boolean;
  city: string | null;
  stateProvince: string | null;
  countryCode: string | null;
  timezone: string | null;
}

export interface AcademicSessionSummary {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  isCurrent: boolean;
  isLocked: boolean;
  isArchived: boolean;
}

export interface WorkspaceUserProfile {
  id: string;
  fullName: string;
  email: string;
  initials: string;
  membershipType: string;
  membershipStatus: string;
  twoFactorVerified: boolean;
  requiresTwoFactor: boolean;
}

export interface ResolvedSchoolWorkspaceReady {
  status: "READY";
  context: SchoolWorkspaceContext;
  user: WorkspaceUserProfile;
  branding: SchoolBrandingInfo;
  currentBranch: AuthorizedBranchSummary | null;
  authorizedBranches: AuthorizedBranchSummary[];
  canSwitchBranch: boolean;
  canViewAllBranches: boolean;
  currentSession: AcademicSessionSummary | null;
  availableSessions: AcademicSessionSummary[];
  canViewHistoricalSessions: boolean;
  isHistoricalSessionViewing: boolean;
  isLockedSessionViewing: boolean;
  availableWorkspaces: AvailableSchoolWorkspace[];
  navigationSections: NavigationResolutionSection[];
  favoriteModuleKeys: string[];
  recentPaths: string[];
  sidebarCollapsed: boolean;
  unreadNotificationCount: number;
  subscriptionSummary: {
    planName: string | null;
    planKey: string | null;
    status: string | null;
    renewsAt: string | null;
  };
  websiteSummary?: SchoolWebsiteSidebarSummary;
  noAuthorizedBranch: boolean;
}

export interface ResolvedSchoolWorkspaceBlocked {
  status:
    | "UNAUTHENTICATED"
    | "NO_SCHOOL"
    | "MEMBERSHIP_INACTIVE"
    | "SCHOOL_NOT_FOUND"
    | "DATABASE_UNAVAILABLE";
  message: string;
  availableWorkspaces: AvailableSchoolWorkspace[];
  schoolName?: string;
}

export type ResolvedSchoolWorkspace = ResolvedSchoolWorkspaceReady | ResolvedSchoolWorkspaceBlocked;

export function buildInitialsMonogram(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && /[A-Za-z0-9]/.test(w));
  if (words.length === 0) return "AR";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ""}${words[words.length - 1]![0] ?? ""}`.toUpperCase();
}

export function extractRegionalSettings(rawSettings: unknown): {
  timezone: string;
  locale: string;
  currency: string;
} {
  const fallback = { timezone: "UTC", locale: "en", currency: "INR" };
  if (!rawSettings || typeof rawSettings !== "object") return fallback;
  const regional = (rawSettings as { regional?: Record<string, unknown> }).regional;
  if (!regional || typeof regional !== "object") return fallback;
  return {
    timezone:
      typeof regional.timezone === "string" && regional.timezone.trim().length > 0
        ? regional.timezone.trim()
        : "UTC",
    locale:
      typeof regional.language === "string" && regional.language.trim().length > 0
        ? regional.language.trim()
        : "en",
    currency:
      typeof regional.currency === "string" && /^[A-Z]{3}$/.test(regional.currency.trim())
        ? regional.currency.trim()
        : "INR",
  };
}

function buildEffectivePermissionSets(
  grants: readonly Pick<AuthorizationGrant, "permissionKey" | "scopes">[],
  denies: readonly Pick<AuthorizationGrant, "permissionKey" | "scopes">[],
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED",
): {
  permissions: Set<string>;
  schoolWidePermissions: Set<string>;
} {
  const schoolDenySet = new Set<string>();
  const branchDenySet = new Set<string>();
  for (const deny of denies) {
    if (deny.scopes.includes("SCHOOL")) schoolDenySet.add(deny.permissionKey);
    if (deny.scopes.includes("BRANCH")) branchDenySet.add(deny.permissionKey);
  }

  const schoolWidePermissions = new Set<string>();
  const permissions = new Set<string>();

  for (const grant of grants) {
    const key = grant.permissionKey;
    const hasSchoolScope = grant.scopes.includes("SCHOOL") && !schoolDenySet.has(key);
    const hasBranchScope =
      grant.scopes.includes("BRANCH") && !schoolDenySet.has(key) && !branchDenySet.has(key);

    if (hasSchoolScope) {
      schoolWidePermissions.add(key);
      permissions.add(key);
    } else if (branchScopeMode === "SINGLE_BRANCH" && hasBranchScope) {
      permissions.add(key);
    } else if (branchScopeMode === "ALL_AUTHORIZED" && hasBranchScope) {
      // Users assigned to multiple authorized branches keep branch-scoped operational
      // visibility across those assigned branches without gaining SCHOOL-only scope.
      permissions.add(key);
    }
  }

  return { permissions, schoolWidePermissions };
}

export async function resolveSchoolWorkspaceContext(options?: {
  actor?: VerifiedSchoolActor | null;
  rawSessionToken?: string | null;
}): Promise<ResolvedSchoolWorkspace> {
  const rawToken =
    options?.rawSessionToken !== undefined
      ? options.rawSessionToken
      : ((await cookies()).get(SESSION_COOKIE_NAME)?.value ?? null);

  let actor = options?.actor;
  if (actor === undefined) {
    actor = await getVerifiedSchoolActor();
  }

  if (!actor && !rawToken) {
    return {
      status: "UNAUTHENTICATED",
      message: "Sign in to access your school ERP workspace.",
      availableWorkspaces: [],
    };
  }

  let availableWorkspaces: AvailableSchoolWorkspace[] = [];
  if (rawToken) {
    try {
      availableWorkspaces = await listUserSchoolWorkspaces(rawToken);
    } catch {
      availableWorkspaces = [];
    }
  } else if (actor?.userId) {
    try {
      availableWorkspaces = await listUserSchoolWorkspacesByUserId(
        actor.userId,
        actor.schoolId ?? null,
      );
    } catch {
      availableWorkspaces = [];
    }
  }

  if (!actor) {
    const session = rawToken ? await getAuthSessionFromRawToken(rawToken).catch(() => null) : null;
    if (!session) {
      return {
        status: "UNAUTHENTICATED",
        message: "Your session has expired or is no longer active.",
        availableWorkspaces: [],
      };
    }
    return {
      status: "NO_SCHOOL",
      message: "Select an authorized school workspace to continue.",
      availableWorkspaces,
    };
  }

  if (!actor.schoolId || !actor.membershipId) {
    return {
      status: "NO_SCHOOL",
      message: "Your current account session is not bound to an active school workspace.",
      availableWorkspaces,
    };
  }

  const prisma = getPrismaClient();
  try {
    return await withTenantTransaction(
      prisma,
      { schoolId: actor.schoolId, actorId: actor.userId },
      async (tx) => {
        const school = await tx.school.findUnique({
          where: { id: actor.schoolId! },
          include: {
            profile: true,
            settings: true,
          },
        });
        const membership = await tx.schoolMembership.findFirst({
          where: {
            id: actor.membershipId!,
            schoolId: actor.schoolId!,
            userId: actor.userId,
          },
          include: {
            user: {
              select: { id: true, displayName: true, email: true, status: true },
            },
            branches: {
              where: { isActive: true, branch: { isActive: true } },
              include: { branch: true },
              orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
            },
          },
        });

        if (!school || school.status === "ARCHIVED") {
          return {
            status: "SCHOOL_NOT_FOUND",
            message: "The selected school workspace could not be found or is no longer active.",
            availableWorkspaces,
          };
        }

        if (!membership || membership.status !== "ACTIVE" || membership.user.status !== "ACTIVE") {
          return {
            status: "MEMBERSHIP_INACTIVE",
            message: "Your membership in this school is inactive or suspended.",
            schoolName: school.name,
            availableWorkspaces,
          };
        }

        const authSummary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor!);
        if (authSummary.planVersion && !authSummary.roleIds.length) {
          return {status:"MEMBERSHIP_INACTIVE",message:"No active role is available under this school plan. Contact your school administrator.",schoolName:school.name,availableWorkspaces};
        }
        const allSchoolBranches = await tx.branch.findMany({
          where: { schoolId: school.id, isActive: true },
          orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
        });
        const allAcademicSessions = await tx.academicSession.findMany({
          where: { schoolId: school.id },
          orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }],
        });
        const workspacePrefRows = await tx.$queryRaw<
            Array<{
              selected_branch_id: string | null;
              selected_academic_session_id: string | null;
              sidebar_collapsed: boolean;
              recent_paths: unknown;
            }>
          >`
            SELECT "selected_branch_id", "selected_academic_session_id", "sidebar_collapsed", "recent_paths"
            FROM "user_workspace_preferences"
            WHERE "school_id" = ${school.id}::uuid AND "user_id" = ${actor!.userId}::uuid
            LIMIT 1
          `.catch(() => []);
        const favoriteRows = await tx.$queryRaw<Array<{ module_key: string }>>`
            SELECT "module_key" FROM "user_favorite_navigation"
            WHERE "school_id" = ${school.id}::uuid AND "membership_id" = ${actor!.membershipId!}::uuid
            ORDER BY "sort_order" ASC, "created_at" ASC
            LIMIT 12
          `.catch(() => []);
        const unreadCountRows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
            SELECT COUNT(*)::bigint AS cnt FROM "school_notifications"
            WHERE "school_id" = ${school.id}::uuid
              AND "recipient_user_id" = ${actor!.userId}::uuid
              AND "read_at" IS NULL
          `.catch(() => [{ cnt: 0n }]);
        const activeSubscription = await tx.schoolSubscription.findFirst({
          where: {
            schoolId: school.id,
            status: {
              in: [
                "TRIALING",
                "PENDING_PAYMENT",
                "ACTIVE",
                "PAST_DUE",
                "GRACE_PERIOD",
                "SUSPENDED",
              ],
            },
          },
          orderBy: { createdAt: "desc" },
          include: {
            planVersion: {
              select: {
                configuration: true,
                plan: { select: { code: true } },
              },
            },
          },
        });

        const [websiteRow, domainRows] = await Promise.all([
          tx.website
            .findUnique({
              where: { schoolId: school.id },
              select: {
                id: true,
                name: true,
                draftVersion: true,
                publicationStatus: true,
                publishedReleaseId: true,
                publishedAt: true,
                updatedAt: true,
                _count: { select: { pages: true, releases: true } },
              },
            })
            .catch(() => null),
          tx.domain
            .findMany({
              where: { schoolId: school.id, archivedAt: null },
              select: {
                normalizedHostname: true,
                isPrimary: true,
                routingStatus: true,
                lifecycleStatus: true,
                verificationStatus: true,
                dnsStatus: true,
                certificateStatus: true,
              },
              orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
            })
            .catch(() => []),
        ]);

        // Determine authorized branches strictly from RBAC + BranchMembership
        const preliminaryPerms = buildEffectivePermissionSets(
          authSummary.grants,
          authSummary.denies,
          "ALL_AUTHORIZED",
        );
        const canViewAllBranchesPerm =
          preliminaryPerms.schoolWidePermissions.has("school.workspace.view_all_branches") ||
          preliminaryPerms.schoolWidePermissions.has("school.view");

        const assignedBranchMap = new Map<string, (typeof allSchoolBranches)[number]>();
        for (const bm of membership.branches) {
          assignedBranchMap.set(bm.branch.id, bm.branch);
        }

        const authorizedBranchRows = canViewAllBranchesPerm
          ? allSchoolBranches
          : allSchoolBranches.filter((b) => assignedBranchMap.has(b.id));

        const authorizedBranches: AuthorizedBranchSummary[] = authorizedBranchRows.map((b) => ({
          id: b.id,
          code: b.code,
          name: b.name,
          isPrimary: b.isPrimary,
          city: b.city,
          stateProvince: b.stateProvince,
          countryCode: b.countryCode,
          timezone: b.timezone,
        }));

        const requestedBranchMembership = actor!.branchMembershipId
          ? membership.branches.find((bm) => bm.id === actor!.branchMembershipId)
          : null;

        let currentBranch: AuthorizedBranchSummary | null = null;
        if (requestedBranchMembership) {
          currentBranch =
            authorizedBranches.find((b) => b.id === requestedBranchMembership.branchId) ?? null;
        } else if (!canViewAllBranchesPerm && authorizedBranches.length === 1) {
          // Single-branch restricted role automatically locks into its sole assigned branch.
          currentBranch = authorizedBranches[0]!;
        }

        const branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED" = currentBranch
          ? "SINGLE_BRANCH"
          : "ALL_AUTHORIZED";

        const branchMatches = (grant: AuthorizationGrant) => {
          if (grant.scopes.includes("SCHOOL")) return true;
          const allowed = currentBranch ? [currentBranch.id] : authorizedBranches.map(b=>b.id);
          if (grant.branchId) return allowed.includes(grant.branchId);
          return !grant.restrictedResourceIds.length || grant.restrictedResourceIds.some(id=>allowed.includes(id));
        };
        const { permissions, schoolWidePermissions } = buildEffectivePermissionSets(
          authSummary.grants.filter(branchMatches),
          authSummary.denies.filter(branchMatches),
          branchScopeMode,
        );

        const scopedPermissions = Array.from(
          new Set((authSummary.scopedGrants ?? []).map((grant) => grant.permissionKey)),
        );

        const hasSchoolWideAccess =
          schoolWidePermissions.size > 0 &&
          (canViewAllBranchesPerm ||
            preliminaryPerms.schoolWidePermissions.has("school.dashboard.view"));

        const noAuthorizedBranch = authorizedBranches.length === 0 && !hasSchoolWideAccess;

        // Safe branding logo check — never expose PRIVATE assets or internal disk paths
        let safeLogoAssetId: string | null = null;
        if (school.profile?.logoAssetId) {
          const logoAsset = await tx.fileAsset.findFirst({
            where: {
              id: school.profile.logoAssetId,
              schoolId: school.id,
              visibility: "PUBLIC",
              lifecycleStatus: "ACTIVE",
            },
            select: { id: true, category: true },
          });
          if (logoAsset && ["BRANDING", "WEBSITE"].includes(String(logoAsset.category))) {
            safeLogoAssetId = logoAsset.id;
          }
        }

        const canViewHistoricalSessions = permissions.has(
          "school.workspace.view_historical_sessions",
        );

        const visibleSessions = allAcademicSessions.filter((s) => {
          if (canViewHistoricalSessions) return true;
          return (
            s.status !== "ARCHIVED" &&
            (s.isCurrent || s.status === "ACTIVE" || s.status === "PLANNED")
          );
        });

        const availableSessions: AcademicSessionSummary[] = visibleSessions.map((s) => ({
          id: s.id,
          code: s.code,
          name: s.name,
          startDate: s.startDate.toISOString(),
          endDate: s.endDate.toISOString(),
          status: s.status,
          isCurrent: s.isCurrent,
          isLocked: s.isLocked,
          isArchived: s.status === "ARCHIVED",
        }));

        const workspacePref = workspacePrefRows[0];
        const preferredSession = workspacePref?.selected_academic_session_id
          ? availableSessions.find((s) => s.id === workspacePref.selected_academic_session_id)
          : undefined;
        const defaultSession =
          availableSessions.find((s) => s.isCurrent) ?? availableSessions[0] ?? null;
        const currentSession = preferredSession ?? defaultSession;

        const regional = extractRegionalSettings(school.settings?.settings);
        const effectiveTimezone = currentBranch?.timezone ?? regional.timezone;
        const enabledFeaturesSet = new Set(authSummary.enabledFeatures);

        const { sections } = resolveAuthorizedERPNavigation({
          schoolStatus: school.status,
          permissions,
          enabledFeatures: enabledFeaturesSet,
          roleKeys: new Set(authSummary.roleKeys.map((role) => role.toUpperCase())),
          includeSubscriptionRestrictedHints: permissions.has("school.billing.view"),
        });

        const allowedRouteSet = new Set(
          sections.flatMap((sec) => sec.items.map((item) => item.href)),
        );
        const recentPaths = Array.isArray(workspacePref?.recent_paths)
          ? workspacePref.recent_paths
              .filter((p): p is string => typeof p === "string" && allowedRouteSet.has(p))
              .slice(0, 8)
          : [];

        const validModuleKeys = new Set(
          sections.flatMap((sec) => sec.items.filter((i) => i.accessible).map((i) => i.key)),
        );
        const favoriteModuleKeys = favoriteRows
          .map((row) => row.module_key)
          .filter((key) => validModuleKeys.has(key));

        const pagesCount = websiteRow?._count.pages ?? 0;
        const releasesCount = websiteRow?._count.releases ?? 0;
        const hasWebsite = Boolean(websiteRow && (pagesCount > 0 || releasesCount > 0 || websiteRow.publishedReleaseId));
        const activeDomain =
          domainRows.find((d) => d.isPrimary && d.routingStatus === "ACTIVE") ??
          domainRows.find((d) => d.routingStatus === "ACTIVE") ??
          null;
        const primaryDomain =
          domainRows.find((d) => d.isPrimary) ?? domainRows[0] ?? null;
        const domainPending =
          domainRows.length === 0 ||
          !activeDomain ||
          Boolean(primaryDomain && primaryDomain.routingStatus !== "ACTIVE");
        const isPublished =
          websiteRow?.publicationStatus === "PUBLISHED" && Boolean(websiteRow.publishedReleaseId);

        let latestDraftVersionMatchesPublished = true;
        if (isPublished && websiteRow?.publishedReleaseId) {
          const pubRel = await tx.websiteRelease
            .findUnique({
              where: { id: websiteRow.publishedReleaseId },
              select: { publishedAt: true, createdAt: true },
            })
            .catch(() => null);
          const compareAnchor = pubRel?.publishedAt ?? websiteRow.publishedAt ?? pubRel?.createdAt;
          if (compareAnchor && websiteRow.updatedAt.getTime() > compareAnchor.getTime() + 2000) {
            latestDraftVersionMatchesPublished = false;
          }
        }

        let websiteStatusCode: SchoolWebsiteStatusCode = "NOT_CREATED";
        let websiteStatusLabel = "Not created";
        if (!hasWebsite) {
          websiteStatusCode = "NOT_CREATED";
          websiteStatusLabel = "Not created";
        } else if (isPublished && !activeDomain) {
          websiteStatusCode = "DOMAIN_PENDING";
          websiteStatusLabel = "Domain configuration pending";
        } else if (isPublished && !latestDraftVersionMatchesPublished) {
          websiteStatusCode = "UNPUBLISHED_CHANGES";
          websiteStatusLabel = "Unpublished changes";
        } else if (isPublished) {
          websiteStatusCode = "PUBLISHED";
          websiteStatusLabel = "Published";
        } else {
          websiteStatusCode = "DRAFT";
          websiteStatusLabel = "Draft";
        }

        const liveUrl =
          isPublished && activeDomain
            ? process.env.NODE_ENV === "development"
              ? `http://${activeDomain.normalizedHostname}:3000`
              : `https://${activeDomain.normalizedHostname}`
            : null;

        const websiteSummary: SchoolWebsiteSidebarSummary = {
          hasWebsite,
          websiteId: websiteRow?.id ?? null,
          websiteName: websiteRow?.name ?? null,
          status: websiteStatusCode,
          statusLabel: websiteStatusLabel,
          domainPending,
          liveUrl,
          primaryHostname: primaryDomain?.normalizedHostname ?? null,
          pagesCount,
        };

        const shortName =
          school.name.length <= 24 ? school.name : `${school.name.slice(0, 22).trim()}...`;

        return {
          status: "READY",
          context: {
            userId: actor!.userId,
            schoolId: school.id,
            branchId: currentBranch?.id ?? null,
            branchScopeMode,
            authorizedBranchIds: authorizedBranches.map((b) => b.id),
            academicSessionId: currentSession?.id ?? null,
            membershipId: membership.id,
            roleIds: authSummary.roleIds,
            roleKeys: authSummary.roleKeys,
            roleNames: authSummary.roleNames,
            permissions: [...permissions],
            scopedPermissions,
            schoolWidePermissions: [...schoolWidePermissions],
            enabledFeatures: authSummary.enabledFeatures,
            timezone: effectiveTimezone,
            locale: regional.locale,
            currency: regional.currency,
            schoolStatus: school.status,
            hasSchoolWideAccess,
            policyVersion: authSummary.policyVersion,
            planVersion: authSummary.planVersion,
          },
          user: {
            id: membership.user.id,
            fullName: membership.user.displayName,
            email: membership.user.email ?? "",
            initials: buildInitialsMonogram(membership.user.displayName),
            membershipType: membership.membershipType,
            membershipStatus: membership.status,
            twoFactorVerified: Boolean(actor!.twoFactorVerifiedAt),
            requiresTwoFactor: authSummary.requiresTwoFactor,
          },
          branding: {
            schoolId: school.id,
            schoolName: school.name,
            shortName,
            schoolCode: school.schoolCode,
            schoolSlug: school.slug,
            schoolStatus: school.status,
            monogram: buildInitialsMonogram(school.name),
            logoAssetId: safeLogoAssetId,
            logoUrl: safeLogoAssetId
              ? `/api/v1/school/branding/logo?assetId=${safeLogoAssetId}`
              : null,
            tagline: school.profile?.legalName ?? null,
            boardAffiliation: school.profile?.educationBoard ?? null,
            mediumOfInstruction: regional.locale.toUpperCase(),
            websiteUrl: liveUrl,
          },
          currentBranch,
          authorizedBranches,
          canSwitchBranch:
            permissions.has("school.workspace.switch_branch") && authorizedBranches.length > 0,
          canViewAllBranches: canViewAllBranchesPerm || authorizedBranches.length > 1,
          currentSession,
          availableSessions,
          canViewHistoricalSessions,
          isHistoricalSessionViewing: Boolean(currentSession && !currentSession.isCurrent),
          isLockedSessionViewing: Boolean(currentSession?.isLocked),
          availableWorkspaces,
          navigationSections: sections,
          favoriteModuleKeys,
          recentPaths,
          sidebarCollapsed: Boolean(workspacePref?.sidebar_collapsed),
          unreadNotificationCount: Number(unreadCountRows[0]?.cnt ?? 0n),
          subscriptionSummary: {
            planName:
              (activeSubscription?.planVersion?.configuration as { name?: string } | undefined)
                ?.name ??
              activeSubscription?.planVersion?.plan?.code ??
              null,
            planKey: activeSubscription?.planVersion?.plan?.code ?? null,
            status: activeSubscription?.status ?? null,
            renewsAt: activeSubscription?.currentPeriodEnd
              ? activeSubscription.currentPeriodEnd.toISOString()
              : null,
          },
          websiteSummary,
          noAuthorizedBranch,
        };
      },
    );
  } catch (error) {
    if (error instanceof TenantAccessError) {
      return {
        status: "MEMBERSHIP_INACTIVE",
        message: "Unable to verify active access for this school workspace.",
        availableWorkspaces,
      };
    }
    return {
      status: "DATABASE_UNAVAILABLE",
      message: "The school workspace service is temporarily unable to reach PostgreSQL.",
      availableWorkspaces,
    };
  }
}

/**
 * Backwards-compatible projection for domain services that only need the
 * authorized school context. Callers still receive null when the current
 * request has no ready school membership.
 */
export async function getSchoolWorkspaceContext(): Promise<SchoolWorkspaceContext | null> {
  const resolved = await resolveSchoolWorkspaceContext();
  return resolved.status === "READY" ? resolved.context : null;
}

export async function switchSchoolSessionPreference(
  actor: VerifiedSchoolActor,
  academicSessionId: string,
): Promise<AcademicSessionSummary> {
  if (!actor.schoolId || !actor.membershipId) {
    throw new WorkspaceError("Authenticated school membership required.", 403, "FORBIDDEN");
  }
  const cleanId = z.uuid().safeParse(academicSessionId);
  if (!cleanId.success) {
    throw new WorkspaceError("Invalid academic session identifier.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    async (tx) => {
      const session = await tx.academicSession.findFirst({
        where: { id: cleanId.data, schoolId: actor.schoolId! },
      });
      const authSummary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);

      if (!session) {
        throw new WorkspaceError("Academic session not found in this school.", 404, "NOT_FOUND");
      }

      const { permissions } = buildEffectivePermissionSets(
        authSummary.grants,
        authSummary.denies,
        "ALL_AUTHORIZED",
      );
      const canViewHistorical = permissions.has("school.workspace.view_historical_sessions");
      const isUpcomingOrCurrent =
        session.status !== "ARCHIVED" &&
        (session.isCurrent || session.status === "ACTIVE" || session.status === "PLANNED");

      if (!canViewHistorical && !isUpcomingOrCurrent) {
        await writeAuditEvent(
          tx,
          {
            schoolId: actor.schoolId!,
            actorId: actor.userId,
            actorMembershipId: actor.membershipId!,
          },
          {
            action: "workspace.session.switch_rejected",
            entityType: "academic_session",
            entityId: session.id,
            metadata: { reason: "historical_permission_required" },
          },
        );
        throw new WorkspaceError(
          "Viewing historical or archived academic sessions is not permitted for your role.",
          403,
          "FORBIDDEN",
        );
      }

      // Per-user preference only — NEVER mutates academic_sessions.is_current!
      await tx.$executeRaw`
        INSERT INTO "user_workspace_preferences" (
          "id", "user_id", "school_id", "selected_academic_session_id", "updated_at"
        ) VALUES (
          ${randomUUID()}::uuid, ${actor.userId}::uuid, ${actor.schoolId!}::uuid, ${session.id}::uuid, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("user_id", "school_id") DO UPDATE SET
          "selected_academic_session_id" = EXCLUDED."selected_academic_session_id",
          "updated_at" = CURRENT_TIMESTAMP
      `;

      await writeAuditEvent(
        tx,
        {
          schoolId: actor.schoolId!,
          actorId: actor.userId,
          actorMembershipId: actor.membershipId!,
        },
        {
          action: "workspace.session.switched",
          entityType: "academic_session",
          entityId: session.id,
          metadata: { code: session.code, isHistorical: !session.isCurrent },
        },
      );

      return {
        id: session.id,
        code: session.code,
        name: session.name,
        startDate: session.startDate.toISOString(),
        endDate: session.endDate.toISOString(),
        status: session.status,
        isCurrent: session.isCurrent,
        isLocked: session.isLocked,
        isArchived: session.status === "ARCHIVED",
      };
    },
  );
}

const recentPathSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine(
    (val) =>
      val.startsWith("/portal") ||
      val.startsWith("/settings") ||
      val.startsWith("/billing") ||
      val.startsWith("/support") ||
      val.startsWith("/website"),
  );

export async function updateWorkspaceUiPreference(
  actor: VerifiedSchoolActor,
  rawInput: unknown,
): Promise<{ sidebarCollapsed?: boolean; recentPaths?: string[] }> {
  if (!actor.schoolId || !actor.membershipId) {
    throw new WorkspaceError("Authenticated school membership required.", 403, "FORBIDDEN");
  }
  const parsed = z
    .object({
      sidebarCollapsed: z.boolean().optional(),
      recentPath: recentPathSchema.optional(),
    })
    .strict()
    .safeParse(rawInput);
  if (!parsed.success) {
    throw new WorkspaceError("Invalid workspace preference input.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    async (tx) => {
      const existingRows = await tx.$queryRaw<
        Array<{ sidebar_collapsed: boolean; recent_paths: unknown }>
      >`
        SELECT "sidebar_collapsed", "recent_paths"
        FROM "user_workspace_preferences"
        WHERE "school_id" = ${actor.schoolId!}::uuid AND "user_id" = ${actor.userId}::uuid
        LIMIT 1
      `.catch(() => []);

      const existing = existingRows[0];
      const nextCollapsed = parsed.data.sidebarCollapsed ?? existing?.sidebar_collapsed ?? false;
      const existingPaths = Array.isArray(existing?.recent_paths)
        ? existing.recent_paths.filter((p): p is string => typeof p === "string")
        : [];
      const nextPaths = parsed.data.recentPath
        ? [
            parsed.data.recentPath,
            ...existingPaths.filter((p) => p !== parsed.data.recentPath),
          ].slice(0, 8)
        : existingPaths;

      await tx.$executeRaw`
        INSERT INTO "user_workspace_preferences" (
          "id", "user_id", "school_id", "sidebar_collapsed", "recent_paths", "updated_at"
        ) VALUES (
          ${randomUUID()}::uuid, ${actor.userId}::uuid, ${actor.schoolId!}::uuid, ${nextCollapsed}, ${JSON.stringify(nextPaths)}::jsonb, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("user_id", "school_id") DO UPDATE SET
          "sidebar_collapsed" = EXCLUDED."sidebar_collapsed",
          "recent_paths" = EXCLUDED."recent_paths",
          "updated_at" = CURRENT_TIMESTAMP
      `;

      return { sidebarCollapsed: nextCollapsed, recentPaths: nextPaths };
    },
  );
}

export async function toggleFavoriteNavigationModule(
  actor: VerifiedSchoolActor,
  moduleKey: string,
): Promise<{ moduleKey: string; favorited: boolean; favoriteModuleKeys: string[] }> {
  if (!actor.schoolId || !actor.membershipId) {
    throw new WorkspaceError("Authenticated school membership required.", 403, "FORBIDDEN");
  }
  const mod = erpModuleRegistry.find((m) => m.key === moduleKey);
  if (!mod || mod.implementationStatus !== "AVAILABLE") {
    throw new WorkspaceError("Only available ERP modules can be favorited.", 400, "INVALID_MODULE");
  }

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    async (tx) => {
      const existing = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "user_favorite_navigation"
        WHERE "school_id" = ${actor.schoolId!}::uuid
          AND "membership_id" = ${actor.membershipId!}::uuid
          AND "module_key" = ${mod.key}
        LIMIT 1
      `;

      let favorited = false;
      if (existing[0]) {
        await tx.$executeRaw`
          DELETE FROM "user_favorite_navigation"
          WHERE "id" = ${existing[0].id}::uuid AND "school_id" = ${actor.schoolId!}::uuid
        `;
        favorited = false;
      } else {
        const countRows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS cnt FROM "user_favorite_navigation"
          WHERE "school_id" = ${actor.schoolId!}::uuid AND "membership_id" = ${actor.membershipId!}::uuid
        `;
        if (Number(countRows[0]?.cnt ?? 0n) >= 12) {
          throw new WorkspaceError(
            "You can pin up to 12 favorite modules.",
            400,
            "FAVORITE_LIMIT_REACHED",
          );
        }
        await tx.$executeRaw`
          INSERT INTO "user_favorite_navigation" ("id", "school_id", "membership_id", "module_key", "sort_order")
          VALUES (${randomUUID()}::uuid, ${actor.schoolId!}::uuid, ${actor.membershipId!}::uuid, ${mod.key}, ${Number(countRows[0]?.cnt ?? 0n)})
        `;
        favorited = true;
      }

      const nextRows = await tx.$queryRaw<Array<{ module_key: string }>>`
        SELECT "module_key" FROM "user_favorite_navigation"
        WHERE "school_id" = ${actor.schoolId!}::uuid AND "membership_id" = ${actor.membershipId!}::uuid
        ORDER BY "sort_order" ASC, "created_at" ASC
      `;

      return {
        moduleKey: mod.key,
        favorited,
        favoriteModuleKeys: nextRows.map((r) => r.module_key),
      };
    },
  );
}
