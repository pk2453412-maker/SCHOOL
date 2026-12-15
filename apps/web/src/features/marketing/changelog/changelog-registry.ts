import type { MarketingFeatureStatus } from "@/features/marketing/config/marketing-config";

export type ChangelogCategory =
  | "New features"
  | "Improvements"
  | "Bug fixes"
  | "Performance"
  | "Accessibility"
  | "Security"
  | "Website Builder"
  | "ERP"
  | "Mobile Apps"
  | "Platform Infrastructure";

export type ChangelogReleaseStage =
  | "DEVELOPMENT_COMPLETED"
  | "PREVIEW_RELEASED"
  | "STAGING_AVAILABLE"
  | "PRODUCTION_RELEASED";

export interface ChangelogEntry {
  id: string;
  version: string;
  slug: string;
  title: string;
  summary: string;
  releaseDate: string;
  year: string;
  categories: readonly ChangelogCategory[];
  affectedProducts: readonly { name: string; href: string }[];
  publicationStatus: "DRAFT" | "IN_REVIEW" | "APPROVED" | "PUBLISHED" | "ARCHIVED";
  releaseStage: ChangelogReleaseStage;
  availability: MarketingFeatureStatus;
  screenshotRouteLabel?: string;
  changes: readonly {
    category: ChangelogCategory;
    heading: string;
    detail: string;
  }[];
  relatedDocs: readonly { label: string; href: string }[];
  createdAt: string;
  updatedAt: string;
}

export const CHANGELOG_CATEGORIES: readonly ChangelogCategory[] = [
  "New features",
  "Improvements",
  "Bug fixes",
  "Performance",
  "Accessibility",
  "Security",
  "Website Builder",
  "ERP",
  "Mobile Apps",
  "Platform Infrastructure",
] as const;

export const CHANGELOG_STAGE_LABELS: Record<ChangelogReleaseStage, string> = {
  DEVELOPMENT_COMPLETED: "Development Completed (Monorepo Source)",
  PREVIEW_RELEASED: "Preview Architecture Available",
  STAGING_AVAILABLE: "Staging Available",
  PRODUCTION_RELEASED: "Production Released",
};

/**
 * Grounded purely in observed repository development evidence (`0.1.0` workspace packages,
 * 48 Prisma migrations, public marketing & tool verification milestones).
 * DRAFT entries are strictly excluded from public readers and sitemaps.
 */
