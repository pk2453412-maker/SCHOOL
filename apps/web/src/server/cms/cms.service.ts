import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction, type VerifiedPlatformActor } from "@arclivo/permissions/server";
import {
  academicProgramInputSchema,
  alumniProfileInputSchema,
  canTransitionCmsStatus,
  canUserReviewOrApproveRevision,
  contentApprovalDecisionSchema,
  disclosureDocumentInputSchema,
  escapeCsvCell,
  galleryAlbumInputSchema,
  jobOpeningInputSchema,
  parseCsvRowsForImport,
  publicationConsentInputSchema,
  publicAchievementInputSchema,
  publicDownloadInputSchema,
  publicFacilityInputSchema,
  publicFeeInfoInputSchema,
  publicSchoolProfileInputSchema,
  publicStaffProfileInputSchema,
  publicTestimonialInputSchema,
  publicVideoInputSchema,
  resolveAllowlistedVideoEmbed,
  schoolCalendarEntryInputSchema,
  schoolEventInputSchema,
  schoolNoticeInputSchema,
  type CmsApprovalStatus,
  type CmsDashboardMetrics,
} from "@arclivo/cms";
import { invalidatePublishedWebsiteCache } from "@/server/public-website.service";
import { assertWebsiteBuilderWriteEntitlement } from "@/server/school/website-entitlements";
import { CmsServiceError, runSchoolCmsTransaction } from "./cms-auth";

export async function getSchoolCmsDashboardMetrics(): Promise<{
  metrics: CmsDashboardMetrics;
  recentActivity: Array<{ id: string; summary: string; createdAt: string }>;
}> {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    const safeCount = async (query: Promise<Array<{ cnt: bigint }>>) => {
      try {
        const res = await query;
        return Number(res[0]?.cnt ?? 0);
      } catch {
        return 0;
      }
    };

    const configuredPages = await tx.websitePage.count({
      where: { schoolId, status: { not: "ARCHIVED" } },
    });
    const approvedContentCount = await safeCount(
      tx.$queryRaw`SELECT COUNT(*)::bigint AS cnt FROM "cms_content_entries" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL`,
    );
    const draftContentCount = await safeCount(
      tx.$queryRaw`SELECT COUNT(*)::bigint AS cnt FROM "cms_content_entries" WHERE "school_id" = ${schoolId}::uuid AND "status" IN ('DRAFT', 'CHANGES_REQUESTED') AND "archived_at" IS NULL`,
    );
    const inReviewCount = await safeCount(
      tx.$queryRaw`SELECT COUNT(*)::bigint AS cnt FROM "cms_content_entries" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'IN_REVIEW' AND "archived_at" IS NULL`,
    );
    const publishedNoticesCount = await safeCount(
      tx.$queryRaw`SELECT COUNT(*)::bigint AS cnt FROM "school_notices" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL`,
    );
    const upcomingEventsCount = await safeCount(
      tx.$queryRaw`SELECT COUNT(*)::bigint AS cnt FROM "school_events" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "start_at" >= CURRENT_TIMESTAMP AND "archived_at" IS NULL`,
    );
    const galleryAlbumsCount = await safeCount(
      tx.$queryRaw`SELECT COUNT(*)::bigint AS cnt FROM "gallery_albums" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL`,
    );
    const mediaSum = await tx.fileAsset.aggregate({
      where: { schoolId, lifecycleStatus: { in: ["UPLOADING", "ACTIVE"] } },
      _sum: { sizeBytes: true },
    });
    const newAdmissionApplicationsCount = await safeCount(
      tx.$queryRaw`SELECT COUNT(*)::bigint AS cnt FROM "admission_applications" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'SUBMITTED'`,
    );
    const pendingContactEnquiriesCount = await safeCount(
      tx.$queryRaw`SELECT COUNT(*)::bigint AS cnt FROM "contact_enquiries" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'NEW'`,
    );
    const newCareerApplicationsCount = await safeCount(
      tx.$queryRaw`SELECT COUNT(*)::bigint AS cnt FROM "career_applications" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'SUBMITTED'`,
    );
    const recentCmsEntries = await tx.cmsContentEntry
      .findMany({
        where: { schoolId, archivedAt: null },
        orderBy: { updatedAt: "desc" },
        take: 8,
        select: { id: true, moduleKey: true, title: true, status: true, updatedAt: true },
      })
      .catch(() => []);

    return {
      metrics: {
        configuredPages,
        approvedContentCount,
        draftContentCount,
        inReviewCount,
        publishedNoticesCount,
        upcomingEventsCount,
        galleryAlbumsCount,
        trackedMediaBytes: Number(mediaSum._sum.sizeBytes ?? 0n),
        newAdmissionApplicationsCount,
        pendingContactEnquiriesCount,
        newCareerApplicationsCount,
      },
      recentActivity: recentCmsEntries.map((e) => ({
        id: e.id,
        summary: `${e.status} ${e.title} (${e.moduleKey})`,
        createdAt: e.updatedAt.toISOString(),
      })),
    };
  });
}

