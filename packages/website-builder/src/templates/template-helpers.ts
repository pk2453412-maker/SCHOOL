import { buildComponentThumbnailDataUri } from "../thumbnails/thumbnail-catalog";
import type { WebsiteThemeInput } from "../schemas/theme.schema";
import type {
  FooterVariant,
  HeaderVariant,
  WebsiteFooterConfig,
  WebsiteHeaderConfig,
  WebsiteNavigationItem,
  WebsiteSectionConfig,
  WebsiteTemplateVariation,
} from "../types";
import type { WebsiteTemplatePageBlueprint } from "./template-definitions";

/** Deterministic UUIDv4-shaped ID from a seed string for immutable template fixtures (isomorphic). */
export function deterministicTemplateUuid(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  const hex = `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}${(
    (h1 ^ h2) >>>
    0
  )
    .toString(16)
    .padStart(8, "0")}${((h1 + h2) >>> 0).toString(16).padStart(8, "0")}`;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function makeTemplateSection(
  templateKey: string,
  pageSlug: string,
  index: number,
  component: string,
  props: Record<string, unknown>,
  style?: WebsiteSectionConfig["style"],
): WebsiteSectionConfig {
  return {
    id: deterministicTemplateUuid(`${templateKey}:${pageSlug}:${index}:${component}`),
    componentId: component,
    component,
    version: 1,
    enabled: true,
    order: index,
    config: props as Record<string, unknown>,
    props: props as Record<string, unknown>,
    ...(style ? { style } : {}),
  };
}

export function makeThemePreset(input: {
  primary: string;
  secondary?: string;
  accent: string;
  background?: string;
  surface?: string;
  heading?: string;
  text?: string;
  muted?: string;
  border?: string;
  headerBg?: string;
  headerText?: string;
  footerBg?: string;
  footerText?: string;
  headingFont?: WebsiteThemeInput["fonts"] extends infer F ? (F extends { headingFont?: infer H } ? H : never) : never;
  bodyFont?: WebsiteThemeInput["fonts"] extends infer F ? (F extends { bodyFont?: infer B } ? B : never) : never;
  borderRadius?: "none" | "small" | "medium" | "large";
  buttonStyle?: "solid" | "outline" | "soft";
  cardStyle?: "plain" | "bordered" | "elevated";
  shadow?: "none" | "subtle" | "medium";
  animation?: "none" | "fade" | "fade-up" | "scale";
}): WebsiteThemeInput {
  const bg = input.background ?? "#FFFFFF";
  const sf = input.surface ?? "#F8FAFC";
  return {
    schemaVersion: 1,
    colors: {
      primary: input.primary,
      secondary: input.secondary ?? "#FFFFFF",
      accent: input.accent,
      background: bg,
      surface: sf,
      heading: input.heading ?? "#0F172A",
      text: input.text ?? "#334155",
      muted: input.muted ?? "#64748B",
      border: input.border ?? "#CBD5E1",
      headerBg: input.headerBg ?? bg,
      headerText: input.headerText ?? (input.heading ?? "#0F172A"),
      footerBg: input.footerBg ?? "#0F172A",
      footerText: input.footerText ?? "#F8FAFC",
    },
    fonts: {
      headingFont: input.headingFont ?? "geist",
      bodyFont: input.bodyFont ?? "inter",
      scale: "standard",
      headingWeight: "bold",
    },
    layout: {
      maxWidth: "wide",
      sectionSpacing: "comfortable",
      containerPadding: "standard",
      borderRadius: input.borderRadius ?? "medium",
    },
    appearance: {
      buttonStyle: input.buttonStyle ?? "solid",
      cardStyle: input.cardStyle ?? "bordered",
      shadow: input.shadow ?? "subtle",
      backgroundPreset: "band",
      animation: input.animation ?? "fade-up",
    },
  };
}

export function applyVariationToTheme(
  baseTheme: WebsiteThemeInput,
  variation: WebsiteTemplateVariation,
): WebsiteThemeInput {
  return {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: variation.primary,
      secondary: variation.secondary,
      accent: variation.accent,
      ...(variation.background ? { background: variation.background } : {}),
      ...(variation.surface ? { surface: variation.surface } : {}),
      ...(variation.heading ? { heading: variation.heading } : {}),
      ...(variation.text ? { text: variation.text } : {}),
      ...(variation.headerBg ? { headerBg: variation.headerBg } : {}),
      ...(variation.headerText ? { headerText: variation.headerText } : {}),
      ...(variation.footerBg ? { footerBg: variation.footerBg } : {}),
      ...(variation.footerText ? { footerText: variation.footerText } : {}),
    },
    fonts: {
      ...baseTheme.fonts,
      ...(variation.headingFont ? { headingFont: variation.headingFont } : {}),
      ...(variation.bodyFont ? { bodyFont: variation.bodyFont } : {}),
    },
  };
}

