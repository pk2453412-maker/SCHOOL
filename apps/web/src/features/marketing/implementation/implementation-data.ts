import type { LocalizedText } from "@/features/marketing/localization";

export interface ImplementationStage {
  number: string;
  id: string;
  title: LocalizedText;
  objective: LocalizedText;
  prerequisites: readonly string[];
  practicalTasks: readonly string[];
  completionCriteria: string;
  relatedDocHref: string;
  relatedDocLabel: string;
}

export const IMPLEMENTATION_STAGES: readonly ImplementationStage[] = [
  {
    number: "01",
    id: "understand-institution",
    title: { en: "Understand the Institution", hi: "संस्थान की कार्यप्रणाली समझना" },
    objective: {
      en: "Map existing registers, branches, academic stages, and family communication expectations cleanly before configuring software.",
      hi: "सॉफ्टवेयर सेटअप से पहले शाखाओं, कक्षाओं और मौजूदा रजिस्टरों का आकलन।",
    },
    prerequisites: ["List of active campus branches", "Academic session dates and term cadence"],
    practicalTasks: [
      "Audit existing admissions, attendance, and tuition collection workflows",
      "Identify role responsibilities across office staff, faculty, and leadership",
    ],
    completionCriteria: "Documented institutional workflow scope agreed internally.",
    relatedDocHref: "/tools/readiness",
    relatedDocLabel: "Run Readiness Assessment",
  },
  {
    number: "02",
    id: "prepare-school-info",
    title: { en: "Prepare School Information", hi: "विद्यालय की बुनियादी जानकारी तैयार करना" },
    objective: {
      en: "Assemble verified institutional metadata, official emblem assets, and public website copy without personal student records.",
      hi: "सत्यापित स्कूल नाम, प्रतीक चिह्न और आधिकारिक संपर्क जानकारी संकलित करना।",
    },
    prerequisites: ["Approved PNG logo / crest artwork", "Official campus contact email and office hours"],
    practicalTasks: [
      "Confirm school codes for branches and academic sessions",
      "Prepare public disclosure pages for website admissions",
    ],
    completionCriteria: "School metadata verified ready for tenant provisioning.",
    relatedDocHref: "/studio",
    relatedDocLabel: "Preview Branding in School Studio",
  },
  {
    number: "03",
    id: "configure-workspace",
    title: { en: "Configure the School Workspace", hi: "स्कूल कार्यक्षेत्र कॉन्फ़िगर करना" },
    objective: {
      en: "Initialize branch records, active academic years, classes, sections, subjects, and least-privilege RBAC roles.",
      hi: "शाखाएँ, सत्र, कक्षाएँ, विषय और भूमिका-आधारित अनुमतियाँ सेट करना।",
    },
    prerequisites: ["Approved class/section structure", "Verified staff role matrix"],
    practicalTasks: [
      "Configure role boundaries across Principal, Admin, Teacher, Bursar, and Staff",
      "Establish fee categories and academic term calendars",
    ],
    completionCriteria: "Workspace structure passes dry-run schedule and fee checks.",
    relatedDocHref: "/docs/getting-started/initial-configuration",
    relatedDocLabel: "Read Workspace Docs",
  },
  {
    number: "04",
    id: "prepare-data",
    title: { en: "Prepare Academic & Admin Data", hi: "छात्र एवं स्टाफ डेटा तैयार करना" },
    objective: {
      en: "Sanitize student rolls, explicitly verified guardian relationships, and opening fee balances before bulk import.",
      hi: "छात्र नामांकन, सत्यापित अभिभावक संबंध और प्रारंभिक शुल्क शेष व्यवस्थित करना।",
    },
    prerequisites: ["Validated admission numbers", "Explicit guardian relationship verification"],
    practicalTasks: [
      "Deduplicate CSV rosters and remove formula prefixes",
      "Verify guardian-student associations intentionally—never inferring links by surname",
    ],
    completionCriteria: "Clean validated dataset ready for controlled cohort load.",
    relatedDocHref: "/docs/administration/student-management",
    relatedDocLabel: "Student Record Guide",
  },
  {
    number: "05",
    id: "digital-identity",
    title: { en: "Establish Digital Identity", hi: "डिजिटल वेबसाइट पहचान स्थापित करना" },
    objective: {
      en: "Select an approved website template, draft public pages safely, complete principal sign-off, and connect your custom domain.",
      hi: "विद्यालय वेबसाइट टेम्पलेट चुनना, अनुमोदन पूरा करना और कस्टम डोमेन जोड़ना।",
    },
    prerequisites: ["Approved photography and public circular text", "Domain registrar DNS control"],
    practicalTasks: [
      "Review website drafts inside private preview URLs",
      "Complete DNS verification prior to public go-live",
    ],
    completionCriteria: "Approved snapshot published over HTTPS.",
    relatedDocHref: "/docs/website-builder/publishing",
    relatedDocLabel: "Website Publishing Guide",
  },
  {
    number: "06",
    id: "school-apps",
    title: { en: "Prepare School Applications", hi: "स्कूल मोबाइल ऐप अनुभव तैयार करना" },
    objective: {
      en: "Configure Android APK branding (subject to build host provisioning) alongside iPhone Safari Add-to-Home-Screen PWA guides.",
      hi: "एंड्रॉइड APK कॉन्फ़िगरेशन व आईफोन सफारी PWA इंस्टॉल गाइड तैयार करना।",
    },
    prerequisites: ["Approved school short app name and square emblem", "Published school website"],
    practicalTasks: [
      "Test Safari PWA installation instructions for iPhone families",
      "Verify Android package signing readiness where native APKs are provisioned",
    ],
    completionCriteria: "Parent install guides verified accurate.",
    relatedDocHref: "/studio/mobile-app",
    relatedDocLabel: "Inspect Mobile App Studio",
  },
  {
    number: "07",
    id: "staff-training",
    title: { en: "Faculty & Staff Training", hi: "शिक्षक एवं कार्यालय स्टाफ प्रशिक्षण" },
    objective: {
      en: "Orient teachers cleanly on period registers and homework rubrics while training bursars on double-entry fee receipts.",
      hi: "शिक्षकों व लेखा स्टाफ को उनकी भूमिका-विशेष कार्यप्रणाली से परिचित कराना।",
    },
    prerequisites: ["Assigned class timetables and role credentials"],
    practicalTasks: [
      "Practice unmarked-vs-absent registers on sandbox data",
      "Complete dry-run receipt generation and exam moderation steps",
    ],
    completionCriteria: "Faculty and office teams comfortable in role-scoped workspaces.",
    relatedDocHref: "/academy",
    relatedDocLabel: "Open Arclivo Academy",
  },
  {
    number: "08",
    id: "verification-readiness",
    title: { en: "Verification & Readiness", hi: "सुरक्षा एवं तैयारी सत्यापन" },
    objective: {
      en: "Validate permissions, private document restrictions, test fee arithmetic, and confirm guardian access isolation before live use.",
      hi: "भूमिका सीमाओं, निजी फ़ाइल सुरक्षा और शुल्क गणना का अंतिम परीक्षण।",
    },
    prerequisites: ["Completed role accounts and test fixtures"],
    practicalTasks: [
      "Verify teachers only mutate assigned classes and parents view only linked children",
      "Audit health check readiness and backup schedules",
    ],
    completionCriteria: "Zero critical access or arithmetic issues remain open.",
    relatedDocHref: "/security",
    relatedDocLabel: "Review Security Checklist",
  },
  {
    number: "09",
    id: "school-launch",
    title: { en: "Institutional Launch", hi: "आधिकारिक विद्यालय शुभारंभ" },
    objective: {
      en: "Invite parents and students deliberately via verified institution links while monitoring initial attendance and fee days.",
      hi: "सत्यापित विद्यालय आमंत्रण द्वारा अभिभावकों व छात्रों को जोड़ना।",
    },
    prerequisites: ["Published help guides shared cleanly with families"],
    practicalTasks: [
      "Distribute role onboarding links and Safari/Android install steps",
      "Track initial attendance completion across all branches",
    ],
    completionCriteria: "All active campus departments operating on unified live workflows.",
    relatedDocHref: "/getting-started",
    relatedDocLabel: "Getting Started Roles",
  },
  {
    number: "10",
    id: "continuous-improvement",
    title: { en: "Continuous Improvement", hi: "निरंतर सुधार एवं सत्र उन्नति" },
    objective: {
      en: "Use published product updates, Help Center troubleshooting, and closed-session audits across upcoming academic terms.",
      hi: "आने वाले सत्रों में नए अपडेट, सहायता केंद्र और सत्र पदोन्नति का उपयोग।",
    },
    prerequisites: ["Ongoing institutional feedback cadence"],
    practicalTasks: [
      "Review changelog enhancements at term breaks",
      "Archive graduated term books read-only when promoting batches",
    ],
    completionCriteria: "Sustainable multi-year campus governance rhythm established.",
    relatedDocHref: "/changelog",
    relatedDocLabel: "Inspect Release Notes",
  },
] as const;

export const IMPLEMENTATION_CHECKLIST_ITEMS: readonly string[] = [
  "Confirmed official school name, short code, branch names & active academic session dates",
  "Verified administrator roster and least-privilege role matrix (Principal / Admin / Teacher / Bursar)",
  "Prepared grade, section, subject mapping & weekly timetable schedule",
  "Audited employee roster and leave categories cleanly before import",
  "Validated student enrollment records and explicitly verified guardian contacts",
  "Prepared PNG emblem artwork (>= 512px) and WCAG-compliant color palette",
  "Approved initial school website pages, admission notices & privacy policy notice",
  "Scheduled role training for faculty attendance and bursar fee receipts",
  "Reviewed school controller privacy & data handling responsibilities",
] as const;
