import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  websiteFooterConfigSchema,
  websiteHeaderConfigSchema,
  websiteNavigationSchema,
  websitePageContentSchema,
  websiteThemeSchema,
} from "@arclivo/website-builder/schema";
import type { Prisma, PrismaClient } from "../../generated/client/client";
import { writeAuditEvent } from "../audit/audit-service";
import { validateDomainRegistration } from "../domains/domain-validation";
import { nextPlatformNumber } from "../numbering/number-series";
import { schoolSettingsSchema } from "../settings/school-settings";
import { applyTenantContext } from "../tenant/tenant-transaction";

const schoolInputSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    schoolCode: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/)
      .transform((value) => value.toUpperCase())
      .optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(63)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
    legalName: z.string().trim().max(240).optional(),
    schoolType: z.enum(["PUBLIC", "PRIVATE", "CHARTER", "INTERNATIONAL", "OTHER"]).optional(),
    registrationNumber: z.string().trim().max(100).optional(),
    educationBoard: z.string().trim().max(160).optional(),
    affiliationNumber: z.string().trim().max(100).optional(),
    email: z.email().max(254).optional(),
    phone: z.string().trim().max(40).optional(),
    addressLine1: z.string().trim().max(200).optional(),
    addressLine2: z.string().trim().max(200).optional(),
    city: z.string().trim().max(120).optional(),
    stateProvince: z.string().trim().max(120).optional(),
    postalCode: z.string().trim().max(24).optional(),
    countryCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{2}$/)
      .transform((value) => value.toUpperCase())
      .optional(),
    establishmentYear: z.number().int().min(1000).max(9999).optional(),
    tagline: z.string().trim().max(240).optional(),
    brandColors: z
      .object({
        primary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
        secondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
        accent: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
      })
      .strict()
      .default({ primary: "#172554", secondary: "#3156D8", accent: "#D4A853" }),
    additionalBranches: z
      .array(
        z
          .object({
            name: z.string().trim().min(2).max(200),
            code: z
              .string()
              .trim()
              .min(1)
              .max(32)
              .regex(/^[A-Za-z0-9_-]+$/)
              .transform((value) => value.toUpperCase()),
          })
          .strict(),
      )
      .max(12)
      .default([]),
    timezone: z.string().trim().min(1).max(64).default("UTC"),
    language: z.string().trim().min(2).max(16).default("en"),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/)
      .transform((value) => value.toUpperCase())
      .default("USD"),
    branchName: z.string().trim().min(2).max(200).default("Main Branch"),
    branchCode: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/)
      .default("MAIN"),
  })
  .strict()
  .superRefine((school, context) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: school.timezone });
    } catch {
      context.addIssue({
        code: "custom",
        path: ["timezone"],
        message: "A valid IANA timezone is required",
      });
    }
    const branchCodes = [
      school.branchCode.toUpperCase(),
      ...school.additionalBranches.map((branch) => branch.code),
    ];
    if (new Set(branchCodes).size !== branchCodes.length) {
      context.addIssue({
        code: "custom",
        path: ["additionalBranches"],
        message: "Branch codes must be unique within the school",
      });
    }
  });

const academicSessionSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    code: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
  })
  .strict()
  .refine((session) => session.startDate < session.endDate, {
    path: ["endDate"],
    message: "The academic session end date must be after its start date",
  });

const provisioningInputSchema = z
  .object({
    idempotencyKey: z
      .string()
      .trim()
      .min(16)
      .max(128)
      .regex(/^[A-Za-z0-9._:-]+$/),
    school: schoolInputSchema,
    academicSession: academicSessionSchema,
  })
  .strict();

