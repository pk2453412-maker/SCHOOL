import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { getEffectivePermissions } from "@arclivo/permissions/server";
import type { CmsApprovalStatus, CmsCollectionModuleKey, CmsContentEntryRecord, CmsRevisionRecord } from "@arclivo/cms";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { CmsServiceError, runSchoolCmsTransaction } from "@/server/cms/cms-auth";
import {
  getSchoolCmsDashboardMetrics,
  listCalendarEntries,
  listEntryRevisions,
  listEvents,
  listGalleryAlbums,
  listMediaConsents,
  listNotices,
  listSchoolProfiles,
  listSimpleCmsTable,
  listStaffProfiles,
} from "@/server/cms/cms.service";
import {
  getAdmissionApplicationDetail,
  getSchoolAdmissionConfig,
  listAdmissionApplications,
  listAdmissionEnquiries,
  listAdmissionFormDefinitions,
  listCareerApplications,
  listContactEnquiries,
} from "@/server/cms/admissions-intake.service";
import { SchoolWebsiteShell } from "@/components/website-builder/SchoolWebsiteShell";
import { SchoolCmsCollectionBanner } from "@/components/cms/SchoolCmsCollectionBanner";
import {
  SchoolCmsPortalClient,
  type CmsPortalSectionMode,
  type SchoolCmsPortalData,
} from "@/components/cms/SchoolCmsPortalClient";

type PortalBasePath = "/website" | "/portal/website";

function serializeRecord(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Date) {
      out[k] = v.toISOString();
    } else if (typeof v === "bigint") {
      out[k] = v.toString();
    } else if (Array.isArray(v)) {
      out[k] = v.map((item) =>
        item && typeof item === "object" && !(item instanceof Date) ? serializeRecord(item as Record<string, unknown>) : item instanceof Date ? item.toISOString() : typeof item === "bigint" ? item.toString() : item,
      );
    } else {
      out[k] = v;
    }
  }
  return out;
}

function serializeRows(rows: ReadonlyArray<Record<string, unknown>>): Array<Record<string, unknown>> {
  return rows.map(serializeRecord);
}

function mapContentEntries(rows: ReadonlyArray<Record<string, unknown>>): CmsContentEntryRecord[] {
  return rows.map((r) => ({
    id: String(r.id),
    schoolId: String(r.school_id ?? ""),
    branchId: r.branch_id ? String(r.branch_id) : null,
    moduleKey: String(r.module_key ?? "custom") as CmsCollectionModuleKey,
    slug: r.slug ? String(r.slug) : null,
    locale: String(r.locale ?? "en"),
    title: String(r.title ?? ""),
    summary: r.summary ? String(r.summary) : null,
    status: (r.status as CmsApprovalStatus) ?? "DRAFT",
    featured: Boolean(r.featured),
    currentVersion: Number(r.current_version ?? 1),
    payload: (r.payload as Record<string, unknown>) ?? {},
    createdById: r.created_by ? String(r.created_by) : null,
    updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : String(r.updated_at ?? new Date().toISOString()),
  }));
}

async function listUploadedDocumentOptions(): Promise<Array<{ id: string; filename: string; category: string }>> {
  return runSchoolCmsTransaction("school.cms.view", async (tx, { schoolId }) => {
    const assets = await tx.fileAsset.findMany({
      where: { schoolId, visibility: "PUBLIC", lifecycleStatus: "ACTIVE" },
      orderBy: { createdAt: "desc" },
      take: 80,
      select: { id: true, originalFilename: true, category: true },
    });
    return assets.map((a) => ({ id: a.id, filename: a.originalFilename, category: String(a.category) }));
  });
}