export const CHANGELOG_ENTRIES: readonly ChangelogEntry[] = [
  {
    id: "rel-04",
    version: "v0.1.0-studio.2",
    slug: "personalized-school-studio-demo-and-free-tools",
    title: "Personalized School Studio, Isolated Demo Academy & Free School Tools",
    summary:
      "Introduced zero-registration School Studio branding previews, a 7-role isolated demo academy sandbox, 10-chapter guided tour, 5 free school utilities, bilingual EN/HI switch, and SSRF-hardened website checks.",
    releaseDate: "2026-12-15",
    year: "2026",
    categories: ["New features", "Website Builder", "Accessibility", "Security"],
    affectedProducts: [
      { name: "Arclivo School Studio", href: "/studio" },
      { name: "Arclivo Demo Academy", href: "/demo/school" },
      { name: "Free School Tools", href: "/tools" },
      { name: "Guided Tour", href: "/tour" },
    ],
    publicationStatus: "PUBLISHED",
    releaseStage: "DEVELOPMENT_COMPLETED",
    availability: "AVAILABLE",
    changes: [
      {
        category: "New features",
        heading: "School Identity & Responsive Website/Mobile Previews",
        detail:
          "Schools configure temporary PNG/JPEG/WebP crest uploads (raster magic-byte verified), WCAG-audited palettes, 20 templates, and Desktop/Laptop/Tablet/Mobile previews without creating tenant rows.",
      },
      {
        category: "Security",
        heading: "SSRF Defense on Public Website Hygiene Checks",
        detail:
          "Blocks loopback, RFC 1918 private networks, link-local cloud metadata, embedded credentials, non-standard ports, and private redirect chains cleanly on `/api/v1/public/tools/website-audit`.",
      },
      {
        category: "Accessibility",
        heading: "English & Hindi Switching with Noto Sans Devanagari",
        detail:
          "Public navigation, interactive studio workspace, calculator utilities, and global search adapt cleanly to Devanagari typography and WCAG focus discipline.",
      },
    ],
    relatedDocs: [
      { label: "Documentation Archive", href: "/docs" },
      { label: "Trust Center Controls", href: "/security" },
    ],
    createdAt: "2026-12-15T00:00:00Z",
    updatedAt: "2026-12-15T12:00:00Z",
  },
  {
    id: "rel-03",
    version: "v0.1.0-mobile.1",
    slug: "white-label-mobile-branding-and-pwa-preview",
    title: "School-Branded Android APK & Safari iPhone PWA Configuration Engine",
    summary:
      "Built per-school app configuration, PWA manifest generation, package verification, and domain installation workflows across Android and iPhone Safari—maintained in Architecture Preview pending Android build host signing setup.",
    releaseDate: "2026-12-14",
    year: "2026",
    categories: ["Mobile Apps", "Improvements", "Security"],
    affectedProducts: [
      { name: "School Mobile Suite", href: "/products/mobile-apps" },
      { name: "Mobile App Studio", href: "/studio/mobile-app" },
    ],
    publicationStatus: "PUBLISHED",
    releaseStage: "PREVIEW_RELEASED",
    availability: "PREVIEW",
    changes: [
      {
        category: "Mobile Apps",
        heading: "Signed APK Package & Safari PWA Manifest Generation",
        detail:
          "Separated per-school Android domain packaging metadata (`com.arclivolabs.school.<code_slug>`) from iPhone Safari Web App manifests while disallowing misleading store claims or fake IPA packages.",
      },
      {
        category: "Bug fixes",
        heading: "Strict Preview Integrity Checks",
        detail:
          "Enforced explicit Architecture Preview labeling whenever native Android signing build servers or physical iOS device tests are not commissioned.",
      },
    ],
    relatedDocs: [
      { label: "Mobile Experience Docs", href: "/docs/mobile-experiences/android-apk-overview" },
      { label: "Help: Android & iPhone Installs", href: "/help" },
    ],
    createdAt: "2026-12-14T00:00:00Z",
    updatedAt: "2026-12-14T18:00:00Z",
  },
  {
    id: "rel-02",
    version: "v0.1.0-website.1",
    slug: "website-builder-20-templates-and-draft-governance",
    title: "Website Studio with 20 Verified School Templates & Approval Workflows",
    summary:
      "Delivered the architectural school website renderer across 20 institutionally calibrated templates with draft-vs-release isolation and principal review gates.",
    releaseDate: "2026-12-12",
    year: "2026",
    categories: ["Website Builder", "Performance", "New features"],
    affectedProducts: [
      { name: "Website Builder", href: "/products/website-builder" },
      { name: "Template Gallery", href: "/templates" },
    ],
    publicationStatus: "PUBLISHED",
    releaseStage: "DEVELOPMENT_COMPLETED",
    availability: "AVAILABLE",
    changes: [
      {
        category: "Website Builder",
        heading: "20 Curated Institutional Website Designs",
        detail:
          "Implemented multi-page website definitions across Primary, Secondary, Montessori, STEM, Residential Boarding, International, and Multi-Branch Trust profiles.",
      },
      {
        category: "Security",
        heading: "Draft Isolation via Release Snapshots",
        detail:
          "Public host resolution reads approved release snapshots only so unpublished website edits remain concealed until authorized sign-off.",
      },
    ],
    relatedDocs: [
      { label: "Website Builder Reference", href: "/docs/website-builder/templates" },
    ],
    createdAt: "2026-12-12T00:00:00Z",
    updatedAt: "2026-12-12T18:00:00Z",
  },
  {
    id: "rel-01",
    version: "v0.1.0-erp.1",
    slug: "centralized-school-erp-core-and-48-rls-migrations",
    title: "Connected Campus Core ERP Foundation & 48 PostgreSQL RLS Migrations",
    summary:
      "Established multi-branch institutional tenancy, admissions conversion, period attendance states, minor-unit double-entry tuition ledgers, examinations moderation, and background worker queues.",
    releaseDate: "2026-12-10",
    year: "2026",
    categories: ["ERP", "Platform Infrastructure", "Security"],
    affectedProducts: [
      { name: "School ERP", href: "/products/school-erp" },
      { name: "Fees & Accounting", href: "/products/finance" },
      { name: "Attendance", href: "/products/attendance" },
    ],
    publicationStatus: "PUBLISHED",
    releaseStage: "DEVELOPMENT_COMPLETED",
    availability: "AVAILABLE",
    changes: [
      {
        category: "Platform Infrastructure",
        heading: "PostgreSQL 17 Schema & Non-Superuser RLS Execution",
        detail:
          "Applied 48 schema migrations across institutional modules enforcing composite school keys and restricted runtime transaction roles.",
      },
      {
        category: "ERP",
        heading: "Paise-Exact Finance Ledgers & Explicit Unmarked Attendance",
        detail:
          "Eliminated floating-point rounding inside fee invoices/journals and separated unrecorded morning registers from Present/Absent/Late states.",
      },
    ],
    relatedDocs: [
      { label: "School Workspace Getting Started", href: "/docs/getting-started/school-workspace" },
    ],
    createdAt: "2026-12-10T00:00:00Z",
    updatedAt: "2026-12-10T18:00:00Z",
  },
  {
    id: "rel-draft-internal",
    version: "v0.2.0-draft",
    slug: "internal-unapproved-draft-release-note",
    title: "Internal Draft Release Note (Must Remain Hidden Until Published)",
    summary: "Pending engineering review; must never leak onto `/changelog` or search.",
    releaseDate: "2026-12-20",
    year: "2026",
    categories: ["Platform Infrastructure"],
    affectedProducts: [],
    publicationStatus: "DRAFT",
    releaseStage: "DEVELOPMENT_COMPLETED",
    availability: "PLANNED",
    changes: [],
    relatedDocs: [],
    createdAt: "2026-12-15T00:00:00Z",
    updatedAt: "2026-12-15T00:00:00Z",
  },
] as const;