async function createCmsWorkflowEntry(
  tx: Parameters<Parameters<typeof runSchoolCmsTransaction>[1]>[0],
  ctx: { schoolId: string; userId: string },
  params: {
    id?: string;
    moduleKey: string;
    slug?: string | null;
    locale?: string;
    title: string;
    summary?: string | null;
    featured?: boolean;
    payload: Record<string, unknown>;
    changeSummary?: string;
  },
) {
  const entryId = params.id ?? randomUUID();
  const payloadJson = JSON.stringify(params.payload);
  await tx.$executeRaw`
    INSERT INTO "cms_content_entries" (
      "id", "school_id", "module_key", "slug", "locale", "title", "summary", "status", "featured", "current_version", "payload", "created_by", "updated_at"
    ) VALUES (
      ${entryId}::uuid, ${ctx.schoolId}::uuid, ${params.moduleKey}, ${params.slug ?? null}, ${params.locale ?? "en"},
      ${params.title}, ${params.summary ?? null}, 'DRAFT'::"CmsContentStatus", ${Boolean(params.featured)}, 1,
      ${payloadJson}::jsonb, ${ctx.userId}::uuid, CURRENT_TIMESTAMP
    )
    ON CONFLICT ("id") DO UPDATE SET
      "title" = EXCLUDED."title",
      "slug" = EXCLUDED."slug",
      "summary" = EXCLUDED."summary",
      "featured" = EXCLUDED."featured",
      "status" = 'DRAFT'::"CmsContentStatus",
      "current_version" = "cms_content_entries"."current_version" + 1,
      "payload" = EXCLUDED."payload",
      "updated_at" = CURRENT_TIMESTAMP
  `;

  const revRows = await tx.$queryRaw<Array<{ current_version: number }>>`
    SELECT "current_version" FROM "cms_content_entries" WHERE "id" = ${entryId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
  `;
  const nextVersion = revRows[0]?.current_version ?? 1;

  await tx.$executeRaw`
    INSERT INTO "cms_content_revisions" (
      "id", "school_id", "entry_id", "version", "status", "change_summary", "snapshot", "author_user_id"
    ) VALUES (
      ${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${entryId}::uuid, ${nextVersion},
      'DRAFT'::"CmsContentStatus", ${params.changeSummary ?? "Draft saved"}, ${payloadJson}::jsonb, ${ctx.userId}::uuid
    )
    ON CONFLICT ("school_id", "entry_id", "version") DO NOTHING
  `;
  return { entryId, version: nextVersion };
}

export async function listSchoolProfiles() {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    try {
      return await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT * FROM "public_school_profiles" WHERE "school_id" = ${schoolId}::uuid ORDER BY "locale" ASC
      `;
    } catch {
      return [];
    }
  });
}

export async function saveSchoolProfileDraft(rawBody: unknown) {
  const input = publicSchoolProfileInputSchema.parse(rawBody);
  return runSchoolCmsTransaction("school.cms.content.update", async (tx, ctx) => {
    const id = randomUUID();
    const valuesJson = JSON.stringify(input.values);
    await tx.$executeRaw`
      INSERT INTO "public_school_profiles" (
        "id", "school_id", "locale", "status", "introduction", "history", "mission", "vision",
        "values", "motto", "establishment_year", "education_board", "approved_affiliation_text",
        "affiliation_verified", "campus_summary", "educational_philosophy", "public_email",
        "public_phone", "public_address", "office_hours", "updated_at"
      ) VALUES (
        ${id}::uuid, ${ctx.schoolId}::uuid, ${input.locale}, 'DRAFT'::"CmsContentStatus",
        ${input.introduction}, ${input.history ?? null}, ${input.mission ?? null}, ${input.vision ?? null},
        ${valuesJson}::jsonb, ${input.motto ?? null}, ${input.establishmentYear ?? null}::smallint,
        ${input.educationBoard ?? null}, ${input.approvedAffiliationText ?? null}, ${input.affiliationVerified},
        ${input.campusSummary ?? null}, ${input.educationalPhilosophy ?? null}, ${input.publicEmail ?? null},
        ${input.publicPhone ?? null}, ${input.publicAddress ?? null}, ${input.officeHours ?? null}, CURRENT_TIMESTAMP
      )
      ON CONFLICT ("school_id", "locale") DO UPDATE SET
        "status" = 'DRAFT'::"CmsContentStatus",
        "introduction" = EXCLUDED."introduction",
        "history" = EXCLUDED."history",
        "mission" = EXCLUDED."mission",
        "vision" = EXCLUDED."vision",
        "values" = EXCLUDED."values",
        "motto" = EXCLUDED."motto",
        "establishment_year" = EXCLUDED."establishment_year",
        "education_board" = EXCLUDED."education_board",
        "approved_affiliation_text" = EXCLUDED."approved_affiliation_text",
        "affiliation_verified" = EXCLUDED."affiliation_verified",
        "campus_summary" = EXCLUDED."campus_summary",
        "educational_philosophy" = EXCLUDED."educational_philosophy",
        "public_email" = EXCLUDED."public_email",
        "public_phone" = EXCLUDED."public_phone",
        "public_address" = EXCLUDED."public_address",
        "office_hours" = EXCLUDED."office_hours",
        "updated_at" = CURRENT_TIMESTAMP
    `;
    await createCmsWorkflowEntry(tx, ctx, {
      moduleKey: "school-info",
      locale: input.locale,
      title: `School Profile (${input.locale})`,
      summary: input.introduction.slice(0, 200),
      payload: input,
      changeSummary: "Updated public school profile draft",
    });
    await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.userId, action: "CMS_SCHOOL_PROFILE_DRAFT_SAVED", entityType: "public_school_profiles" });
    return { saved: true, locale: input.locale, status: "DRAFT" as const };
  });
}

export async function listStaffProfiles(group?: string) {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    try {
      return group
        ? await tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT * FROM "public_staff_profiles" WHERE "school_id" = ${schoolId}::uuid AND "profile_group" = ${group} AND "archived_at" IS NULL ORDER BY "display_order" ASC
          `
        : await tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT * FROM "public_staff_profiles" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "profile_group" ASC, "display_order" ASC
          `;
    } catch {
      return [];
    }
  });
}

export async function saveStaffProfileDraft(rawBody: unknown) {
  const input = publicStaffProfileInputSchema.parse(rawBody);
  return runSchoolCmsTransaction("school.cms.profiles.manage", async (tx, ctx) => {
    const id = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "public_staff_profiles" (
        "id", "school_id", "branch_id", "profile_group", "display_name", "designation", "department",
        "subject_specialization", "qualifications", "experience_summary", "biography", "public_message",
        "photo_asset_id", "display_order", "is_visible", "linked_employee_ref", "status", "locale", "updated_at"
      ) VALUES (
        ${id}::uuid, ${ctx.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.profileGroup},
        ${input.displayName}, ${input.designation}, ${input.department ?? null}, ${input.subjectSpecialization ?? null},
        ${input.qualifications ?? null}, ${input.experienceSummary ?? null}, ${input.biography ?? null},
        ${input.publicMessage ?? null}, ${input.photoAssetId ?? null}::uuid, ${input.displayOrder},
        ${input.isVisible}, ${input.linkedEmployeeRef ?? null}, 'DRAFT'::"CmsContentStatus", ${input.locale}, CURRENT_TIMESTAMP
      )
    `;
    await createCmsWorkflowEntry(tx, ctx, {
      id,
      moduleKey: "principal-director",
      locale: input.locale,
      title: `${input.displayName} — ${input.designation}`,
      payload: input,
      changeSummary: `Created ${input.profileGroup} draft profile`,
    });
    return { id, status: "DRAFT" as const };
  });
}

