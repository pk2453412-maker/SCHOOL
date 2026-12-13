import type { ExaminationPattern } from "../types/index";

export interface ExamTypeConfigSummary {
  code: string;
  name: string;
  defaultPattern: ExaminationPattern;
  contributesToAnnual: boolean;
  defaultWeightBps: number;
}

export const DEFAULT_EXAMINATION_TYPE_PRESETS: readonly ExamTypeConfigSummary[] = [
  { code: "UNIT_TEST", name: "Unit Test", defaultPattern: "MARKS_BASED", contributesToAnnual: true, defaultWeightBps: 2000 },
  { code: "HALF_YEARLY", name: "Half-Yearly Examination", defaultPattern: "THEORY_PRACTICAL", contributesToAnnual: true, defaultWeightBps: 3000 },
  { code: "ANNUAL", name: "Annual Examination", defaultPattern: "THEORY_PRACTICAL", contributesToAnnual: true, defaultWeightBps: 5000 },
  { code: "PRACTICAL", name: "Practical Assessment", defaultPattern: "THEORY_PRACTICAL", contributesToAnnual: true, defaultWeightBps: 10000 },
  { code: "COMPETENCY", name: "Primary Competency Evaluation", defaultPattern: "COMPETENCY_BASED", contributesToAnnual: true, defaultWeightBps: 10000 },
  { code: "SUPPLEMENTARY", name: "Supplementary Examination", defaultPattern: "MARKS_BASED", contributesToAnnual: false, defaultWeightBps: 10000 },
  { code: "PRE_BOARD", name: "Pre-Board Examination (Non-Contributing Diagnostic)", defaultPattern: "MARKS_BASED", contributesToAnnual: false, defaultWeightBps: 0 },
];
