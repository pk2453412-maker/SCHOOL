export type ReportCardTemplateKey =
  | "MODERN_ACADEMIC"
  | "CLASSIC_SCHOOL"
  | "MINIMAL_PROFESSIONAL"
  | "PRIMARY_SCHOOL"
  | "KINDERGARTEN_PROGRESS"
  | "SECONDARY_SCHOOL"
  | "SENIOR_SECONDARY"
  | "COMPETENCY_BASED"
  | "TERM_WISE_PROGRESS"
  | "ANNUAL_CONSOLIDATED";

export interface BrowserReportCardPreset {
  templateKey: ReportCardTemplateKey;
  name: string;
  description: string;
  orientation: "PORTRAIT" | "LANDSCAPE";
  themeColorHex: string;
  columns: readonly string[];
}

export const CLIENT_REPORT_CARD_PRESETS: readonly BrowserReportCardPreset[] = [
  {
    templateKey: "MODERN_ACADEMIC",
    name: "Modern Academic",
    description: "Balanced indigo-accented academic layout with marks, grades, and attendance summary.",
    orientation: "PORTRAIT",
    themeColorHex: "#4F46E5",
    columns: ["Subject", "Max", "Theory", "Practical", "Total", "Percentage", "Grade"],
  },
  {
    templateKey: "CLASSIC_SCHOOL",
    name: "Classic School",
    description: "Formal bordered school transcript with classic tabular layout and signatories.",
    orientation: "PORTRAIT",
    themeColorHex: "#1E293B",
    columns: ["Subject", "Max", "Obtained", "Percentage", "Grade", "Status"],
  },
  {
    templateKey: "MINIMAL_PROFESSIONAL",
    name: "Minimal Professional",
    description: "High-clarity minimal transcript prioritizing tabular numerical legibility.",
    orientation: "PORTRAIT",
    themeColorHex: "#312E81",
    columns: ["Subject", "Max", "Obtained", "Percentage", "Grade"],
  },
  {
    templateKey: "PRIMARY_SCHOOL",
    name: "Primary School Progress",
    description: "Primary progress card highlighting foundational subjects and co-curricular growth.",
    orientation: "PORTRAIT",
    themeColorHex: "#4338CA",
    columns: ["Learning Domain", "Max", "Obtained", "Grade"],
  },
  {
    templateKey: "KINDERGARTEN_PROGRESS",
    name: "Kindergarten Descriptive Progress",
    description: "Descriptive early-childhood milestones with teacher narrative remarks and zero ranks.",
    orientation: "PORTRAIT",
    themeColorHex: "#6366F1",
    columns: ["Milestone Area", "Evaluation", "Remarks"],
  },
  {
    templateKey: "SECONDARY_SCHOOL",
    name: "Secondary School",
    description: "Compulsory & elective subject breakdown with attendance summary and co-curricular ratings.",
    orientation: "PORTRAIT",
    themeColorHex: "#3730A3",
    columns: ["Subject Code", "Subject", "Max", "Obtained", "Percentage", "Grade", "Result"],
  },
  {
    templateKey: "SENIOR_SECONDARY",
    name: "Senior Secondary",
    description: "Stream-aware theory, practical, internal split with compulsory passing status.",
    orientation: "PORTRAIT",
    themeColorHex: "#1E1B4B",
    columns: ["Subject", "Max", "Theory", "Practical", "Total", "Percentage", "Grade"],
  },
  {
    templateKey: "COMPETENCY_BASED",
    name: "Competency-Based Assessment",
    description: "Competency mastery outcomes alongside narrative feedback and co-curricular indicators.",
    orientation: "PORTRAIT",
    themeColorHex: "#0F766E",
    columns: ["Competency", "Score", "Level", "Remarks"],
  },
  {
    templateKey: "TERM_WISE_PROGRESS",
    name: "Term-Wise Progress",
    description: "Weighted term progress comparison across unit tests and term assessments.",
    orientation: "LANDSCAPE",
    themeColorHex: "#4F46E5",
    columns: ["Subject", "Max", "Weighted Score", "Percentage", "Grade", "Grade Point"],
  },
  {
    templateKey: "ANNUAL_CONSOLIDATED",
    name: "Annual Consolidated Result",
    description: "Full-session consolidated academic performance, GPA summary, and promotion decision.",
    orientation: "LANDSCAPE",
    themeColorHex: "#312E81",
    columns: ["Subject", "Max", "Total", "Percentage", "Grade", "GP", "Status"],
  },
];

export function formatMinutesToTime(minuteOfDay: number): string {
  const h = Math.floor(minuteOfDay / 60);
  const m = minuteOfDay % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function statusBadgeVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "PASS":
    case "RESULT_PUBLISHED":
    case "SCHEDULE_PUBLISHED":
    case "PUBLISHED":
    case "APPROVED":
    case "LOCKED":
    case "PROMOTION_APPROVED":
    case "GRADUATION_APPROVED":
      return "default";
    case "FAIL":
    case "REJECTED":
    case "CANCELLED":
    case "ABSENT":
    case "RETAINED":
      return "destructive";
    case "INCOMPLETE":
    case "CHANGES_REQUESTED":
    case "COMPARTMENT":
    case "SUPPLEMENTARY_REQUIRED":
    case "REVIEW_REQUIRED":
      return "secondary";
    default:
      return "outline";
  }
}

export function formatPercent(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0.00%";
  return `${num.toFixed(2)}%`;
}