export async function listNotices() {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    try {
      return await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT * FROM "school_notices" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "created_at" DESC
      `;
    } catch {
      return [];
    }
  });
}

export async function saveNoticeDraft(rawBody: unknown, existingId?: string) {
  const input = schoolNoticeInputSchema.parse(rawBody);
  return runSchoolCmsTransaction("school.cms.notices.manage", async (tx, ctx) => {
    const id = existingId && /^[0-9a-f-]{36}$/i.test(existingId) ? existingId : randomUUID();
    const contentJson = JSON.stringify(input.content);
    const attachmentsJson = JSON.stringify(input.attachmentAssetIds);
    await tx.$executeRaw`
      INSERT INTO "school_notices" (
        "id", "school_id", "branch_id", "title", "slug", "summary", "content", "category", "priority",
        "starts_at", "expires_at", "attachment_asset_ids", "featured", "is_visible", "status", "locale", "updated_at"
      ) VALUES (
        ${id}::uuid, ${ctx.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.title}, ${input.slug},
        ${input.summary}, ${contentJson}::jsonb, ${input.category}, ${input.priority},
        ${input.startsAt ? new Date(input.startsAt) : null}::timestamptz,
        ${input.expiresAt ? new Date(input.expiresAt) : null}::timestamptz,
        ${attachmentsJson}::jsonb, ${input.featured}, ${input.isVisible}, 'DRAFT'::"CmsContentStatus", ${input.locale}, CURRENT_TIMESTAMP
      )
      ON CONFLICT ("id") DO UPDATE SET
        "title" = EXCLUDED."title",
        "slug" = EXCLUDED."slug",
        "summary" = EXCLUDED."summary",
        "content" = EXCLUDED."content",
        "category" = EXCLUDED."category",
        "priority" = EXCLUDED."priority",
        "featured" = EXCLUDED."featured",
        "status" = 'DRAFT'::"CmsContentStatus",
        "updated_at" = CURRENT_TIMESTAMP
    `;
    await createCmsWorkflowEntry(tx, ctx, {
      id,
      moduleKey: "notices",
      slug: input.slug,
      locale: input.locale,
      title: input.title,
      summary: input.summary,
      featured: input.featured,
      payload: input,
      changeSummary: "Saved notice draft",
    });
    return { id, status: "DRAFT" as const };
  });
}

export async function listEvents() {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    try {
      return await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT * FROM "school_events" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "start_at" DESC
      `;
    } catch {
      return [];
    }
  });
}

export async function saveEventDraft(rawBody: unknown) {
  const input = schoolEventInputSchema.parse(rawBody);
  return runSchoolCmsTransaction("school.cms.events.manage", async (tx, ctx) => {
    const id = randomUUID();
    const descJson = JSON.stringify(input.description);
    await tx.$executeRaw`
      INSERT INTO "school_events" (
        "id", "school_id", "branch_id", "title", "slug", "summary", "description", "category",
        "start_at", "end_at", "timezone", "venue", "cover_asset_id", "gallery_album_id", "featured", "status", "locale", "updated_at"
      ) VALUES (
        ${id}::uuid, ${ctx.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.title}, ${input.slug},
        ${input.summary}, ${descJson}::jsonb, ${input.category}, ${new Date(input.startAt)}::timestamptz,
        ${input.endAt ? new Date(input.endAt) : null}::timestamptz, ${input.timezone}, ${input.venue ?? null},
        ${input.coverAssetId ?? null}::uuid, ${input.galleryAlbumId ?? null}::uuid, ${input.featured}, 'DRAFT'::"CmsContentStatus", ${input.locale}, CURRENT_TIMESTAMP
      )
    `;
    await createCmsWorkflowEntry(tx, ctx, {
      id,
      moduleKey: "events",
      slug: input.slug,
      locale: input.locale,
      title: input.title,
      summary: input.summary,
      featured: input.featured,
      payload: input,
      changeSummary: "Created event draft",
    });
    return { id, status: "DRAFT" as const };
  });
}

