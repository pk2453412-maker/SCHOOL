import { z } from "zod";
import { hexColorSchema } from "./common.schema";

export const allowlistedFontKeys = [
  "system-sans",
  "system-serif",
  "inter",
  "geist",
  "source-sans",
  "merriweather",
  "plus-jakarta",
] as const;

export const websiteFontKeySchema = z.enum(allowlistedFontKeys);

export const websiteThemeColorsSchema = z
  .object({
    primary: hexColorSchema.optional(),
    secondary: hexColorSchema.optional(),
    accent: hexColorSchema.optional(),
    background: hexColorSchema.optional(),
    surface: hexColorSchema.optional(),
    heading: hexColorSchema.optional(),
    text: hexColorSchema.optional(),
    muted: hexColorSchema.optional(),
    border: hexColorSchema.optional(),
    buttonBg: hexColorSchema.optional(),
    buttonText: hexColorSchema.optional(),
    headerBg: hexColorSchema.optional(),
    headerText: hexColorSchema.optional(),
    footerBg: hexColorSchema.optional(),
    footerText: hexColorSchema.optional(),
  })
  .strict();

export const websiteThemeFontsSchema = z
  .object({
    heading: websiteFontKeySchema.optional(),
    body: websiteFontKeySchema.optional(),
    headingFont: websiteFontKeySchema.optional(),
    bodyFont: websiteFontKeySchema.optional(),
    scale: z.enum(["compact", "standard", "large"]).optional(),
    headingWeight: z.enum(["semibold", "bold", "extrabold"]).optional(),
    bodyWeight: z.enum(["regular", "medium"]).optional(),
    letterSpacing: z.enum(["tight", "normal", "wide"]).optional(),
    lineHeight: z.enum(["compact", "standard", "relaxed"]).optional(),
  })
  .strict();

export const websiteThemeLayoutSchema = z
  .object({
    maxWidth: z.enum(["narrow", "standard", "wide"]).optional(),
    sectionSpacing: z.enum(["compact", "standard", "comfortable", "large"]).optional(),
    containerPadding: z.enum(["compact", "standard", "wide"]).optional(),
    cardSpacing: z.enum(["compact", "standard", "spacious"]).optional(),
    gridColumns: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
    borderRadius: z.enum(["none", "small", "medium", "large"]).optional(),
  })
  .strict();

export const websiteThemeAppearanceSchema = z
  .object({
    buttonStyle: z.enum(["solid", "outline", "soft"]).optional(),
    cardStyle: z.enum(["plain", "bordered", "elevated"]).optional(),
    shadow: z.enum(["none", "subtle", "medium"]).optional(),
    borderStyle: z.enum(["none", "subtle", "strong"]).optional(),
    imageOverlay: z.enum(["none", "subtle", "dark", "gradient"]).optional(),
    backgroundPreset: z.enum(["clean", "tinted", "band"]).optional(),
    animation: z
      .enum([
        "none",
        "fade",
        "fade-up",
        "fade-down",
        "slide-left",
        "slide-right",
        "slide-in",
        "scale",
        "stagger",
        "image-reveal",
        "number-count",
      ])
      .optional(),
  })
  .strict();

export const websiteThemeSchema = z
  .object({
    schemaVersion: z.literal(1).optional(),
    colors: websiteThemeColorsSchema,
    fonts: websiteThemeFontsSchema.optional(),
    typography: websiteThemeFontsSchema.optional(),
    layout: websiteThemeLayoutSchema.optional(),
    appearance: websiteThemeAppearanceSchema.optional(),
  })
  .strict();

export type WebsiteThemeInput = z.infer<typeof websiteThemeSchema>;
