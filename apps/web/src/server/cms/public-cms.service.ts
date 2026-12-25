import "server-only";
import { getPrismaClient } from "@arclivo/database/client";
import type { WebsiteCmsCollectionRecord, WebsiteCmsCollectionsData } from "@arclivo/website-builder";

export interface PublicSiteRichCmsContext {
  collections: WebsiteCmsCollectionsData;
  schoolProfile: Record<string, unknown> | null;
  staffProfiles: Array<Record<string, unknown>>;
  academicPrograms: Array<Record<string, unknown>>;
  facilities: Array<Record<string, unknown>>;
  notices: Array<Record<string, unknown>>;
  events: Array<Record<string, unknown>>;
  calendarEntries: Array<Record<string, unknown>>;
  galleryAlbums: Array<Record<string, unknown>>;
  videos: Array<Record<string, unknown>>;
  achievements: Array<Record<string, unknown>>;
  testimonials: Array<Record<string, unknown>>;
  admissionConfig: Record<string, unknown> | null;
  feeItems: Array<Record<string, unknown>>;
  downloads: Array<Record<string, unknown>>;
  disclosures: Array<Record<string, unknown>>;
  jobOpenings: Array<Record<string, unknown>>;
  alumniProfiles: Array<Record<string, unknown>>;
}