export async function listCalendarEntries() {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    try {
      return await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT * FROM "school_calendar_entries" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "entry_date" ASC
      `;
    } catch {
      return [];
    }
  });
}

export async function saveCalendarEntryDraft(rawBody: unknown) {
  const input = schoolCalendarEntryInputSchema.parse(rawBody);
  return runSchoolCmsTransaction("school.cms.events.manage", async (tx, ctx) => {
    const id = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "school_calendar_entries" (
        "id", "school_id", "branch_id", "title", "category", "entry_date", "end_date", "description", "is_all_day", "status", "locale"
      ) VALUES (
        ${id}::uuid, ${ctx.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.title}, ${input.category},
        ${input.entryDate}::date, ${input.endDate ?? null}::date, ${input.description ?? null}, ${input.isAllDay},
        'DRAFT'::"CmsContentStatus", ${input.locale}
      )
    `;
    await createCmsWorkflowEntry(tx, ctx, { id, moduleKey: "calendar", locale: input.locale, title: input.title, payload: input });
    return { id, status: "DRAFT" as const };
  });
}

export async function listGalleryAlbums() {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    try {
      return await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT a.*, COALESCE((SELECT COUNT(*)::int FROM "gallery_items" gi WHERE gi."album_id" = a."id" AND gi."school_id" = a."school_id"), 0) AS item_count
        FROM "gallery_albums" a WHERE a."school_id" = ${schoolId}::uuid AND a."archived_at" IS NULL ORDER BY a."created_at" DESC
      `;
    } catch {
      return [];
    }
  });
}

export async function saveGalleryAlbumDraft(rawBody: unknown) {
  const input = galleryAlbumInputSchema.parse(rawBody);
  return runSchoolCmsTransaction("school.cms.gallery.manage", async (tx, ctx) => {
    const entitlements = await assertWebsiteBuilderWriteEntitlement(tx, ctx.schoolId);
    if (entitlements.maxGalleryAlbums !== null) {
      const cntRows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
        SELECT COUNT(*)::bigint AS cnt FROM "gallery_albums" WHERE "school_id" = ${ctx.schoolId}::uuid AND "archived_at" IS NULL
      `;
      if (Number(cntRows[0]?.cnt ?? 0) >= entitlements.maxGalleryAlbums) {
        throw new CmsServiceError("Gallery album limit reached for active plan.", 403, "QUOTA_EXCEEDED");
      }
    }

    const albumId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "gallery_albums" (
        "id", "school_id", "branch_id", "title", "slug", "description", "category", "cover_asset_id", "event_id", "featured", "status", "locale", "updated_at"
      ) VALUES (
        ${albumId}::uuid, ${ctx.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.title}, ${input.slug},
        ${input.description ?? null}, ${input.category}, ${input.coverAssetId ?? null}::uuid, ${input.eventId ?? null}::uuid,
        ${input.featured}, 'DRAFT'::"CmsContentStatus", ${input.locale}, CURRENT_TIMESTAMP
      )
    `;

    for (const item of input.items) {
      await tx.$executeRaw`
        INSERT INTO "gallery_items" ("id", "school_id", "album_id", "asset_id", "caption", "alt_text", "sort_order", "is_featured")
        VALUES (${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${albumId}::uuid, ${item.assetId}::uuid, ${item.caption ?? null}, ${item.altText}, ${item.sortOrder}, ${item.isFeatured})
      `;
    }
    await createCmsWorkflowEntry(tx, ctx, { id: albumId, moduleKey: "gallery-albums", slug: input.slug, title: input.title, payload: input });
    return { id: albumId, status: "DRAFT" as const };
  });
}

export async function saveSimpleCmsModuleDraft(
  moduleKey: "academics" | "facilities" | "achievements" | "testimonials" | "fees" | "downloads" | "disclosures" | "careers" | "alumni" | "videos",
  rawBody: unknown,
) {
  return runSchoolCmsTransaction(
    moduleKey === "downloads"
      ? "school.cms.downloads.manage"
      : moduleKey === "disclosures"
        ? "school.cms.disclosures.manage"
        : moduleKey === "careers"
          ? "school.career_applications.manage"
          : moduleKey === "videos"
            ? "school.cms.gallery.manage"
            : "school.cms.content.update",
    async (tx, ctx) => {
      const id = randomUUID();
      if (moduleKey === "academics") {
        const input = academicProgramInputSchema.parse(rawBody);
        await tx.$executeRaw`
          INSERT INTO "academic_programs" ("id", "school_id", "branch_id", "category", "title", "subtitle", "grade_range", "description", "subjects", "document_asset_id", "display_order", "status", "locale", "updated_at")
          VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.category}, ${input.title}, ${input.subtitle ?? null}, ${input.gradeRange ?? null}, ${input.description}, ${JSON.stringify(input.subjects)}::jsonb, ${input.documentAssetId ?? null}::uuid, ${input.displayOrder}, 'DRAFT'::"CmsContentStatus", ${input.locale}, CURRENT_TIMESTAMP)
        `;
        await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, title: input.title, payload: input });
        return { id, status: "DRAFT" as const };
      }
      if (moduleKey === "facilities") {
        const input = publicFacilityInputSchema.parse(rawBody);
        await tx.$executeRaw`
          INSERT INTO "public_facilities" ("id", "school_id", "branch_id", "name", "category", "description", "services", "image_asset_ids", "display_order", "is_visible", "status", "locale", "updated_at")
          VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.name}, ${input.category}, ${input.description}, ${JSON.stringify(input.services)}::jsonb, ${JSON.stringify(input.imageAssetIds)}::jsonb, ${input.displayOrder}, ${input.isVisible}, 'DRAFT'::"CmsContentStatus", ${input.locale}, CURRENT_TIMESTAMP)
        `;
        await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, title: input.name, payload: input });
        return { id, status: "DRAFT" as const };
      }
      if (moduleKey === "achievements") {
        const input = publicAchievementInputSchema.parse(rawBody);
        await tx.$executeRaw`
          INSERT INTO "public_achievements" ("id", "school_id", "title", "category", "description", "achieved_on", "awarding_organization", "image_asset_id", "document_asset_id", "display_order", "featured", "status")
          VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.title}, ${input.category}, ${input.description}, ${input.achievedOn ?? null}::date, ${input.awardingOrganization ?? null}, ${input.imageAssetId ?? null}::uuid, ${input.documentAssetId ?? null}::uuid, ${input.displayOrder}, ${input.featured}, 'DRAFT'::"CmsContentStatus")
        `;
        await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, title: input.title, payload: input });
        return { id, status: "DRAFT" as const };
      }
      if (moduleKey === "testimonials") {
        const input = publicTestimonialInputSchema.parse(rawBody);
        await tx.$executeRaw`
          INSERT INTO "public_testimonials" ("id", "school_id", "content", "author_name", "relationship", "photo_asset_id", "rating", "display_order", "genuine_consent_verified", "status")
          VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.content}, ${input.authorName}, ${input.relationship}, ${input.photoAssetId ?? null}::uuid, ${input.rating ?? null}::smallint, ${input.displayOrder}, ${input.genuineConsentVerified}, 'DRAFT'::"CmsContentStatus")
        `;
        await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, title: `${input.authorName} (${input.relationship})`, payload: input });
        return { id, status: "DRAFT" as const };
      }
      if (moduleKey === "fees") {
        const input = publicFeeInfoInputSchema.parse(rawBody);
        await tx.$executeRaw`
          INSERT INTO "public_fee_information" ("id", "school_id", "branch_id", "academic_session", "class_name", "fee_category", "description", "amount_minor", "currency_code", "billing_frequency", "payment_instructions", "prospectus_asset_id", "effective_date", "display_order", "status")
          VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.academicSession}, ${input.className}, ${input.feeCategory}, ${input.description ?? null}, ${input.amountMinor}, ${input.currencyCode}, ${input.billingFrequency}, ${input.paymentInstructions ?? null}, ${input.prospectusAssetId ?? null}::uuid, ${input.effectiveDate ?? null}::date, ${input.displayOrder}, 'DRAFT'::"CmsContentStatus")
        `;
        await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, title: `${input.className} — ${input.feeCategory}`, payload: input });
        return { id, status: "DRAFT" as const };
      }
      if (moduleKey === "downloads") {
        const input = publicDownloadInputSchema.parse(rawBody);
        await tx.$executeRaw`
          INSERT INTO "public_downloads" ("id", "school_id", "title", "description", "category", "file_asset_id", "language_code", "effective_date", "expires_at", "status")
          VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.title}, ${input.description ?? null}, ${input.category}, ${input.fileAssetId}::uuid, ${input.languageCode}, ${input.effectiveDate ?? null}::date, ${input.expiresAt ?? null}::date, 'DRAFT'::"CmsContentStatus")
        `;
        await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, title: input.title, payload: input });
        return { id, status: "DRAFT" as const };
      }
      if (moduleKey === "disclosures") {
        const input = disclosureDocumentInputSchema.parse(rawBody);
        const catId = randomUUID();
        await tx.$executeRaw`
          INSERT INTO "disclosure_categories" ("id", "school_id", "key", "title", "display_order")
          VALUES (${catId}::uuid, ${ctx.schoolId}::uuid, ${input.categoryKey}, ${input.categoryTitle}, 0)
          ON CONFLICT ("school_id", "key") DO UPDATE SET "title" = EXCLUDED."title"
        `;
        const catRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "disclosure_categories" WHERE "school_id" = ${ctx.schoolId}::uuid AND "key" = ${input.categoryKey}
        `;
        const resolvedCatId = catRows[0]!.id;
        await tx.$executeRaw`
          INSERT INTO "disclosure_documents" ("id", "school_id", "category_id", "title", "description", "document_asset_id", "effective_date", "review_reminder_date", "display_order", "status")
          VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${resolvedCatId}::uuid, ${input.title}, ${input.description ?? null}, ${input.documentAssetId}::uuid, ${input.effectiveDate ?? null}::date, ${input.reviewReminderDate ?? null}::date, ${input.displayOrder}, 'DRAFT'::"CmsContentStatus")
        `;
        await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, title: input.title, payload: input });
        return { id, status: "DRAFT" as const };
      }
      if (moduleKey === "careers") {
        const input = jobOpeningInputSchema.parse(rawBody);
        await tx.$executeRaw`
          INSERT INTO "job_openings" ("id", "school_id", "branch_id", "title", "slug", "department", "employment_type", "location", "required_qualifications", "experience_requirement", "description", "application_deadline", "is_open", "status")
          VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.title}, ${input.slug}, ${input.department}, ${input.employmentType}, ${input.location ?? null}, ${input.requiredQualifications}, ${input.experienceRequirement ?? null}, ${input.description}, ${input.applicationDeadline ?? null}::date, ${input.isOpen}, 'DRAFT'::"CmsContentStatus")
        `;
        await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, slug: input.slug, title: input.title, payload: input });
        return { id, status: "DRAFT" as const };
      }
      if (moduleKey === "videos") {
        const input = publicVideoInputSchema.parse(rawBody);
        let safeEmbedUrl: string | null = null;
        if (input.sourceType === "EXTERNAL_ALLOWLISTED") {
          if (!input.externalUrl) throw new CmsServiceError("External video URL is required.", 400, "INVALID_INPUT");
          const checked = resolveAllowlistedVideoEmbed(input.externalUrl);
          if (!checked.allowed || !checked.embedUrl) {
            throw new CmsServiceError("Only approved YouTube/Vimeo HTTPS URLs are allowed.", 400, "UNSUPPORTED_VIDEO_URL");
          }
          safeEmbedUrl = checked.embedUrl;
        }
        await tx.$executeRaw`
          INSERT INTO "public_videos" ("id", "school_id", "title", "description", "category", "source_type", "external_url", "video_asset_id", "thumbnail_asset_id", "duration_seconds", "display_order", "is_visible", "status")
          VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.title}, ${input.description ?? null}, ${input.category}, ${input.sourceType}, ${safeEmbedUrl}, ${input.videoAssetId ?? null}::uuid, ${input.thumbnailAssetId ?? null}::uuid, ${input.durationSeconds ?? null}, ${input.displayOrder}, ${input.isVisible}, 'DRAFT'::"CmsContentStatus")
        `;
        await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, title: input.title, payload: input });
        return { id, status: "DRAFT" as const };
      }

      const input = alumniProfileInputSchema.parse(rawBody);
      await tx.$executeRaw`
        INSERT INTO "alumni_profiles" ("id", "school_id", "display_name", "graduation_year", "achievement_headline", "story", "photo_asset_id", "display_order", "is_visible", "status")
        VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.displayName}, ${input.graduationYear}::smallint, ${input.achievementHeadline ?? null}, ${input.story}, ${input.photoAssetId ?? null}::uuid, ${input.displayOrder}, ${input.isVisible}, 'DRAFT'::"CmsContentStatus")
      `;
      await createCmsWorkflowEntry(tx, ctx, { id, moduleKey, title: input.displayName, payload: input });
      return { id, status: "DRAFT" as const };
    },
  );
}

