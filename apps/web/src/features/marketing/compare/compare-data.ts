import type { LocalizedText } from "@/features/marketing/localization";

export type CompareCapabilityState =
  | "AVAILABLE"
  | "PREVIEW"
  | "PLANNED"
  | "UNAVAILABLE"
  | "NOT_APPLICABLE";

export interface CompareMatrixRow {
  id: string;
  category:
    | "Administration & Governance"
    | "Academics & Attendance"
    | "Finance & Payroll"
    | "Website & Mobile"
    | "Security & Data";
  feature: LocalizedText;
  explanation: LocalizedText;
  manualApproach: { state: CompareCapabilityState; note: string };
  separateTools: { state: CompareCapabilityState; note: string };
  connectedCampus: { state: CompareCapabilityState; note: string };
  approvedPlanScope: string;
}

export const COMPARE_CATEGORIES: readonly CompareMatrixRow["category"][] = [
  "Administration & Governance",
  "Academics & Attendance",
  "Finance & Payroll",
  "Website & Mobile",
  "Security & Data",
] as const;

export const COMPARE_ROWS: readonly CompareMatrixRow[] = [
  {
    id: "cmp-single-record",
    category: "Administration & Governance",
    feature: {
      en: "Single Authoritative Student & Guardian Record",
      hi: "एकीकृत छात्र व अभिभावक रिकॉर्ड",
    },
    explanation: {
      en: "Avoids duplicating names, guardian links, and admission numbers across fee registers, class rosters, and notices.",
      hi: "प्रवेश, कक्षा और शुल्क के लिए एक ही सत्यापित डेटा स्रोत।",
    },
    manualApproach: { state: "UNAVAILABLE", note: "Separate paper ledgers per desk" },
    separateTools: { state: "UNAVAILABLE", note: "Re-imported CSVs across vendors" },
    connectedCampus: { state: "AVAILABLE", note: "Shared tenant-scoped core directory" },
    approvedPlanScope: "Core ERP Module",
  },
  {
    id: "cmp-session-lock",
    category: "Administration & Governance",
    feature: {
      en: "Academic Session & Closed-Term Locks",
      hi: "शैक्षणिक सत्र एवं बंद सत्र सुरक्षा",
    },
    explanation: {
      en: "Keeps graduated or completed academic sessions read-only while supporting multi-branch coordination.",
      hi: "पूरे हो चुके शैक्षणिक सत्रों को अनधिकृत बदलाव से सुरक्षित रखना।",
    },
    manualApproach: { state: "NOT_APPLICABLE", note: "Physical ledger cabinets" },
    separateTools: { state: "PREVIEW", note: "Varies by individual vendor export" },
    connectedCampus: { state: "AVAILABLE", note: "Branch & session boundaries enforced" },
    approvedPlanScope: "Foundation & Institutional",
  },
  {
    id: "cmp-unmarked-attendance",
    category: "Academics & Attendance",
    feature: {
      en: "Explicit Unmarked vs Absent Distinction",
      hi: "अन-चिह्नित बनाम अनुपस्थित स्पष्टता",
    },
    explanation: {
      en: "Prevents unrecorded morning registers from triggering misleading absence counts.",
      hi: "बिना भरी उपस्थिति को गलती से अनुपस्थित न मानने की व्यवस्था।",
    },
    manualApproach: { state: "NOT_APPLICABLE", note: "Manual tally on register page" },
    separateTools: { state: "UNAVAILABLE", note: "Often defaults empty rows to Absent" },
    connectedCampus: { state: "AVAILABLE", note: "Five explicit states preserved" },
    approvedPlanScope: "Attendance Module",
  },
  {
    id: "cmp-exam-absent",
    category: "Academics & Attendance",
    feature: {
      en: "Absent Examination Score Integrity (Not Zero)",
      hi: "परीक्षा अनुपस्थिति ('AB' बनाम शून्य)",
    },
    explanation: {
      en: "Keeps missing assessments marked as AB rather than folding missing papers silently into 0.",
      hi: "अनुपस्थित विषय को शून्य के बजाय स्पष्ट AB रखना।",
    },
    manualApproach: { state: "AVAILABLE", note: "Handwritten AB notation" },
    separateTools: { state: "PREVIEW", note: "Formula spreadsheets may coerce blanks" },
    connectedCampus: { state: "AVAILABLE", note: "Null/AB preserved during averaging" },
    approvedPlanScope: "Academic Suite",
  },
  {
    id: "cmp-minor-units",
    category: "Finance & Payroll",
    feature: {
      en: "Integer Minor-Unit Fee & Receipt Ledger",
      hi: "पूर्णांक पैसे सटीक शुल्क बहीखाता",
    },
    explanation: {
      en: "Computes fee installments and receipts in integer paise alongside balanced double-entry accounting lines.",
      hi: "दशमलव त्रुटि से रहित सटीक शुल्क गणना व डबल-एंट्री लेखांकन।",
    },
    manualApproach: { state: "UNAVAILABLE", note: "Manual calculator & receipt books" },
    separateTools: { state: "UNAVAILABLE", note: "Separate billing vs accounting tools" },
    connectedCampus: { state: "AVAILABLE", note: "Atomic paise ledger + double-entry" },
    approvedPlanScope: "Finance Module",
  },
  {
    id: "cmp-payroll",
    category: "Finance & Payroll",
    feature: {
      en: "Private Employee Payroll & Leave Preview",
      hi: "निजी कर्मचारी पेरोल एवं अवकाश",
    },
    explanation: {
      en: "Connects staff attendance with payslip generation while blocking unauthorized teachers or office clerks from viewing salaries.",
      hi: "कर्मचारी उपस्थिति से जुड़ा निजी पेरोल एवं सुरक्षित पहुँच।",
    },
    manualApproach: { state: "UNAVAILABLE", note: "Offline spreadsheets or registers" },
    separateTools: { state: "AVAILABLE", note: "Requires external HR tool sync" },
    connectedCampus: { state: "AVAILABLE", note: "Integrated HR & RBAC boundary" },
    approvedPlanScope: "Comprehensive & Group",
  },
  {
    id: "cmp-lms",
    category: "Website & Mobile",
    feature: {
      en: "Teacher Classrooms, Homework Revisions & Quizzes",
      hi: "डिजिटल कक्षाएं, गृहकार्य एवं क्विज़",
    },
    explanation: {
      en: "Keeps lesson materials, assignment feedback, and timed quizzes scoped strictly to enrolled classes.",
      hi: "केवल पंजीकृत कक्षाओं के लिए सुरक्षित अध्ययन सामग्री।",
    },
    manualApproach: { state: "NOT_APPLICABLE", note: "Classroom blackboard & notebooks" },
    separateTools: { state: "AVAILABLE", note: "Third-party consumer LMS / chat threads" },
    connectedCampus: { state: "AVAILABLE", note: "Native ERP-linked LMS" },
    approvedPlanScope: "Learning Suite",
  },
  {
    id: "cmp-website",
    category: "Website & Mobile",
    feature: {
      en: "Approved-Draft Custom Domain School Website",
      hi: "अनुमोदित ड्राफ्ट कस्टम डोमेन वेबसाइट",
    },
    explanation: {
      en: "Publishes 20 customizable school templates after principal sign-off while hiding unpublished drafts.",
      hi: "प्रकाशन-पूर्व अनुमोदन सहित 20 विद्यालय वेबसाइट टेम्पलेट।",
    },
    manualApproach: { state: "UNAVAILABLE", note: "External agency static site" },
    separateTools: { state: "AVAILABLE", note: "Generic CMS unrelated to circulars" },
    connectedCampus: { state: "AVAILABLE", note: "20 Templates + draft governance" },
    approvedPlanScope: "Website Builder",
  },
  {
    id: "cmp-mobile",
    category: "Website & Mobile",
    feature: {
      en: "School-Branded Android APK & Safari iPhone PWA",
      hi: "ब्रांडेड एंड्रॉइड APK व सफारी आईफोन PWA",
    },
    explanation: {
      en: "White-label school app configuration & PWA manifest; native Android APKs require dedicated signing host readiness.",
      hi: "आर्किटेक्चर प्रीव्यू अवस्था में ब्रांडेड मोबाइल अनुभव।",
    },
    manualApproach: { state: "NOT_APPLICABLE", note: "Printed circulars" },
    separateTools: { state: "UNAVAILABLE", note: "Third-party vendor branding" },
    connectedCampus: { state: "PREVIEW", note: "Architecture Preview (No IPA; signed APK host pending)" },
    approvedPlanScope: "Architecture Preview · Verified Rollout Only",
  },
  {
    id: "cmp-rls",
    category: "Security & Data",
    feature: {
      en: "PostgreSQL Row-Level Isolation & Private Vault",
      hi: "PostgreSQL पंक्ति-स्तरीय सुरक्षा अलगाव",
    },
    explanation: {
      en: "Non-owner runtime roles ensure one tenant institution never accesses another tenant's rows or private storage documents.",
      hi: "प्रत्येक विद्यालय का डेटा डेटाबेस स्तर पर पूर्णतः पृथक।",
    },
    manualApproach: { state: "NOT_APPLICABLE", note: "Locked physical filing rooms" },
    separateTools: { state: "UNAVAILABLE", note: "Fragmented permissions across tools" },
    connectedCampus: { state: "AVAILABLE", note: "Server-enforced PostgreSQL RLS" },
    approvedPlanScope: "Included Platform Standard",
  },
] as const;