export async function loadPublicCmsContextForSchool(
  schoolId: string,
  locale = "en",
): Promise<PublicSiteRichCmsContext> {
  const empty: PublicSiteRichCmsContext = {
    collections: {},
    schoolProfile: null,
    staffProfiles: [],
    academicPrograms: [],
    facilities: [],
    notices: [],
    events: [],
    calendarEntries: [],
    galleryAlbums: [],
    videos: [],
    achievements: [],
    testimonials: [],
    admissionConfig: null,
    feeItems: [],
    downloads: [],
    disclosures: [],
    jobOpenings: [],
    alumniProfiles: [],
  };

  try {
    return await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolId}::text, true)`;
      await tx.$executeRaw`SELECT set_config('app.public_website_resolution', 'enabled', true)`;

      const [
        profiles,
        staff,
        academics,
        facilities,
        notices,
        events,
        calendarEntries,
        albums,
        videos,
        achievements,
        testimonials,
        admissionConfigs,
        feeItems,
        downloads,
        disclosures,
        jobOpenings,
        alumniProfiles,
      ] = await Promise.all([
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "public_school_profiles"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL
          ORDER BY CASE WHEN "locale" = ${locale} THEN 0 WHEN "locale" = 'en' THEN 1 ELSE 2 END
          LIMIT 1
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "public_staff_profiles"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "is_visible" = true AND "archived_at" IS NULL
          ORDER BY "display_order" ASC LIMIT 60
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "academic_programs"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL
          ORDER BY "display_order" ASC LIMIT 40
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "public_facilities"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "is_visible" = true AND "archived_at" IS NULL
          ORDER BY "display_order" ASC LIMIT 40
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "school_notices"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "is_visible" = true AND "archived_at" IS NULL
            AND ("expires_at" IS NULL OR "expires_at" >= CURRENT_TIMESTAMP)
          ORDER BY "featured" DESC, "created_at" DESC LIMIT 24
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "school_events"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL
          ORDER BY "start_at" DESC LIMIT 24
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "school_calendar_entries"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL
          ORDER BY "entry_date" ASC LIMIT 120
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "gallery_albums"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL
          ORDER BY "featured" DESC, "created_at" DESC LIMIT 24
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "public_videos"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "is_visible" = true AND "archived_at" IS NULL
          ORDER BY "display_order" ASC LIMIT 24
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "public_achievements"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL
          ORDER BY "display_order" ASC LIMIT 30
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "public_testimonials"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "genuine_consent_verified" = true AND "archived_at" IS NULL
          ORDER BY "display_order" ASC LIMIT 20
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT ac.*,
            ((CURRENT_TIMESTAMP AT TIME ZONE s."default_timezone")::date >= COALESCE(ac."opens_on", '-infinity'::date)
              AND (CURRENT_TIMESTAMP AT TIME ZONE s."default_timezone")::date <= COALESCE(ac."closes_on", 'infinity'::date)) AS "within_window"
          FROM "admission_configurations" ac
          JOIN "schools" s ON s."id" = ac."school_id"
          WHERE ac."school_id" = ${schoolId}::uuid
            AND (
              ac."branch_id" IS NULL OR (
                SELECT COUNT(*) FROM "admission_configurations" scoped
                WHERE scoped."school_id" = ac."school_id"
                  AND scoped."academic_session" = ac."academic_session"
                  AND scoped."branch_id" IS NOT NULL
              ) = 1
            )
          ORDER BY CASE WHEN ac."branch_id" IS NULL THEN 0 ELSE 1 END, ac."updated_at" DESC LIMIT 1
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "public_fee_information"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL
          ORDER BY "display_order" ASC LIMIT 40
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "public_downloads"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL
            AND ("expires_at" IS NULL OR "expires_at" >= CURRENT_DATE)
          ORDER BY "created_at" DESC LIMIT 40
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT d.*, c."key" AS category_key, c."title" AS category_title
          FROM "disclosure_documents" d
          JOIN "disclosure_categories" c ON c."id" = d."category_id" AND c."school_id" = d."school_id"
          WHERE d."school_id" = ${schoolId}::uuid AND d."status" = 'APPROVED' AND d."archived_at" IS NULL
          ORDER BY c."display_order" ASC, d."display_order" ASC LIMIT 60
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "job_openings"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "is_open" = true AND "archived_at" IS NULL
          ORDER BY "created_at" DESC LIMIT 30
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "alumni_profiles"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "is_visible" = true AND "archived_at" IS NULL
          ORDER BY "display_order" ASC LIMIT 24
        `,
      ]);

      const toNotice = (n: Record<string, unknown>): WebsiteCmsCollectionRecord => ({
        id: String(n.id),
        slug: String(n.slug ?? ""),
        title: String(n.title ?? ""),
        category: String(n.category ?? ""),
        summary: String(n.summary ?? ""),
        dateLabel: n.created_at ? new Date(String(n.created_at)).toISOString().slice(0, 10) : undefined,
        featured: Boolean(n.featured),
        publishedAt: n.created_at ? String(n.created_at) : undefined,
      });

      const toEvent = (e: Record<string, unknown>): WebsiteCmsCollectionRecord => ({
        id: String(e.id),
        slug: String(e.slug ?? ""),
        title: String(e.title ?? ""),
        category: String(e.category ?? ""),
        summary: String(e.summary ?? ""),
        location: e.venue ? String(e.venue) : undefined,
        dateLabel: e.start_at ? new Date(String(e.start_at)).toISOString().slice(0, 10) : undefined,
        eventStartAt: e.start_at ? String(e.start_at) : undefined,
        featured: Boolean(e.featured),
      });

      const collections: WebsiteCmsCollectionsData = {
        notices: notices.map(toNotice),
        events: events.map(toEvent),
        "gallery-albums": albums.map((a) => ({
          id: String(a.id),
          slug: String(a.slug ?? ""),
          title: String(a.title ?? ""),
          category: String(a.category ?? ""),
          summary: a.description ? String(a.description) : undefined,
          imageAssetId: a.cover_asset_id ? String(a.cover_asset_id) : undefined,
          featured: Boolean(a.featured),
        })),
        facilities: facilities.map((f) => ({
          id: String(f.id),
          title: String(f.name ?? ""),
          category: String(f.category ?? ""),
          description: String(f.description ?? ""),
        })),
        "academic-programs": academics.map((p) => ({
          id: String(p.id),
          title: String(p.title ?? ""),
          badge: p.grade_range ? String(p.grade_range) : undefined,
          category: String(p.category ?? ""),
          description: String(p.description ?? ""),
        })),
        "staff-profiles": staff.map((s) => ({
          id: String(s.id),
          title: String(s.display_name ?? ""),
          author: String(s.display_name ?? ""),
          role: String(s.designation ?? ""),
          summary: s.biography ? String(s.biography) : undefined,
          imageAssetId: s.photo_asset_id ? String(s.photo_asset_id) : undefined,
        })),
        achievements: achievements.map((a) => ({
          id: String(a.id),
          title: String(a.title ?? ""),
          category: String(a.category ?? ""),
          description: String(a.description ?? ""),
          featured: Boolean(a.featured),
        })),
        testimonials: testimonials.map((t) => ({
          id: String(t.id),
          title: String(t.author_name ?? ""),
          author: String(t.author_name ?? ""),
          role: String(t.relationship ?? ""),
          quote: String(t.content ?? ""),
          imageAssetId: t.photo_asset_id ? String(t.photo_asset_id) : undefined,
        })),
        downloads: downloads.map((d) => ({
          id: String(d.id),
          title: String(d.title ?? ""),
          category: String(d.category ?? ""),
          description: d.description ? String(d.description) : undefined,
          href: `/api/public/website-media/${encodeURIComponent(schoolId)}/${encodeURIComponent(String(d.file_asset_id))}`,
          fileMeta: d.language_code ? String(d.language_code).toUpperCase() : "PDF",
        })),
        "job-openings": jobOpenings.map((j) => ({
          id: String(j.id),
          slug: String(j.slug ?? ""),
          title: String(j.title ?? ""),
          category: String(j.department ?? ""),
          subtitle: String(j.employment_type ?? ""),
          href: `/careers/${String(j.slug ?? "")}`,
        })),
      };

      return {
        collections,
        schoolProfile: profiles[0] ?? null,
        staffProfiles: staff,
        academicPrograms: academics,
        facilities,
        notices,
        events,
        calendarEntries,
        galleryAlbums: albums,
        videos,
        achievements,
        testimonials,
        admissionConfig: admissionConfigs[0] ?? null,
        feeItems,
        downloads,
        disclosures,
        jobOpenings,
        alumniProfiles,
      };
    });
  } catch {
    return empty;
  }
}

export async function loadPublicGalleryAlbumItems(schoolId: string, albumSlug: string) {
  try {
    return await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolId}::text, true)`;
      await tx.$executeRaw`SELECT set_config('app.public_website_resolution', 'enabled', true)`;
      const albums = await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT * FROM "gallery_albums"
        WHERE "school_id" = ${schoolId}::uuid AND "slug" = ${albumSlug} AND "status" = 'APPROVED' AND "archived_at" IS NULL
        LIMIT 1
      `;
      const album = albums[0];
      if (!album) return null;
      const items = await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT gi.* FROM "gallery_items" gi
        JOIN "website_media_references" mr ON mr."file_asset_id" = gi."asset_id" AND mr."school_id" = gi."school_id"
        WHERE gi."school_id" = ${schoolId}::uuid AND gi."album_id" = ${String(album.id)}::uuid
          AND mr."approved_for_public" = true AND mr."consent_status" IN ('NOT_REQUIRED', 'VERIFIED')
        ORDER BY gi."sort_order" ASC LIMIT 60
      `;
      return { album, items };
    });
  } catch {
    return null;
  }
}