export async function listSimpleCmsTable(tableName: "academic_programs" | "public_facilities" | "public_achievements" | "public_testimonials" | "public_fee_information" | "public_downloads" | "disclosure_documents" | "job_openings" | "alumni_profiles" | "public_videos" | "cms_content_entries") {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    try {
      switch (tableName) {
        case "academic_programs":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "academic_programs" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "display_order" ASC`;
        case "public_facilities":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "public_facilities" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "display_order" ASC`;
        case "public_achievements":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "public_achievements" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "display_order" ASC`;
        case "public_testimonials":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "public_testimonials" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "display_order" ASC`;
        case "public_fee_information":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "public_fee_information" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "display_order" ASC`;
        case "public_downloads":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "public_downloads" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "created_at" DESC`;
        case "disclosure_documents":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "disclosure_documents" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "display_order" ASC`;
        case "job_openings":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "job_openings" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "created_at" DESC`;
        case "alumni_profiles":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "alumni_profiles" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "display_order" ASC`;
        case "public_videos":
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "public_videos" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "display_order" ASC`;
        default:
          return await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "cms_content_entries" WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL ORDER BY "updated_at" DESC`;
      }
    } catch {
      return [];
    }
  });
}

async function syncModuleTableStatus(
  tx: Parameters<Parameters<typeof runSchoolCmsTransaction>[1]>[0],
  schoolId: string,
  entryId: string,
  status: CmsApprovalStatus,
) {
  const archiveTs = status === "ARCHIVED" ? new Date() : null;
  await Promise.all([
    tx.$executeRaw`UPDATE "school_notices" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "school_events" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "school_calendar_entries" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "gallery_albums" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "public_staff_profiles" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "academic_programs" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "public_facilities" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "public_achievements" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "public_testimonials" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "public_fee_information" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "public_downloads" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "disclosure_documents" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "job_openings" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "alumni_profiles" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
    tx.$executeRaw`UPDATE "public_videos" SET "status" = ${status}::"CmsContentStatus", "archived_at" = ${archiveTs}::timestamptz WHERE "id" = ${entryId}::uuid AND "school_id" = ${schoolId}::uuid`,
  ]);
}

