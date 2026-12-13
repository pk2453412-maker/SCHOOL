import type { EditorFieldDefinition, FooterVariant, WebsiteComponentLifecycleStatus } from "../types";

export interface FooterVariantDefinition {
  key: FooterVariant;
  componentKey: `footer.${FooterVariant}`;
  version: number;
  displayName: string;
  description: string;
  tags: readonly string[];
  lifecycleStatus: WebsiteComponentLifecycleStatus;
  isPremium?: boolean;
  editorFields: readonly EditorFieldDefinition[];
}

const sharedFooterLegalFields: readonly EditorFieldDefinition[] = [
  { name: "description", label: "School Summary", type: "long-text", group: "Identity" },
  { name: "showAddress", label: "Show Campus Address", type: "boolean", defaultValue: true, group: "Contact" },
  { name: "showContactDetails", label: "Show Phone & Email", type: "boolean", defaultValue: true, group: "Contact" },
  { name: "showOfficeHours", label: "Show Office Hours", type: "boolean", defaultValue: true, group: "Contact" },
  { name: "copyrightText", label: "Copyright Notice", type: "text", group: "Legal" },
  { name: "showPlatformBranding", label: "Show Arclivo Attribution", type: "boolean", defaultValue: true, group: "Legal" },
];

export const footerRegistry: readonly FooterVariantDefinition[] = [
  {
    key: "classic",
    componentKey: "footer.classic",
    version: 1,
    displayName: "Footer 01 — Classic Four-Column",
    description: "School identity, two structured link columns, contact details, legal links, and copyright.",
    tags: ["classic", "multi-column", "standard"],
    lifecycleStatus: "ACTIVE",
    editorFields: [...sharedFooterLegalFields],
  },
  {
    key: "modern",
    componentKey: "footer.modern",
    version: 1,
    displayName: "Footer 02 — Modern Minimal",
    description: "Single horizontal brand + inline navigation footer with restrained legal bar.",
    tags: ["minimal", "compact", "modern"],
    lifecycleStatus: "ACTIVE",
    editorFields: [
      { name: "description", label: "Short Description", type: "text", group: "Identity" },
      { name: "copyrightText", label: "Copyright Notice", type: "text", group: "Legal" },
      { name: "showPlatformBranding", label: "Show Arclivo Attribution", type: "boolean", defaultValue: true, group: "Legal" },
    ],
  },
  {
    key: "academic",
    componentKey: "footer.academic",
    version: 1,
    displayName: "Footer 03 — Academic Information & Disclosures",
    description: "Structured columns highlighting academics, mandatory disclosures, admissions, and campus contact.",
    tags: ["academic", "disclosures", "cbse"],
    lifecycleStatus: "ACTIVE",
    editorFields: [
      ...sharedFooterLegalFields,
      { name: "mandatoryDisclosureHref", label: "Mandatory Disclosure Link", type: "link", group: "Compliance" },
      { name: "privacyPolicyHref", label: "Privacy Policy Link", type: "link", group: "Compliance" },
    ],
  },
  {
    key: "contact",
    componentKey: "footer.contact",
    version: 1,
    displayName: "Footer 04 — Contact-Focused Directory",
    description: "Prominent campus address, phone, email, office hours, and quick navigation links.",
    tags: ["contact", "hours", "directions"],
    lifecycleStatus: "ACTIVE",
    editorFields: [
      { name: "address", label: "Campus Address", type: "long-text", group: "Contact" },
      { name: "phone", label: "Phone", type: "text", group: "Contact" },
      { name: "email", label: "Email", type: "text", group: "Contact" },
      { name: "officeHours", label: "Office Hours", type: "text", group: "Contact" },
      { name: "copyrightText", label: "Copyright Notice", type: "text", group: "Legal" },
    ],
  },
  {
    key: "large-premium",
    componentKey: "footer.large-premium",
    version: 1,
    displayName: "Footer 05 — Large Premium Institutional",
    description: "Expanded crest signature band paired with three directory columns and campus hours.",
    tags: ["premium", "international", "institutional"],
    lifecycleStatus: "ACTIVE",
    isPremium: true,
    editorFields: [...sharedFooterLegalFields],
  },
  {
    key: "admission-cta",
    componentKey: "footer.admission-cta",
    version: 1,
    displayName: "Footer 06 — Admission CTA Footer",
    description: "Integrated high-contrast admissions call-to-action card atop balanced school footer columns.",
    tags: ["admissions", "cta", "conversion"],
    lifecycleStatus: "ACTIVE",
    editorFields: [
      ...sharedFooterLegalFields,
      { name: "admissionBannerTitle", label: "CTA Banner Headline", type: "text", group: "Admissions CTA" },
      { name: "admissionBannerHref", label: "CTA Destination", type: "link", group: "Admissions CTA" },
    ],
  },
  {
    key: "social-focused",
    componentKey: "footer.social-focused",
    version: 1,
    displayName: "Footer 07 — Social & Community Channels",
    description: "Highlights verified HTTPS social channels alongside public school navigation and contact details.",
    tags: ["social", "community", "channels"],
    lifecycleStatus: "ACTIVE",
    editorFields: [
      ...sharedFooterLegalFields,
      { name: "socialHeadline", label: "Social Section Title", type: "text", group: "Social" },
    ],
  },
  {
    key: "kindergarten",
    componentKey: "footer.kindergarten",
    version: 1,
    displayName: "Footer 08 — Creative Kindergarten",
    description: "Warm rounded footer layout highlighting early childhood timings, parent contacts, and quick links.",
    tags: ["kindergarten", "preschool", "friendly"],
    lifecycleStatus: "ACTIVE",
    editorFields: [...sharedFooterLegalFields],
  },
  {
    key: "newsletter-ready",
    componentKey: "footer.newsletter-ready",
    version: 1,
    displayName: "Footer 09 — Newsletter-Ready Updates",
    description: "Displays campus bulletin readiness box alongside directory columns without faking unbacked subscriptions.",
    tags: ["newsletter", "bulletins", "updates"],
    lifecycleStatus: "ACTIVE",
    editorFields: [
      ...sharedFooterLegalFields,
      { name: "newsletterHeadline", label: "Bulletin Heading", type: "text", group: "Updates" },
      { name: "newsletterNotice", label: "Public Notice / Readiness Text", type: "long-text", group: "Updates" },
    ],
  },
  {
    key: "split-layout",
    componentKey: "footer.split-layout",
    version: 1,
    displayName: "Footer 10 — Modern Asymmetric Split",
    description: "Large editorial brand manifesto on the left paired with structured navigation and contact block.",
    tags: ["modern", "split", "editorial"],
    lifecycleStatus: "ACTIVE",
    isPremium: true,
    editorFields: [...sharedFooterLegalFields],
  },
];

export function getFooterVariantDefinition(variant: string): FooterVariantDefinition | undefined {
  return footerRegistry.find((item) => item.key === variant || item.componentKey === variant);
}
