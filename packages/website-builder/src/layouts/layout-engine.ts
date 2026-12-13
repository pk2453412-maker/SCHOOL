import type { PageLayoutKey, WebsiteBreakpointMode, WebsiteNormalizedTheme, WebsiteSectionStyle } from "../types";

export interface PageLayoutDefinition {
  key: PageLayoutKey;
  label: string;
  description: string;
  containerClass: string;
  mainClass: string;
  hasSidebar: boolean;
}

export const pageLayoutDefinitions: Record<PageLayoutKey, PageLayoutDefinition> = {
  standard: {
    key: "standard",
    label: "Standard Full-Width",
    description: "Balanced container width with banded sections across full viewport width.",
    containerClass: "ws-layout-standard",
    mainClass: "ws-main-standard",
    hasSidebar: false,
  },
  narrow: {
    key: "narrow",
    label: "Narrow Content",
    description: "Focused reading width ideal for policy, disclosures, and editorial articles.",
    containerClass: "ws-layout-narrow",
    mainClass: "ws-main-narrow",
    hasSidebar: false,
  },
  landing: {
    key: "landing",
    label: "Landing Page",
    description: "Spacious showcase layout tailored for admissions and school landing pages.",
    containerClass: "ws-layout-landing",
    mainClass: "ws-main-landing",
    hasSidebar: false,
  },
  sidebar: {
    key: "sidebar",
    label: "Page with Sidebar",
    description: "Main content column paired with a contextual school navigation and contact sidebar.",
    containerClass: "ws-layout-sidebar",
    mainClass: "ws-main-sidebar",
    hasSidebar: true,
  },
  "hero-first": {
    key: "hero-first",
    label: "Hero-First",
    description: "Seamless top hero leading directly into structured school sections.",
    containerClass: "ws-layout-hero-first",
    mainClass: "ws-main-hero-first",
    hasSidebar: false,
  },
  grid: {
    key: "grid",
    label: "Grid-Based",
    description: "Structured multi-block grid cadence for facilities, academics, and showcases.",
    containerClass: "ws-layout-grid",
    mainClass: "ws-main-grid",
    hasSidebar: false,
  },
  editorial: {
    key: "editorial",
    label: "Editorial",
    description: "Generous vertical rhythm and serif-friendly framing for leadership messages.",
    containerClass: "ws-layout-editorial",
    mainClass: "ws-main-editorial",
    hasSidebar: false,
  },
};

export function resolvePageLayout(layout?: PageLayoutKey | string): PageLayoutDefinition {
  if (layout && layout in pageLayoutDefinitions) {
    return pageLayoutDefinitions[layout as PageLayoutKey];
  }
  return pageLayoutDefinitions.standard;
}

export function resolveSectionStyle(
  style: WebsiteSectionStyle | undefined,
  theme: WebsiteNormalizedTheme,
  index: number,
  activeBreakpoint?: WebsiteBreakpointMode,
): Required<Pick<WebsiteSectionStyle, "spacing" | "background" | "alignment" | "containerWidth" | "animation">> &
  WebsiteSectionStyle {
  const breakpointOverride = activeBreakpoint ? style?.responsiveOverrides?.[activeBreakpoint] : undefined;
  const defaultBackground =
    style?.background ??
    (theme.appearance.backgroundPreset === "band" && index % 2 === 1 ? "surface" : "transparent");
  return {
    ...style,
    spacing: breakpointOverride?.spacing ?? style?.spacing ?? theme.layout.sectionSpacing,
    paddingPreset: breakpointOverride?.paddingPreset ?? style?.paddingPreset,
    background: defaultBackground,
    alignment: breakpointOverride?.alignment ?? style?.alignment ?? "left",
    columns: breakpointOverride?.columns ?? style?.columns,
    fontSizePreset: breakpointOverride?.fontSizePreset ?? style?.fontSizePreset,
    imagePlacement: breakpointOverride?.imagePlacement ?? style?.imagePlacement,
    containerWidth: style?.containerWidth ?? theme.layout.maxWidth,
    animation: style?.animation ?? theme.appearance.animation,
  };
}
