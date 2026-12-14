import type { Metadata } from "next";
import type { MarketingFeatureStatus } from "../config/marketing-config";

export interface MarketingProductEntry {
  id:
    | "product-overview"
    | "all-features"
    | "school-erp"
    | "website-builder"
    | "mobile-apps"
    | "lms"
    | "finance"
    | "attendance"
    | "hr-payroll"
    | "examinations"
    | "automation"
    | "analytics"
    | "solutions-schools"
    | "solutions-school-groups";
  category: "Overview" | "Manage" | "Educate" | "Connect" | "Understand" | "Solutions";
  displayName: string;
  creativeConcept: string;
  shortDescription: string;
  longDescription: string;
  route: string;
  accentHex: string;
  accentTintHex: string;
  availability: MarketingFeatureStatus;
  availabilityDetail: string;
  targetAudience: readonly string[];
  supportedUseCases: readonly string[];
  relatedIds: readonly MarketingProductEntry["id"][];
  illustrationAsset: string;
  screenshotConceptTitle: string;
  ctaLabel: string;
  ctaHref: string;
  seoTitle: string;
  seoDescription: string;
}

export const marketingProductRegistry: readonly MarketingProductEntry[] = [
  {
    id: "product-overview",
    category: "Overview",
    displayName: "Connected Platform",
    creativeConcept: "The Architectural Directory",
    shortDescription: "Navigate all four pillars uniting school operations, learning, web publishing, and insights.",
    longDescription:
      "Inspect how Arclivo structures campus administration, academics, school websites, branded apps, and workflow intelligence onto one isolated multi-tenant architecture.",
    route: "/product",
    accentHex: "#3156D8",
    accentTintHex: "#E8EEFF",
    availability: "AVAILABLE",
    availabilityDetail: "Platform architecture overview covering implemented ERP, portal, web studio, and automation foundations.",
    targetAudience: ["School Founders", "Principals", "Institutional Leadership"],
    supportedUseCases: [
      "Evaluate cross-department platform continuity",
      "Navigate directly to product command demonstrations",
      "Align leadership teams around shared campus workflows",
    ],
    relatedIds: ["all-features", "school-erp", "solutions-schools"],
    illustrationAsset: "/marketing/illustrations/campus-overview-blueprint.svg",
    screenshotConceptTitle: "Platform Floorplan Directory",
    ctaLabel: "Request an architectural walkthrough",
    ctaHref: "/#book-demo",
    seoTitle: "Arclivo Platform Overview — The Architectural Directory",
    seoDescription:
      "Explore Arclivo School Cloud across Manage, Educate, Connect, and Understand on one centralized tenant-isolated platform.",
  },
  {
    id: "all-features",
    category: "Overview",
    displayName: "All Features",
    creativeConcept: "The Digital Product Catalogue",
    shortDescription: "Searchable directory across sixteen school administration, academic, and operational categories.",
    longDescription:
      "Filter and inspect platform modules across administration, admissions, students, academics, examinations, finance, HR, LMS, operations, and governance.",
    route: "/features",
    accentHex: "#161B22",
    accentTintHex: "#EFECE5",
    availability: "AVAILABLE",
    availabilityDetail: "Reflects capabilities implemented across Arclivo monorepo modules and permission scopes.",
    targetAudience: ["School Evaluators", "IT Administrators", "Academic Directors"],
    supportedUseCases: [
      "Search specific ERP workflows across 16 categories",
      "Check public capability status distinctions clearly",
      "Jump directly into dedicated product experiences",
    ],
    relatedIds: ["product-overview", "school-erp", "analytics"],
    illustrationAsset: "/marketing/illustrations/campus-overview-blueprint.svg",
    screenshotConceptTitle: "Searchable Module Index",
    ctaLabel: "Explore School ERP command center",
    ctaHref: "/products/school-erp",
    seoTitle: "All Platform Features — Arclivo Digital Product Catalogue",
    seoDescription:
      "Search and browse sixteen operational categories inside Arclivo School Cloud with accurate capability availability labels.",
  },
  {
    id: "school-erp",
    category: "Manage",
    displayName: "School ERP",
    creativeConcept: "The Command Center",
    shortDescription: "Unify admissions, student lifecycle, branches, roles, academics, and operations.",
    longDescription:
      "A full-width institutional command center governing student progression, branch switching, session locking, operational desks, and permission hygiene.",
    route: "/products/school-erp",
    accentHex: "#3156D8",
    accentTintHex: "#E8EEFF",
    availability: "AVAILABLE",
    availabilityDetail: "Core ERP models, APIs, role permissions, and portal screens implemented in the monorepo.",
    targetAudience: ["School Administrators", "Principals", "Admissions Offices"],
    supportedUseCases: [
      "Convert inquiries cleanly into active student cohorts",
      "Govern multi-branch records and locked academic sessions",
      "Enforce branch and role permissions server-side",
    ],
    relatedIds: ["attendance", "lms", "finance"],
    illustrationAsset: "/marketing/illustrations/products/ERPCommandCenter.svg",
    screenshotConceptTitle: "Multi-Module Institutional Workbench",
    ctaLabel: "Explore your school's administration",
    ctaHref: "/#book-demo",
    seoTitle: "School ERP Command Center — Arclivo School Cloud",
    seoDescription:
      "Explore Arclivo's central school ERP unifying admissions, student records, academic sessions, operations, and RBAC.",
  },
  {
    id: "website-builder",
    category: "Connect",
    displayName: "Website Builder",
    creativeConcept: "The Digital Design Studio",
    shortDescription: "Curated templates, visual section layout controls, approval workflows, and custom domains.",
    longDescription:
      "Empower school teams to craft distinctive institutional websites across twenty templates with isolated draft editing, release review, and domain routing.",
    route: "/products/website-builder",
    accentHex: "#B45309",
    accentTintHex: "#FEF3C7",
    availability: "AVAILABLE",
    availabilityDetail: "20 curated templates, section designer, approval publishing, SEO sitemaps, and host routing built in.",
    targetAudience: ["Communications Coordinators", "Admissions Teams", "Principals"],
    supportedUseCases: [
      "Switch approved institutional color tokens and layouts safely",
      "Route drafts through principal approval before live publication",
      "Serve custom school domains alongside public app download sections",
    ],
    relatedIds: ["mobile-apps", "solutions-schools"],
    illustrationAsset: "/marketing/illustrations/products/WebsiteStudioScene.svg",
    screenshotConceptTitle: "Interactive Website Studio Sandbox",
    ctaLabel: "Discover your school's digital identity",
    ctaHref: "/#book-demo",
    seoTitle: "School Website Design Studio — Arclivo School Cloud",
    seoDescription:
      "Design, review, and publish custom-domain school websites with 20 curated educational templates and built-in release controls.",
  },
  {
    id: "mobile-apps",
    category: "Connect",
    displayName: "Mobile Apps",
    creativeConcept: "Your School, In Your Pocket",
    shortDescription: "Independent school-branded Android APK configuration and iPhone Safari PWA experience.",
    longDescription:
      "One centralized React Native/Expo and Next.js PWA architecture configured per institution so families see your school's name and crest—without app store fees.",
    route: "/products/mobile-apps",
    accentHex: "#1E3A8A",
    accentTintHex: "#DBEAFE",
    availability: "PREVIEW",
    availabilityDetail:
      "White-label branding engine, PWA manifest generator, QR/poster tools, and Expo Android JS bundle pass; native signed APK builds and physical phone QA require external build SDK/device hardware.",
    targetAudience: ["Principals", "Parents & Students", "School Communications"],
    supportedUseCases: [
      "Lock companion login strictly to verified school membership",
      "Present Android direct APK and iPhone Safari Web App tracks separately",
      "Print installation QR posters directly from school portals",
    ],
    relatedIds: ["website-builder", "lms", "solutions-school-groups"],
    illustrationAsset: "/marketing/illustrations/products/ConnectedSchoolDevices.svg",
    screenshotConceptTitle: "White-Label School Branding Preview",
    ctaLabel: "Explore your own branded school experience",
    ctaHref: "/#book-demo",
    seoTitle: "School-Branded Mobile Apps (Android APK & iPhone PWA) — Arclivo",
    seoDescription:
      "Configure independent school-branded Android APK and Safari Home Screen PWA experiences without Play Store or App Store overhead.",
  },
  {
    id: "lms",
    category: "Educate",
    displayName: "Learning Management",
    creativeConcept: "The Digital Classroom",
    shortDescription: "Digital classrooms, lesson progression, homework revisions, rubrics, and timed quizzes.",
    longDescription:
      "Extend classroom teaching cleanly with private study materials, multi-format student assignment submissions, rubric grading, and server-authoritative assessments.",
    route: "/products/lms",
    accentHex: "#15803D",
    accentTintHex: "#DCFCE7",
    availability: "AVAILABLE",
    availabilityDetail: "Multi-tenant LMS classrooms, lessons, homework submissions, rubrics, and timed quiz backend implemented.",
    targetAudience: ["Teachers", "Students", "Academic Heads"],
    supportedUseCases: [
      "Publish structured chapter units aligned to timetables",
      "Track revisioned student homework submissions privately",
      "Run timed digital quizzes with concealed answer keys prior to release",
    ],
    relatedIds: ["examinations", "attendance", "mobile-apps"],
    illustrationAsset: "/marketing/illustrations/products/DigitalClassroom.svg",
    screenshotConceptTitle: "Teacher & Student Classroom Flow",
    ctaLabel: "Walk through digital instruction workflows",
    ctaHref: "/#book-demo",
    seoTitle: "School Learning Management & Homework — Arclivo",
    seoDescription:
      "Connect digital classrooms, private learning materials, assignment revisions, and server-timed quizzes cleanly with Arclivo LMS.",
  },
  {
    id: "finance",
    category: "Manage",
    displayName: "Fees & Accounting",
    creativeConcept: "Financial Clarity",
    shortDescription: "Minor-unit fee billing, concessions, double-entry journals, receipts, and reconciliation.",
    longDescription:
      "Precision financial operations built on integer minor-unit arithmetic pairing family fee schedules straight into balanced institutional accounting journals.",
    route: "/products/finance",
    accentHex: "#166534",
    accentTintHex: "#DCFCE7",
    availability: "AVAILABLE",
    availabilityDetail: "Fee billing, concessions, webhook idempotency, PDF receipts, and double-entry ledger core implemented.",
    targetAudience: ["Bursars", "School Accountants", "Trustees"],
    supportedUseCases: [
      "Eliminate floating-point rounding discrepancies on term fees",
      "Generate official receipts strictly after verified settlement",
      "Reconcile accounts receivable and journal balances cleanly",
    ],
    relatedIds: ["hr-payroll", "analytics", "automation"],
    illustrationAsset: "/marketing/illustrations/products/FinancialFlow.svg",
    screenshotConceptTitle: "Double-Entry Fee Ledger Pipeline",
    ctaLabel: "Discuss your school's financial workflow",
    ctaHref: "/#book-demo",
    seoTitle: "School Fees & Double-Entry Accounting — Arclivo",
    seoDescription:
      "Run exact minor-unit school fee billing, official receipts, and balanced double-entry accounting inside Arclivo School Cloud.",
  },
  {
    id: "attendance",
    category: "Manage",
    displayName: "Attendance & Leave",
    creativeConcept: "Every School Day, Accounted For",
    shortDescription: "Explicit unmarked vs absent tracking, student period registers, leave workflows, and staff leave.",
    longDescription:
      "Track daily homeroom, subject periods, and staff presence without confusing unmarked periods for absences—feeding leave decisions directly into campus coordination.",
    route: "/products/attendance",
    accentHex: "#C2410C",
    accentTintHex: "#FFEDD5",
    availability: "AVAILABLE",
    availabilityDetail: "Student period registers, explicit register states, correction audit trails, and employee leave workflows implemented.",
    targetAudience: ["Homeroom Teachers", "Attendance Coordinators", "HR Teams"],
    supportedUseCases: [
      "Keep unmarked periods distinct from confirmed absences",
      "Audit historical register corrections cleanly",
      "Sync approved faculty leave with substitute scheduling",
    ],
    relatedIds: ["school-erp", "hr-payroll", "automation"],
    illustrationAsset: "/marketing/illustrations/products/AttendanceTimeline.svg",
    screenshotConceptTitle: "Daily Campus Register Timeline",
    ctaLabel: "Review attendance register design",
    ctaHref: "/#book-demo",
    seoTitle: "Student & Staff Attendance Software — Arclivo",
    seoDescription:
      "Account accurately for daily homeroom, period registers, attendance corrections, and approved staff leave.",
  },
  {
    id: "hr-payroll",
    category: "Manage",
    displayName: "HR & Payroll",
    creativeConcept: "People Behind Every School",
    shortDescription: "Employee lifecycle, department assignments, leave integration, payroll runs, and private payslips.",
    longDescription:
      "Support teachers and operational staff through structured onboarding, clear reporting chains, leave reconciliation, and controlled monthly payroll releases.",
    route: "/products/hr-payroll",
    accentHex: "#9A3412",
    accentTintHex: "#FEE2E2",
    availability: "AVAILABLE",
    availabilityDetail: "Employee directory, leave balances, salary structures, payroll calculation, and private payslips implemented.",
    targetAudience: ["HR Leads", "Principals", "Payroll Administrators"],
    supportedUseCases: [
      "Keep faculty documents and compensation strictly private",
      "Reflect approved unpaid leaves in payroll preparation runs",
      "Deliver self-service payslips inside the employee portal",
    ],
    relatedIds: ["attendance", "finance", "school-erp"],
    illustrationAsset: "/marketing/illustrations/products/PeopleLifecycle.svg",
    screenshotConceptTitle: "Faculty & Staff Lifecycle Directory",
    ctaLabel: "Review staff management workflows",
    ctaHref: "/#book-demo",
    seoTitle: "School HR & Payroll Management — Arclivo",
    seoDescription:
      "Manage teacher and staff onboarding, department assignments, attendance leave integration, and controlled payroll cycles.",
  },
  {
    id: "examinations",
    category: "Educate",
    displayName: "Examinations",
    creativeConcept: "The Academic Progress Story",
    shortDescription: "Exam scheduling checks, component marks entry, approval locks, and report cards.",
    longDescription:
      "Manage examination timetables, subject teacher marks moderation, locked approval gates, and private report card releases without turning missing marks into zeros.",
    route: "/products/examinations",
    accentHex: "#3730A3",
    accentTintHex: "#E0E7FF",
    availability: "AVAILABLE",
    availabilityDetail: "Examination schedule conflict checks, marks locks, result version hashes, and PDF report cards implemented.",
    targetAudience: ["Examination Controllers", "Teachers", "Academic Coordinators"],
    supportedUseCases: [
      "Prevent overlapping exam rooms or invigilator conflicts",
      "Separate draft marks entry from published student transcripts",
      "Distinguish absent/pending assessments cleanly from numeric scores",
    ],
    relatedIds: ["lms", "school-erp", "analytics"],
    illustrationAsset: "/marketing/illustrations/products/AcademicProgress.svg",
    screenshotConceptTitle: "Moderated Result & Report Card View",
    ctaLabel: "Review examination governance flows",
    ctaHref: "/#book-demo",
    seoTitle: "School Examinations & Report Card Engine — Arclivo",
    seoDescription:
      "Plan conflict-checked exams, enforce teacher mark approvals, and release verified report cards through Arclivo.",
  },
  {
    id: "automation",
    category: "Understand",
    displayName: "Automation",
    creativeConcept: "The Connected Workflow Canvas",
    shortDescription: "Event-triggered workflows, consent conditions, approval gates, and scheduled runs.",
    longDescription:
      "Connect school operational events to structured follow-up sequences backed by conditional guards, approval checkpoints, and idempotent queue execution.",
    route: "/products/automation",
    accentHex: "#0F766E",
    accentTintHex: "#CCFBF1",
    availability: "AVAILABLE",
    availabilityDetail: "DAG workflow validation, condition evaluator, templates, and BullMQ job processing architecture implemented.",
    targetAudience: ["School Operations Teams", "IT Coordinators", "Principals"],
    supportedUseCases: [
      "Automate absence notices after homeroom leave verification",
      "Coordinate scheduled fee reminders respecting quiet hours",
      "Gate high-impact workflow transitions behind staff approval",
    ],
    relatedIds: ["attendance", "finance", "analytics"],
    illustrationAsset: "/marketing/illustrations/products/AutomationWorkflow.svg",
    screenshotConceptTitle: "Conditional Workflow Canvas Simulation",
    ctaLabel: "Inspect connected campus automation",
    ctaHref: "/#book-demo",
    seoTitle: "School Workflow Automation — Arclivo",
    seoDescription:
      "Connect attendance, fee reminders, admissions follow-ups, and scheduled reporting via rule-based campus automation.",
  },
  {
    id: "analytics",
    category: "Understand",
    displayName: "Analytics & Reports",
    creativeConcept: "From Information to Understanding",
    shortDescription: "Scoped dashboards, structured term reports, and formula-safe institutional exports.",
    longDescription:
      "Inspect structured operational, academic, fee, and HR patterns bounded strictly to each role's permitted branches and cohorts.",
    route: "/products/analytics",
    accentHex: "#0F172A",
    accentTintHex: "#E2E8F0",
    availability: "AVAILABLE",
    availabilityDetail: "Tenant-scoped reporting datasets, metrics catalog, scheduled exports, and formula-escaped CSV generation implemented.",
    targetAudience: ["Directors", "Principals", "Department Heads"],
    supportedUseCases: [
      "Examine attendance, admissions, and collection datasets cleanly",
      "Switch chart geometry and accessible data tables together",
      "Export CSV institutional summaries with spreadsheet injection guards",
    ],
    relatedIds: ["finance", "examinations", "solutions-school-groups"],
    illustrationAsset: "/marketing/illustrations/products/AnalyticsArchitecture.svg",
    screenshotConceptTitle: "Scoped Operational Dataset Explorer",
    ctaLabel: "Review institutional reporting architecture",
    ctaHref: "/#book-demo",
    seoTitle: "School Analytics & Institutional Reporting — Arclivo",
    seoDescription:
      "Analyze attendance, collections, admissions, and academic progress inside role-scoped school intelligence dashboards.",
  },
  {
    id: "solutions-schools",
    category: "Solutions",
    displayName: "For Single Schools",
    creativeConcept: "The School Transformation Journey",
    shortDescription: "Tailored configuration journeys for Primary, Secondary, and Senior Secondary institutions.",
    longDescription:
      "Move step by step from scattered registers and manual websites to a cohesive, role-scoped school workspace aligned to your exact campus size.",
    route: "/solutions/schools",
    accentHex: "#334155",
    accentTintHex: "#F1F5F9",
    availability: "AVAILABLE",
    availabilityDetail: "Supports independent K-12 schools across configurable modules and optional branded websites.",
    targetAudience: ["Principals", "School Owners", "Trust Committees"],
    supportedUseCases: [
      "Select primary vs senior secondary configuration priorities",
      "Adopt administration, academics, and websites progressively",
      "Keep community tools accessible without overcomplicating faculty UX",
    ],
    relatedIds: ["school-erp", "website-builder", "solutions-school-groups"],
    illustrationAsset: "/marketing/illustrations/products/SchoolTransformation.svg",
    screenshotConceptTitle: "Institutional Rollout Blueprint",
    ctaLabel: "Discuss an onboarding sequence for your school",
    ctaHref: "/#book-demo",
    seoTitle: "Solutions for Schools — Arclivo School Cloud",
    seoDescription:
      "See how primary, secondary, and senior secondary schools adopt Arclivo across administration, learning, and public websites.",
  },
  {
    id: "solutions-school-groups",
    category: "Solutions",
    displayName: "For School Groups",
    creativeConcept: "The Connected Campus Network",
    shortDescription: "Unified central platform foundation preserving independent identity and boundaries per campus.",
    longDescription:
      "Operate multiple schools and branches from one centralized architecture where each institution keeps its own logo, custom domain, app identity, and isolated records.",
    route: "/solutions/school-groups",
    accentHex: "#0F172A",
    accentTintHex: "#BCE6CB",
    availability: "AVAILABLE",
    availabilityDetail: "Multi-school architecture, branch scoping, and independent white-label website & app configs implemented.",
    targetAudience: ["Education Trusts", "Managing Trustees", "Group IT Directors"],
    supportedUseCases: [
      "Give every sister school its own domain, template, and app brand",
      "Restrict local campus coordinators strictly to their assigned campus",
      "Provision standardized workflows from one platform foundation",
    ],
    relatedIds: ["solutions-schools", "mobile-apps", "analytics"],
    illustrationAsset: "/marketing/illustrations/products/MultiCampusNetwork.svg",
    screenshotConceptTitle: "Connected Campus Group Topology",
    ctaLabel: "Schedule an institutional consultation",
    ctaHref: "/#book-demo",
    seoTitle: "Solutions for School Groups & Multi-Campus Trusts — Arclivo",
    seoDescription:
      "Run multi-campus school groups on one platform while giving each school its own domain, branding, and tenant-isolated access.",
  },
];

// Repair any typo in relatedIds carefully: map canonical lookup safely.
export function getProductEntry(id: MarketingProductEntry["id"]): MarketingProductEntry {
  const found = marketingProductRegistry.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown product registry ID: ${id}`);
  }
  return found;
}

export function getRelatedProductEntries(
  ids: readonly MarketingProductEntry["id"][],
): MarketingProductEntry[] {
  return ids
    .map((id) => marketingProductRegistry.find((item) => item.id === id))
    .filter((item): item is MarketingProductEntry => Boolean(item));
}

export function buildProductPageMetadata(entry: MarketingProductEntry): Metadata {
  return {
    title: entry.seoTitle,
    description: entry.seoDescription,
    alternates: { canonical: entry.route },
    openGraph: {
      title: entry.seoTitle,
      description: entry.seoDescription,
      type: "website",
      siteName: "Arclivo School Cloud",
    },
    twitter: {
      card: "summary_large_image",
      title: entry.seoTitle,
      description: entry.seoDescription,
    },
  };
}