const SECTION_META: Record<CmsPortalSectionMode, { title: string; description: string }> = {
  dashboard: { title: "Website Content Management (CMS)", description: "Centralized public website content overview, draft workflow status, and intake queues." },
  "school-info": { title: "School Profile & Overview Content", description: "Configure school introduction, motto, mission, vision, and factual public information." },
  profiles: { title: "Principal & Director Messages", description: "Manage approved leadership portraits, biographies, and public welcome messages." },
  teachers: { title: "Management Team & Teachers Directory", description: "Manage approved faculty profiles and formula-safe CSV teacher directory imports." },
  notices: { title: "School Notices & Circulars", description: "Author circulars using sanitized rich text, attach approved PDFs, and submit for approval." },
  events: { title: "Events Management", description: "Schedule timezone-accurate school events with cover images and venue metadata." },
  calendar: { title: "Public School Calendar", description: "Manage academic calendar holidays, admission milestones, and school celebrations." },
  gallery: { title: "Photo Gallery & Albums", description: "Organize campus photo albums linked with consent-verified VPS media assets." },
  videos: { title: "Video Gallery", description: "Register allowlisted external video embeds or quota-checked VPS videos." },
  academics: { title: "Academics & Curriculum", description: "Manage academic programs, streams, learning methodology, and grade descriptions." },
  facilities: { title: "Facilities & Infrastructure", description: "Highlight approved classrooms, science/computer labs, library, transport, and sports facilities." },
  achievements: { title: "School & Student Achievements", description: "Record verified academic, Olympiad, sports, and cultural recognitions." },
  testimonials: { title: "Parent & Alumni Testimonials", description: "Publish only genuine testimonials verified for publication consent." },
  fees: { title: "Public Fee Structure", description: "Configure transparent public fee breakdowns using exact currency minor units." },
  downloads: { title: "Downloads Center", description: "Publish approved prospectuses, academic handouts, and forms." },
  disclosures: { title: "Mandatory Public Disclosure", description: "Organize compliance disclosures and review reminders backed by verified documents." },
  careers: { title: "Careers & Job Applications", description: "Publish faculty/staff openings and review applicant resumes stored in private VPS buckets." },
  alumni: { title: "Alumni Showcase", description: "Manage featured alumni stories while onboarding registrations remain moderated." },
  "admissions-settings": { title: "Admission Configuration", description: "Configure academic session availability, classes, eligibility, and deadlines." },
  "admissions-enquiries": { title: "Admission Enquiries", description: "Track and follow up on prospective family enquiries received from the public website." },
  "admissions-applications": { title: "Online Admission Applications", description: "Review submitted pre-enrollment applications without modifying enrolled student ledgers." },
  "admissions-application-detail": { title: "Admission Application Detail", description: "Inspect submitted student/guardian records, review timeline, and transition statuses." },
  "admissions-forms": { title: "Online Application Form Builder", description: "Configure custom admission fields while automatically blocking sensitive identity fields." },
  "contact-enquiries": { title: "Public Contact Enquiries", description: "Triage general website contact submissions safely by tenant." },
  "media-consents": { title: "Media Publication Consents", description: "Verify, audit, and revoke publication consent across student and campus media." },
  approvals: { title: "Content Approval & Revisions", description: "Separate authors from reviewers, inspect immutable revisions, and restore historical drafts." },
};

