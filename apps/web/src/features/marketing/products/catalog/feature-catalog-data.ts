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
 * Complete 15-category public capability index mapped directly to verified monorepo modules
 * and their Phase 2 marketing destinations.
 */
export const featureCatalogCategories: readonly FeatureCategoryGroup[] = [
  {
    id: "academics",
    number: "01",
    name: "Academics",
    lead: "Timetables, daily attendance, homework workflows, digital classrooms, and examination results.",
    items: [
      {
        id: "academics-timetable",
        title: "Timetable Clash & Substitution Solver",
        summary: "Detect double-booked classrooms or teacher periods before publishing term timetables.",
        explanation:
          "Combines class-section subject allocations with approved staff leave applications to manage daily proxy cover assignments cleanly.",
        productName: "Timetable Management",
        productRoute: "/products/timetable",
        status: "AVAILABLE",
      },
      {
        id: "attendance-registers",
        title: "Class Registers with Unmarked vs Absent Clarity",
        summary: "Keep unmarked morning registers clearly separated from confirmed absences and approved leaves.",
        explanation:
          "Supports homeroom and period-wise marking with timestamped revision history whenever coordinators approve retrospective corrections.",
        productName: "Attendance Management",
        productRoute: "/products/attendance",
        status: "AVAILABLE",
      },
      {
        id: "academics-homework",
        title: "Homework Distribution & Submission Review",
        summary: "Publish class assignments, set submission windows, and review attachments with structured feedback.",
        explanation:
          "Connects teacher evaluation notes directly to student and parent portals while tracking submission statuses per subject.",
        productName: "Homework & Assignments",
        productRoute: "/products/homework",
        status: "AVAILABLE",
      },
      {
        id: "exams-locks",
        title: "Examinations, Moderation Locks & Report Cards",
        summary: "Restrict marks entry to assigned subject teachers and lock moderated results before publishing.",
        explanation:
          "Keeps missing marks recorded as absent rather than converting them to zero, and formats printable report cards across CBSE, ICSE, and state patterns.",
        productName: "Examinations & Report Cards",
        productRoute: "/products/examinations",
        status: "AVAILABLE",
      },
      {
        id: "lms-classrooms",
        title: "Lesson Units, Study Materials & Timed Quizzes",
        summary: "Organize syllabus chapters, share private files, and conduct server-timed online assessments.",
        explanation:
          "Enforces submission deadlines server-side so timers cannot be reset by refreshing, with release gates on answer explanations.",
        productName: "Digital Classroom",
        productRoute: "/products/lms",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "administration",
    number: "02",
    name: "Administration",
    lead: "Multi-branch governance, admission pipelines, academic sessions, and institutional role boundaries.",
    items: [
      {
        id: "admin-branches",
        title: "Multi-Branch & Session Switching",
        summary: "Manage multiple school branches and lock closed academic sessions inside one hierarchy.",
        explanation:
          "Branch-aware scoping keeps campus records cleanly separated for principals while giving trust directors consolidated cross-branch reporting.",
        productName: "Multi-Branch Management",
        productRoute: "/products/multi-branch",
        status: "AVAILABLE",
      },
      {
        id: "admissions-pipeline",
        title: "Admission Enquiries & Application Review",
        summary: "Track prospective students from front-desk enquiry through document verification to confirmed enrolment.",
        explanation:
          "Maintains guardian intake notes, category rules, and admission register records before assigning permanent student numbers.",
        productName: "Admissions Management",
        productRoute: "/products/admissions",
        status: "AVAILABLE",
      },
      {
        id: "admin-roles",
        title: "Portal Role Separation & Approval Controls",
        summary: "Assign built-in or tailored staff roles enforced server-side across every workflow.",
        explanation:
          "Enforces strict boundaries across branch, class, subject, finance desk, and verified guardian scopes.",
        productName: "School ERP",
        productRoute: "/products/school-erp",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "finance",
    number: "03",
    name: "Finance",
    lead: "Fee schedules, concessions, official receipts, dues follow-up, and institutional accounting.",
    items: [
      {
        id: "finance-ledger",
        title: "Student Fee Ledgers, Concessions & Official Receipts",
        summary: "Configure class-wise instalments, sibling or merit concessions, and print sequential receipts upon settlement.",
        explanation:
          "Computes charges cleanly in integer minor units reconciled into double-entry fee ledgers without drafting unverified receipts.",
        productName: "Fees & Finance",
        productRoute: "/products/fees-finance",
        status: "AVAILABLE",
      },
      {
        id: "finance-reconciliation",
        title: "Counter Cashbooks, Expense Vouchers & Reconciliation",
        summary: "Audit daily counter collections across cash, UPI/cheque references, and bank settlement summaries.",
        explanation:
          "Tracks pending dues by class, payment head, and family account with exportable summaries for school trustees and auditors.",
        productName: "Fees & Finance",
        productRoute: "/products/fees-finance",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "human-resources",
    number: "04",
    name: "Human Resources",
    lead: "Staff directories, leave approvals, monthly payroll runs, and private salary slips.",
    items: [
      {
        id: "hr-payroll-sync",
        title: "Attendance-Linked Payroll & Private Payslips",
        summary: "Reconcile approved employee leave directly into structured monthly salary registers.",
        explanation:
          "Keeps salary calculations and downloadable monthly payslips restricted strictly to authorized payroll officers and the individual staff member.",
        productName: "HR & Payroll",
        productRoute: "/products/hr-payroll",
        status: "AVAILABLE",
      },
      {
        id: "hr-leave-directory",
        title: "Department Directory & Leave Workflow",
        summary: "Manage teaching and non-teaching staff profiles, joining records, and multi-stage leave requests.",
        explanation:
          "Feeds approved teacher absence straight into the daily timetable substitution desk.",
        productName: "HR & Payroll",
        productRoute: "/products/hr-payroll",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "student-services",
    number: "05",
    name: "Student Services",
    lead: "Longitudinal student dossiers, guardian links, medical notes, promotions, and alumni history.",
    items: [
      {
        id: "students-dossier",
        title: "Student Information Profiles & Guardian Linking",
        summary: "Maintain verified student dossiers, house/section assignments, sibling links, and document vaults.",
        explanation:
          "Links mothers, fathers, and authorized guardians explicitly through school verification rather than surname matching.",
        productName: "Student Management",
        productRoute: "/products/student-management",
        status: "AVAILABLE",
      },
      {
        id: "students-promotion",
        title: "Annual Section Promotion & Transfer Records",
        summary: "Promote passing cohorts across academic sessions while archiving historical class rolls intact.",
        explanation:
          "Supports section transfers, withdrawal clearances, and health or counsellor notes with restricted staff visibility.",
        productName: "Student Management",
        productRoute: "/products/student-management",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "communication",
    number: "06",
    name: "Communication",
    lead: "In-app circulars, role-targeted announcements, and configurable external messaging channels.",
    items: [
      {
        id: "comm-inbox",
        title: "Circulars, Notices & Parent Communication History",
        summary: "Publish school-wide or section-specific notices with verified guardian delivery tracking in app.",
        explanation:
          "In-app notices and portal circulars are built in; external SMTP email, SMS, and WhatsApp gateways activate when connected to the school's provider credentials.",
        productName: "School Communication",
        productRoute: "/products/communication",
        status: "AVAILABLE",
      },
      {
        id: "auto-dag",
        title: "Rule-Based School Workflow Triggers",
        summary: "Route scheduled fee reminders, enquiry follow-ups, and absence notices reliably across teams.",
        explanation:
          "Runs transparent condition-checked workflows with traceable execution logs.",
        productName: "Workflow Automation",
        productRoute: "/products/automation",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "transport",
    number: "07",
    name: "Transport",
    lead: "Bus routes, stops, vehicle compliance records, driver allocation, and trip checklists.",
    items: [
      {
        id: "transport-routes",
        title: "Route, Stop & Student Transport Allocation",
        summary: "Assign students to morning and afternoon bus routes, designated pickup points, and route fee slabs.",
        explanation:
          "Supports route manifests, driver trip checklists, and guardian pickup rules; optional live GPS hardware integrates separately when configured.",
        productName: "Transport Management",
        productRoute: "/products/transport",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "hostel",
    number: "08",
    name: "Hostel",
    lead: "Residential blocks, room and bed allocation, warden roll call, and visitor registers.",
    items: [
      {
        id: "hostel-blocks",
        title: "Buildings, Room Capacities & Bed Allocation",
        summary: "Allocate residential students to specific rooms and bunks while preventing double assignments.",
        explanation:
          "Pairs daily warden attendance with parent gate-pass approvals, visitor check-in logs, and boarding fee reconciliation.",
        productName: "Hostel Management",
        productRoute: "/products/hostel",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "library",
    number: "09",
    name: "Library",
    lead: "Book cataloguing, barcode labels, member circulation, renewals, and overdue tracking.",
    items: [
      {
        id: "library-circulation",
        title: "ISBN Catalogue, Barcode Issue & Return Desk",
        summary: "Manage physical titles, accession copies, barcode issue/return scans, and student borrow limits.",
        explanation:
          "Supports reservations, overdue fine calculation, and annual shelf stock verification reports.",
        productName: "Library Management",
        productRoute: "/products/library",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "inventory",
    number: "10",
    name: "Inventory",
    lead: "Store stock ledgers, purchase orders, department issuances, and institutional asset registers.",
    items: [
      {
        id: "inventory-stock",
        title: "Non-Negative Store Stock & Asset Allocation",
        summary: "Track books, uniforms, lab consumables, and sports equipment across append-only stock ledgers.",
        explanation:
          "Records vendor purchase orders, receipts, and department issuances while maintaining custodial campus asset registers without automated statutory tax depreciation.",
        productName: "Inventory Management",
        productRoute: "/products/inventory",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "documents",
    number: "11",
    name: "Documents",
    lead: "Batch ID card printing, transfer certificates, bonafide letters, and custom document templates.",
    items: [
      {
        id: "documents-studio",
        title: "Student & Staff ID Cards & Certificate Studio",
        summary: "Generate front-and-back photo ID cards, transfer certificates, and bonafide letters from live student records.",
        explanation:
          "Auto-populates verified admission numbers, dates of birth in words, parent names, and authorized signatory blocks ready for print.",
        productName: "ID Cards & Certificates",
        productRoute: "/products/documents",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "mobile-experience",
    number: "12",
    name: "Mobile Experience",
    lead: "School-branded Android APK packaging and iPhone Safari Home Screen web apps.",
    items: [
      {
        id: "mobile-whitelabel",
        title: "School-Branded Android APK & iPhone PWA Engine",
        summary: "Provide parents, students, and teachers with school-named mobile access without public app store clutter.",
        explanation:
          "Generates school-specific branding configs, QR posters, and web manifests in software; signed Android APK compilation requires configured build credentials.",
        productName: "Mobile Application",
        productRoute: "/products/mobile-app",
        status: "PREVIEW",
      },
    ],
  },
  {
    id: "website-management",
    number: "13",
    name: "Website Management",
    lead: "Public school website templates, admission enquiry capture, galleries, and notice boards.",
    items: [
      {
        id: "web-studio",
        title: "School Website Builder & Admission Intake",
        summary: "Publish an institutional website under your school name with enquiry forms routed straight to admissions.",
        explanation:
          "Includes draft-to-publish editorial review, gallery blocks, academic pages, public circulars, and custom domain binding.",
        productName: "School Website",
        productRoute: "/products/school-website",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "reporting",
    number: "14",
    name: "Reporting",
    lead: "Branch dashboards, attendance trends, receivable aging, academic summaries, and safe exports.",
    items: [
      {
        id: "reports-analytics",
        title: "Institutional Reports & Role-Scoped Exports",
        summary: "Monitor attendance patterns, fee collection against budget, admission funnel velocity, and exam outcomes.",
        explanation:
          "Enforces formula-safe CSV generation and restricts analytics strictly to permitted school branches and user roles.",
        productName: "Analytics & Reporting",
        productRoute: "/products/analytics",
        status: "AVAILABLE",
      },
    ],
  },
  {
    id: "security",
    number: "15",
    name: "Security",
    lead: "Multi-tenant data separation, scoped file access, role enforcement, and activity audit trails.",
    items: [
      {
        id: "sec-isolation",
        title: "School Data Separation & Role-Based Access Control",
        summary: "Isolate each school's student, finance, and staff data strictly behind authenticated role boundaries.",
        explanation:
          "Keeps public website media separated from private student vaults and preserves immutable audit logs for sensitive changes.",
        productName: "Security & Trust",
        productRoute: "/security",
        status: "AVAILABLE",
      },
    ],
  },
];