const defaultWebsitePages = [
  {
    slug: "/",
    title: "Home",
    kind: "HOME" as const,
    pageType: "home",
    layout: "hero-first",
    isSystem: false,
  },
  {
    slug: "/about",
    title: "About",
    kind: "STANDARD" as const,
    pageType: "about",
    layout: "editorial",
    isSystem: false,
  },
  {
    slug: "/principal-message",
    title: "Principal's Message",
    kind: "STANDARD" as const,
    pageType: "principal-message",
    layout: "editorial",
    isSystem: false,
  },
  {
    slug: "/management",
    title: "Management",
    kind: "STANDARD" as const,
    pageType: "management",
    layout: "standard",
    isSystem: false,
  },
  {
    slug: "/teachers",
    title: "Teachers",
    kind: "STANDARD" as const,
    pageType: "teachers",
    layout: "grid",
    isSystem: false,
  },
  {
    slug: "/academics",
    title: "Academics",
    kind: "STANDARD" as const,
    pageType: "academics",
    layout: "grid",
    isSystem: false,
  },
  {
    slug: "/admissions",
    title: "Admissions",
    kind: "STANDARD" as const,
    pageType: "admissions",
    layout: "sidebar",
    isSystem: false,
  },
  {
    slug: "/online-application",
    title: "Online Application",
    kind: "STANDARD" as const,
    pageType: "online-application",
    layout: "narrow",
    isSystem: false,
  },
  {
    slug: "/facilities",
    title: "Facilities",
    kind: "STANDARD" as const,
    pageType: "facilities",
    layout: "grid",
    isSystem: false,
  },
  {
    slug: "/fee-structure",
    title: "Fee Structure",
    kind: "STANDARD" as const,
    pageType: "fee-structure",
    layout: "narrow",
    isSystem: false,
  },
  {
    slug: "/gallery",
    title: "Gallery",
    kind: "STANDARD" as const,
    pageType: "gallery",
    layout: "standard",
    isSystem: false,
  },
  {
    slug: "/events",
    title: "Events",
    kind: "STANDARD" as const,
    pageType: "events",
    layout: "grid",
    isSystem: false,
  },
  {
    slug: "/notices",
    title: "Notices",
    kind: "STANDARD" as const,
    pageType: "notices",
    layout: "standard",
    isSystem: false,
  },
  {
    slug: "/achievements",
    title: "Achievements",
    kind: "STANDARD" as const,
    pageType: "achievements",
    layout: "grid",
    isSystem: false,
  },
  {
    slug: "/calendar",
    title: "School Calendar",
    kind: "STANDARD" as const,
    pageType: "calendar",
    layout: "standard",
    isSystem: false,
  },
  {
    slug: "/contact",
    title: "Contact",
    kind: "STANDARD" as const,
    pageType: "contact",
    layout: "standard",
    isSystem: false,
  },
  {
    slug: "/mandatory-disclosure",
    title: "Mandatory Disclosure",
    kind: "SYSTEM" as const,
    pageType: "mandatory-disclosure",
    layout: "narrow",
    isSystem: true,
  },
  {
    slug: "/downloads",
    title: "Downloads",
    kind: "STANDARD" as const,
    pageType: "downloads",
    layout: "narrow",
    isSystem: false,
  },
  {
    slug: "/privacy-policy",
    title: "Privacy Policy",
    kind: "SYSTEM" as const,
    pageType: "privacy-policy",
    layout: "narrow",
    isSystem: true,
  },
  {
    slug: "/login",
    title: "Login",
    kind: "SYSTEM" as const,
    pageType: "custom",
    layout: "narrow",
    isSystem: true,
  },
] as const;

export interface ProvisionedSchool {
  schoolId: string;
  schoolCode: string;
  slug: string;
  hostname: string;
}

export interface ProvisioningOptions {
  platformDomain?: string;
  allowDevelopmentHostnames?: boolean;
  actorId?: string;
  platformMembershipId?: string;
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value).sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${stableSerialize(child)}`).join(",")}}`;
  }
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new Error("Provisioning input must contain only JSON-compatible values");
  }
  return serialized;
}

function createSlug(name: string, schoolId: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/g, "");
  return `${base || "school"}-${schoolId.replace(/-/g, "").slice(0, 12)}`;
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

type ProvisioningReader = Pick<Prisma.TransactionClient, "provisioningRequest" | "domain">;