export async function SchoolCmsPortalView({
  mode,
  basePath = "/portal/website",
  itemId,
}: {
  mode: CmsPortalSectionMode;
  basePath?: PortalBasePath;
  itemId?: string;
}) {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId) {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }

  const grants = await getEffectivePermissions(actor).catch(() => []);
  const permissions = grants.map((g) => g.permissionKey);
  const meta = SECTION_META[mode];
  const data: SchoolCmsPortalData = {};

  const render = await (async () => {
    try {
      if (mode === "dashboard") {
        const [dashboard, entries] = await Promise.all([
          getSchoolCmsDashboardMetrics(),
          listSimpleCmsTable("cms_content_entries"),
        ]);
        data.metrics = dashboard.metrics;
        data.recentActivity = dashboard.recentActivity;
        data.entries = mapContentEntries(entries);
      } else if (mode === "school-info") {
        const rows = await listSchoolProfiles();
        data.schoolProfile = rows[0] ? serializeRecord(rows[0]) : null;
      } else if (mode === "profiles") {
        const [principals, directors] = await Promise.all([
          listStaffProfiles("PRINCIPAL"),
          listStaffProfiles("DIRECTOR"),
        ]);
        data.profiles = serializeRows([...principals, ...directors]);
      } else if (mode === "teachers") {
        const [management, teachers] = await Promise.all([
          listStaffProfiles("MANAGEMENT"),
          listStaffProfiles("TEACHER"),
        ]);
        data.profiles = serializeRows([...management, ...teachers]);
      } else if (mode === "notices") {
        const notices = serializeRows(await listNotices());
        data.notices = notices;
        if (itemId) {
          data.editingNotice = notices.find((n) => String(n.id) === itemId) ?? null;
        }
      } else if (mode === "events") {
        data.events = serializeRows(await listEvents());
      } else if (mode === "calendar") {
        data.calendarEntries = serializeRows(await listCalendarEntries());
      } else if (mode === "gallery") {
        data.albums = serializeRows(await listGalleryAlbums());
      } else if (mode === "videos") {
        data.moduleRows = serializeRows(await listSimpleCmsTable("public_videos"));
      } else if (mode === "academics") {
        data.moduleRows = serializeRows(await listSimpleCmsTable("academic_programs"));
      } else if (mode === "facilities") {
        data.moduleRows = serializeRows(await listSimpleCmsTable("public_facilities"));
      } else if (mode === "achievements") {
        data.moduleRows = serializeRows(await listSimpleCmsTable("public_achievements"));
      } else if (mode === "testimonials") {
        data.moduleRows = serializeRows(await listSimpleCmsTable("public_testimonials"));
      } else if (mode === "fees") {
        data.moduleRows = serializeRows(await listSimpleCmsTable("public_fee_information"));
      } else if (mode === "downloads") {
        const [rows, docs] = await Promise.all([listSimpleCmsTable("public_downloads"), listUploadedDocumentOptions()]);
        data.moduleRows = serializeRows(rows);
        data.uploadedFileOptions = docs;
      } else if (mode === "disclosures") {
        const [rows, docs] = await Promise.all([listSimpleCmsTable("disclosure_documents"), listUploadedDocumentOptions()]);
        data.moduleRows = serializeRows(rows);
        data.uploadedFileOptions = docs;
      } else if (mode === "careers") {
        const [jobs, apps] = await Promise.all([listSimpleCmsTable("job_openings"), listCareerApplications()]);
        data.moduleRows = serializeRows(jobs);
        data.careerApplications = serializeRows(apps);
      } else if (mode === "alumni") {
        data.moduleRows = serializeRows(await listSimpleCmsTable("alumni_profiles"));
      } else if (mode === "admissions-settings") {
        const cfg = await getSchoolAdmissionConfig();
        data.admissionConfig = cfg ? serializeRecord(cfg) : null;
      } else if (mode === "admissions-enquiries") {
        data.admissionEnquiries = serializeRows(await listAdmissionEnquiries());
      } else if (mode === "admissions-applications") {
        data.admissionApplications = serializeRows(await listAdmissionApplications());
      } else if (mode === "admissions-application-detail" && itemId) {
        const detail = await getAdmissionApplicationDetail(itemId);
        data.applicationDetail = detail
          ? serializeRecord({
              ...detail.application,
              documents: detail.documents,
              history: detail.history,
            })
          : null;
      } else if (mode === "admissions-forms") {
        data.admissionForms = serializeRows(await listAdmissionFormDefinitions());
      } else if (mode === "contact-enquiries") {
        data.contactEnquiries = serializeRows(await listContactEnquiries());
      } else if (mode === "media-consents") {
        data.mediaConsents = serializeRows(await listMediaConsents());
      } else if (mode === "approvals") {
        const entries = mapContentEntries(await listSimpleCmsTable("cms_content_entries"));
        data.entries = entries;
        if (entries[0]) {
          const rawRevs = serializeRows(await listEntryRevisions(entries[0].id));
          data.revisions = rawRevs.map((rev): CmsRevisionRecord => ({
            id: String(rev.id),
            entryId: String(rev.entry_id ?? entries[0]!.id),
            version: Number(rev.version ?? 1),
            status: (rev.status as CmsApprovalStatus) ?? "DRAFT",
            changeSummary: rev.change_summary ? String(rev.change_summary) : null,
            snapshot: (rev.snapshot as Record<string, unknown>) ?? {},
            authorUserId: rev.author_user_id ? String(rev.author_user_id) : null,
            createdAt: String(rev.created_at ?? new Date().toISOString()),
          }));
        }
      }

      return function renderView() { return (
        <SchoolWebsiteShell basePath={basePath} permissions={permissions.length > 0 ? permissions : undefined}>
          <PageContainer className="space-y-6">
            <PageHeader
              eyebrow="Website CMS"
              title={meta.title}
              description={meta.description}
              actions={
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={basePath}
                    className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
                  >
                    Website Studio
                  </Link>
                  <Link
                    href={`${basePath}/cms`}
                    className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
                  >
                    CMS Dashboard
                  </Link>
                </div>
              }
            />
            <SchoolCmsCollectionBanner mode={mode} basePath={basePath} />
            <SchoolCmsPortalClient
              mode={mode}
              basePath={basePath}
              schoolId={actor.schoolId}
              currentUserId={actor.userId}
              data={data}
            />
          </PageContainer>
        </SchoolWebsiteShell>
      ); };
    } catch (error) {
      if (error instanceof CmsServiceError && error.status === 403) {
        return function renderView() { return (
          <SchoolWebsiteShell basePath={basePath} permissions={permissions.length > 0 ? permissions : undefined}>
            <PageContainer>
              <AccessDeniedState />
            </PageContainer>
          </SchoolWebsiteShell>
        ); };
      }
      return function renderView() { return (
        <SchoolWebsiteShell basePath={basePath} permissions={permissions.length > 0 ? permissions : undefined}>
          <PageContainer>
            <InlineAlert variant="error" title="Unable to load CMS module">
              {error instanceof Error ? error.message : "Unexpected CMS module loading error."}
            </InlineAlert>
          </PageContainer>
        </SchoolWebsiteShell>
      ); };
    }
  })();
  return render();
}

