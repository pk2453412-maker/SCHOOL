import type { CSSProperties } from "react";
import type { WebsiteThemeInput } from "../schemas/theme.schema";
import type { WebsiteFontKey, WebsiteNormalizedTheme } from "../types";
import { auditThemeContrast, pickAccessibleForeground } from "../utils/contrast";

export const FONT_STACKS: Record<WebsiteFontKey, string> = {
  "system-sans": 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  "system-serif": 'Georgia, Cambria, "Times New Roman", Times, serif',
  inter: 'var(--font-inter, "Inter"), ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  geist: 'var(--font-geist, "Geist"), ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  "source-sans": 'var(--font-source-sans, "Source Sans 3"), ui-sans-serif, system-ui, sans-serif',
  merriweather: 'var(--font-merriweather, "Merriweather"), Georgia, Cambria, serif',
  "plus-jakarta": 'var(--font-plus-jakarta, "Plus Jakarta Sans"), ui-sans-serif, system-ui, sans-serif',
};

const MAX_WIDTH_VALUES: Record<WebsiteNormalizedTheme["layout"]["maxWidth"], string> = {
  narrow: "920px",
  standard: "1140px",
  wide: "1280px",
};

const SECTION_SPACING_VALUES: Record<WebsiteNormalizedTheme["layout"]["sectionSpacing"], string> = {
  compact: "2.5rem",
  standard: "3.75rem",
  comfortable: "5rem",
  large: "6.5rem",
};

const CONTAINER_PADDING_VALUES: Record<WebsiteNormalizedTheme["layout"]["containerPadding"], string> = {
  compact: "1rem",
  standard: "1.5rem",
  wide: "2.25rem",
};

const CARD_SPACING_VALUES: Record<WebsiteNormalizedTheme["layout"]["cardSpacing"], string> = {
  compact: "1rem",
  standard: "1.5rem",
  spacious: "2rem",
};

export const RADIUS_VALUES: Record<WebsiteNormalizedTheme["layout"]["borderRadius"], string> = {
  none: "0px",
  small: "0.375rem",
  medium: "0.75rem",
  large: "1.25rem",
};

export const SHADOW_VALUES: Record<WebsiteNormalizedTheme["appearance"]["shadow"], string> = {
  none: "none",
  subtle: "0 2px 10px rgba(15, 23, 42, 0.06)",
  medium: "0 12px 30px rgba(15, 23, 42, 0.12)",
};

const SCALE_VALUES: Record<WebsiteNormalizedTheme["typography"]["scale"], string> = {
  compact: "0.95",
  standard: "1",
  large: "1.08",
};

const WEIGHT_HEADING: Record<WebsiteNormalizedTheme["typography"]["headingWeight"], string> = {
  semibold: "600",
  bold: "700",
  extrabold: "800",
};

const WEIGHT_BODY: Record<WebsiteNormalizedTheme["typography"]["bodyWeight"], string> = {
  regular: "400",
  medium: "500",
};

const LETTER_SPACING: Record<WebsiteNormalizedTheme["typography"]["letterSpacing"], string> = {
  tight: "-0.02em",
  normal: "0em",
  wide: "0.02em",
};

export const LINE_HEIGHT: Record<WebsiteNormalizedTheme["typography"]["lineHeight"], string> = {
  compact: "1.45",
  standard: "1.65",
  relaxed: "1.8",
};

