import "server-only";
import { cache } from "react";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import { activePlatformRoleKeys, platformAdminRoleKey, salesPartnerRoleKey } from "@arclivo/permissions";
import { z } from "zod";

const pageInputSchema = z.object({
  page: z.coerce.number().int().min(0).max(10_000).default(0),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).optional().transform((value) => value || undefined),
}).strict();

const schoolStatusSchema = z.enum([
  "DRAFT",
  "PENDING",
  "TRIAL",
  "ACTIVE",
  "SUSPENDED",
  "INACTIVE",
  "ARCHIVED",
]);
const schoolInputSchema = pageInputSchema.extend({
  sort: z.enum(["recent", "name"]).default("recent"),
  status: z.preprocess((value) => value === "" ? undefined : value, schoolStatusSchema.optional()),
}).strict();
const branchInputSchema = pageInputSchema.extend({
  schoolId: z.preprocess((value) => value === "" ? undefined : value, z.uuid().optional()),
  active: z.preprocess((value) => value === "" ? undefined : value, z.enum(["true", "false"]).optional()),
}).strict();
const domainInputSchema = pageInputSchema.extend({
  verificationStatus: z.preprocess((value) => value === "" ? undefined : value, z.enum(["PENDING", "VERIFIED", "EXPIRED", "REVOKED", "FAILED"]).optional()),
  type: z.preprocess((value) => value === "" ? undefined : value, z.enum(["PLATFORM_SUBDOMAIN", "CUSTOM", "DOMAIN_ALIAS"]).optional()),
}).strict();
const periodSchema = z.enum(["7d", "30d", "90d"]).default("30d");
const monthsSchema = z.enum(["6", "12", "24"]).default("12");

export class PlatformReportingError extends Error {
  readonly status: number;

  constructor(message: string, code: "FORBIDDEN" | "INVALID_INPUT" | "REPORTING_UNAVAILABLE") {
    super(message);
    this.name = "PlatformReportingError";
    this.status = code === "FORBIDDEN" ? 403 : code === "INVALID_INPUT" ? 400 : 503;
  }
}

export interface PlatformPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

function assertSafeCount(value: bigint): number {
  if (value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new PlatformReportingError("A platform metric exceeded the supported range.", "REPORTING_UNAVAILABLE");
  }
  return Number(value);
}

async function requirePlatformPermission(
  transaction: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: string,
): Promise<void> {
  const decision = await authorizePlatformPermissionInTransaction(transaction, {
    actor,
    permission,
  });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new PlatformReportingError("This platform report is not authorized.", "FORBIDDEN");
  }
}

function parsePageInput(input: unknown) {
  const result = pageInputSchema.safeParse(input);
  if (!result.success) {
    throw new PlatformReportingError("The directory filters are invalid.", "INVALID_INPUT");
  }
  return result.data;
}

function platformTransaction<Result>(
  actor: VerifiedPlatformActor,
  operation: (transaction: Prisma.TransactionClient) => Promise<Result>,
): Promise<Result> {
  if (!actor.platformMembershipId) {
    throw new PlatformReportingError("A verified platform context is required.", "FORBIDDEN");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    operation,
  );
}

type SchoolMetricsRow = {
  total_schools: bigint;
  active_schools: bigint;
  trial_schools: bigint;
  draft_schools: bigint;
  pending_schools: bigint;
  suspended_schools: bigint;
  created_current_period: bigint;
  created_previous_period: bigint;
};

type SchoolGrowthRow = {
  month_start: Date;
  registrations: bigint;
  cumulative_schools: bigint;
};

type OptionalMetricsRow = Record<string, bigint>;
type StorageMetricsRow = {
  tracked_files: bigint;
  tracked_bytes: string;
  public_files: bigint;
  public_bytes: string;
  private_files: bigint;
  private_bytes: string;
};

function assertByteCount(value: string): string {
  if (!/^\d+$/.test(value)) {
    throw new PlatformReportingError("Storage reporting data is invalid.", "REPORTING_UNAVAILABLE");
  }
  return BigInt(value).toString();
}