export function resolvePortalCmsRoute(
  segments?: readonly string[],
): { mode: CmsPortalSectionMode; itemId?: string } | null {
  const parts = (segments ?? []).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return { mode: "dashboard" };
  const [first, second, third] = parts;
  if (parts.length === 1) {
    const map: Record<string, CmsPortalSectionMode> = {
      "school-info": "school-info",
      profiles: "profiles",
      teachers: "teachers",
      academics: "academics",
      curriculum: "academics",
      facilities: "facilities",
      infrastructure: "facilities",
      notices: "notices",
      events: "events",
      calendar: "calendar",
      gallery: "gallery",
      videos: "videos",
      achievements: "achievements",
      testimonials: "testimonials",
      admissions: "admissions-settings",
      fees: "fees",
      downloads: "downloads",
      "mandatory-disclosure": "disclosures",
      careers: "careers",
      alumni: "alumni",
      "contact-enquiries": "contact-enquiries",
      "media-consents": "media-consents",
      approvals: "approvals",
    };
    const mode = first ? map[first] : undefined;
    return mode ? { mode } : null;
  }
  if (parts.length === 2) {
    if (first === "notices") {
      return second === "new" ? { mode: "notices" } : { mode: "notices", itemId: second };
    }
    if (first === "gallery" && second === "albums") return { mode: "gallery" };
    if (first === "admissions") {
      if (second === "enquiries") return { mode: "admissions-enquiries" };
      if (second === "applications") return { mode: "admissions-applications" };
      if (second === "forms") return { mode: "admissions-forms" };
    }
  }
  if (parts.length === 3) {
    if (first === "gallery" && second === "albums" && third) return { mode: "gallery", itemId: third };
    if (first === "admissions" && second === "applications" && third) {
      return { mode: "admissions-application-detail", itemId: third };
    }
  }
  return null;
}

export async function SchoolCmsCatchAllView({
  basePath,
  section,
}: {
  basePath: PortalBasePath;
  section?: string[];
}) {
  const resolved = resolvePortalCmsRoute(section);
  if (!resolved) notFound();
  return <SchoolCmsPortalView basePath={basePath} mode={resolved.mode} itemId={resolved.itemId} />;
}