export function makeHeaderConfig(
  variant: HeaderVariant,
  overrides: Partial<WebsiteHeaderConfig> = {},
): WebsiteHeaderConfig {
  return {
    variant,
    sticky: true,
    showLogo: true,
    showSchoolName: true,
    showLoginLink: true,
    loginLabel: "Portal Login",
    callToAction: { label: "Admissions", href: "/admissions" },
    ...overrides,
  };
}

export function makeFooterConfig(
  variant: FooterVariant,
  description: string,
  overrides: Partial<WebsiteFooterConfig> = {},
): WebsiteFooterConfig {
  return {
    variant,
    description,
    showAddress: true,
    showContactDetails: true,
    showPlatformBranding: true,
    ...overrides,
  };
}

export const sharedDefaultNavigation: WebsiteNavigationItem[] = [
  { label: "Home", href: "/", kind: "internal", order: 0 },
  {
    label: "About",
    href: "/about",
    kind: "internal",
    order: 1,
    children: [
      { label: "About School", href: "/about", kind: "internal", order: 0 },
      { label: "Facilities", href: "/facilities", kind: "internal", order: 1 },
    ],
  },
  { label: "Academics", href: "/academics", kind: "internal", order: 2 },
  { label: "Admissions", href: "/admissions", kind: "internal", order: 3 },
  { label: "Gallery", href: "/gallery", kind: "internal", order: 4 },
  { label: "Contact", href: "/contact", kind: "internal", order: 5 },
];

