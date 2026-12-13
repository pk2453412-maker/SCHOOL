import type { EditorFieldDefinition, HeaderVariant, WebsiteComponentLifecycleStatus } from "../types";

export interface HeaderVariantDefinition {
  key: HeaderVariant;
  componentKey: `header.${HeaderVariant}`;
  version: number;
  displayName: string;
  description: string;
  tags: readonly string[];
  lifecycleStatus: WebsiteComponentLifecycleStatus;
  isPremium?: boolean;
  supportsSticky: boolean;
  supportsTopInfoBar: boolean;
  supportsCta: boolean;
  editorFields: readonly EditorFieldDefinition[];
}

const sharedHeaderBrandingFields: readonly EditorFieldDefinition[] = [
  { name: "showLogo", label: "Show School Logo", type: "boolean", defaultValue: true, group: "Branding" },
  { name: "showSchoolName", label: "Show School Name", type: "boolean", defaultValue: true, group: "Branding" },
  { name: "logoAssetId", label: "Header Logo", type: "media-reference", group: "Branding" },
  { name: "sticky", label: "Sticky on Scroll", type: "boolean", defaultValue: false, group: "Layout" },
  { name: "showLoginLink", label: "Show Portal Login Link", type: "boolean", defaultValue: true, group: "Actions" },
  { name: "callToAction", label: "Primary Admission CTA", type: "link", group: "Actions" },
];