export async function getPlatformDashboard(
  actor: VerifiedPlatformActor,
  input: { period?: unknown; months?: unknown } = {},
) {
  const period = periodSchema.safeParse(input.period ?? "30d");
  const months = monthsSchema.safeParse(input.months ?? "12");
  if (!period.success || !months.success) {
    throw new PlatformReportingError("The dashboard filters are invalid.", "INVALID_INPUT");
  }
  const periodDays = Number(period.data.slice(0, -1));
  const growthMonths = Number(months.data);

  return platformTransaction(actor, async (transaction) => {
    await requirePlatformPermission(transaction, actor, "platform.schools.view");
    const [branchAccess, websiteAccess, domainAccess, systemAccess] = await Promise.all([
      authorizePlatformPermissionInTransaction(transaction, { actor, permission: "platform.branches.view" }),
      authorizePlatformPermissionInTransaction(transaction, { actor, permission: "platform.website_projects.view" }),
      authorizePlatformPermissionInTransaction(transaction, { actor, permission: "platform.domains.view" }),
      authorizePlatformPermissionInTransaction(transaction, { actor, permission: "platform.system.health" }),
    ]);
    const canViewBranches = branchAccess.allowed && branchAccess.scope === "PLATFORM";
    const canViewWebsites = websiteAccess.allowed && websiteAccess.scope === "PLATFORM";
    const canViewDomains = domainAccess.allowed && domainAccess.scope === "PLATFORM";
    const canViewSystem = systemAccess.allowed && systemAccess.scope === "PLATFORM";

    const [schoolRows, growthRows, branchRows, websiteRows, domainRows, storageRows] = await Promise.all([
      transaction.$queryRaw<SchoolMetricsRow[]>`
        SELECT * FROM public.platform_dashboard_school_metrics(${periodDays})
      `,
      transaction.$queryRaw<SchoolGrowthRow[]>`
        SELECT * FROM public.platform_dashboard_school_growth(${growthMonths})
      `,
      canViewBranches
        ? transaction.$queryRaw<OptionalMetricsRow[]>`
            SELECT * FROM public.platform_dashboard_branch_metrics()
          `
        : Promise.resolve([]),
      canViewWebsites
        ? transaction.$queryRaw<OptionalMetricsRow[]>`
            SELECT * FROM public.platform_dashboard_website_metrics()
          `
        : Promise.resolve([]),
      canViewDomains
        ? transaction.$queryRaw<OptionalMetricsRow[]>`
            SELECT * FROM public.platform_dashboard_domain_metrics()
          `
        : Promise.resolve([]),
      canViewSystem
        ? transaction.$queryRaw<StorageMetricsRow[]>`
            SELECT * FROM public.platform_dashboard_storage_metrics()
          `
        : Promise.resolve([]),
    ]);
    const school = schoolRows[0];
    if (!school) {
      throw new PlatformReportingError("School reporting data is unavailable.", "REPORTING_UNAVAILABLE");
    }

    const branch = branchRows[0];
    const website = websiteRows[0];
    const domain = domainRows[0];
    const storage = storageRows[0];

    return {
      updatedAt: new Date().toISOString(),
      filters: { period: period.data, months: months.data },
      access: {
        schools: true,
        branches: canViewBranches,
        websites: canViewWebsites,
        domains: canViewDomains,
        system: canViewSystem,
      },
      schools: {
        total: assertSafeCount(school.total_schools),
        active: assertSafeCount(school.active_schools),
        trial: assertSafeCount(school.trial_schools),
        draft: assertSafeCount(school.draft_schools),
        pending: assertSafeCount(school.pending_schools),
        suspended: assertSafeCount(school.suspended_schools),
        createdCurrentPeriod: assertSafeCount(school.created_current_period),
        createdPreviousPeriod: assertSafeCount(school.created_previous_period),
      },
      branches: branch
        ? {
            total: assertSafeCount(branch.total_branches),
            active: assertSafeCount(branch.active_branches),
          }
        : null,
      websites: website
        ? {
            configured: assertSafeCount(website.configured_websites),
            withPublishedPages: assertSafeCount(website.websites_with_published_pages),
            withDraftPages: assertSafeCount(website.websites_with_draft_pages),
          }
        : null,
      domains: domain
        ? {
            registered: assertSafeCount(domain.registered_domains),
            verified: assertSafeCount(domain.verified_domains),
            primary: assertSafeCount(domain.primary_domains),
          }
        : null,
      storage: storage
        ? {
            basis: "tracked_active_file_assets",
            trackedFiles: assertSafeCount(storage.tracked_files),
            trackedBytes: assertByteCount(storage.tracked_bytes),
            publicFiles: assertSafeCount(storage.public_files),
            publicBytes: assertByteCount(storage.public_bytes),
            privateFiles: assertSafeCount(storage.private_files),
            privateBytes: assertByteCount(storage.private_bytes),
          }
        : null,
      growth: growthRows.map((row) => ({
        month: row.month_start.toISOString().slice(0, 7),
        registrations: assertSafeCount(row.registrations),
        cumulative: assertSafeCount(row.cumulative_schools),
      })),
    };
  });
}

