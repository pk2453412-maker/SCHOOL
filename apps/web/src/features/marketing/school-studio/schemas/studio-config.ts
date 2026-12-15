import { z } from "zod";

export const SCHOOL_STUDIO_STORAGE_KEY = "arclivo.schoolStudio.v1";

export const STUDIO_PALETTES = [
  {
    id: "academic-cobalt",
    label: "Academic Cobalt",
    primaryColor: "#3156D8",
    secondaryColor: "#161B22",
    accentColor: "#0F766E",
  },
  {
    id: "heritage-navy",
    label: "Heritage Navy",
    primaryColor: "#1E3A8A",
    secondaryColor: "#0F172A",
    accentColor: "#B45309",
  },
  {
    id: "forest-green",
    label: "Forest Green",
    primaryColor: "#166534",
    secondaryColor: "#14532D",
    accentColor: "#CA8A04",
  },
  {
    id: "burgundy",
    label: "Burgundy Crest",
    primaryColor: "#881337",
    secondaryColor: "#1F2937",
    accentColor: "#B45309",
  },
  {
    id: "terracotta",
    label: "Terracotta Courtyard",
    primaryColor: "#B45309",
    secondaryColor: "#292524",
    accentColor: "#0F766E",
  },
  {
    id: "modern-violet",
    label: "Modern Violet",
    primaryColor: "#5B21B6",
    secondaryColor: "#1E1B4B",
    accentColor: "#0E7490",
  },
  {
    id: "slate-amber",
    label: "Slate & Amber",
    primaryColor: "#334155",
    secondaryColor: "#0F172A",
    accentColor: "#D97706",
  },
] as const;

export type StudioPaletteId = (typeof STUDIO_PALETTES)[number]["id"] | "custom";

export const STUDIO_TYPOGRAPHY_PRESETS = [
  {
    id: "manrope-editorial",
    label: "Modern Editorial",
    headingFont: "plus-jakarta" as const,
    bodyFont: "inter" as const,
    note: "Crisp architectural proportions suited to K-12 campuses",
  },
  {
    id: "heritage-serif",
    label: "Classical Heritage",
    headingFont: "merriweather" as const,
    bodyFont: "source-sans" as const,
    note: "Warm editorial serif headings paired with readable body copy",
  },
  {
    id: "contemporary-sans",
    label: "Clean Contemporary",
    headingFont: "geist" as const,
    bodyFont: "inter" as const,
    note: "Minimal precision suited to STEM and senior secondary wings",
  },
  {
    id: "warm-humanist",
    label: "Primary & Montessori",
    headingFont: "source-sans" as const,
    bodyFont: "system-sans" as const,
    note: "Approachable open counters for early-years communication",
  },
] as const;

export type StudioTypographyPresetId = (typeof STUDIO_TYPOGRAPHY_PRESETS)[number]["id"];

export const STUDIO_SCHOOL_TYPES = [
  "K-12 Day School",
  "International Academy",
  "Montessori & Primary",
  "Residential Boarding Campus",
  "Multi-Branch Education Trust",
] as const;

export const STUDIO_CREST_PRESETS = [
  { id: "shield", label: "Academic Shield", symbol: "S" },
  { id: "compass", label: "Connected Compass", symbol: "C" },
  { id: "arch", label: "Campus Arch", symbol: "A" },
  { id: "prism", label: "STEM Geometry", symbol: "G" },
] as const;

export type StudioCrestId = (typeof STUDIO_CREST_PRESETS)[number]["id"];

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/)
  .transform((val) => val.toUpperCase());

export const schoolStudioConfigSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  schoolName: z.string().trim().min(2).max(64),
  shortName: z.string().trim().min(1).max(18),
  tagline: z.string().trim().max(110),
  schoolType: z.enum(STUDIO_SCHOOL_TYPES),
  appName: z.string().trim().min(2).max(36),
  primaryColor: hexColorSchema,
  secondaryColor: hexColorSchema,
  accentColor: hexColorSchema,
  paletteId: z.string().trim().min(1).max(32),
  typographyPreset: z.enum([
    "manrope-editorial",
    "heritage-serif",
    "contemporary-sans",
    "warm-humanist",
  ]),
  templateId: z.string().trim().min(1).max(64),
  crestId: z.enum(["shield", "compass", "arch", "prism"]),
  darkMobilePreview: z.boolean().default(false),
});

export type PersistedSchoolStudioConfig = z.infer<typeof schoolStudioConfigSchema>;

export interface SchoolStudioConfig extends PersistedSchoolStudioConfig {
  logoPreviewUrl?: string;
}

export const DEFAULT_SCHOOL_STUDIO_CONFIG: PersistedSchoolStudioConfig = {
  schemaVersion: 1,
  schoolName: "Sunrise Horizon Academy",
  shortName: "Sunrise",
  tagline: "Thoughtful teaching, transparent records, and calm parent communication.",
  schoolType: "K-12 Day School",
  appName: "Sunrise Connect",
  primaryColor: "#3156D8",
  secondaryColor: "#161B22",
  accentColor: "#0F766E",
  paletteId: "academic-cobalt",
  typographyPreset: "manrope-editorial",
  templateId: "modern-premium",
  crestId: "shield",
  darkMobilePreview: false,
};

export function sanitizeStudioText(value: string, maxLength: number): string {
  return value.replace(/[<>]/g, "").slice(0, maxLength);
}

export function sanitizeStudioHex(value: string, fallback: string): string {
  const trimmed = value.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function parsePersistedStudioConfig(raw: string | null): PersistedSchoolStudioConfig | null {
  if (!raw) return null;
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = schoolStudioConfigSchema.safeParse(parsedJson);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
