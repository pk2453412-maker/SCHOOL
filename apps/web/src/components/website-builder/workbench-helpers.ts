import {
  footerVariantSchema,
  headerVariantSchema,
  normalizeWebsiteTheme,
  type FooterVariant,
  type HeaderVariant,
  type WebsiteNormalizedTheme,
} from "@arclivo/website-builder";

export function extractWebsiteWorkbenchDefaults(website: {
  theme?: { colors: unknown; fonts: unknown; layout: unknown; appearance: unknown } | null;
  settings?: { headerConfig: unknown; footerConfig: unknown } | null;
}) {
  const theme: WebsiteNormalizedTheme = normalizeWebsiteTheme({
    colors: (website.theme?.colors ?? {}) as Record<string, string>,
    typography: (website.theme?.fonts ?? {}) as Record<string, unknown>,
    layout: (website.theme?.layout ?? {}) as Record<string, unknown>,
    appearance: (website.theme?.appearance ?? {}) as Record<string, unknown>,
  });

  const headerCfg =
    website.settings?.headerConfig && typeof website.settings.headerConfig === "object"
      ? (website.settings.headerConfig as Record<string, unknown>)
      : {};
  const footerCfg =
    website.settings?.footerConfig && typeof website.settings.footerConfig === "object"
      ? (website.settings.footerConfig as Record<string, unknown>)
      : {};

  const headerVariant = headerVariantSchema.catch("classic").parse(headerCfg.variant) as HeaderVariant;
  const footerVariant = footerVariantSchema.catch("classic").parse(footerCfg.variant) as FooterVariant;

  const cta =
    headerCfg.callToAction && typeof headerCfg.callToAction === "object"
      ? (headerCfg.callToAction as { label?: string; href?: string })
      : {};

  return {
    theme,
    headerVariant,
    headerAnnouncement: typeof headerCfg.announcement === "string" ? headerCfg.announcement : "",
    headerCtaLabel: typeof cta.label === "string" ? cta.label : "Admissions",
    headerCtaHref: typeof cta.href === "string" ? cta.href : "/admissions",
    footerVariant,
    footerDescription: typeof footerCfg.description === "string" ? footerCfg.description : "",
    footerCopyright: typeof footerCfg.copyrightText === "string" ? footerCfg.copyrightText : "",
  };
}