export const headerRegistry: readonly HeaderVariantDefinition[] = [
  {
    key: "classic",
    componentKey: "header.classic",
    version: 1,
    displayName: "Header 01 — Classic Logo & Navigation",
    description: "School logo, school name, main navigation, portal login link, and admissions CTA.",
    tags: ["classic", "standard", "k-12"],
    lifecycleStatus: "ACTIVE",
    supportsSticky: true,
    supportsTopInfoBar: true,
    supportsCta: true,
    editorFields: [
      ...sharedHeaderBrandingFields,
      { name: "announcement", label: "Top Announcement", type: "text", group: "Content" },
    ],
  },
  {
    key: "modern",
    componentKey: "header.modern",
    version: 1,
    displayName: "Header 02 — Centered Modern",
    description: "Compact logo, centered horizontal navigation, portal login, and primary CTA with sticky option.",
    tags: ["modern", "centered", "sticky"],
    lifecycleStatus: "ACTIVE",
    supportsSticky: true,
    supportsTopInfoBar: true,
    supportsCta: true,
    editorFields: [...sharedHeaderBrandingFields],
  },
  {
    key: "academic",
    componentKey: "header.academic",
    version: 1,
    displayName: "Header 03 — Academic Double-Row",
    description: "Top institutional contact bar, formal identity row, and full-width secondary navigation band.",
    tags: ["academic", "traditional", "board-school"],
    lifecycleStatus: "ACTIVE",
    supportsSticky: true,
    supportsTopInfoBar: true,
    supportsCta: true,
    editorFields: [
      ...sharedHeaderBrandingFields,
      { name: "topBarPhone", label: "Top Bar Phone", type: "text", group: "Top Bar" },
      { name: "topBarEmail", label: "Top Bar Email", type: "text", group: "Top Bar" },
      { name: "topBarHours", label: "Office Hours", type: "text", group: "Top Bar" },
    ],
  },
  {
    key: "minimal",
    componentKey: "header.minimal",
    version: 1,
    displayName: "Header 04 — Minimal Compact",
    description: "Restrained compact navigation bar with compact mark and lightweight portal action.",
    tags: ["minimal", "clean", "modern"],
    lifecycleStatus: "ACTIVE",
    supportsSticky: true,
    supportsTopInfoBar: false,
    supportsCta: false,
    editorFields: [
      { name: "showLogo", label: "Show Logo", type: "boolean", defaultValue: true, group: "Branding" },
      { name: "showLoginLink", label: "Show Portal Login", type: "boolean", defaultValue: true, group: "Actions" },
    ],
  },
  {
    key: "transparent",
    componentKey: "header.transparent",
    version: 1,
    displayName: "Header 05 — Transparent Hero Overlay",
    description: "High-contrast dark scrim overlay header built to sit seamlessly above full-width hero photography.",
    tags: ["overlay", "hero", "premium"],
    lifecycleStatus: "ACTIVE",
    isPremium: true,
    supportsSticky: true,
    supportsTopInfoBar: false,
    supportsCta: true,
    editorFields: [...sharedHeaderBrandingFields],
  },
  {
    key: "admission-focused",
    componentKey: "header.admission-focused",
    version: 1,
    displayName: "Header 06 — Admission-Focused Dual CTA",
    description: "Prominent admission cycle pill badge alongside primary Apply / Inquiries button and campus visit link.",
    tags: ["admissions", "conversion", "enrollment"],
    lifecycleStatus: "ACTIVE",
    supportsSticky: true,
    supportsTopInfoBar: true,
    supportsCta: true,
    editorFields: [
      ...sharedHeaderBrandingFields,
      { name: "admissionBadgeText", label: "Admission Pill Label", type: "text", group: "Admissions" },
      { name: "secondaryCallToAction", label: "Secondary CTA (Campus Tour)", type: "link", group: "Actions" },
    ],
  },
  {
    key: "top-contact",
    componentKey: "header.top-contact",
    version: 1,
    displayName: "Header 07 — Top Contact Information Bar",
    description: "Dedicated campus phone, email, office hours utility bar paired with unified main navigation.",
    tags: ["contact", "utility", "directory"],
    lifecycleStatus: "ACTIVE",
    supportsSticky: true,
    supportsTopInfoBar: true,
    supportsCta: true,
    editorFields: [
      ...sharedHeaderBrandingFields,
      { name: "topBarPhone", label: "Public Phone", type: "text", group: "Contact" },
      { name: "topBarEmail", label: "Public Email", type: "text", group: "Contact" },
      { name: "topBarHours", label: "Visiting Hours", type: "text", group: "Contact" },
    ],
  },
  {
    key: "split-nav",
    componentKey: "header.split-nav",
    version: 1,
    displayName: "Header 08 — Split Navigation Centered Crest",
    description: "Balanced architectural header splitting primary links symmetrically around centered school crest and identity.",
    tags: ["split", "editorial", "heritage"],
    lifecycleStatus: "ACTIVE",
    isPremium: true,
    supportsSticky: true,
    supportsTopInfoBar: false,
    supportsCta: true,
    editorFields: [...sharedHeaderBrandingFields],
  },
  {
    key: "kindergarten",
    componentKey: "header.kindergarten",
    version: 1,
    displayName: "Header 09 — Creative Kindergarten Pill Nav",
    description: "Friendly rounded pill navigation buttons, cheerful accent bar, and accessible mobile drawer for preschools.",
    tags: ["kindergarten", "preschool", "playful"],
    lifecycleStatus: "ACTIVE",
    supportsSticky: true,
    supportsTopInfoBar: true,
    supportsCta: true,
    editorFields: [
      ...sharedHeaderBrandingFields,
      { name: "announcement", label: "Welcome Note", type: "text", group: "Content" },
    ],
  },
  {
    key: "mega-menu",
    componentKey: "header.mega-menu",
    version: 1,
    displayName: "Header 10 — Modern Mega-Menu",
    description: "Multi-column structured dropdown menu panels with institutional highlight callout for large academies.",
    tags: ["mega-menu", "multi-branch", "enterprise"],
    lifecycleStatus: "ACTIVE",
    isPremium: true,
    supportsSticky: true,
    supportsTopInfoBar: true,
    supportsCta: true,
    editorFields: [
      ...sharedHeaderBrandingFields,
      { name: "megaMenuHighlight", label: "Dropdown Featured Note", type: "text", group: "Mega Menu" },
    ],
  },
];

export function getHeaderVariantDefinition(variant: string): HeaderVariantDefinition | undefined {
  return headerRegistry.find((item) => item.key === variant || item.componentKey === variant);
}