type SchoolDirectoryRow = {
  total_count: bigint;
  school_id: string;
  school_code: string;
  slug: string;
  school_name: string;
  school_status: string;
  city: string | null;
  state_province: string | null;
  branch_count: bigint;
  primary_branch_name: string | null;
  created_at: Date;
};

async function loadSchoolDirectoryPage(
  transaction: Prisma.TransactionClient,
  input: { search: string | null; status: string | null; page: number; pageSize: number; sort: "recent" | "name" },
): Promise<SchoolDirectoryRow[]> {
  return transaction.$queryRaw<SchoolDirectoryRow[]>`
    SELECT * FROM public.platform_school_directory(
      ${input.search},
      ${input.status},
      ${input.page},
      ${input.pageSize},
      ${input.sort}
    )
  `;
}

export async function getPlatformSchools(
  actor: VerifiedPlatformActor,
  input: unknown,
): Promise<PlatformPage<{
  id: string;
  schoolCode: string;
  slug: string;
  name: string;
  status: string;
  city: string | null;
  stateProvince: string | null;
  branchCount: number;
  primaryBranchName: string | null;
  createdAt: string;
}>> {
  const parsed = schoolInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new PlatformReportingError("The school status filter is invalid.", "INVALID_INPUT");
  }

  return platformTransaction(actor, async (transaction) => {
    await requirePlatformPermission(transaction, actor, "platform.schools.view");
    await requirePlatformPermission(transaction, actor, "platform.branches.view");
    const rows = await loadSchoolDirectoryPage(transaction, {
      search: parsed.data.search ?? null,
      status: parsed.data.status ?? null,
      sort: parsed.data.sort,
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
    });
    const countRows = rows.length === 0 && parsed.data.page > 0
      ? await loadSchoolDirectoryPage(transaction, {
          search: parsed.data.search ?? null,
          status: parsed.data.status ?? null,
          sort: parsed.data.sort,
          page: 0,
          pageSize: 1,
        })
      : rows;
    const total = countRows[0] ? assertSafeCount(countRows[0].total_count) : 0;
    return {
      total,
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
      items: rows.map((row) => ({
        id: row.school_id,
        schoolCode: row.school_code,
        slug: row.slug,
        name: row.school_name,
        status: row.school_status,
        city: row.city,
        stateProvince: row.state_province,
        branchCount: assertSafeCount(row.branch_count),
        primaryBranchName: row.primary_branch_name,
        createdAt: row.created_at.toISOString(),
      })),
    };
  });
}

