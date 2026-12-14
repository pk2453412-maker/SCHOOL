import type { BrandingAccessibilityResult } from "../types/white-label";

export type BrandingPreview = {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  darkThemeEnabled: boolean;
};

export function sanitizeHexColor(hex: string, fallback = "#4F46E5"): string {
  const normalized = hex.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(normalized) ? normalized : fallback;
}

export function parseHexRgb(hex: string): { red: number; green: number; blue: number } {
  const normalized = sanitizeHexColor(hex, "#000000").slice(1);
  return {
    red: Number.parseInt(normalized.slice(0, 2), 16),
    green: Number.parseInt(normalized.slice(2, 4), 16),
    blue: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

function linearizeChannel(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const { red, green, blue } = parseHexRgb(hex);
  return (
    0.2126 * linearizeChannel(red) +
    0.7152 * linearizeChannel(green) +
    0.0722 * linearizeChannel(blue)
  );
}

export function calculateContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const lum1 = relativeLuminance(foregroundHex);
  const lum2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function contrastTextColor(backgroundHex: string): "#000000" | "#FFFFFF" {
  const { red, green, blue } = parseHexRgb(backgroundHex);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.72 ? "#000000" : "#FFFFFF";
}

export function evaluateBrandingContrast(branding: BrandingPreview): BrandingAccessibilityResult {
  const primary = sanitizeHexColor(branding.primaryColor);
  const background = sanitizeHexColor(branding.backgroundColor, "#FFFFFF");
  const buttonText = contrastTextColor(primary);
  const buttonContrast = calculateContrastRatio(buttonText, primary);
  const backgroundIsDark = relativeLuminance(background) < 0.2;
  const bodyText = backgroundIsDark ? "#FAFAFA" : "#101828";
  const bodyContrast = calculateContrastRatio(bodyText, background);
  const primaryVsBackgroundContrast = calculateContrastRatio(primary, background);
  const darkAccentContrast = calculateContrastRatio(primary, "#18181B");

  const warnings: string[] = [];
  const errors: string[] = [];

  if (primary === background) {
    errors.push(`Primary color ${primary} matches background color ${background}, making primary actions invisible.`);
  }
  if (bodyContrast < 4.5) {
    errors.push(`Background ${background} has insufficient contrast (${bodyContrast}:1) for ${bodyText} body text (minimum 4.5:1).`);
  }
  if (buttonContrast < 3.0) {
    errors.push(`Primary color ${primary} fails button text legibility (${buttonContrast}:1 with ${buttonText}).`);
  } else if (buttonContrast < 4.5) {
    warnings.push(`Primary button text contrast is ${buttonContrast}:1; large/bold button text or adjusted tone is recommended for WCAG AA 4.5:1.`);
  }
  if (primaryVsBackgroundContrast < 3.0) {
    warnings.push(`Primary accent ${primary} against ${background} has contrast ${primaryVsBackgroundContrast}:1 (3.0:1 recommended for UI accents).`);
  }
  if (branding.darkThemeEnabled && darkAccentContrast < 3.0) {
    warnings.push(`Primary accent ${primary} is dim against Dark theme cards (#18181B, ${darkAccentContrast}:1); dark theme uses lighter accent fallback.`);
  }

  return {
    passed: errors.length === 0,
    primaryVsBackgroundContrast,
    buttonTextColorOnPrimary: buttonText,
    buttonTextContrastOnPrimary: buttonContrast,
    bodyTextContrastOnBackground: bodyContrast,
    darkAccentContrastOnDarkCard: darkAccentContrast,
    warnings,
    errors,
  };
}
