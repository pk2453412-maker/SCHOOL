import { allPhase14PageTypes, resolvePageTypeFromSlug } from "@arclivo/website-builder";

export { allPhase14PageTypes, resolvePageTypeFromSlug };

export interface ResolvedPublicDynamicRoute {
  kind: "notice-detail" | "event-detail" | "gallery-album-detail" | "career-detail" | "standard-page";
  slug: string;
  itemSlug?: string;
}

export function resolvePublicDynamicRoute(rawSegments?: readonly string[]): ResolvedPublicDynamicRoute {
  const parts = (rawSegments ?? []).map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (parts.length === 2) {
    const [prefix, itemSlug] = parts;
    if (prefix === "notices" && itemSlug) return { kind: "notice-detail", slug: "notices", itemSlug };
    if (prefix === "events" && itemSlug) return { kind: "event-detail", slug: "events", itemSlug };
    if (prefix === "gallery" && itemSlug) return { kind: "gallery-album-detail", slug: "gallery", itemSlug };
    if (prefix === "careers" && itemSlug) return { kind: "career-detail", slug: "careers", itemSlug };
  }
  return { kind: "standard-page", slug: parts.join("/") };
}

export const SUPPORTED_CMS_LANGUAGES = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
] as const;

export function resolveLocalizedCmsValue<T>(
  translations: Record<string, T> | null | undefined,
  requestedLocale: string,
  fallbackValue: T,
): { value: T; usedFallback: boolean } {
  if (!translations) return { value: fallbackValue, usedFallback: true };
  if (Object.prototype.hasOwnProperty.call(translations, requestedLocale)) {
    const direct = translations[requestedLocale];
    if (direct !== undefined && direct !== null) {
      return { value: direct, usedFallback: false };
    }
  }
  if (Object.prototype.hasOwnProperty.call(translations, "en") && translations.en !== undefined) {
    return { value: translations.en, usedFallback: requestedLocale !== "en" };
  }
  return { value: fallbackValue, usedFallback: true };
}

export interface CmsNavGroupItem {
  id: string;
  label: string;
  hrefSuffix: string;
  permission: string;
}

export const SCHOOL_CMS_NAVIGATION_ITEMS: readonly CmsNavGroupItem[] = [
  { id: "cms-dashboard", label: "CMS Dashboard", hrefSuffix: "/cms", permission: "school.cms.view" },
  { id: "cms-school-info", label: "School Information", hrefSuffix: "/cms/school-info", permission: "school.cms.content.update" },
  { id: "cms-profiles-lead", label: "Principal & Director", hrefSuffix: "/cms/profiles", permission: "school.cms.profiles.manage" },
  { id: "cms-teachers", label: "Management & Teachers", hrefSuffix: "/cms/teachers", permission: "school.cms.profiles.manage" },
  { id: "cms-academics", label: "Academics & Curriculum", hrefSuffix: "/cms/academics", permission: "school.cms.content.update" },
  { id: "cms-facilities", label: "Facilities & Infrastructure", hrefSuffix: "/cms/facilities", permission: "school.cms.content.update" },
  { id: "cms-notices", label: "Notices", hrefSuffix: "/cms/notices", permission: "school.cms.notices.manage" },
  { id: "cms-events", label: "Events", hrefSuffix: "/cms/events", permission: "school.cms.events.manage" },
  { id: "cms-calendar", label: "Calendar", hrefSuffix: "/cms/calendar", permission: "school.cms.events.manage" },
  { id: "cms-achievements", label: "Achievements", hrefSuffix: "/cms/achievements", permission: "school.cms.content.update" },
  { id: "cms-testimonials", label: "Testimonials", hrefSuffix: "/cms/testimonials", permission: "school.cms.content.update" },
  { id: "cms-gallery", label: "Photo Gallery", hrefSuffix: "/cms/gallery", permission: "school.cms.gallery.manage" },
  { id: "cms-videos", label: "Video Gallery", hrefSuffix: "/cms/videos", permission: "school.cms.gallery.manage" },
  { id: "cms-admissions-cfg", label: "Admission Settings", hrefSuffix: "/cms/admissions", permission: "school.admission_applications.manage" },
  { id: "cms-admissions-enq", label: "Admission Enquiries", hrefSuffix: "/cms/admissions/enquiries", permission: "school.admission_enquiries.view" },
  { id: "cms-admissions-apps", label: "Online Applications", hrefSuffix: "/cms/admissions/applications", permission: "school.admission_applications.view" },
  { id: "cms-admissions-forms", label: "Application Forms", hrefSuffix: "/cms/admissions/forms", permission: "school.admission_applications.manage" },
  { id: "cms-fees", label: "Public Fee Info", hrefSuffix: "/cms/fees", permission: "school.cms.content.update" },
  { id: "cms-downloads", label: "Downloads", hrefSuffix: "/cms/downloads", permission: "school.cms.downloads.manage" },
  { id: "cms-disclosures", label: "Mandatory Disclosure", hrefSuffix: "/cms/mandatory-disclosure", permission: "school.cms.disclosures.manage" },
  { id: "cms-careers", label: "Careers", hrefSuffix: "/cms/careers", permission: "school.career_applications.view" },
  { id: "cms-alumni", label: "Alumni", hrefSuffix: "/cms/alumni", permission: "school.cms.content.update" },
  { id: "cms-contact-enquiries", label: "Contact Enquiries", hrefSuffix: "/cms/contact-enquiries", permission: "school.contact_enquiries.view" },
  { id: "cms-media-consents", label: "Media Publication Consents", hrefSuffix: "/cms/media-consents", permission: "school.website.media.manage" },
  { id: "cms-approvals", label: "Content Approvals", hrefSuffix: "/cms/approvals", permission: "school.cms.content.review" },
];
