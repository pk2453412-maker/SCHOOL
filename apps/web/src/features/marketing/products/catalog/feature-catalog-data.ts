import type { MarketingFeatureStatus } from "../../config/marketing-config";

export interface FeatureCatalogEntry {
  id: string;
  title: string;
  summary: string;
  explanation: string;
  productName: string;
  productRoute: string;
  status: MarketingFeatureStatus;
}

export interface FeatureCategoryGroup {
  id: string;
  number: string;
  name: string;
  lead: string;
  items: readonly FeatureCatalogEntry[];
}

/**
 * Grounded 16-category catalog mapped directly to verified monorepo modules.
 * Intentionally avoids inventing arbitrary Marketing metrics or unavailable counts.
 */
export const featureCatalogCategories: readonly FeatureCategoryGroup[] = [
  {
    id: "administration",
    number: "01",
    name: "Administration",
    lead: "Institutional configuration, multi-branch organization, and academic term governance.",
    items: [
      {
        id: "admin-branches",
        title: "Multi-Branch & Session Switching",
        summary: "Manage branches and lock historical academic sessions inside a unified school hierarchy.",
        explanation: "Branch-aware queries enforce explicit active session locks so closed terms cannot be quietly rewritten.",
        productName: "School ERP",
        productRoute: "/products/school-erp",
        status: "AVAILABLE",
      },
      {
        id: "admin-roles",
        title: "Granular Custom Role Matrix",
        summary: "Assign built-in or tailored school roles verified server-side on every mutation.",
        explanation: "Evaluates role boundaries across school, branch, class, subject, and linked-guardian scopes.",
        productName: "School ERP",
        productRoute: "/products/school-erp",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "admissions",
    number: "02",
    name: "Admissions",
    lead: "Enquiry capture, structured application stages, and verified cohort conversion.",
    items: [
      {
        id: "admissions-pipeline",
        title: "Application Stage Progression",
        summary: "Move prospective learners cleanly from campus inquiry through reviewed dossier to enrolled roll.",
        explanation: "Preserves applicant review notes and guardian verification prior to assigning admission numbers.",
        productName: "School ERP",
        productRoute: "/products/school-erp",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "students",
    number: "03",
    name: "Students",
    lead: "Comprehensive longitudinal records, sibling tracking, transfers, and promotions.",
    items: [
      {
        id: "students-dossier",
        title: "Student Lifecycle & Guardianship Links",
        summary: "Connect students with school-verified guardian accounts without surname guessing.",
        explanation: "Supports controlled transfers, cohort promotion previews, private file vaults, and safeguarding rules.",
        productName: "School ERP",
        productRoute: "/products/school-erp",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "academics",
    number: "04",
    name: "Academics",
    lead: "Classes, sections, teacher allocations, syllabus mapping, and clash detection.",
    items: [
      {
        id: "academics-timetable",
        title: "Timetable Clash & Substitution Solver",
        summary: "Detect double-booked classrooms or faculty periods before publishing term timetables.",
        explanation: "Integrates directly with approved staff leave applications to manage daily cover assignments.",
        productName: "School ERP",
        productRoute: "/products/school-erp",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "attendance",
    number: "05",
    name: "Attendance",
    lead: "Daily homeroom, period registers, employee presence, and correction audits.",
    items: [
      {
        id: "attendance-registers",
        title: "Explicit Unmarked vs Absent State Tracking",
        summary: "Keep unmarked registers cleanly separated from confirmed absences and approved leaves.",
        explanation: "Preserves timestamped revision logs whenever coordinators approve retrospective corrections.",
        productName: "Attendance & Leave",
        productRoute: "/products/attendance",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "examinations",
    number: "06",
    name: "Examinations",
    lead: "Exam scheduling, moderator locks, result computation, and report cards.",
    items: [
      {
        id: "exams-locks",
        title: "Locked Mark Approvals & Result Publishing",
        summary: "Restrict marks entry to assigned subject faculty and lock approved transcripts behind audit gates.",
        explanation: "Prevents missing marks from silently resolving as zero and excludes public class rankings.",
        productName: "Examinations",
        productRoute: "/products/examinations",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "learning",
    number: "07",
    name: "Learning",
    lead: "Digital classrooms, lesson progression, homework revisions, rubrics, and quizzes.",
    items: [
      {
        id: "lms-classrooms",
        title: "Lesson Units, Assignments & Server-Timed Quizzes",
        summary: "Deliver private files and multi-revision coursework tied straight into class rosters.",
        explanation: "Server deadlines cannot be reset on refresh and answer explanations obey explicit teacher release gates.",
        productName: "Learning Management",
        productRoute: "/products/lms",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "financial-management",
    number: "08",
    name: "Financial management",
    lead: "Minor-unit fee billing, concessions, official receipts, and double-entry books.",
    items: [
      {
        id: "finance-ledger",
        title: "Balanced Fee Ledgers & Official Receipts",
        summary: "Calculate tuition fees in integer minor units reconciled directly to double-entry journals.",
        explanation: "Receipts issue solely upon verified settlement while ignoring draft invoices cleanly.",
        productName: "Fees & Accounting",
        productRoute: "/products/finance",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "human-resources",
    number: "09",
    name: "Human resources",
    lead: "Staff onboarding, departments, leave balances, payroll preparation, and payslips.",
    items: [
      {
        id: "hr-payroll-sync",
        title: "Attendance-Linked Payroll & Private Payslips",
        summary: "Reconcile approved employee leave directly into structured monthly salary workflows.",
        explanation: "Maintains strict separation so salary documents remain visible solely to payroll officers and the staff member.",
        productName: "HR & Payroll",
        productRoute: "/products/hr-payroll",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "communication",
    number: "10",
    name: "Communication",
    lead: "In-app institutional messaging alongside configurable SMTP, SMS, and WhatsApp channels.",
    items: [
      {
        id: "comm-inbox",
        title: "Permission-Guarded Family Notices",
        summary: "Route school circulars and absence confirmations cleanly through verified recipient preferences.",
        explanation: "Protects minor accounts from unrestricted public messaging while keeping parent communication auditable.",
        productName: "Automation",
        productRoute: "/products/automation",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "school-operations",
    number: "11",
    name: "School operations",
    lead: "Library catalog, transport allocations, hostel beds, inventory ledgers, and front office.",
    items: [
      {
        id: "ops-circulation",
        title: "Library, Transport, Hostel & Non-Negative Stock",
        summary: "Prevent double-booked bed/route allocations and enforce append-only inventory movements.",
        explanation: "Gate pass verification and pickup authorizations depend cleanly on confirmed guardian records.",
        productName: "School ERP",
        productRoute: "/products/school-erp",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "website-management",
    number: "12",
    name: "Website management",
    lead: "Institutional templates, modular section designer, draft review, and custom domains.",
    items: [
      {
        id: "web-studio",
        title: "Twenty School Templates & Versioned Publishing",
        summary: "Draft updates safely offline, submit for approval, and serve over verified school hostnames.",
        explanation: "Includes SEO metadata builders, sitemaps, intake form blocks, and instantaneous version rollback.",
        productName: "Website Builder",
        productRoute: "/products/website-builder",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "mobile-experiences",
    number: "13",
    name: "Mobile experiences",
    lead: "School-locked Android APK builder architecture and Safari Home Screen PWA engine.",
    items: [
      {
        id: "mobile-whitelabel",
        title: "School-Branded Android APK & iPhone PWA Engine",
        summary: "Distribute dedicated school apps via the school website without public store reliance.",
        explanation:
          "White-label manifests, branding assets, QR posters, and JS bundle export are built in; signed native APK compilation and physical phone QA require external SDK/device provisioning.",
        productName: "Mobile Apps",
        productRoute: "/products/mobile-apps",
        status: "PREVIEW",
      },
    ],
  },
  {
    id: "automation",
    number: "14",
    name: "Automation",
    lead: "Condition-evaluated campus workflows, approvals, schedules, and retry queues.",
    items: [
      {
        id: "auto-dag",
        title: "Rule-Based Workflow Orchestration",
        summary: "Automate absence checks, scheduled reminders, and inquiry follow-ups idempotently.",
        explanation: "Executes structured conditions cleanly rather than unverified autonomous scripts.",
        productName: "Automation",
        productRoute: "/products/automation",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "reports",
    number: "15",
    name: "Reports",
    lead: "Multi-domain institutional datasets, metric tracking, and CSV formula protection.",
    items: [
      {
        id: "reports-analytics",
        title: "Role-Scoped Institutional Datasets & Exports",
        summary: "Explore attendance, receivable reconciliation, admissions, and academic progress securely.",
        explanation: "Escapes spreadsheet formula characters cleanly while limiting visibility strictly to permitted branches.",
        productName: "Analytics & Reports",
        productRoute: "/products/analytics",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "security",
    number: "16",
    name: "Security",
    lead: "Tenant isolation, PostgreSQL Row-Level Security, encrypted storage, and safeguarding.",
    items: [
      {
        id: "sec-isolation",
        title: "Multi-Tenant Row-Level Security & Storage Separation",
        summary: "Enforce school ID boundaries inside PostgreSQL transactions and private file streaming.",
        explanation: "Keeps public website media completely separated from confidential student records and keys.",
        productName: "Platform Overview",
        productRoute: "/product",
        status: "AVAILABLE",
      },
    ],
  },
];