async function findCompletedRequest(
  prisma: ProvisioningReader,
  requestKey: string,
  canonicalInput: string,
): Promise<ProvisionedSchool | undefined> {
  const request = await prisma.provisioningRequest.findUnique({
    where: { requestKey },
    include: { school: { select: { id: true, schoolCode: true, slug: true } } },
  });
  if (!request || request.status !== "COMPLETED" || !request.school) {
    return undefined;
  }
  if (stableSerialize(request.input) !== canonicalInput) {
    throw new Error("The idempotency key was already used with different school information");
  }

  const domain = await prisma.domain.findFirst({
    where: { schoolId: request.school.id, isPrimary: true },
    select: { hostname: true },
  });
  if (!domain) {
    throw new Error("The completed provisioning request is missing its primary domain");
  }

  return {
    schoolId: request.school.id,
    schoolCode: request.school.schoolCode,
    slug: request.school.slug,
    hostname: domain.hostname,
  };
}

function prepareProvisioningInput(input: unknown, options: ProvisioningOptions) {
  const parsed = provisioningInputSchema.parse(input);
  const platformDomain = options.platformDomain ?? process.env.PLATFORM_DOMAIN ?? "localhost";
  const nodeEnvironment = process.env.NODE_ENV;
  const allowDevelopmentHostnames =
    (nodeEnvironment === "development" || nodeEnvironment === "test") &&
    (options.allowDevelopmentHostnames ?? nodeEnvironment === "development");
  const requestKey = createHash("sha256").update(parsed.idempotencyKey).digest("hex");
  const school = parsed.school;
  const academicSession = parsed.academicSession;
  const persistedInput = {
    name: school.name,
    schoolCode: school.schoolCode ?? null,
    slug: school.slug ?? null,
    legalName: school.legalName ?? null,
    schoolType: school.schoolType ?? null,
    registrationNumber: school.registrationNumber ?? null,
    educationBoard: school.educationBoard ?? null,
    affiliationNumber: school.affiliationNumber ?? null,
    email: school.email ?? null,
    phone: school.phone ?? null,
    addressLine1: school.addressLine1 ?? null,
    addressLine2: school.addressLine2 ?? null,
    city: school.city ?? null,
    stateProvince: school.stateProvince ?? null,
    postalCode: school.postalCode ?? null,
    countryCode: school.countryCode ?? null,
    establishmentYear: school.establishmentYear ?? null,
    tagline: school.tagline ?? null,
    brandColors: school.brandColors,
    additionalBranches: school.additionalBranches,
    timezone: school.timezone,
    language: school.language,
    currency: school.currency,
    branchName: school.branchName,
    branchCode: school.branchCode,
    academicSession: {
      name: academicSession.name,
      code: academicSession.code,
      startDate: academicSession.startDate,
      endDate: academicSession.endDate,
    },
  };
  return {
    school,
    academicSession,
    platformDomain,
    allowDevelopmentHostnames,
    requestKey,
    persistedInput,
    canonicalInput: stableSerialize(persistedInput),
  };
}

