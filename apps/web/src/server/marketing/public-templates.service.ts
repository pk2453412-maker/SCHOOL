import {
  applyVariationToTheme,
  buildTemplatePagesForWebsite,
  normalizeWebsiteTheme,
  releaseSnapshotSchema,
  websiteTemplateRegistry,
  type ReleaseSnapshot,
  type WebsiteTemplateCategory,
  type WebsiteTemplateDefinition,
} from "@arclivo/website-builder";
import { templatePhotos } from "@/features/marketing/content/template-photos";

const previewImageId = "00000000-0000-4000-8000-000000000301";

export type TemplateAudienceCategory =
  | "all"
  | "primary-schools"
  | "secondary-schools"
  | "senior-secondary"
  | "international-schools"
  | "traditional-institutions"
  | "modern-academies"
  | "kindergarten-preschool"
  | "multi-campus";

export interface PublicTemplateSummary {
  slug: string;
  version: number;
  name: string;
  description: string;
  category: WebsiteTemplateCategory;
  audienceCategories: readonly TemplateAudienceCategory[];
  designStyle: string;
  isPremium: boolean;
  entitlementTier: "standard" | "premium";
  available: boolean;
  previewSummary: string;
  palette: {
    primary: string;
    accent: string;
    background: string;
    surface: string;
  };
  supportedPages: readonly {
    slug: string;
    title: string;
    pageType: string;
    seoDescription: string;
  }[];
  supportedSectionCount: number;
  thumbnailDataUri?: string;
}

function mapAudienceCategories(
  tpl: WebsiteTemplateDefinition,
): readonly TemplateAudienceCategory[] {
  const list: TemplateAudienceCategory[] = [];
  if (tpl.category === "kindergarten") {
    list.push("kindergarten-preschool", "primary-schools");
  }
  if (tpl.category === "academic") {
    list.push("traditional-institutions", "secondary-schools", "senior-secondary");
  }
  if (tpl.category === "premium") {
    list.push("international-schools", "senior-secondary", "secondary-schools");
  }
  if (tpl.category === "modern") {
    list.push("modern-academies", "secondary-schools", "primary-schools");
  }
  if (tpl.key === "multi-branch-group") {
    list.push("multi-campus");
  }
  if (tpl.key === "science-technology" || tpl.key === "future-learning") {
    list.push("modern-academies", "senior-secondary");
  }
  if (tpl.key === "residential-boarding" || tpl.key === "sports-academy") {
    list.push("secondary-schools", "senior-secondary");
  }
  if (tpl.key === "rural-community") {
    list.push("primary-schools", "secondary-schools");
  }
  return list.length > 0 ? Array.from(new Set(list)) : ["modern-academies"];
}

function inferDesignStyle(tpl: WebsiteTemplateDefinition): string {
  switch (tpl.category) {
    case "premium":
      return "Editorial Executive";
    case "academic":
      return "Classical Heritage";
    case "kindergarten":
      return "Warm Approachable";
    case "modern":
      return "Clean Contemporary";
    case "specialized":
      return "Structured Programmatic";
  }
}

export function listPublicWebsiteTemplates(input?: {
  q?: string;
  category?: string;
  style?: string;
  sort?: string;
}): PublicTemplateSummary[] {
  const query = input?.q?.trim().toLowerCase() ?? "";
  const category = input?.category?.trim().toLowerCase() ?? "all";
  const style = input?.style?.trim().toLowerCase() ?? "all";
  const sort = input?.sort?.trim().toLowerCase() ?? "curated";

  const items: PublicTemplateSummary[] = websiteTemplateRegistry
    .filter((tpl) => tpl.available)
    .map((tpl) => ({
      slug: tpl.key,
      version: tpl.version,
      name: tpl.name,
      description: tpl.description,
      category: tpl.category,
      audienceCategories: mapAudienceCategories(tpl),
      designStyle: inferDesignStyle(tpl),
      isPremium: Boolean(tpl.isPremium),
      entitlementTier: tpl.entitlementTier ?? (tpl.isPremium ? "premium" : "standard"),
      available: tpl.available,
      previewSummary: tpl.previewSummary,
      palette: {
        primary: tpl.theme.colors.primary ?? "#3156D8",
        accent: tpl.theme.colors.accent ?? "#0F766E",
        background: tpl.theme.colors.background ?? "#F5F3EE",
        surface: tpl.theme.colors.surface ?? "#FFFFFF",
      },
      supportedPages: tpl.pages.map((p) => ({
        slug: p.slug || "home",
        title: p.title,
        pageType: p.pageType,
        seoDescription: p.seoDescription,
      })),
      supportedSectionCount: tpl.pages.reduce((sum, p) => sum + p.sections.length, 0),
      thumbnailDataUri: tpl.thumbnailDataUri,
    }))
    .filter((item) => {
      const matchesQ =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.previewSummary.toLowerCase().includes(query) ||
        item.slug.toLowerCase().includes(query);

      const matchesCategory =
        category === "all" ||
        item.category.toLowerCase() === category ||
        item.audienceCategories.includes(category as TemplateAudienceCategory);

      const matchesStyle =
        style === "all" || item.designStyle.toLowerCase() === style;

      return matchesQ && matchesCategory && matchesStyle;
    });

  if (sort === "name-asc") {
    items.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sort === "pages-desc") {
    items.sort((a, b) => b.supportedPages.length - a.supportedPages.length);
  }

  return items;
}