export async function submitCmsEntryForReview(entryId: string) {
  return runSchoolCmsTransaction("school.cms.content.update", async (tx, ctx) => {
    const rows = await tx.$queryRaw<Array<{ id: string; status: CmsApprovalStatus; current_version: number }>>`
      SELECT "id", "status", "current_version" FROM "cms_content_entries" WHERE "id" = ${entryId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
    `;
    const entry = rows[0];
    if (!entry) throw new CmsServiceError("Content entry not found.", 404, "NOT_FOUND");
    if (!canTransitionCmsStatus(entry.status, "IN_REVIEW")) {
      throw new CmsServiceError(`Cannot submit content from ${entry.status}.`, 400, "INVALID_TRANSITION");
    }
    await tx.$executeRaw`UPDATE "cms_content_entries" SET "status" = 'IN_REVIEW'::"CmsContentStatus", "updated_at" = CURRENT_TIMESTAMP WHERE "id" = ${entryId}::uuid AND "school_id" = ${ctx.schoolId}::uuid`;
    await syncModuleTableStatus(tx, ctx.schoolId, entryId, "IN_REVIEW");
    const reqId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "cms_approval_requests" ("id", "school_id", "entry_id", "target_version", "requested_by_user_id", "status")
      VALUES (${reqId}::uuid, ${ctx.schoolId}::uuid, ${entryId}::uuid, ${entry.current_version}, ${ctx.userId}::uuid, 'IN_REVIEW'::"CmsContentStatus")
    `;
    await tx.$executeRaw`
      INSERT INTO "cms_approval_history" ("id", "school_id", "approval_request_id", "from_status", "to_status", "actor_user_id", "note")
      VALUES (${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${reqId}::uuid, ${entry.status}::"CmsContentStatus", 'IN_REVIEW'::"CmsContentStatus", ${ctx.userId}::uuid, 'Submitted for editorial review')
    `;
    await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.userId, action: "CMS_CONTENT_SUBMITTED_FOR_REVIEW", entityType: "cms_content_entries", entityId: entryId });
    return { entryId, status: "IN_REVIEW" as const };
  });
}

export async function decideCmsEntryApproval(entryId: string, rawBody: unknown) {
  const input = contentApprovalDecisionSchema.parse(rawBody);
  const perm = input.decision === "APPROVED" ? "school.cms.content.approve" : "school.cms.content.review";

  return runSchoolCmsTransaction(perm, async (tx, ctx) => {
    const rows = await tx.$queryRaw<Array<{ id: string; status: CmsApprovalStatus; created_by: string | null }>>`
      SELECT "id", "status", "created_by" FROM "cms_content_entries" WHERE "id" = ${entryId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
    `;
    const entry = rows[0];
    if (!entry) throw new CmsServiceError("Content entry not found.", 404, "NOT_FOUND");
    if (!canTransitionCmsStatus(entry.status, input.decision)) {
      throw new CmsServiceError(`Invalid approval transition from ${entry.status}.`, 400, "INVALID_TRANSITION");
    }
    if (input.decision === "APPROVED") {
      const auth = canUserReviewOrApproveRevision({
        authorUserId: entry.created_by,
        reviewerUserId: ctx.userId,
        hasApprovePermission: true,
        enforceSeparationOfDuties: process.env.CMS_ALLOW_SELF_APPROVAL !== "true",
      });
      if (!auth.allowed) {
        throw new CmsServiceError(auth.reason ?? "Approval not permitted.", 403, "SELF_APPROVAL_BLOCKED");
      }
    }

    await tx.$executeRaw`UPDATE "cms_content_entries" SET "status" = ${input.decision}::"CmsContentStatus", "updated_at" = CURRENT_TIMESTAMP WHERE "id" = ${entryId}::uuid AND "school_id" = ${ctx.schoolId}::uuid`;
    await syncModuleTableStatus(tx, ctx.schoolId, entryId, input.decision);

    await writeAuditEvent(tx, {
      schoolId: ctx.schoolId,
      actorId: ctx.userId,
      action: input.decision === "APPROVED" ? "CMS_CONTENT_APPROVED" : "CMS_CONTENT_CHANGES_REQUESTED",
      entityType: "cms_content_entries",
      entityId: entryId,
      metadata: input.comment ? { comment: input.comment } : {},
    });
    return { entryId, status: input.decision };
  });
}

export async function listEntryRevisions(entryId: string) {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT * FROM "cms_content_revisions" WHERE "school_id" = ${schoolId}::uuid AND "entry_id" = ${entryId}::uuid ORDER BY "version" DESC
    `;
  });
}

export async function restoreRevisionIntoDraft(entryId: string, revisionId: string) {
  return runSchoolCmsTransaction("school.cms.content.update", async (tx, ctx) => {
    const revRows = await tx.$queryRaw<Array<{ snapshot: Record<string, unknown>; version: number }>>`
      SELECT "snapshot", "version" FROM "cms_content_revisions" WHERE "id" = ${revisionId}::uuid AND "entry_id" = ${entryId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
    `;
    const rev = revRows[0];
    if (!rev) throw new CmsServiceError("Revision not found.", 404, "NOT_FOUND");
    const entryRows = await tx.$queryRaw<Array<{ module_key: string; title: string; slug: string | null }>>`
      SELECT "module_key", "title", "slug" FROM "cms_content_entries" WHERE "id" = ${entryId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
    `;
    const entry = entryRows[0];
    if (!entry) throw new CmsServiceError("Entry not found.", 404, "NOT_FOUND");

    const updated = await createCmsWorkflowEntry(tx, ctx, {
      id: entryId,
      moduleKey: entry.module_key,
      slug: entry.slug,
      title: entry.title,
      payload: rev.snapshot,
      changeSummary: `Restored revision v${rev.version} into new draft`,
    });
    return { entryId, draftVersion: updated.version, status: "DRAFT" as const };
  });
}

export async function listMediaConsents() {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    try {
      return await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT f."id" AS file_asset_id, f."original_filename", f."category", f."visibility",
               COALESCE(c."approval_status", 'PENDING'::"WebsiteMediaConsentStatus") AS approval_status,
               COALESCE(c."publication_purpose", 'Public website showcase') AS publication_purpose,
               c."consent_reference", c."approved_at"
        FROM "file_assets" f
        LEFT JOIN "publication_consent_records" c ON c."file_asset_id" = f."id" AND c."school_id" = f."school_id"
        WHERE f."school_id" = ${schoolId}::uuid AND f."category" IN ('WEBSITE', 'GALLERY', 'BANNERS', 'BRANDING', 'DOWNLOADS', 'DISCLOSURES', 'VIDEOS')
        ORDER BY f."created_at" DESC
      `;
    } catch {
      return [];
    }
  });
}

export async function updateMediaConsentRecord(rawBody: unknown) {
  const input = publicationConsentInputSchema.parse(rawBody);
  const result = await runSchoolCmsTransaction("school.website.media.manage", async (tx, ctx) => {
    const asset = await tx.fileAsset.findFirst({ where: { id: input.fileAssetId, schoolId: ctx.schoolId }, select: { id: true } });
    if (!asset) throw new CmsServiceError("Media asset not found for your school.", 404, "NOT_FOUND");

    const isApproved = input.approvalStatus === "VERIFIED" || input.approvalStatus === "NOT_REQUIRED";
    await tx.$executeRaw`
      INSERT INTO "publication_consent_records" (
        "id", "school_id", "file_asset_id", "approval_status", "publication_purpose",
        "reviewer_user_id", "consent_reference", "approved_at", "withdrawn_at", "withdrawal_reason"
      ) VALUES (
        ${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${input.fileAssetId}::uuid,
        ${input.approvalStatus}::"WebsiteMediaConsentStatus", ${input.publicationPurpose},
        ${ctx.userId}::uuid, ${input.consentReference ?? null},
        ${isApproved ? new Date() : null}::timestamptz,
        ${input.approvalStatus === "REVOKED" ? new Date() : null}::timestamptz,
        ${input.withdrawalReason ?? null}
      )
      ON CONFLICT ("school_id", "file_asset_id") DO UPDATE SET
        "approval_status" = EXCLUDED."approval_status",
        "publication_purpose" = EXCLUDED."publication_purpose",
        "reviewer_user_id" = EXCLUDED."reviewer_user_id",
        "consent_reference" = EXCLUDED."consent_reference",
        "approved_at" = EXCLUDED."approved_at",
        "withdrawn_at" = EXCLUDED."withdrawn_at",
        "withdrawal_reason" = EXCLUDED."withdrawal_reason"
    `;
    await tx.websiteMediaReference.updateMany({
      where: { schoolId: ctx.schoolId, fileAssetId: input.fileAssetId },
      data: {
        consentStatus: input.approvalStatus,
        approvedForPublic: isApproved,
      },
    });
    await writeAuditEvent(tx, {
      schoolId: ctx.schoolId,
      actorId: ctx.userId,
      action: "CMS_MEDIA_CONSENT_UPDATED",
      entityType: "publication_consent_records",
      entityId: input.fileAssetId,
      metadata: { approvalStatus: input.approvalStatus },
    });
    return { schoolId: ctx.schoolId, fileAssetId: input.fileAssetId, approvalStatus: input.approvalStatus };
  });

  if (result.approvalStatus === "REVOKED") {
    await invalidatePublishedWebsiteCache(result.schoolId);
  }
  return result;
}

export async function exportCmsInventoryCsv(): Promise<string> {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    const entries = await tx.$queryRaw<Array<{ id: string; module_key: string; title: string; status: string; locale: string; updated_at: Date }>>`
      SELECT "id", "module_key", "title", "status", "locale", "updated_at"
      FROM "cms_content_entries" WHERE "school_id" = ${schoolId}::uuid ORDER BY "updated_at" DESC LIMIT 500
    `;
    const header = ["ID", "Module", "Title", "Status", "Locale", "Updated"].map(escapeCsvCell).join(",");
    const lines = entries.map((e) =>
      [e.id, e.module_key, e.title, e.status, e.locale, e.updated_at.toISOString()].map(escapeCsvCell).join(","),
    );
    return [header, ...lines].join("\n");
  });
}

export async function importStaffProfilesFromCsv(csvText: string) {
  const parsed = parseCsvRowsForImport(csvText, ["displayName", "designation", "department", "subjectSpecialization", "qualifications"]);
  return runSchoolCmsTransaction("school.cms.profiles.manage", async (tx, ctx) => {
    let importedCount = 0;
    for (const row of parsed.rows) {
      const checked = publicStaffProfileInputSchema.safeParse({
        profileGroup: "TEACHER",
        displayName: row.displayName ?? "",
        designation: row.designation ?? "Faculty",
        department: row.department || undefined,
        subjectSpecialization: row.subjectSpecialization || undefined,
        qualifications: row.qualifications || undefined,
      });
      if (!checked.success) continue;
      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "public_staff_profiles" ("id", "school_id", "profile_group", "display_name", "designation", "department", "subject_specialization", "qualifications", "status")
        VALUES (${id}::uuid, ${ctx.schoolId}::uuid, 'TEACHER', ${checked.data.displayName}, ${checked.data.designation}, ${checked.data.department ?? null}, ${checked.data.subjectSpecialization ?? null}, ${checked.data.qualifications ?? null}, 'DRAFT'::"CmsContentStatus")
      `;
      importedCount += 1;
    }
    await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.userId, action: "CMS_CSV_TEACHER_IMPORT", entityType: "public_staff_profiles", metadata: { importedCount, rejectedCount: parsed.rejectedRows.length } });
    return { importedCount, rejectedRows: parsed.rejectedRows };
  });
}