export function buildExpandedTemplateSubpages(
  templateKey: string,
  options: {
    aboutSectionKey?: string;
    aboutHeading: string;
    aboutBody: string;
    academicsLead: string;
    academicsExtraKey?: string;
    admissionsLead: string;
    admissionsExtraKey?: string;
    facilitiesLead: string;
    facilitiesExtraKey?: string;
    gallerySectionKey?: string;
    contactExtraKey?: string;
  },
): WebsiteTemplatePageBlueprint[] {
  const s = (slug: string, idx: number, component: string, props: Record<string, unknown>, style?: WebsiteSectionConfig["style"]) =>
    makeTemplateSection(templateKey, slug, idx, component, props, style);

  return [
    {
      slug: "about",
      title: "About",
      kind: "STANDARD",
      pageType: "about",
      layout: "editorial",
      seoTitleSuffix: "About Us",
      seoDescription: "School heritage, values, leadership, and educational focus.",
      sections: [
        s("about", 0, options.aboutSectionKey ?? "about.editorial-intro", {
          eyebrow: "Institutional Identity",
          heading: options.aboutHeading,
          quote: "Grounded in daily attentiveness, intellectual honesty, and supportive family partnerships.",
          body: options.aboutBody,
        }),
        s(
          "about",
          1,
          "about.values-grid",
          {
            heading: "Guiding Community Values",
            columns: 4,
            items: [
              { title: "Integrity", icon: "shield", description: "Honesty and respectful accountability." },
              { title: "Curiosity", icon: "sparkles", description: "Active questioning across disciplines." },
              { title: "Respect", icon: "heart", description: "Warmth across grades and classrooms." },
              { title: "Diligence", icon: "award", description: "Consistent personal and academic effort." },
            ],
          },
          { background: "surface" },
        ),
        s("about", 2, "about.history-timeline", {
          eyebrow: "Timeline",
          heading: "School Milestones",
          orientation: "vertical",
          steps: [
            { label: "Stage 01", title: "Foundational Charter", description: "Established with a focus on clear foundational pedagogy." },
            { label: "Stage 02", title: "Campus Labs & Library", description: "Dedicated science studios and reading collections commissioned." },
          ],
        }),
      ],
    },
    {
      slug: "academics",
      title: "Academics",
      kind: "STANDARD",
      pageType: "academics",
      layout: "grid",
      seoTitleSuffix: "Academics",
      seoDescription: "Curriculum pathways, classroom methodology, and faculty support.",
      sections: [
        s("academics", 0, "academics.curriculum-overview", {
          heading: "Academic Approach",
          description: options.academicsLead,
          columns: 2,
          items: [
            { title: "Structured Mastery", icon: "book", description: "Clear sequence from literacy & numeracy to analytical inquiry." },
            { title: "Mentored Progress", icon: "check", description: "Consistent formative feedback and parent dialogue." },
          ],
        }),
        s(
          "academics",
          1,
          options.academicsExtraKey ?? "academics.grade-levels",
          options.academicsExtraKey === "academics.journey-timeline" ||
            options.academicsExtraKey === "academics.learning-methodology"
            ? {
                eyebrow: "Academic Progression",
                heading: "Structured Learning Continuum",
                orientation:
                  options.academicsExtraKey === "academics.journey-timeline" ? "vertical" : "grid",
                steps: [
                  { label: "Stage 01", title: "Foundational Years", description: "Language, numeracy fluency, sensory craft, and social habits." },
                  { label: "Stage 02", title: "Primary & Middle", description: "Natural sciences, mathematics, literature, and civics." },
                  { label: "Stage 03", title: "Senior Wings", description: "Analytical laboratories, essays, and structured advising." },
                ],
              }
            : options.academicsExtraKey === "academics.early-childhood" ||
                options.academicsExtraKey === "academics.primary-education" ||
                options.academicsExtraKey === "academics.secondary-education"
              ? {
                  eyebrow: "Academic Wing",
                  heading: "Guided Learning Focus",
                  description: "Balanced progression supporting curiosity, clear reasoning, and regular mentorship.",
                  features: [
                    "Age-appropriate reading and quantitative inquiry",
                    "Hands-on project work and regular family dialogue",
                  ],
                }
              : {
                  heading: "Academic Divisions",
                  description: "Balanced progression across every stage of school growth.",
                  columns: 3,
                  items: [
                    { title: "Foundational Years", badge: "Early Learning", description: "Language, numeracy fluency, sensory craft, and social habits." },
                    { title: "Primary & Middle", badge: "Core Inquiry", description: "Natural sciences, mathematics, literature, and civics." },
                    { title: "Senior Wings", badge: "Board Readiness", description: "Analytical laboratories, essays, and structured advising." },
                  ],
                },
          { background: "surface" },
        ),
      ],
    },
    {
      slug: "admissions",
      title: "Admissions",
      kind: "STANDARD",
      pageType: "admissions",
      layout: "sidebar",
      seoTitleSuffix: "Admissions",
      seoDescription: "Admissions procedures, eligibility guidance, and required records.",
      sections: [
        s("admissions", 0, "admissions.process-timeline", {
          eyebrow: "Admissions Guide",
          heading: "Step-by-Step Admissions Pathway",
          orientation: "grid",
          steps: [
            { label: "Step 01", title: "Eligibility Review", description: options.admissionsLead },
            { label: "Step 02", title: "Campus Visit", description: "Guided tour scheduled through our reception desk." },
            { label: "Step 03", title: "Document Verification", description: "Official academic and identity records reviewed in person." },
          ],
        }),
        s(
          "admissions",
          1,
          options.admissionsExtraKey ?? "admissions.documents-checklist",
          options.admissionsExtraKey === "admissions.eligibility" ||
            options.admissionsExtraKey === "admissions.fee-information"
            ? {
                heading:
                  options.admissionsExtraKey === "admissions.fee-information"
                    ? "Fee & Tuition Schedule Overview"
                    : "Admissions Eligibility Bands",
                description: "Published grade readiness and fee guidance for prospective families.",
                columns: 3,
                items: [
                  { title: "Pre-Primary & Primary", badge: "Foundational", description: "Verified age readiness and term tuition circulars." },
                  { title: "Middle School", badge: "Grades V – VIII", description: "Previous school progress transcripts." },
                  { title: "Senior Secondary", badge: "Grades IX – XII", description: "Stream readiness according to school policy." },
                ],
              }
            : options.admissionsExtraKey === "admissions.deadline-panel"
              ? {
                  heading: "Term Admissions Schedule",
                  description: "Check verified walk-in timings and document verification dates.",
                  windowLabel: "Admissions Inquiry Desk Open",
                  closedMessage: "Window Closed",
                  primaryLabel: "Contact Office",
                  primaryHref: "/contact",
                  milestones: [
                    { label: "Campus Tours", dateText: "Weekdays · 9 AM – 1 PM" },
                    { label: "Record Verification", dateText: "Scheduled Appointments" },
                  ],
                }
              : {
                  heading: "Required Records & Readiness",
                  description: "Prepare verified identification and prior academic records prior to registration.",
                  items: [
                    { title: "Birth Certificate Copy", required: true },
                    { title: "Prior Grade Report / Transfer Record", required: true },
                    { title: "Guardian Identification Copy", required: true },
                  ],
                },
          { background: "surface" },
        ),
        s("admissions", 2, "admissions.faq", {
          heading: "Common Admissions Questions",
          items: [
            { question: "How do families book a guided visit?", answer: "Contact our main reception office during regular hours to confirm an appointment." },
            { question: "Does the website collect student records directly here?", answer: "No. Personal documents are verified securely by authorized staff after initial inquiry." },
          ],
        }),
      ],
    },
    {
      slug: "facilities",
      title: "Facilities",
      kind: "STANDARD",
      pageType: "facilities",
      layout: "grid",
      seoTitleSuffix: "Facilities",
      seoDescription: "Campus facilities, classrooms, safety desks, and student infrastructure.",
      sections: [
        s("facilities", 0, "facilities.infrastructure-bento", {
          heading: "Campus Infrastructure",
          description: options.facilitiesLead,
          columns: 3,
          items: [
            { title: "Science & Digital Labs", icon: "microscope", description: "Equipped apparatus and student workstations." },
            { title: "Reading Library", icon: "library", description: "Quiet study zones and graded reading selections." },
            { title: "Safe Play & Movement", icon: "trophy", description: "Supervised grounds and wellness support." },
          ],
        }),
        s(
          "facilities",
          1,
          options.facilitiesExtraKey ?? "facilities.safety",
          {
            eyebrow: "Student Safety & Care",
            heading: "Campus Supervision & Wellness Standards",
            description: "Monitored reception gates, first-aid readiness, and clear arrival policies.",
            features: ["Visitor pass verification at gate desk", "First-aid trained supervision team"],
          },
          { background: "surface" },
        ),
      ],
    },
    {
      slug: "gallery",
      title: "Gallery",
      kind: "STANDARD",
      pageType: "gallery",
      layout: "standard",
      seoTitleSuffix: "Gallery",
      seoDescription: "Published campus photographs and approved activity highlights.",
      sections: [
        s("gallery", 0, options.gallerySectionKey ?? "gallery.accessible-lightbox", {
          heading: "Approved Campus Moments",
          description: "Selected published photographs highlighting classrooms, exhibitions, and student learning spaces.",
          columns: 3,
          items: [
            { title: "Morning Academic Courtyard", category: "Campus" },
            { title: "Science Discovery Workshop", category: "Academics" },
            { title: "Reading & Research Library", category: "Spaces" },
          ],
        }),
      ],
    },
    {
      slug: "contact",
      title: "Contact",
      kind: "STANDARD",
      pageType: "contact",
      layout: "standard",
      seoTitleSuffix: "Contact",
      seoDescription: "Official school address, phone helpline, email, and visiting hours.",
      sections: [
        s("contact", 0, "contact.cards-grid", {
          heading: "School Contact Information",
          description: "Connect with our main reception desk during scheduled school hours.",
        }),
        s(
          "contact",
          1,
          options.contactExtraKey ?? "contact.campus-visit",
          options.contactExtraKey === "contact.branch-directory"
            ? {
                heading: "Branch Campus Directory",
                description: "Verified reception hours across neighborhood school campuses.",
                branches: [
                  { name: "Central Flagship Campus", campusCode: "CENTRAL", hours: "Mon – Fri · 8:30 AM – 4:00 PM" },
                  { name: "North Wing Campus", campusCode: "NORTH", hours: "Mon – Fri · 8:30 AM – 3:30 PM" },
                ],
              }
            : options.contactExtraKey === "contact.minimal-cta"
              ? {
                  heading: "Questions for Our Administration Office?",
                  body: "Reach out during working hours for guided walkthroughs or published documentation.",
                  label: "Admissions Desk",
                  href: "/admissions",
                }
              : {
                  heading: "Visitor & Office Guidance",
                  description: "Scheduled parent appointments and general inquiries are assisted at the main office.",
                  mapNote: "Please bring valid identification for campus gate verification.",
                },
          { background: "surface" },
        ),
      ],
    },
  ];
}

export function buildTemplateThumbnailDataUri(key: string, primary: string, _accent?: string): string {
  void _accent;
  return buildComponentThumbnailDataUri({
    componentKey: key,
    category: "template",
    accentHex: primary,
  });
}