export function getPublicWebsiteTemplateBySlug(
  slug: string,
): WebsiteTemplateDefinition | null {
  const found = websiteTemplateRegistry.find((tpl) => tpl.key === slug && tpl.available);
  return found ?? null;
}

export interface PublicTemplateVariationOption {
  key: string;
  name: string;
  description: string;
  colors: ReleaseSnapshot["theme"]["colors"];
}

export interface PublicTemplateStudioPayload {
  summary: PublicTemplateSummary;
  baseSnapshot: ReleaseSnapshot;
  variations: readonly PublicTemplateVariationOption[];
}

export function getPublicTemplateStudioPayload(
  slug: string,
): PublicTemplateStudioPayload | null {
  const tpl = getPublicWebsiteTemplateBySlug(slug);
  if (!tpl) return null;

  const summary = listPublicWebsiteTemplates().find((item) => item.slug === slug);
  if (!summary) return null;

  const normalized = normalizeWebsiteTheme(tpl.theme);
  const previewSchoolName = "Northbridge Heritage Academy";
  const pages = buildTemplatePagesForWebsite(tpl.key, previewSchoolName);
  const photo = templatePhotos[tpl.key];

  const baseSnapshot = releaseSnapshotSchema.parse({
    schemaVersion: 1,
    website: {
      id: "00000000-0000-4000-8000-000000000001",
      name: `${tpl.name} Preview`,
      defaultLocale: "en",
      templateKey: tpl.key,
      templateVersion: tpl.version,
    },
    theme: {
      schemaVersion: 1,
      colors: normalized.colors,
      fonts: normalized.typography,
      layout: normalized.layout,
      appearance: normalized.appearance,
    },
    header: { variant: tpl.headerVariant, config: tpl.headerConfig },
    footer: { variant: tpl.footerVariant, config: tpl.footerConfig },
    navigation: tpl.navigation,
    school: {
      schoolName: previewSchoolName,
      tagline: tpl.previewSummary,
      email: "admissions@northbridge-preview.example.org",
      phone: "+1-555-0100",
      address: "100 Campus Way, Institutional District",
      officeHours: "Mon - Fri, 8:30 AM - 4:00 PM",
      portalLoginHref: "/login",
    },
    pages: pages.map((page, index) => {
      const hero = photo && page.kind === "HOME"
        ? page.sections.find((section) => (section.componentId ?? section.component)?.startsWith("hero."))
        : undefined;
      const sections = photo && hero
        ? page.sections.map((section) => {
            if (section !== hero) return section;
            const imageProps = (hero.componentId ?? hero.component) === "hero.bento-grid"
              ? { mainImageAssetId: previewImageId }
              : { imageAssetId: previewImageId, imageAlt: photo.alt };
            const props = { ...hero.config, ...hero.props, ...imageProps };
            return { ...hero, config: props, props };
          })
        : page.sections;

      return {
        id: `00000000-0000-4000-8000-0000000002${String(index).padStart(2, "0")}`,
        slug: page.slug,
        title: page.title,
        kind: page.kind,
        pageType: page.pageType,
        layout: page.layout,
        content: { version: 1, sections },
        seoTitle: `${tpl.name} - ${page.title}`,
        seoDescription: page.seoDescription ?? tpl.description,
      };
    }),
    media: photo
      ? {
          [previewImageId]: {
            assetId: previewImageId,
            url: photo.src,
            alt: photo.alt,
            width: photo.width,
            height: photo.height,
            mimeType: "image/webp",
          },
        }
      : {},
  });

  const variations: PublicTemplateVariationOption[] = (tpl.variations ?? []).map((variation) => {
    const variedTheme = normalizeWebsiteTheme(applyVariationToTheme(tpl.theme, variation));
    return {
      key: variation.key,
      name: variation.name,
      description: variation.description,
      colors: variedTheme.colors,
    };
  });

  return {
    summary,
    baseSnapshot,
    variations,
  };
}
