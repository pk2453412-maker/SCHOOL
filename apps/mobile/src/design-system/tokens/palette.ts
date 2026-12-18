export interface SemanticPalette {
  scheme: "light" | "dark";
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  divider: string;
  accent: string;
  accentForeground: string;
  accentSoft: string;
  accentBorder: string;
  success: string;
  successForeground: string;
  successSoft: string;
  warning: string;
  warningText: string;
  warningSoft: string;
  error: string;
  errorForeground: string;
  errorSoft: string;
  info: string;
  infoSoft: string;
  scrim: string;
  skeletonBase: string;
  skeletonHighlight: string;
}

export const LIGHT_BASELINE_PALETTE: SemanticPalette = {
  scheme: "light",
  background: "#F7F8FA",
  surface: "#FFFFFF",
  surfaceElevated: "#FFFFFF",
  surfaceMuted: "#EEF0F4",
  textPrimary: "#101828",
  textSecondary: "#667085",
  textMuted: "#98A2B3",
  border: "#E4E7EC",
  borderStrong: "#D0D5DD",
  divider: "#E4E7EC",
  accent: "#4338CA",
  accentForeground: "#FFFFFF",
  accentSoft: "#EEF2FF",
  accentBorder: "#C7D2FE",
  success: "#16865D",
  successForeground: "#FFFFFF",
  successSoft: "#ECFDF5",
  warning: "#B7791F",
  warningText: "#8A530B",
  warningSoft: "#FEF6E7",
  error: "#DC3545",
  errorForeground: "#FFFFFF",
  errorSoft: "#FEF2F2",
  info: "#0369A1",
  infoSoft: "#F0F9FF",
  scrim: "rgba(16, 24, 40, 0.48)",
  skeletonBase: "#EAECF0",
  skeletonHighlight: "#F4F5F7",
};

export const DARK_BASELINE_PALETTE: SemanticPalette = {
  scheme: "dark",
  background: "#101114",
  surface: "#191B20",
  surfaceElevated: "#202226",
  surfaceMuted: "#262930",
  textPrimary: "#F4F5F7",
  textSecondary: "#A1A7B3",
  textMuted: "#6F7685",
  border: "#30343B",
  borderStrong: "#3F444E",
  divider: "#2B2E35",
  accent: "#A5B4FC",
  accentForeground: "#101114",
  accentSoft: "#232542",
  accentBorder: "#4F46E5",
  success: "#34D399",
  successForeground: "#06281B",
  successSoft: "#112820",
  warning: "#FBBF24",
  warningText: "#FCD34D",
  warningSoft: "#2B2212",
  error: "#F87171",
  errorForeground: "#2A0B0E",
  errorSoft: "#2E1518",
  info: "#38BDF8",
  infoSoft: "#122431",
  scrim: "rgba(0, 0, 0, 0.68)",
  skeletonBase: "#24272E",
  skeletonHighlight: "#2E323B",
};

export function validateHexColor(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(trimmed) ? trimmed.toUpperCase() : null;
}

function channelLuminance(channel8Bit: number): number {
  const s = channel8Bit / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function pickAccessibleForeground(backgroundHex: string): "#FFFFFF" | "#101114" {
  const whiteContrast = contrastRatio(backgroundHex, "#FFFFFF");
  const darkContrast = contrastRatio(backgroundHex, "#101114");
  return whiteContrast >= darkContrast ? "#FFFFFF" : "#101114";
}

function mixHex(baseHex: string, targetHex: string, weightTarget: number): string {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(targetHex);
  const r = Math.round(r1 * (1 - weightTarget) + r2 * weightTarget);
  const g = Math.round(g1 * (1 - weightTarget) + g2 * weightTarget);
  const b = Math.round(b1 * (1 - weightTarget) + b2 * weightTarget);
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

export function resolveAccessibleBrandAccent(
  candidateHex: string | null | undefined,
  scheme: "light" | "dark",
): { accent: string; accentForeground: string; accentSoft: string; accentBorder: string } {
  const base = scheme === "dark" ? DARK_BASELINE_PALETTE : LIGHT_BASELINE_PALETTE;
  const validated = validateHexColor(candidateHex);
  if (!validated) {
    return {
      accent: base.accent,
      accentForeground: base.accentForeground,
      accentSoft: base.accentSoft,
      accentBorder: base.accentBorder,
    };
  }

  let adjusted = validated;
  if (scheme === "light") {
    // Ensure interactive text/icons against white surface meet WCAG AA 4.5:1
    for (let step = 0; step < 8 && contrastRatio(adjusted, base.surface) < 4.5; step++) {
      adjusted = mixHex(adjusted, "#101828", 0.16);
    }
    if (contrastRatio(adjusted, base.surface) < 4.5) {
      adjusted = base.accent;
    }
    return {
      accent: adjusted,
      accentForeground: pickAccessibleForeground(adjusted),
      accentSoft: mixHex(adjusted, "#FFFFFF", 0.9),
      accentBorder: mixHex(adjusted, "#FFFFFF", 0.72),
    };
  }

  // Dark surface: lift luminance so accents remain readable on #191B20 (>= 4.5:1)
  for (let step = 0; step < 8 && contrastRatio(adjusted, base.surface) < 4.5; step++) {
    adjusted = mixHex(adjusted, "#FFFFFF", 0.18);
  }
  if (contrastRatio(adjusted, base.surface) < 4.5) {
    adjusted = base.accent;
  }
  return {
    accent: adjusted,
    accentForeground: pickAccessibleForeground(adjusted),
    accentSoft: mixHex(adjusted, "#191B20", 0.82),
    accentBorder: mixHex(adjusted, "#191B20", 0.52),
  };
}
