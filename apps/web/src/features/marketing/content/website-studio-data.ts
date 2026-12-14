import type { WebsiteTemplateKey } from "@arclivo/website-builder";

export interface CuratedWebsiteTemplateShowcase {
  templateKey: WebsiteTemplateKey;
  title: string;
  categoryLabel: string;
  institutionFit: string;
  summary: string;
  primaryHex: string;
  surfaceHex: string;
  accentHex: string;
  darkFooterHex: string;
  sampleSchoolName: string;
  sampleEyebrow: string;
  sampleHeadline: string;
  availableInRegistry: boolean;
}

/**
 * Curated subset grounded directly in `websiteTemplateRegistry` (20 templates total).
 * Unit tests assert that every `templateKey` listed here matches a verified template key
 * inside `@arclivo/website-builder`.
 */
export const curatedWebsiteTemplates: readonly CuratedWebsiteTemplateShowcase[] = [
  {
    templateKey: "modern-premium",
    title: "Modern Premium Academy",
    categoryLabel: "Premium · Flagship",
    institutionFit: "Independent K-12 & International Schools",
    summary: "Executive navy framing, disciplined editorial bands, and clear admission calls to action.",
    primaryHex: "#172554",
    surfaceHex: "#FFFFFF",
    accentHex: "#D4A72C",
    darkFooterHex: "#0F172A",
    sampleSchoolName: "Sunrise Public School",
    sampleEyebrow: "Admissions Open 2027",
    sampleHeadline: "Modern Inquiry Meets Structured Mentorship",
    availableInRegistry: true,
  },
  {
    templateKey: "luxury-private",
    title: "Luxury Private Preparatory",
    categoryLabel: "Premium · Heritage",
    institutionFit: "Preparatory & Residential Institutions",
    summary: "Midnight slate canvas paired with champagne highlights and calm seminar storytelling.",
    primaryHex: "#0F172A",
    surfaceHex: "#FAF9F6",
    accentHex: "#B45309",
    darkFooterHex: "#020617",
    sampleSchoolName: "St. Jude Preparatory",
    sampleEyebrow: "Institutional Charter",
    sampleHeadline: "Academic Discipline in Small Seminars",
    availableInRegistry: true,
  },
  {
    templateKey: "cbse-academic",
    title: "CBSE Academic Flagship",
    categoryLabel: "Academic · National",
    institutionFit: "Senior Secondary CBSE Schools",
    summary: "Clear academic department navigation, statutory disclosure readiness, and board results clarity.",
    primaryHex: "#1E3A8A",
    surfaceHex: "#FFFFFF",
    accentHex: "#B45309",
    darkFooterHex: "#172554",
    sampleSchoolName: "Vidya Mandir Senior Secondary",
    sampleEyebrow: "Academic Year 2027–28",
    sampleHeadline: "Disciplined Scholarship Across Senior Streams",
    availableInRegistry: true,
  },
  {
    templateKey: "classic-academic",
    title: "Classic Heritage School",
    categoryLabel: "Academic · Tradition",
    institutionFit: "Established Colleges & Grammar Schools",
    summary: "Deep burgundy & warm ivory reading bands honoring institutional history and alumni culture.",
    primaryHex: "#7F1D1D",
    surfaceHex: "#FFFDF7",
    accentHex: "#B45309",
    darkFooterHex: "#450A0A",
    sampleSchoolName: "National Heritage Academy",
    sampleEyebrow: "Founded in Scholarship",
    sampleHeadline: "A Living Record of Character & Rigor",
    availableInRegistry: true,
  },
  {
    templateKey: "creative-kindergarten",
    title: "Creative Kindergarten",
    categoryLabel: "Early Years",
    institutionFit: "Preschools & Montessori Foundations",
    summary: "Warm approachable palettes balanced for family orientation and safe early-childhood visits.",
    primaryHex: "#0369A1",
    surfaceHex: "#FDFCFD",
    accentHex: "#0D9488",
    darkFooterHex: "#0C4A6E",
    sampleSchoolName: "Little Stars Early Years",
    sampleEyebrow: "Play · Wonder · Community",
    sampleHeadline: "Safe Classrooms for First Discoveries",
    availableInRegistry: true,
  },
  {
    templateKey: "science-technology",
    title: "STEM & Research Campus",
    categoryLabel: "Specialized · STEM",
    institutionFit: "STEM & Robotics Magnet Schools",
    summary: "Structured technical hierarchy built around laboratory facilities, olympiads, and research guides.",
    primaryHex: "#1E40AF",
    surfaceHex: "#F8FAFC",
    accentHex: "#0EA5E9",
    darkFooterHex: "#0F172A",
    sampleSchoolName: "Oakridge STEM Academy",
    sampleEyebrow: "Laboratories & Engineering",
    sampleHeadline: "Applied Inquiry Built Into Daily Study",
    availableInRegistry: true,
  },
];

export const totalPublishedWebsiteTemplatesCount = 20;