type SchoolDetailRow = {
  school_id: string;
  school_code: string;
  slug: string;
  school_name: string;
  school_status: string;
  created_at: Date;
  updated_at: Date;
  legal_name: string | null;
  school_type: string | null;
  education_board: string | null;
  affiliation_number: string | null;
  registration_number: string | null;
  establishment_year: number | null;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state_province: string | null;
  postal_code: string | null;
  country_code: string | null;
  branch_count: bigint;
  active_branch_count: bigint;
  primary_branch_id: string | null;
  primary_branch_name: string | null;
  primary_branch_city: string | null;
  primary_branch_state_province: string | null;
  academic_session_id: string | null;
  academic_session_name: string | null;
  academic_session_code: string | null;
  academic_session_start: Date | null;
  academic_session_end: Date | null;
  academic_session_status: string | null;
  academic_session_locked: boolean | null;
  website_configured: boolean;
  website_updated_at: Date | null;
  website_page_count: bigint;
  website_published_page_count: bigint;
  website_draft_page_count: bigint;
  website_has_theme: boolean;
  primary_domain_hostname: string | null;
  primary_domain_type: string | null;
  primary_domain_verification_status: string | null;
  primary_domain_certificate_status: string | null;
  enabled_feature_keys: string[];
};

function formatSqlDate(value: Date | null): string | null {
  return value?.toISOString().slice(0, 10) ?? null;
}

export async function getPlatformSchoolDetail(
  actor: VerifiedPlatformActor,
  schoolIdInput: unknown,
) {
  const parsedSchoolId = z.uuid().safeParse(schoolIdInput);
  if (!parsedSchoolId.success) {
    throw new PlatformReportingError("The school identifier is invalid.", "INVALID_INPUT");
  }

  return platformTransaction(actor, async (transaction) => {
    await requirePlatformPermission(transaction, actor, "platform.schools.view");
    const rows = await transaction.$queryRaw<SchoolDetailRow[]>`
      SELECT * FROM public.platform_school_detail(${parsedSchoolId.data}::uuid)
    `;
    const school = rows[0];
    if (!school) return null;

    return {
      id: school.school_id,
      schoolCode: school.school_code,
      slug: school.slug,
      name: school.school_name,
      status: school.school_status,
      createdAt: school.created_at.toISOString(),
      updatedAt: school.updated_at.toISOString(),
      profile: {
        legalName: school.legal_name,
        type: school.school_type,
        educationBoard: school.education_board,
        affiliationNumber: school.affiliation_number,
        registrationNumber: school.registration_number,
        establishmentYear: school.establishment_year,
        email: school.email,
        phone: school.phone,
        address: [school.address_line1, school.address_line2].filter(Boolean).join(", ") || null,
        city: school.city,
        stateProvince: school.state_province,
        postalCode: school.postal_code,
        countryCode: school.country_code,
      },
      branches: {
        total: assertSafeCount(school.branch_count),
        active: assertSafeCount(school.active_branch_count),
        primary: school.primary_branch_id
          ? {
              id: school.primary_branch_id,
              name: school.primary_branch_name,
              city: school.primary_branch_city,
              stateProvince: school.primary_branch_state_province,
            }
          : null,
      },
      academicSession: school.academic_session_id
        ? {
            id: school.academic_session_id,
            name: school.academic_session_name,
            code: school.academic_session_code,
            startDate: formatSqlDate(school.academic_session_start),
            endDate: formatSqlDate(school.academic_session_end),
            status: school.academic_session_status,
            locked: school.academic_session_locked,
          }
        : null,
      website: {
        configured: school.website_configured,
        updatedAt: school.website_updated_at?.toISOString() ?? null,
        pageCount: assertSafeCount(school.website_page_count),
        publishedPageCount: assertSafeCount(school.website_published_page_count),
        draftPageCount: assertSafeCount(school.website_draft_page_count),
        hasTheme: school.website_has_theme,
      },
      primaryDomain: school.primary_domain_hostname
        ? {
            hostname: school.primary_domain_hostname,
            type: school.primary_domain_type,
            verificationStatus: school.primary_domain_verification_status,
            storedCertificateStatus: school.primary_domain_certificate_status,
          }
        : null,
      enabledFeatureKeys: school.enabled_feature_keys,
    };
  });
}

type BranchDirectoryRow = {
  total_count: bigint;
  branch_id: string;
  branch_code: string;
  branch_name: string;
  school_id: string;
  school_name: string;
  city: string | null;
  state_province: string | null;
  is_primary: boolean;
  is_active: boolean;
  created_at: Date;
};

