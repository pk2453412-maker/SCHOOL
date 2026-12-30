import "server-only";
import { readVisibility } from "./school-guide-visibility";
import { createHash } from "node:crypto";
import { getPrismaClient } from "@arclivo/database/client";
import {
  branchDirectoryConfigSchema,
  releaseSnapshotSchema,
  type ReleaseSnapshot,
} from "@arclivo/website-builder";
import { loadPublicCmsContextForSchool } from "@/server/cms/public-cms.service";
import type {
  PublishedSchool,
  SchoolInfo,
  SchoolTopic,
} from "@/features/marketing/product-assistant/school-guide";

export const publicHostname = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}$/;
const token = (...parts: string[]) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 24);
const slugPattern = /^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i;
const slugOf = (slug: string) => slug.replace(/^\/|\/$/g, "");

function projectRelease(
  snapshot: ReleaseSnapshot,
  hostname: string,
  schoolId: string,
  releaseId: string,
  hidden: SchoolTopic[],
) {
  const { footer, school } = snapshot;
  const c = footer.config;
  const contact =
    footer.variant === "modern"
      ? {}
      : {
          phone: c.showContactDetails === false ? undefined : c.phone || school?.phone || undefined,
          email: c.showContactDetails === false ? undefined : c.email || school?.email || undefined,
          address: c.showAddress === false ? undefined : c.address || school?.address || undefined,
          hours:
            c.showOfficeHours === false
              ? undefined
              : c.officeHours || school?.officeHours || undefined,
        };
  const ref = token(hostname, schoolId, releaseId, ...hidden);
  const campuses = new Map<
    string,
    {
      key: string;
      name: string;
      address?: string;
      path: string;
      phone?: string;
      email?: string;
      code?: string;
    }
  >();
  for (const page of snapshot.pages) {
    const slug = slugOf(page.slug);
    if (page.kind !== "HOME" && !slugPattern.test(slug)) continue;
    for (const section of page.content.sections) {
      const style = section.style;
      if (
        (section.component ?? section.componentId) !== "contact.branch-directory" ||
        section.enabled === false ||
        section.dataSource ||
        style?.hideOnDesktop ||
        style?.hideOnMobile ||
        style?.hideOnTablet ||
        Object.values(style?.responsiveOverrides ?? {}).some((v) => v?.hidden)
      )
        continue;
      const parsed = branchDirectoryConfigSchema.safeParse(section.props ?? section.config);
      if (!parsed.success) continue;
      for (const b of parsed.data.branches) {
        const key = token(ref, b.campusCode ?? "", b.name, b.address ?? "");
        if (!campuses.has(key))
          campuses.set(key, {
            key,
            name: b.name,
            address: hidden.includes("contact") ? undefined : b.address,
            path: page.kind === "HOME" ? "/" : "/" + slug,
            phone: b.phone,
            email: b.email,
            code: b.campusCode,
          });
      }
    }
  }
  const listing: PublishedSchool = {
    name: school?.schoolName || snapshot.website.name,
    hostname,
    ref,
    address: hidden.includes("contact") ? undefined : contact.address,
    ...(hidden.length ? { hidden } : {}),
    branches: Array.from(campuses.values(), ({ key, name, address }) => ({ key, name, address })),
  };
  return {
    listing,
    contact,
    campuses,
    customFees: snapshot.pages.some((p) => slugOf(p.slug).toLowerCase() === "fee-structure"),
  };
}

type Lookup =
  | { q: string }
  | { site: string; schoolId?: string; releaseId?: string; ref?: string; branch?: string };
const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\d]+/gu, " ")
    .trim();