/**
 * Super Admin / Assigned Designer view strictly scoped to public CMS structure (never exposes private applications/enquiries/PII).
 */
export interface PlatformWebsiteCmsSummary {
  website: { id: string; schoolId: string; name: string };
  pages: Array<{
    id: string;
    title: string;
    slug: string;
    pageType: string;
    layout: string;
    status: string;
    updatedAt: Date;
  }>;
  entries: Array<Record<string, unknown>>;
}

export async function listPlatformWebsiteCmsSummary(
  actor: VerifiedPlatformActor,
  websiteId: string,
): Promise<PlatformWebsiteCmsSummary> {
  return withPlatformTransaction<PlatformWebsiteCmsSummary>(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.websites.view" });
      if (!decision.allowed || decision.scope !== "PLATFORM") {
        throw new CmsServiceError("Unauthorized platform CMS inspection.", 403, "FORBIDDEN");
      }
      const website = await tx.website.findUnique({ where: { id: websiteId }, select: { id: true, schoolId: true, name: true } });
      if (!website) throw new CmsServiceError("Website not found.", 404, "NOT_FOUND");
      const [pages, entries] = await Promise.all([
        tx.websitePage.findMany({ where: { websiteId: website.id, schoolId: website.schoolId, status: { not: "ARCHIVED" } }, orderBy: { sortOrder: "asc" }, select: { id: true, title: true, slug: true, pageType: true, layout: true, status: true, updatedAt: true } }),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT "id", "module_key", "title", "status", "locale", "updated_at"
          FROM "cms_content_entries" WHERE "school_id" = ${website.schoolId}::uuid ORDER BY "updated_at" DESC LIMIT 100
        `.catch(() => []),
      ]);
      return { website, pages, entries };
    },
  );
}
