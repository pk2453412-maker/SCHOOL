import {
  buildTemplatePagesForWebsite,
  normalizeWebsiteTheme,
  pickAccessibleForeground,
  releaseSnapshotSchema,
  websiteTemplateRegistry,
  type ReleaseSnapshot,
} from "@arclivo/website-builder";
import { templatePhotos } from "@/features/marketing/content/template-photos";
import {
  STUDIO_TYPOGRAPHY_PRESETS,
  type SchoolStudioConfig,
} from "../schemas/studio-config";

const HERO_IMAGE_ASSET_ID = "00000000-0000-4000-8000-000000000401";
const LOGO_ASSET_ID = "00000000-0000-4000-8000-000000000402";

export interface StudioTemplateMeta {
  key: string;
  name: string;
  category: string;
  description: string;
  previewSummary: string;
  isPremium: boolean;
}

export function listStudioAvailableTemplates(): readonly StudioTemplateMeta[] {
  return websiteTemplateRegistry
    .filter((tpl) => tpl.available)
    .map((tpl) => ({
      key: tpl.key,
      name: tpl.name,
      category: tpl.category,
      description: tpl.description,
      previewSummary: tpl.previewSummary,
      isPremium: Boolean(tpl.isPremium),
    }));
}

export function compileStudioWebsiteSnapshot(config: SchoolStudioConfig): {
  snapshot: ReleaseSnapshot;
  templateMeta: StudioTemplateMeta;
  supportedPages: readonly { slug: string; title: string; pageType: string }[];
} {
  const availableTemplates = websiteTemplateRegistry.filter((tpl) => tpl.available);
  const template =
    availableTemplates.find((tpl) => tpl.key === config.templateId) ??
    availableTemplates[0]!;

  const fontPreset =
    STUDIO_TYPOGRAPHY_PRESETS.find((p) => p.id === config.typographyPreset) ??
    STUDIO_TYPOGRAPHY_PRESETS[0]!;

  const normalized = normalizeWebsiteTheme({
    ...template.theme,
    colors: {
      ...template.theme.colors,
      primary: config.primaryColor,
      secondary: config.secondaryColor,
      accent: config.accentColor,
      buttonBg: config.primaryColor,
      buttonText: pickAccessibleForeground(config.primaryColor),
      headerBg: "#FFFFFF",
      headerText: config.secondaryColor,
      footerBg: config.secondaryColor,
      footerText: pickAccessibleForeground(config.secondaryColor),
    },
    typography: {
      ...template.theme.typography,
      headingFont: fontPreset.headingFont,
      bodyFont: fontPreset.bodyFont,
    },
  });

  const cleanName = config.schoolName.trim() || "Sunrise Horizon Academy";
  const pages = buildTemplatePagesForWebsite(template.key, cleanName);
  const photo = templatePhotos[template.key];
  const emailSlug =
    config.shortName.toLowerCase().replace(/[^a-z0-9]/g, "") || "sunrise";

  const media: Record<
    string,
    {
      assetId: string;
      url: string;
      alt: string;
      width: number;
      height: number;
      mimeType: string;
    }
  > = {};

  if (photo) {
    media[HERO_IMAGE_ASSET_ID] = {
      assetId: HERO_IMAGE_ASSET_ID,
      url: photo.src,
      alt: photo.alt,
      width: photo.width,
      height: photo.height,
      mimeType: "image/webp",
    };
  }

  if (config.logoPreviewUrl) {
    media[LOGO_ASSET_ID] = {
      assetId: LOGO_ASSET_ID,
      url: config.logoPreviewUrl,
      alt: `${cleanName} crest logo preview`,
      width: 256,
      height: 256,
      mimeType: "image/png",
    };
  }

  const snapshot = releaseSnapshotSchema.parse({
    schemaVersion: 1,
    website: {
      id: "00000000-0000-4000-8000-000000000901",
      name: cleanName,
      defaultLocale: "en",
      templateKey: template.key,
      templateVersion: template.version,
    },
    theme: {
      schemaVersion: 1,
      colors: normalized.colors,
      fonts: normalized.typography,
      layout: normalized.layout,
      appearance: normalized.appearance,
    },
    header: {
      variant: template.headerVariant,
      config: {
        ...template.headerConfig,
        ...(config.logoPreviewUrl ? { logoUrl: config.logoPreviewUrl } : {}),
      },
    },
    footer: { variant: template.footerVariant, config: template.footerConfig },
    navigation: template.navigation,
    school: {
      schoolName: cleanName,
      tagline: config.tagline || template.previewSummary,
      email: `admissions@${emailSlug}-preview.example.org`,
      phone: "+91-11-5550-0100",
      address: "Academic Avenue, Institutional Zone",
      officeHours: "Mon – Sat, 8:00 AM – 3:30 PM",
      portalLoginHref: "#studio-isolated-login",
    },
    pages: pages.map((page, index) => {
      const hero =
        photo && page.kind === "HOME"
          ? page.sections.find((s) => (s.componentId ?? s.component)?.startsWith("hero."))
          : undefined;
      const sections =
        photo && hero
          ? page.sections.map((section) => {
              if (section !== hero) return section;
              const comp = section.componentId ?? section.component;
              const imgProps =
                comp === "hero.bento-grid"
                  ? { mainImageAssetId: HERO_IMAGE_ASSET_ID }
                  : { imageAssetId: HERO_IMAGE_ASSET_ID, imageAlt: photo.alt };
              const nextProps = { ...section.config, ...section.props, ...imgProps };
              return { ...section, config: nextProps, props: nextProps };
            })
          : page.sections;

      return {
        id: `00000000-0000-4000-8000-0000000003${String(index).padStart(2, "0")}`,
        slug: page.slug,
        title: page.title,
        kind: page.kind,
        pageType: page.pageType,
        layout: page.layout,
        content: { version: 1, sections },
        seoTitle: `${cleanName} — ${page.title}`,
        seoDescription: page.seoDescription ?? template.description,
      };
    }),
    media,
  });

  return {
    snapshot,
    templateMeta: {
      key: template.key,
      name: template.name,
      category: template.category,
      description: template.description,
      previewSummary: template.previewSummary,
      isPremium: Boolean(template.isPremium),
    },
    supportedPages: pages.map((p) => ({
      slug: p.slug,
      title: p.title,
      pageType: p.pageType,
    })),
  };
}