export function listPublishedChangelogEntries(filter?: {
  q?: string;
  category?: string;
  year?: string;
  productHref?: string;
}): ChangelogEntry[] {
  const query = filter?.q?.trim().toLowerCase() ?? "";
  const category = filter?.category?.trim() ?? "ALL";
  const year = filter?.year?.trim() ?? "ALL";
  const productHref = filter?.productHref?.trim() ?? "ALL";

  return CHANGELOG_ENTRIES.filter((entry) => {
    if (entry.publicationStatus !== "PUBLISHED") return false;
    if (category !== "ALL" && !entry.categories.includes(category as ChangelogCategory)) {
      return false;
    }
    if (year !== "ALL" && entry.year !== year) return false;
    if (
      productHref !== "ALL" &&
      !entry.affectedProducts.some((p) => p.href === productHref)
    ) {
      return false;
    }
    if (query) {
      const text = `${entry.version} ${entry.title} ${entry.summary} ${entry.changes.map((c) => `${c.heading} ${c.detail}`).join(" ")}`.toLowerCase();
      if (!text.includes(query)) return false;
    }
    return true;
  });
}

export function getPublishedChangelogBySlug(slug: string): {
  entry: ChangelogEntry;
  previous: ChangelogEntry | null;
  next: ChangelogEntry | null;
} | null {
  const published = listPublishedChangelogEntries();
  const idx = published.findIndex((item) => item.slug === slug);
  if (idx === -1) return null;
  return {
    entry: published[idx]!,
    previous: idx < published.length - 1 ? published[idx + 1]! : null,
    next: idx > 0 ? published[idx - 1]! : null,
  };
}