export function normalizeWebsiteTheme(input?: Partial<WebsiteThemeInput> | null): WebsiteNormalizedTheme {
  const colors = input?.colors ?? {};
  const primary = colors.primary ?? "#172554";
  const secondary = colors.secondary ?? "#FFFFFF";
  const background = colors.background ?? "#FFFFFF";
  const surface = colors.surface ?? "#F8FAFC";
  const buttonBg = colors.buttonBg ?? primary;
  const buttonText = colors.buttonText ?? pickAccessibleForeground(buttonBg);
  const headerBg = colors.headerBg ?? secondary;
  const headerText = colors.headerText ?? colors.heading ?? "#101828";
  const footerBg = colors.footerBg ?? "#0F172A";
  const footerText = colors.footerText ?? pickAccessibleForeground(footerBg);

  const fontInput = input?.typography ?? input?.fonts ?? {};
  const headingFont = fontInput.headingFont ?? fontInput.heading ?? "system-sans";
  const bodyFont = fontInput.bodyFont ?? fontInput.body ?? "inter";

  return {
    schemaVersion: 1,
    colors: {
      primary,
      secondary,
      accent: colors.accent ?? "#D4A72C",
      background,
      surface,
      heading: colors.heading ?? "#101828",
      text: colors.text ?? "#334155",
      muted: colors.muted ?? "#64748B",
      border: colors.border ?? "#CBD5E1",
      buttonBg,
      buttonText,
      headerBg,
      headerText,
      footerBg,
      footerText,
    },
    typography: {
      headingFont,
      bodyFont,
      scale: fontInput.scale ?? "standard",
      headingWeight: fontInput.headingWeight ?? "bold",
      bodyWeight: fontInput.bodyWeight ?? "regular",
      letterSpacing: fontInput.letterSpacing ?? "normal",
      lineHeight: fontInput.lineHeight ?? "standard",
    },
    layout: {
      maxWidth: input?.layout?.maxWidth ?? "wide",
      sectionSpacing: input?.layout?.sectionSpacing ?? "comfortable",
      containerPadding: input?.layout?.containerPadding ?? "standard",
      cardSpacing: input?.layout?.cardSpacing ?? "standard",
      gridColumns: input?.layout?.gridColumns ?? 3,
      borderRadius: input?.layout?.borderRadius ?? "medium",
    },
    appearance: {
      buttonStyle: input?.appearance?.buttonStyle ?? "solid",
      cardStyle: input?.appearance?.cardStyle ?? "bordered",
      shadow: input?.appearance?.shadow ?? "subtle",
      borderStyle: input?.appearance?.borderStyle ?? "subtle",
      imageOverlay: input?.appearance?.imageOverlay ?? "gradient",
      backgroundPreset: input?.appearance?.backgroundPreset ?? "clean",
      animation: input?.appearance?.animation ?? "fade-up",
    },
  };
}

export function compileThemeCssVariables(theme: WebsiteNormalizedTheme): CSSProperties {
  return {
    "--website-primary": theme.colors.primary,
    "--website-primary-fg": pickAccessibleForeground(theme.colors.primary),
    "--website-secondary": theme.colors.secondary,
    "--website-accent": theme.colors.accent,
    "--website-accent-fg": pickAccessibleForeground(theme.colors.accent),
    "--website-background": theme.colors.background,
    "--website-surface": theme.colors.surface,
    "--website-heading": theme.colors.heading,
    "--website-text": theme.colors.text,
    "--website-muted": theme.colors.muted,
    "--website-border": theme.colors.border,
    "--website-button-bg": theme.colors.buttonBg,
    "--website-button-text": theme.colors.buttonText,
    "--website-header-bg": theme.colors.headerBg,
    "--website-header-text": theme.colors.headerText,
    "--website-footer-bg": theme.colors.footerBg,
    "--website-footer-text": theme.colors.footerText,
    "--website-font-heading": FONT_STACKS[theme.typography.headingFont],
    "--website-font-body": FONT_STACKS[theme.typography.bodyFont],
    "--website-font-scale": SCALE_VALUES[theme.typography.scale],
    "--website-heading-weight": WEIGHT_HEADING[theme.typography.headingWeight],
    "--website-body-weight": WEIGHT_BODY[theme.typography.bodyWeight],
    "--website-letter-spacing": LETTER_SPACING[theme.typography.letterSpacing],
    "--website-line-height": LINE_HEIGHT[theme.typography.lineHeight],
    "--website-max-width": MAX_WIDTH_VALUES[theme.layout.maxWidth],
    "--website-section-py": SECTION_SPACING_VALUES[theme.layout.sectionSpacing],
    "--website-container-px": CONTAINER_PADDING_VALUES[theme.layout.containerPadding],
    "--website-card-gap": CARD_SPACING_VALUES[theme.layout.cardSpacing],
    "--website-radius": RADIUS_VALUES[theme.layout.borderRadius],
    "--website-shadow": SHADOW_VALUES[theme.appearance.shadow],
  } as CSSProperties;
}

export { auditThemeContrast };
