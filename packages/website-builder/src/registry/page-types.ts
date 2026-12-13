import type { PageLayoutKey, WebsitePageKind, WebsitePageType } from "../types";

export interface WebsitePageTypeDefinition {
  type: WebsitePageType;
  defaultSlug: string;
  pathAliases?: readonly string[];
  defaultTitle: string;
  kind: WebsitePageKind;
  defaultLayout: PageLayoutKey;
  phase11Supported: boolean;
  phase14Supported: boolean;
  description: string;
}

export const websitePageTypeRegistry: readonly WebsitePageTypeDefinition[] = [
  { type: "home", defaultSlug: "", defaultTitle: "Home", kind: "HOME", defaultLayout: "hero-first", phase11Supported: true, phase14Supported: true, description: "Primary school landing page." },
  { type: "about", defaultSlug: "about", defaultTitle: "About Us", kind: "STANDARD", defaultLayout: "editorial", phase11Supported: true, phase14Supported: true, description: "School identity, history, mission, vision, and values." },
  { type: "principal-message", defaultSlug: "principal-message", defaultTitle: "Principal's Message", kind: "STANDARD", defaultLayout: "editorial", phase11Supported: false, phase14Supported: true, description: "Dedicated principal message and approved leadership profile." },
  { type: "director-message", defaultSlug: "director-message", defaultTitle: "Director's Message", kind: "STANDARD", defaultLayout: "editorial", phase11Supported: false, phase14Supported: true, description: "Dedicated director or chair message and institutional outlook." },
  { type: "management", defaultSlug: "management", defaultTitle: "Management", kind: "STANDARD", defaultLayout: "standard", phase11Supported: false, phase14Supported: true, description: "School governance and management team profiles." },
  { type: "teachers", defaultSlug: "teachers", defaultTitle: "Teachers", kind: "STANDARD", defaultLayout: "grid", phase11Supported: false, phase14Supported: true, description: "Approved public faculty and department directory." },
  { type: "academics", defaultSlug: "academics", defaultTitle: "Academics", kind: "STANDARD", defaultLayout: "grid", phase11Supported: true, phase14Supported: true, description: "Academic programs, wings, and student guidance." },
  { type: "curriculum", defaultSlug: "curriculum", defaultTitle: "Curriculum", kind: "STANDARD", defaultLayout: "sidebar", phase11Supported: false, phase14Supported: true, description: "Curriculum framework, subject streams, and approved documents." },
  { type: "admissions", defaultSlug: "admissions", defaultTitle: "Admissions", kind: "STANDARD", defaultLayout: "sidebar", phase11Supported: true, phase14Supported: true, description: "Admissions process, eligibility, enquiry form, and FAQs." },
  { type: "online-application", defaultSlug: "apply", pathAliases: ["online-application"], defaultTitle: "Online Admission", kind: "STANDARD", defaultLayout: "narrow", phase11Supported: false, phase14Supported: true, description: "Multi-step public admission application wizard and status tracking." },
  { type: "fee-structure", defaultSlug: "fee-structure", defaultTitle: "Fee Structure", kind: "STANDARD", defaultLayout: "narrow", phase11Supported: false, phase14Supported: true, description: "Published tuition and fee schedules (public information only)." },
  { type: "facilities", defaultSlug: "facilities", defaultTitle: "Facilities", kind: "STANDARD", defaultLayout: "grid", phase11Supported: true, phase14Supported: true, description: "Campus facilities, labs, library, transport, and safety." },
  { type: "infrastructure", defaultSlug: "infrastructure", defaultTitle: "Infrastructure", kind: "STANDARD", defaultLayout: "grid", phase11Supported: false, phase14Supported: true, description: "Buildings, laboratories, accessibility, and campus spaces." },
  { type: "gallery", defaultSlug: "gallery", defaultTitle: "Photo Gallery", kind: "STANDARD", defaultLayout: "standard", phase11Supported: true, phase14Supported: true, description: "Approved public campus photo albums and lightbox." },
  { type: "video-gallery", defaultSlug: "videos", pathAliases: ["video-gallery"], defaultTitle: "Video Gallery", kind: "STANDARD", defaultLayout: "grid", phase11Supported: false, phase14Supported: true, description: "Approved click-to-load public videos and highlights." },
  { type: "events", defaultSlug: "events", defaultTitle: "Events", kind: "STANDARD", defaultLayout: "grid", phase11Supported: false, phase14Supported: true, description: "Upcoming and past school events with detail pages." },
  { type: "notices", defaultSlug: "notices", defaultTitle: "Notices", kind: "STANDARD", defaultLayout: "standard", phase11Supported: false, phase14Supported: true, description: "Official public circulars, exam notices, and announcements." },
  { type: "achievements", defaultSlug: "achievements", defaultTitle: "Achievements", kind: "STANDARD", defaultLayout: "grid", phase11Supported: false, phase14Supported: true, description: "Academic, sports, cultural, and school honors." },
  { type: "calendar", defaultSlug: "calendar", defaultTitle: "School Calendar", kind: "STANDARD", defaultLayout: "standard", phase11Supported: false, phase14Supported: true, description: "Public academic year calendar with month and list views." },
  { type: "downloads", defaultSlug: "downloads", defaultTitle: "Downloads", kind: "STANDARD", defaultLayout: "narrow", phase11Supported: false, phase14Supported: true, description: "Approved brochures, academic calendars, and public forms." },
  { type: "mandatory-disclosure", defaultSlug: "mandatory-disclosure", defaultTitle: "Mandatory Disclosure", kind: "SYSTEM", defaultLayout: "narrow", phase11Supported: false, phase14Supported: true, description: "Configurable school disclosure categories and reviewed documents." },
  { type: "careers", defaultSlug: "careers", defaultTitle: "Careers", kind: "STANDARD", defaultLayout: "standard", phase11Supported: false, phase14Supported: true, description: "Published job openings and private career application intake." },
  { type: "alumni", defaultSlug: "alumni", defaultTitle: "Alumni", kind: "STANDARD", defaultLayout: "standard", phase11Supported: false, phase14Supported: true, description: "Approved alumni stories and private registration intake." },
  { type: "contact", defaultSlug: "contact", defaultTitle: "Contact", kind: "STANDARD", defaultLayout: "standard", phase11Supported: true, phase14Supported: true, description: "Verified campus address, contact directory, map, and enquiry form." },
  { type: "privacy-policy", defaultSlug: "privacy-policy", defaultTitle: "Privacy Policy", kind: "SYSTEM", defaultLayout: "narrow", phase11Supported: false, phase14Supported: true, description: "Editable school privacy notice and applicant data policy." },
  { type: "custom", defaultSlug: "page", defaultTitle: "Custom Page", kind: "STANDARD", defaultLayout: "standard", phase11Supported: false, phase14Supported: true, description: "Custom configuration-driven page." },
];

export const foundationPageTypes = websitePageTypeRegistry.filter((item) => item.phase11Supported);
export const allPhase14PageTypes = websitePageTypeRegistry.filter((item) => item.phase14Supported);

export function resolvePageTypeFromSlug(slug: string): WebsitePageTypeDefinition | undefined {
  const clean = slug.replace(/^\/+|\/+$/g, "").toLowerCase();
  if (clean === "") return websitePageTypeRegistry[0];
  return websitePageTypeRegistry.find(
    (entry) =>
      entry.defaultSlug === clean ||
      (entry.pathAliases && entry.pathAliases.includes(clean)),
  );
}
