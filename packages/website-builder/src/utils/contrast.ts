import type { WebsiteNormalizedTheme } from "../types";

export interface ContrastAuditIssue {
  pair: string;
  foreground: string;
  background: string;
  ratio: number;
  requiredRatio: number;
  passed: boolean;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const intVal = Number.parseInt(match[1]!, 16);
  return [(intVal >> 16) & 255, (intVal >> 8) & 255, intVal & 255];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const channel = (value: number) => {
    const srgb = value / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA || !rgbB) return 1;
  const lumA = relativeLuminance(rgbA);
  const lumB = relativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function pickAccessibleForeground(backgroundHex: string): "#FFFFFF" | "#0F172A" {
  const whiteRatio = getContrastRatio("#FFFFFF", backgroundHex);
  const darkRatio = getContrastRatio("#0F172A", backgroundHex);
  return whiteRatio >= darkRatio ? "#FFFFFF" : "#0F172A";
}

export function auditThemeContrast(theme: WebsiteNormalizedTheme): {
  passed: boolean;
  issues: ContrastAuditIssue[];
} {
  const checks: Array<{ pair: string; fg: string; bg: string; min: number }> = [
    { pair: "Body text on background", fg: theme.colors.text, bg: theme.colors.background, min: 4.5 },
    { pair: "Heading on background", fg: theme.colors.heading, bg: theme.colors.background, min: 3.0 },
    { pair: "Body text on surface", fg: theme.colors.text, bg: theme.colors.surface, min: 4.5 },
    { pair: "Button text on primary button", fg: theme.colors.buttonText, bg: theme.colors.buttonBg, min: 4.5 },
    { pair: "Header text on header background", fg: theme.colors.headerText, bg: theme.colors.headerBg, min: 4.5 },
    { pair: "Footer text on footer background", fg: theme.colors.footerText, bg: theme.colors.footerBg, min: 4.5 },
  ];
  const issues: ContrastAuditIssue[] = checks.map((check) => {
    const ratio = getContrastRatio(check.fg, check.bg);
    return {
      pair: check.pair,
      foreground: check.fg,
      background: check.bg,
      ratio,
      requiredRatio: check.min,
      passed: ratio >= check.min,
    };
  });
  return {
    passed: issues.every((item) => item.passed),
    issues,
  };
}