export async function getPlatformBranches(
  actor: VerifiedPlatformActor,
  input: unknown,
): Promise<PlatformPage<{
  id: string;
  code: string;
  name: string;
  schoolId: string;
  schoolName: string;
  city: string | null;
  stateProvince: string | null;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: string;
}>> {
  const parsed = branchInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new PlatformReportingError("The branch filters are invalid.", "INVALID_INPUT");
  }

  return platformTransaction(actor, async (transaction) => {
    await requirePlatformPermission(transaction, actor, "platform.branches.view");
    const query = async (page: number, pageSize: number) => transaction.$queryRaw<BranchDirectoryRow[]>`
      SELECT * FROM public.platform_branch_directory(
        ${parsed.data.search ?? null},
        ${parsed.data.schoolId ?? null},
        ${parsed.data.active === undefined ? null : parsed.data.active === "true"},
        ${page},
        ${pageSize}
      )
    `;
    const rows = await query(parsed.data.page, parsed.data.pageSize);
    const countRows = rows.length === 0 && parsed.data.page > 0 ? await query(0, 1) : rows;
    const total = countRows[0] ? assertSafeCount(countRows[0].total_count) : 0;
    return {
      total,
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
      items: rows.map((row) => ({
        id: row.branch_id,
        code: row.branch_code,
        name: row.branch_name,
        schoolId: row.school_id,
        schoolName: row.school_name,
        city: row.city,
        stateProvince: row.state_province,
        isPrimary: row.is_primary,
        isActive: row.is_active,
        createdAt: row.created_at.toISOString(),
      })),
    };
  });
}

type WebsiteDirectoryRow = {
  total_count: bigint;
  school_id: string;
  school_name: string;
  page_count: bigint;
  published_page_count: bigint;
  draft_page_count: bigint;
  has_theme: boolean;
  updated_at: Date;
};

export async function getPlatformWebsites(
  actor: VerifiedPlatformActor,
  input: unknown,
): Promise<PlatformPage<{
  schoolId: string;
  schoolName: string;
  pageCount: number;
  publishedPageCount: number;
  draftPageCount: number;
  hasTheme: boolean;
  updatedAt: string;
}>> {
  const parsed = parsePageInput(input);
  return platformTransaction(actor, async (transaction) => {
    await requirePlatformPermission(transaction, actor, "platform.website_projects.view");
    const query = async (page: number, pageSize: number) => transaction.$queryRaw<WebsiteDirectoryRow[]>`
      SELECT * FROM public.platform_website_directory(${parsed.search ?? null}, ${page}, ${pageSize})
    `;
    const rows = await query(parsed.page, parsed.pageSize);
    const countRows = rows.length === 0 && parsed.page > 0 ? await query(0, 1) : rows;
    const total = countRows[0] ? assertSafeCount(countRows[0].total_count) : 0;
    return {
      total,
      page: parsed.page,
      pageSize: parsed.pageSize,
      items: rows.map((row) => ({
        schoolId: row.school_id,
        schoolName: row.school_name,
        pageCount: assertSafeCount(row.page_count),
        publishedPageCount: assertSafeCount(row.published_page_count),
        draftPageCount: assertSafeCount(row.draft_page_count),
        hasTheme: row.has_theme,
        updatedAt: row.updated_at.toISOString(),
      })),
    };
  });
}

type DomainDirectoryRow = {
  total_count: bigint;
  domain_id: string;
  hostname: string;
  school_id: string;
  school_name: string;
  domain_type: string;
  verification_status: string;
  certificate_status: string;
  is_primary: boolean;
  is_active: boolean;
  created_at: Date;
};