// Resolve current pointers directly. The page renderer may serve demo or assembled
// fallback content, neither of which is an approved directory entry.
async function lookup(input: Lookup) {
  const search = "q" in input;
  const terms = search ? clean(input.q).split(/\s+/) : [];
  const contains = { contains: terms[0], mode: "insensitive" as const };
  return getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.public_domain_resolution','enabled',true)`;
    const domains = await tx.domain.findMany({
      where: {
        isActive: true,
        archivedAt: null,
        verificationStatus: "VERIFIED",
        lifecycleStatus: "ACTIVE",
        routingStatus: "ACTIVE",
        school: {
          status: { in: ["ACTIVE", "TRIAL"] },
          website: { publicationStatus: "PUBLISHED", publishedReleaseId: { not: null } },
        },
        ...(search
          ? publicHostname.test(input.q)
            ? { normalizedHostname: input.q }
            : {
                isPrimary: true,
                OR: [{ school: { name: contains } }, { normalizedHostname: contains }],
              }
          : { normalizedHostname: input.site, schoolId: input.schoolId }),
      },
      select: {
        normalizedHostname: true,
        schoolId: true,
        school: { select: { website: { select: { id: true, publishedReleaseId: true } } } },
      },
      orderBy: { normalizedHostname: "asc" },
      take: search ? 24 : 1,
    });
    const matches = [];
    for (const domain of domains) {
      const { normalizedHostname: hostname, schoolId } = domain;
      const website = domain.school.website;
      const releaseId = website?.publishedReleaseId;
      if (!website || !releaseId || !publicHostname.test(hostname)) continue;
      if (!search && input.releaseId && input.releaseId !== releaseId) continue;
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolId}::text, true), set_config('app.public_website_resolution','enabled',true)`;
      const release = await tx.websiteRelease.findFirst({
        where: { schoolId, websiteId: website.id, id: releaseId, status: "PUBLISHED" },
        select: { snapshot: true },
      });
      const parsed = releaseSnapshotSchema.safeParse(release?.snapshot);
      if (
        !parsed.success ||
        parsed.data.website.id !== website.id ||
        !parsed.data.pages.some((p) => p.kind === "HOME")
      )
        continue;
      const entry = projectRelease(
        parsed.data,
        hostname,
        schoolId,
        releaseId,
        await readVisibility(tx, schoolId),
      );
      const { listing } = entry;
      if (!search && input.ref && input.ref !== listing.ref) continue;
      const index = clean(
        [
          listing.name,
          hostname,
          listing.address,
          ...listing.branches.flatMap((b) => [b.name, b.address]),
        ].join(" "),
      );
      if (search && !terms.every((word) => index.includes(word))) continue;
      const campus = !search && input.branch ? entry.campuses.get(input.branch) : undefined;
      if (!search && input.branch && !campus) continue;
      const branchId = campus?.code
        ? (
            await tx.branch.findFirst({
              where: { schoolId, code: campus.code, isActive: true },
              select: { id: true },
            })
          )?.id
        : null;
      matches.push({
        listing,
        schoolId,
        campus,
        branchId,
        contact: entry.contact,
        customFees: entry.customFees,
      });
      if (matches.length === 8) break;
    }
    return matches;
  });
}

export async function searchPublicSchools(q: string) {
  return (await lookup({ q: q.trim().toLowerCase() })).map((item) => item.listing);
}

// A public reference identifies a release only. Private access still requires
// an authenticated school and an authorized relationship for each lookup.
export async function resolveLookupSchool(
  input: { site: string; ref: string; branch?: string },
  schoolId?: string,
) {
  const match = (
    await lookup({ site: input.site, ref: input.ref, branch: input.branch, schoolId })
  )[0];
  if (!match || (schoolId && match.schoolId !== schoolId) || (input.branch && !match.branchId))
    return null;
  return { name: match.listing.name, campus: match.campus?.name, branchId: match.branchId ?? null };
}
export async function currentSiteSchool(site: string, schoolId: string, releaseId: string) {
  try {
    return (await lookup({ site, schoolId, releaseId }))[0]?.listing;
  } catch {
    return undefined;
  }
}

const paths = {
  fees: "/fee-structure",
  notices: "/notices",
  admissions: "/admissions",
  contact: "/",
  hours: "/",
};
const date = (value: unknown) => (value instanceof Date ? value.getTime() : NaN);
const plain = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export async function publicSchoolInfo(input: {
  site: string;
  ref: string;
  branch?: string;
  topic: SchoolTopic;
  schoolId?: string;
}): Promise<SchoolInfo | null> {
  const match = (await lookup(input))[0];
  if (!match) return null;
  const { listing: school, campus, branchId, schoolId } = match;
  const { topic } = input;
  const info: SchoolInfo = { school, path: paths[topic] };
  if (school.hidden?.includes(topic)) return info;
  if (topic === "contact" || topic === "hours") {
    info.path = campus?.path ?? "/";
    info.contact =
      topic === "hours"
        ? { hours: campus ? undefined : match.contact.hours }
        : {
            address: (campus ?? match.contact).address,
            phone: (campus ?? match.contact).phone,
            email: (campus ?? match.contact).email,
          };
    return info;
  }
  if ((campus && !branchId) || (topic === "fees" && match.customFees)) return info;
  const cms = await loadPublicCmsContextForSchool(schoolId);
  const scoped = (r: Record<string, unknown>) =>
    r.school_id === schoolId && r.branch_id === branchId;
  const approved = (r: Record<string, unknown>) =>
    scoped(r) && r.status === "APPROVED" && r.archived_at === null;
  const now = Date.now();
  if (topic === "fees") {
    info.fees = cms.feeItems
      .filter(
        (r) =>
          approved(r) &&
          (r.effective_date === null || date(r.effective_date) <= now) &&
          /^\d{1,19}$/.test(plain(r.amount_minor)) &&
          /^[A-Z]{3}$/.test(plain(r.currency_code)),
      )
      .map((r) => {
        const amount = plain(r.amount_minor).padStart(3, "0");
        return {
          session: plain(r.academic_session),
          grade: plain(r.class_name),
          category: plain(r.fee_category),
          amount: plain(r.currency_code) + " " + amount.slice(0, -2) + "." + amount.slice(-2),
          frequency: plain(r.billing_frequency),
        };
      });
  } else if (topic === "notices") {
    info.notices = cms.notices
      .filter(
        (r) =>
          approved(r) &&
          r.is_visible === true &&
          (r.starts_at === null || date(r.starts_at) <= now) &&
          (r.expires_at === null || date(r.expires_at) > now) &&
          /^[a-z0-9-]+$/i.test(plain(r.slug)),
      )
      .sort((a, b) => date(b.created_at) - date(a.created_at))
      .slice(0, 3)
      .map((r) => ({
        title: plain(r.title),
        summary: plain(r.summary),
        path: "/notices/" + plain(r.slug),
      }));
  } else {
    const r = cms.admissionConfig;
    if (r && scoped(r))
      info.admission = {
        session: plain(r.academic_session),
        open: r.is_open === true && r.within_window === true,
        deadline: r.closes_on instanceof Date ? r.closes_on.toISOString().slice(0, 10) : undefined,
        eligibility: plain(r.eligibility_summary).slice(0, 600),
      };
  }
  return info;
}
