import {
  getContrastRatio,
  pickAccessibleForeground,
} from "@arclivo/website-builder";

export interface StudioContrastReport {
  primaryOnWhite: number;
  whiteOnPrimary: number;
  primaryButtonForeground: "#FFFFFF" | "#0F172A";
  secondaryForeground: "#FFFFFF" | "#0F172A";
  accentOnWhite: number;
  warnings: string[];
  passesAA: boolean;
}

export function evaluateStudioContrast(input: {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}): StudioContrastReport {
  const primaryButtonForeground = pickAccessibleForeground(input.primaryColor);
  const secondaryForeground = pickAccessibleForeground(input.secondaryColor);
  const primaryButtonRatio = getContrastRatio(primaryButtonForeground, input.primaryColor);
  const primaryOnWhite = getContrastRatio(input.primaryColor, "#FFFFFF");
  const secondaryContrast = getContrastRatio(secondaryForeground, input.secondaryColor);
  const accentOnWhite = getContrastRatio(input.accentColor, "#FFFFFF");

  const warnings: string[] = [];

  if (primaryButtonRatio < 4.5) {
    warnings.push(
      `Primary color (${input.primaryColor}) reaches ${primaryButtonRatio}:1 button contrast against ${primaryButtonForeground}; choose a slightly deeper tone for WCAG AA 4.5:1 button readability.`,
    );
  }
  if (primaryOnWhite < 3.0) {
    warnings.push(
      `Primary color (${input.primaryColor}) is light against ivory/white backgrounds (${primaryOnWhite}:1); links and icons need >= 3.0:1 contrast.`,
    );
  }
  if (secondaryContrast < 4.5) {
    warnings.push(
      `Secondary color (${input.secondaryColor}) has ${secondaryContrast}:1 contrast for header/footer copy.`,
    );
  }
  if (input.primaryColor === input.secondaryColor) {
    warnings.push(
      "Primary and secondary colors match; selecting distinct header and action shades improves visual hierarchy.",
    );
  }

  return {
    primaryOnWhite,
    whiteOnPrimary: getContrastRatio("#FFFFFF", input.primaryColor),
    primaryButtonForeground,
    secondaryForeground,
    accentOnWhite,
    warnings,
    passesAA: warnings.length === 0,
  };
}