export async function provisionSchoolInTransaction(
  transaction: Prisma.TransactionClient,
  input: unknown,
  options: ProvisioningOptions = {},
): Promise<ProvisionedSchool> {
  const prepared = prepareProvisioningInput(input, options);
  const existing = await findCompletedRequest(
    transaction,
    prepared.requestKey,
    prepared.canonicalInput,
  );
  if (existing) {
    return existing;
  }

  const schoolId = randomUUID();
  const schoolCode =
    prepared.school.schoolCode ??
    (await nextPlatformNumber(transaction, {
      seriesKey: "SCHOOL_CODE",
      prefix: "SCH-",
      padding: 6,
    }));
  const slug = prepared.school.slug ?? createSlug(prepared.school.name, schoolId);
  const domain = validateDomainRegistration(
    { hostname: `${slug}.${prepared.platformDomain}`, type: "PLATFORM_SUBDOMAIN" },
    prepared.platformDomain,
    { allowReservedPlatformDomain: prepared.allowDevelopmentHostnames },
  );

  await transaction.provisioningRequest.create({
    data: {
      requestKey: prepared.requestKey,
      input: prepared.persistedInput,
    },
  });
  await applyTenantContext(transaction, {
    schoolId,
    requestId: prepared.requestKey,
    ...(options.actorId ? { actorId: options.actorId } : {}),
    ...(options.platformMembershipId ? { platformMembershipId: options.platformMembershipId } : {}),
  });

  await transaction.school.create({
    data: {
      id: schoolId,
      schoolCode,
      slug,
      name: prepared.school.name,
      status: "PENDING",
      defaultTimezone: prepared.school.timezone,
      defaultLanguage: prepared.school.language,
      defaultCurrency: prepared.school.currency,
    },
  });
  await transaction.schoolProfile.create({
    data: {
      schoolId,
      legalName: prepared.school.legalName,
      schoolType: prepared.school.schoolType,
      registrationNumber: prepared.school.registrationNumber,
      educationBoard: prepared.school.educationBoard,
      affiliationNumber: prepared.school.affiliationNumber,
      email: prepared.school.email,
      phone: prepared.school.phone,
      addressLine1: prepared.school.addressLine1,
      addressLine2: prepared.school.addressLine2,
      city: prepared.school.city,
      stateProvince: prepared.school.stateProvince,
      postalCode: prepared.school.postalCode,
      countryCode: prepared.school.countryCode,
      establishmentYear: prepared.school.establishmentYear,
    },
  });
  await transaction.branch.create({
    data: {
      schoolId,
      code: prepared.school.branchCode.toUpperCase(),
      name: prepared.school.branchName,
      isPrimary: true,
      isActive: true,
      timezone: prepared.school.timezone,
      email: prepared.school.email,
      phone: prepared.school.phone,
      addressLine1: prepared.school.addressLine1,
      addressLine2: prepared.school.addressLine2,
      city: prepared.school.city,
      stateProvince: prepared.school.stateProvince,
      postalCode: prepared.school.postalCode,
      countryCode: prepared.school.countryCode,
    },
  });
  if (prepared.school.additionalBranches.length > 0) {
    await transaction.branch.createMany({
      data: prepared.school.additionalBranches.map((branch) => ({
        schoolId,
        code: branch.code,
        name: branch.name,
        isPrimary: false,
        isActive: true,
        timezone: prepared.school.timezone,
        email: prepared.school.email,
        phone: prepared.school.phone,
        addressLine1: prepared.school.addressLine1,
        addressLine2: prepared.school.addressLine2,
        city: prepared.school.city,
        stateProvince: prepared.school.stateProvince,
        postalCode: prepared.school.postalCode,
        countryCode: prepared.school.countryCode,
      })),
    });
  }
  await transaction.academicSession.create({
    data: {
      schoolId,
      name: prepared.academicSession.name,
      code: prepared.academicSession.code,
      startDate: new Date(`${prepared.academicSession.startDate}T00:00:00.000Z`),
      endDate: new Date(`${prepared.academicSession.endDate}T00:00:00.000Z`),
      isCurrent: true,
      status: "ACTIVE",
      isLocked: false,
    },
  });
  await transaction.schoolSettings.create({
    data: {
      schoolId,
      settings: schoolSettingsSchema.parse({
        regional: {
          timezone: prepared.school.timezone,
          language: prepared.school.language,
          currency: prepared.school.currency,
        },
      }),
    },
  });
  const website = await transaction.website.create({
    data: {
      schoolId,
      name: prepared.school.name,
      slug,
      defaultLocale: prepared.school.language,
      publicationStatus: "UNPUBLISHED",
    },
  });
  await transaction.websiteSettings.create({
    data: {
      schoolId,
      headerConfig: websiteHeaderConfigSchema.parse({
        showLogo: false,
        showSchoolName: true,
        announcement: prepared.school.tagline,
        topBarPhone: prepared.school.phone,
        topBarEmail: prepared.school.email,
      }),
      footerConfig: websiteFooterConfigSchema.parse({
        showAddress: Boolean(prepared.school.addressLine1 || prepared.school.city),
        showContactDetails: Boolean(prepared.school.email || prepared.school.phone),
        description: prepared.school.tagline,
        address:
          [
            prepared.school.addressLine1,
            prepared.school.addressLine2,
            prepared.school.city,
            prepared.school.stateProvince,
          ]
            .filter(Boolean)
            .join(", ")
            .slice(0, 300) || undefined,
        phone: prepared.school.phone,
        email: prepared.school.email,
      }),
    },
  });
  await transaction.websiteTheme.create({
    data: {
      schoolId,
      ...websiteThemeSchema.parse({
        colors: prepared.school.brandColors,
        fonts: { heading: "plus-jakarta", body: "inter" },
      }),
    },
  });
  await transaction.websitePage.createMany({
    data: defaultWebsitePages.map((page, index) => ({
      schoolId,
      websiteId: website.id,
      slug: page.slug,
      title: page.slug === "/" ? prepared.school.name : page.title,
      kind: page.kind,
      pageType: page.pageType,
      layout: page.layout,
      sortOrder: index,
      isSystem: page.isSystem,
      status: "DRAFT",
      content: websitePageContentSchema.parse({ version: 1, sections: [] }),
    })),
  });
  await transaction.websiteNavigation.create({
    data: {
      schoolId,
      websiteId: website.id,
      menuKey: "main",
      items: websiteNavigationSchema.parse([
        { label: "Home", href: "/" },
        { label: "About", href: "/about" },
        { label: "Admissions", href: "/admissions" },
        { label: "Contact", href: "/contact" },
      ]),
    },
  });
  const primaryDomain = await transaction.domain.create({
    data: {
      schoolId,
      hostname: domain.hostname,
      normalizedHostname: domain.hostname,
      type: domain.type,
      verificationStatus: "PENDING",
      certificateStatus: "NOT_REQUESTED",
      isPrimary: true,
      isActive: true,
    },
  });
  await transaction.website.update({
    where: { id: website.id },
    data: { primaryDomainId: primaryDomain.id },
  });
  const featureDefinitions = await transaction.featureDefinition.findMany({
    select: { id: true },
  });
  if (featureDefinitions.length === 0) {
    throw new Error("Feature definitions must be initialized before school provisioning");
  }
  await transaction.schoolFeatureOverride.createMany({
    data: featureDefinitions.map((feature) => ({
      schoolId,
      featureId: feature.id,
      enabled: false,
      reason: "Provisioning keeps feature access disabled until explicitly configured",
    })),
  });
  await writeAuditEvent(
    transaction,
    {
      schoolId,
      requestId: prepared.requestKey,
      ...(options.actorId ? { actorId: options.actorId } : {}),
      ...(options.platformMembershipId
        ? { platformMembershipId: options.platformMembershipId }
        : {}),
    },
    {
      action: "school.provisioned",
      entityType: "school",
      entityId: schoolId,
      metadata: { schoolCode, slug },
    },
  );
  await transaction.provisioningRequest.update({
    where: { requestKey: prepared.requestKey },
    data: {
      schoolId,
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });

  return { schoolId, schoolCode, slug, hostname: domain.hostname };
}

export async function provisionSchool(
  platformAdminPrisma: PrismaClient,
  input: unknown,
  options: ProvisioningOptions = {},
): Promise<ProvisionedSchool> {
  const prepared = prepareProvisioningInput(input, options);
  const existing = await findCompletedRequest(
    platformAdminPrisma,
    prepared.requestKey,
    prepared.canonicalInput,
  );
  if (existing) {
    return existing;
  }

  try {
    return await platformAdminPrisma.$transaction((transaction) =>
      provisionSchoolInTransaction(transaction, input, options),
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const completedRequest = await findCompletedRequest(
        platformAdminPrisma,
        prepared.requestKey,
        prepared.canonicalInput,
      );
      if (completedRequest) {
        return completedRequest;
      }
    }
    throw error;
  }
}
