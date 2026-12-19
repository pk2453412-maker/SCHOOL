import { randomUUID } from "node:crypto";
import { config as loadEnv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "../generated/client/client";
import {
  websiteFooterConfigSchema,
  websiteHeaderConfigSchema,
  websiteNavigationSchema,
  websitePageContentSchema,
  websiteThemeSchema,
} from "@arclivo/website-builder/schema";
import { buildDemoSchoolSnapshot, demoSchoolConfigs } from "@arclivo/website-builder/templates";
import { schoolSettingsSchema } from "../src/settings/school-settings";

if (process.env.QA_ENVIRONMENT !== "isolated-test") {
  loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env") });
}

if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEVELOPMENT_SEED !== "true") {
  throw new Error("Development seed data requires NODE_ENV=development and ALLOW_DEVELOPMENT_SEED=true");
}

const platformAdminUrl = process.env.PLATFORM_ADMIN_DATABASE_URL;
if (!platformAdminUrl) {
  throw new Error("PLATFORM_ADMIN_DATABASE_URL is required for development seeding");
}

const pool = new Pool({
  connectionString: platformAdminUrl,
  max: 2,
  connectionTimeoutMillis: 1500,
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const featureDefinitions = [
  ["student-management", "Student Management"],
  ["teacher-management", "Teacher Management"],
  ["attendance", "Attendance"],
  ["admissions", "Admissions"],
  ["fees", "Fees"],
  ["examinations", "Examinations"],
  ["timetable", "Timetable"],
  ["homework", "Homework"],
  ["library", "Library"],
  ["transport", "Transport"],
  ["hostel", "Hostel"],
  ["payroll", "Payroll"],
  ["inventory", "Inventory"],
  ["website-builder", "Website Builder"],
  ["custom-domains", "Custom Domains"],
  ["mobile-app", "Mobile App"],
  ["advanced-reports", "Advanced Reports"],
  ["automation", "Automation"],
  ["multi-branch-management", "Multi-Branch Management"],
] as const;

const demonstrationPlans = [
  {
    code: "DEMO_STARTER",
    order: 10,
    recommended: false,
    name: "Starter",
    description: "Development demonstration only; not an approved commercial offer.",
    priceMinor: "49900",
    students: "100",
    branches: "1",
    storageBytes: "2147483648",
    websites: "1",
    websitePages: "10",
    customDomains: "1",
  },
  {
    code: "DEMO_PROFESSIONAL",
    order: 20,
    recommended: true,
    name: "Professional",
    description: "Development demonstration only; not an approved commercial offer.",
    priceMinor: "99900",
    students: "500",
    branches: "2",
    storageBytes: "10737418240",
    websites: "1",
    websitePages: "30",
    customDomains: "3",
  },
  {
    code: "DEMO_ENTERPRISE",
    order: 30,
    recommended: false,
    name: "Enterprise",
    description: "Development demonstration only; not an approved commercial offer.",
    priceMinor: "249900",
    students: "2000",
    branches: "5",
    storageBytes: "26843545600",
    websites: "3",
    websitePages: "100",
    customDomains: "10",
  },
] as const;

try {
  const featureByKey = new Map<string, string>();
  for (const [key, name] of featureDefinitions) {
    const feature = await prisma.featureDefinition.upsert({
      where: { key },
      create: { key, name, defaultEnabled: false },
      update: { name, defaultEnabled: false },
      select: { id: true },
    });
    featureByKey.set(key, feature.id);
  }

  for (const demoPlan of demonstrationPlans) {
    const existing = await prisma.subscriptionPlan.findUnique({
      where: { code: demoPlan.code },
      select: { id: true },
    });
    if (existing) continue;

    const planId = randomUUID();
    const versionId = randomUUID();
    await prisma.subscriptionPlan.create({
      data: {
        id: planId,
        code: demoPlan.code,
        status: "DRAFT",
        displayOrder: demoPlan.order,
        isRecommended: demoPlan.recommended,
      },
    });
    await prisma.planVersion.create({
      data: {
        id: versionId,
        planId,
        version: 1,
        effectiveFrom: new Date(),
        configuration: {
          name: demoPlan.name,
          description: demoPlan.description,
          pricing: {
            model: "FIXED",
            currency: "INR",
            prices: { MONTHLY: demoPlan.priceMinor },
          },
          billingCycles: ["MONTHLY"],
          trialDays: 14,
          gracePeriodDays: 7,
          features: ["website-builder"],
          limits: {
            activeStudents: demoPlan.students,
            branches: demoPlan.branches,
            storageBytes: demoPlan.storageBytes,
            websites: demoPlan.websites,
            websitePages: demoPlan.websitePages,
            customDomains: demoPlan.customDomains,
          },
          supportLevel: "STANDARD",
        },
      },
    });
  }

  for (const fixture of demoSchoolConfigs) {
    const { snapshot } = buildDemoSchoolSnapshot(fixture.slug);
    await prisma.$transaction(async (transaction) => {
      const school = await transaction.school.upsert({
        where: { slug: fixture.slug },
        create: {
          id: fixture.schoolId,
          schoolCode: fixture.schoolCode,
          slug: fixture.slug,
          name: fixture.name,
          status: "ACTIVE",
          defaultTimezone: "UTC",
          defaultLanguage: "en",
          defaultCurrency: "USD",
        },
        update: {},
      });

      await transaction.schoolProfile.upsert({
        where: { schoolId: school.id },
        create: {
          schoolId: school.id,
          legalName: fixture.name,
          schoolType: "PRIVATE",
          city: "Sampleton",
          countryCode: "US",
          establishmentYear: 2010,
          email: fixture.email,
          phone: fixture.phone,
          addressLine1: fixture.address,
        },
        update: {},
      });

      await transaction.branch.upsert({
        where: { schoolId_code: { schoolId: school.id, code: "MAIN" } },
        create: {
          schoolId: school.id,
          code: "MAIN",
          name: `${fixture.name} Main Campus`,
          city: "Sampleton",
          countryCode: "US",
          timezone: "UTC",
          isPrimary: true,
          isActive: true,
        },
        update: {},
      });

      await transaction.academicSession.upsert({
        where: { schoolId_code: { schoolId: school.id, code: "2026-27" } },
        create: {
          schoolId: school.id,
          code: "2026-27",
          name: "2026-2027",
          startDate: new Date("2026-08-01T00:00:00.000Z"),
          endDate: new Date("2027-07-31T00:00:00.000Z"),
          isCurrent: true,
          status: "ACTIVE",
          isLocked: false,
        },
        update: {},
      });

      const domain = await transaction.domain.upsert({
        where: { hostname: fixture.hostname },
        create: {
          schoolId: school.id,
          hostname: fixture.hostname,
          normalizedHostname: fixture.hostname,
          type: "CUSTOM",
          verificationStatus: "VERIFIED",
          certificateStatus: "ACTIVE",
          lifecycleStatus: "ACTIVE",
          dnsStatus: "CONFIGURED",
          routingStatus: "ACTIVE",
          isPrimary: true,
          isActive: true,
        },
        update: { isPrimary: true, isActive: true },
      });
      if (domain.schoolId !== school.id) {
        throw new Error(`Reserved development hostname ${fixture.hostname} belongs to another school`);
      }

      await transaction.schoolFeatureOverride.createMany({
        data: [...featureByKey.values()].map((featureId) => ({
          schoolId: school.id,
          featureId,
          enabled: false,
          reason: "Development fixture default entitlement",
        })),
        skipDuplicates: true,
      });

      await transaction.schoolSettings.upsert({
        where: { schoolId: school.id },
        create: {
          schoolId: school.id,
          settings: schoolSettingsSchema.parse({
            regional: { timezone: "UTC", language: "en", currency: "USD" },
          }),
        },
        update: {},
      });

      const website = await transaction.website.upsert({
        where: { schoolId: school.id },
        create: {
          id: fixture.websiteId,
          schoolId: school.id,
          name: fixture.name,
          slug: fixture.slug,
          defaultLocale: "en",
          templateKey: fixture.templateKey,
          templateVersion: 1,
          publicationStatus: "PUBLISHED",
          primaryDomainId: domain.id,
          publishedAt: new Date(),
        },
        update: {},
      });

      await transaction.websiteSettings.upsert({
        where: { schoolId: school.id },
        create: {
          schoolId: school.id,
          templateKey: fixture.templateKey,
          templateVersion: 1,
          headerConfig: websiteHeaderConfigSchema.parse(snapshot.header.config),
          footerConfig: websiteFooterConfigSchema.parse(snapshot.footer.config),
        },
        update: {},
      });

      const validatedTheme = websiteThemeSchema.parse(snapshot.theme);
      await transaction.websiteTheme.upsert({
        where: { schoolId: school.id },
        create: {
          schoolId: school.id,
          colors: validatedTheme.colors,
          fonts: validatedTheme.fonts ?? {},
          layout: validatedTheme.layout ?? {},
          appearance: validatedTheme.appearance ?? {},
        },
        update: {},
      });

      for (const [idx, page] of snapshot.pages.entries()) {
        await transaction.websitePage.upsert({
          where: { schoolId_slug: { schoolId: school.id, slug: page.slug } },
          create: {
            id: page.id,
            schoolId: school.id,
            websiteId: website.id,
            slug: page.slug,
            title: page.title,
            kind: page.kind,
            pageType: page.pageType ?? "standard",
            layout: page.layout,
            sortOrder: idx,
            status: "PUBLISHED",
            content: websitePageContentSchema.parse(page.content),
            seoTitle: page.seoTitle,
            seoDescription: page.seoDescription,
            publishedAt: new Date(),
          },
          update: {},
        });
      }

      await transaction.websiteNavigation.upsert({
        where: { schoolId_menuKey: { schoolId: school.id, menuKey: "main" } },
        create: {
          schoolId: school.id,
          websiteId: website.id,
          menuKey: "main",
          items: websiteNavigationSchema.parse(snapshot.navigation),
        },
        update: {},
      });

      const existingRelease = await transaction.websiteRelease.findFirst({
        where: { schoolId: school.id, websiteId: website.id, status: "PUBLISHED" },
        select: { id: true },
      });
      if (!existingRelease) {
        const release = await transaction.websiteRelease.create({
          data: {
            id: fixture.releaseId,
            schoolId: school.id,
            websiteId: website.id,
            version: 1,
            label: "Initial Demonstration Release",
            status: "PUBLISHED",
            snapshot,
            publishedAt: new Date(),
          },
        });
        await transaction.website.update({
          where: { id: website.id },
          data: {
            publishedReleaseId: release.id,
            publicationStatus: "PUBLISHED",
            publishedAt: new Date(),
          },
        });
        await transaction.websitePublication.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            websiteId: website.id,
            releaseId: release.id,
            action: "PUBLISHED",
            notes: "Development demonstration seed release",
          },
        });
      }

      const websiteBuilderFeatureId = featureByKey.get("website-builder");
      if (!websiteBuilderFeatureId) {
        throw new Error("The website-builder feature definition is missing");
      }
      await transaction.schoolFeatureOverride.upsert({
        where: {
          schoolId_featureId: { schoolId: school.id, featureId: websiteBuilderFeatureId },
        },
        create: {
          schoolId: school.id,
          featureId: websiteBuilderFeatureId,
          enabled: true,
          reason: "Development fixture: Phase 11 website rendering demonstration",
        },
        update: {
          enabled: true,
          reason: "Development fixture: Phase 11 website rendering demonstration",
        },
      });
    });
    console.info(`Seeded fictional development school (${fixture.templateKey}): ${fixture.slug}`);
  }
} finally {
  await prisma.$disconnect();
}