export async function getPlatformDomains(
  actor: VerifiedPlatformActor,
  input: unknown,
): Promise<PlatformPage<{
  id: string;
  hostname: string;
  schoolId: string;
  schoolName: string;
  type: string;
  verificationStatus: string;
  storedCertificateStatus: string;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: string;
}>> {
  const parsed = domainInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new PlatformReportingError("The domain filters are invalid.", "INVALID_INPUT");
  }
  return platformTransaction(actor, async (transaction) => {
    await requirePlatformPermission(transaction, actor, "platform.domains.view");
    const query = async (page: number, pageSize: number) => transaction.$queryRaw<DomainDirectoryRow[]>`
      SELECT * FROM public.platform_domain_directory(
        ${parsed.data.search ?? null},
        ${parsed.data.verificationStatus ?? null},
        ${parsed.data.type ?? null},
        ${page},
        ${pageSize}
      )
    `;
    const rows = await query(parsed.data.page, parsed.data.pageSize);
    const countRows = rows.length === 0 && parsed.data.page > 0 ? await query(0, 1) : rows;
    const total = countRows[0] ? assertSafeCount(countRows[0].total_count) : 0;
    return {
      total,
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
      items: rows.map((row) => ({
        id: row.domain_id,
        hostname: row.hostname,
        schoolId: row.school_id,
        schoolName: row.school_name,
        type: row.domain_type,
        verificationStatus: row.verification_status,
        storedCertificateStatus: row.certificate_status,
        isPrimary: row.is_primary,
        isActive: row.is_active,
        createdAt: row.created_at.toISOString(),
      })),
    };
  });
}

export const getPlatformProfile = cache(async (actor: VerifiedPlatformActor) => {
  const platformMembershipId = actor.platformMembershipId;
  if (!platformMembershipId) {
    throw new PlatformReportingError("A verified platform context is required.", "FORBIDDEN");
  }
  return platformTransaction(actor, async (transaction) => {
    const now = new Date();
    const membership = await transaction.platformMembership.findFirst({
      where: {
        id: platformMembershipId,
        userId: actor.userId,
        status: "ACTIVE",
        user: { status: "ACTIVE" },
      },
      select: {
        user: { select: { displayName: true } },
        roleAssignments: {
          where: {
            status: "ACTIVE",
            revokedAt: null,
            startsAt: { lte: now },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            role: { key: { in: [...activePlatformRoleKeys] }, context: "PLATFORM", schoolId: null, isSystem: true, isActive: true, archivedAt: null },
          },
          select: { role: { select: { key: true } } },
        },
      },
    });
    if (!membership) {
      throw new PlatformReportingError("A verified platform profile is unavailable.", "FORBIDDEN");
    }
    const roleKeys = new Set(membership.roleAssignments.map(({ role }) => role.key));
    return {
      name: membership.user.displayName,
      role: roleKeys.has(platformAdminRoleKey) ? "Admin" : roleKeys.has(salesPartnerRoleKey) ? "Sales Partner" : "Platform member",
    };
  });
});

export async function getPlatformAccountDetails(actor: VerifiedPlatformActor) {
  const platformMembershipId = actor.platformMembershipId;
  if (!platformMembershipId) {
    throw new PlatformReportingError("A verified platform context is required.", "FORBIDDEN");
  }
  return platformTransaction(actor, async (transaction) => {
    const now = new Date();
    const membership = await transaction.platformMembership.findFirst({
      where: {
        id: platformMembershipId,
        userId: actor.userId,
        status: "ACTIVE",
        user: { status: "ACTIVE" },
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            displayName: true,
            email: true,
            status: true,
            lastLoginAt: true,
            phone: true,
          },
        },
        roleAssignments: {
          where: {
            status: "ACTIVE",
            revokedAt: null,
            startsAt: { lte: now },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            role: { key: { in: [...activePlatformRoleKeys] }, context: "PLATFORM", schoolId: null, isSystem: true, isActive: true, archivedAt: null },
          },
          select: {
            id: true,
            startsAt: true,
            expiresAt: true,
            role: { select: { key: true, displayName: true, requiresTwoFactor: true } },
          },
        },
      },
    });
    if (!membership) {
      throw new PlatformReportingError("A verified platform profile is unavailable.", "FORBIDDEN");
    }
    return membership;
  });
}
