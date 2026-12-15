export interface DocSectionGroup {
  id: string;
  title: string;
  description: string;
}

export interface DocHeadingBlock {
  id: string;
  heading: string;
  paragraphs: readonly string[];
  codeExample?: string;
  steps?: readonly string[];
}

export interface DocumentationArticle {
  slug: string;
  groupId:
    | "getting-started"
    | "administration"
    | "academics"
    | "finance"
    | "website-builder"
    | "mobile-experiences"
    | "security-and-access";
  title: string;
  summary: string;
  productLabel: string;
  versionLabel: string;
  lastReviewed: string;
  status: "PUBLISHED" | "DRAFT";
  previewNotice?: string;
  helpCanonicalSlug?: string;
  blocks: readonly DocHeadingBlock[];
  relatedSlugs: readonly string[];
}

export const DOC_SECTION_GROUPS: readonly DocSectionGroup[] = [
  { id: "getting-started", title: "Getting Started", description: "Platform overview, school workspace structure, access, and initial setup." },
  { id: "administration", title: "Administration", description: "School settings, academic sessions, classes, students, and employee directories." },
  { id: "academics", title: "Academics", description: "Subjects, conflict-free timetables, attendance states, exams, and LMS." },
  { id: "finance", title: "Finance", description: "Fee configuration, minor-unit student invoices, payment posting, and journals." },
  { id: "website-builder", title: "Website Builder", description: "Templates, branding, page editing, approvals, publishing, and custom domains." },
  { id: "mobile-experiences", title: "Mobile Experiences", description: "Android APK overview, installation/updates, and Safari iPhone PWA workflows." },
  { id: "security-and-access", title: "Security & Access", description: "Roles, server permissions, credentials, and multi-tenant isolation." },
] as const;

export const DOCUMENTATION_ARTICLES: readonly DocumentationArticle[] = [
  // 1. Getting Started (4)
  {
    slug: "getting-started/platform-overview",
    groupId: "getting-started",
    title: "Platform Overview",
    summary: "Understand how Arclivo unifies ERP records, school portals, public websites, and companion apps on one tenant-isolated architecture.",
    productLabel: "Core Architecture",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "one-record-model",
        heading: "Shared Institutional Record Architecture",
        paragraphs: [
          "Every educational entity inside Arclivo—branches, academic sessions, class rosters, attendance events, fee installments, and approved website circulars—binds to one canonical institutional school ID.",
          "Rather than syncing disparate third-party spreadsheets overnight, admissions conversions promote verified applicants straight into enrolled cohorts.",
        ],
      },
      {
        id: "role-workspaces",
        heading: "Public vs Authenticated Surfaces",
        paragraphs: [
          "Marketing studios (`/studio`, `/demo/school`, `/tools`) run isolated from live tenant databases. Production operational consoles under `/portal` require verified institutional credentials.",
        ],
      },
    ],
    relatedSlugs: ["getting-started/school-workspace", "security-and-access/user-roles"],
  },
  {
    slug: "getting-started/school-workspace",
    groupId: "getting-started",
    title: "School Workspace Model",
    summary: "How campus branches, active academic sessions, and closed-term locks scope daily school operations.",
    productLabel: "School ERP",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "branch-context",
        heading: "Campus & Academic Session Isolation",
        paragraphs: [
          "Institutions operating multiple campuses isolate daily rosters, registers, and collection vouchers by verified branch context.",
          "Historical academic years retain read-only archive protection so past exam scores and tuition journals cannot be altered silently.",
        ],
      },
    ],
    relatedSlugs: ["administration/academic-sessions", "getting-started/initial-configuration"],
  },
  {
    slug: "getting-started/account-access",
    groupId: "getting-started",
    title: "Account Access & Invitations",
    summary: "Role-scoped sign-in flows across school administrators, teachers, employees, students, and verified guardians.",
    productLabel: "Authentication",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    helpCanonicalSlug: "school-login-and-workspace-switching",
    blocks: [
      {
        id: "no-minor-self-signup",
        heading: "School-Provisioned Credential Discipline",
        paragraphs: [
          "Students and parents do not self-register via open public web forms; accounts activate strictly from institution-issued invitations tied to verified dossiers.",
        ],
      },
    ],
    relatedSlugs: ["security-and-access/account-security", "security-and-access/user-roles"],
  },
  {
    slug: "getting-started/initial-configuration",
    groupId: "getting-started",
    title: "Initial Configuration Sequence",
    summary: "Recommended setup sequence for academic years, branches, classes, subjects, fee heads, and roles.",
    productLabel: "School ERP",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "recommended-order",
        heading: "Clean Day-One Configuration Steps",
        paragraphs: [
          "Following a sequential dependency path prevents orphan class allocations or unlinked tuition invoices.",
        ],
        steps: [
          "Verify school code, primary campus branch, and active academic session dates.",
          "Configure standard classes, sections, and curriculum subjects.",
          "Assign staff RBAC roles and teacher section allocations.",
          "Define integer minor-unit fee categories and installment terms.",
        ],
      },
    ],
    relatedSlugs: ["administration/classes-and-sections", "finance/fee-configuration"],
  },

  // 2. Administration (5)
  {
    slug: "administration/school-settings",
    groupId: "administration",
    title: "School Settings Governance",
    summary: "Manage school display names, branding tokens, attendance marking policies, and operational defaults.",
    productLabel: "School ERP",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "scoped-settings",
        heading: "Institutional Configuration Boundary",
        paragraphs: [
          "School administrators govern academic naming, portal branding, and operational preferences without altering underlying platform billing or PostgreSQL schemas.",
        ],
      },
    ],
    relatedSlugs: ["administration/academic-sessions"],
  },
  {
    slug: "administration/academic-sessions",
    groupId: "administration",
    title: "Academic Sessions",
    summary: "Manage active school years, transition cohorts cleanly, and lock prior academic sessions.",
    productLabel: "School ERP",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "session-lifecycle",
        heading: "Active vs Closed Session Rules",
        paragraphs: [
          "Only verified institutional admins initialize upcoming terms. Closed terms preserve transcripts, attendance rates, and ledger histories as immutable historical archives.",
        ],
      },
    ],
    relatedSlugs: ["administration/classes-and-sections"],
  },
  {
    slug: "administration/classes-and-sections",
    groupId: "administration",
    title: "Classes and Sections",
    summary: "Define institutional grade hierarchies, homeroom sections, classroom capacities, and teacher allocations.",
    productLabel: "School ERP",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    helpCanonicalSlug: "class-section-and-subject-setup",
    blocks: [
      {
        id: "allocation-links",
        heading: "Allocating Sections Safely",
        paragraphs: [
          "Teacher permissions derive cleanly from active section and subject assignments rather than global edit access.",
        ],
      },
    ],
    relatedSlugs: ["academics/subjects", "academics/attendance"],
  },
  {
    slug: "administration/student-management",
    groupId: "administration",
    title: "Student & Guardian Management",
    summary: "Convert applications, maintain longitudinal student dossiers, and verify parent-child links explicitly.",
    productLabel: "School ERP",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    helpCanonicalSlug: "student-admission-and-conversion",
    blocks: [
      {
        id: "guardian-verification",
        heading: "Explicit Guardian Relationships",
        paragraphs: [
          "Parent access never relies on surname matching or shared phone heuristics—every link records explicit relationship verification.",
        ],
      },
    ],
    relatedSlugs: ["finance/student-invoices", "security-and-access/school-specific-data-access"],
  },
  {
    slug: "administration/employee-management",
    groupId: "administration",
    title: "Employee & Faculty Management",
    summary: "Onboard staff roles, link teaching qualifications, track leave balances, and isolate confidential payroll info.",
    productLabel: "HR & Payroll",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "payroll-isolation",
        heading: "Strict Separation of HR & Teaching Workspaces",
        paragraphs: [
          "General teaching credentials never expose staff compensation tables; confidential salary slips remain restricted strictly to the employee owner and authorized HR/Payroll operators.",
        ],
      },
    ],
    relatedSlugs: ["security-and-access/permissions"],
  },

  // 3. Academics (5)
  {
    slug: "academics/subjects",
    groupId: "academics",
    title: "Subjects & Curricula",
    summary: "Configure academic subjects per grade band and bind them cleanly to timetable periods and exams.",
    productLabel: "Academics",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "curriculum-binding",
        heading: "Subject Mapping Invariants",
        paragraphs: [
          "Each subject registers once per curriculum definition, preventing mismatched mark-sheet headers across parallel sections.",
        ],
      },
    ],
    relatedSlugs: ["academics/timetable", "academics/examinations"],
  },
  {
    slug: "academics/timetable",
    groupId: "academics",
    title: "Timetable & Clash Detection",
    summary: "Schedule weekly faculty and classroom slots with automated clash checks and leave substitution visibility.",
    productLabel: "Academics",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "clash-solver",
        heading: "Eliminating Double Bookings",
        paragraphs: [
          "Before term publication, the schedule validator catches duplicate faculty or laboratory assignments across overlapping periods.",
        ],
      },
    ],
    relatedSlugs: ["academics/attendance"],
  },
  {
    slug: "academics/attendance",
    groupId: "academics",
    title: "Attendance State Semantics",
    summary: "How Unmarked periods stay distinct from Present, Absent, Late, and Approved Leave across every campus wing.",
    productLabel: "Attendance",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "five-states",
        heading: "Five Explicit Attendance States",
        paragraphs: [
          "Unsubmitted rosters stay Unmarked instead of falsely alarming parents. Corrections after lock record attribution timestamps.",
        ],
        codeExample: "AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE' | 'UNMARKED'",
      },
    ],
    relatedSlugs: ["academics/timetable"],
  },
  {
    slug: "academics/examinations",
    groupId: "academics",
    title: "Examinations & Marks Moderation",
    summary: "Schedule assessments, preserve absent statuses without silent zeroing, moderate drafts, and publish official report cards.",
    productLabel: "Examinations",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "ab-vs-zero",
        heading: "Absent Assessments Remain Explicit ('AB')",
        paragraphs: [
          "Missing or medically excused papers stay marked AB rather than flattening averages silently via 0 substitution.",
          "Student and parent views render scores only once assessment moderators transition status to PUBLISHED.",
        ],
      },
    ],
    relatedSlugs: ["academics/learning-management"],
  },
  {
    slug: "academics/learning-management",
    groupId: "academics",
    title: "Learning Management (LMS)",
    summary: "Deliver structured unit lessons, versioned homework submissions with rubrics, and server-timed objective quizzes.",
    productLabel: "LMS",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "guardian-quiz-boundary",
        heading: "Classroom Submission Integrity",
        paragraphs: [
          "Students upload coursework directly into private school storage; parent portals can observe expectations and published feedback without submitting quizzes for the learner.",
        ],
      },
    ],
    relatedSlugs: ["academics/examinations"],
  },

  // 4. Finance (5)
  {
    slug: "finance/fee-configuration",
    groupId: "finance",
    title: "Fee Configuration & Concessions",
    summary: "Model tuition components, frequency terms, and institutional concessions cleanly in integer paise.",
    productLabel: "Fees & Accounting",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "minor-unit-currency",
        heading: "Zero Floating-Point Money Math",
        paragraphs: [
          "All school fee calculations operate in minor currency integer units (`BigInt` / paise), avoiding binary float rounding discrepancies.",
        ],
        codeExample: "netPayablePaise = grossFeePaise - concessionPaise // Exact integer subtraction",
      },
    ],
    relatedSlugs: ["finance/student-invoices"],
  },
  {
    slug: "finance/student-invoices",
    groupId: "finance",
    title: "Student Invoices",
    summary: "Issue installment fee invoices tied deterministically to term schedules and student enrollments.",
    productLabel: "Fees & Accounting",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "saas-separation",
        heading: "Institutional Tuition vs SaaS Billing Separation",
        paragraphs: [
          "Student tuition invoices exist cleanly inside school double-entry ledgers separate from Arclivo platform subscription invoices.",
        ],
      },
    ],
    relatedSlugs: ["finance/payment-records", "finance/receipts"],
  },
  {
    slug: "finance/payment-records",
    groupId: "finance",
    title: "Payment Records & Reconciliation",
    summary: "Record verified cash, cheque, or online gateway payments alongside idempotent double-entry posting.",
    productLabel: "Fees & Accounting",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "double-entry",
        heading: "Balanced Ledger Journals",
        paragraphs: [
          "Every settlement transaction posts matching debit and credit journal entries under ACID PostgreSQL transaction boundaries.",
        ],
      },
    ],
    relatedSlugs: ["finance/receipts"],
  },
  {
    slug: "finance/receipts",
    groupId: "finance",
    title: "Official Receipts",
    summary: "Generate monotonically sequenced tuition receipts accessible inside student and verified guardian portals.",
    productLabel: "Fees & Accounting",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "monotonic-numbers",
        heading: "Sequenced Receipt Discipline",
        paragraphs: [
          "Receipt serial identifiers are generated safely inside locked tenant transaction sequences to prevent collisions or gaps.",
        ],
      },
    ],
    relatedSlugs: ["finance/financial-reports"],
  },
  {
    slug: "finance/financial-reports",
    groupId: "finance",
    title: "Financial Reports & Safe Exports",
    summary: "Generate aged receivables, fee collection summaries, and formula-escaped spreadsheet downloads.",
    productLabel: "Fees & Accounting",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "csv-sanitization",
        heading: "Formula Injection Protection on Exports",
        paragraphs: [
          "Exported accounting worksheets neutralize leading formula triggers (`=`, `+`, `-`, `@`) cleanly before CSV assembly.",
        ],
      },
    ],
    relatedSlugs: ["finance/receipts"],
  },

  // 5. Website Builder (6)
  {
    slug: "website-builder/templates",
    groupId: "website-builder",
    title: "School Website Templates",
    summary: "Choose from 20 vetted school architecture templates calibrated for Day Schools, STEM, Montessori, Residential, and Multi-Branch trusts.",
    productLabel: "Website Builder",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "template-architecture",
        heading: "Structuring Institutional Identities Safely",
        paragraphs: [
          "Schools inherit accessible responsive grids while swapping branding tokens, crests, and pages inside `@arclivo/website-builder`.",
        ],
      },
    ],
    relatedSlugs: ["website-builder/branding", "website-builder/publishing"],
  },
  {
    slug: "website-builder/branding",
    groupId: "website-builder",
    title: "Website Branding & Contrast",
    summary: "Customize institutional school names, logos, typography pairings, and WCAG-verified foreground/background contrasts.",
    productLabel: "Website Builder",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "contrast-verification",
        heading: "Automated WCAG Palette Checks",
        paragraphs: [
          "Interactive theme normalization checks body and CTA contrast ratios cleanly via `auditThemeContrast()`.",
        ],
      },
    ],
    relatedSlugs: ["website-builder/page-management"],
  },
  {
    slug: "website-builder/page-management",
    groupId: "website-builder",
    title: "Page Management & Sections",
    summary: "Organize Admissions, Academics, Faculty, Gallery, Notices, and App Installation sections safely in draft state.",
    productLabel: "Website Builder",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "section-blocks",
        heading: "Curated Schema-Validated Sections",
        paragraphs: [
          "Every page compiles through validated Zod schemas—eliminating raw unsanitized HTML script injection across tenant portals.",
        ],
      },
    ],
    relatedSlugs: ["website-builder/preview"],
  },
  {
    slug: "website-builder/preview",
    groupId: "website-builder",
    title: "Isolated Preview Workspace",
    summary: "Inspect responsive breakpoints in isolated preview mode before requesting principal publication approval.",
    productLabel: "Website Builder",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "draft-hiding",
        heading: "Strict Draft vs Public Snapshot Isolation",
        paragraphs: [
          "Draft changes remain visible strictly inside authenticated studio tokens (`/preview/website/[token]`) and stay blocked from public tenant routes.",
        ],
      },
    ],
    relatedSlugs: ["website-builder/publishing"],
  },
  {
    slug: "website-builder/publishing",
    groupId: "website-builder",
    title: "Principal Approval & Publishing",
    summary: "Submit updated pages for institutional review and release immutable snapshots onto live school websites.",
    productLabel: "Website Builder",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "release-workflow",
        heading: "Rollback-Safe Immutable Snapshots",
        paragraphs: [
          "Publishing freezes a versioned ReleaseSnapshot record cleanly, allowing instant rollback if edits need revision.",
        ],
      },
    ],
    relatedSlugs: ["website-builder/custom-domains"],
  },
  {
    slug: "website-builder/custom-domains",
    groupId: "website-builder",
    title: "Custom Domains & TLS Verification",
    summary: "Map school apex or subdomain DNS records cleanly into Nginx routing with ACME certificate provisioning.",
    productLabel: "Website Builder",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "host-resolution",
        heading: "Strict Host Normalization & Certificate Provisioning",
        paragraphs: [
          "Domain resolution checks canonical hostnames via `@arclivo/domains` and requires verified DNS records prior to live activation.",
        ],
      },
    ],
    relatedSlugs: ["website-builder/publishing"],
  },

  // 6. Mobile Experiences (6 — all marked PREVIEW transparently!)
  {
    slug: "mobile-experiences/android-apk-overview",
    groupId: "mobile-experiences",
    title: "Android APK Overview",
    summary: "Understand school-specific signed Android package architecture delivered directly from your institution website.",
    productLabel: "Mobile Suite (Preview)",
    versionLabel: "v0.1.0-preview",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    previewNotice:
      "Architecture Preview: Per-school branding, package config, and integrity verification code exist in-monorepo; signed APK builds require dedicated Android build-host setup.",
    blocks: [
      {
        id: "android-design",
        heading: "Direct School Website Distribution Architecture",
        paragraphs: [
          "Each participating school pairs an isolated Android application identifier (`com.arclivolabs.school.<code_slug>`) rather than forcing parents through crowded vendor listings.",
        ],
      },
    ],
    relatedSlugs: ["mobile-experiences/android-installation", "mobile-experiences/iphone-pwa-overview"],
  },
  {
    slug: "mobile-experiences/android-installation",
    groupId: "mobile-experiences",
    title: "Android Installation Architecture",
    summary: "How signed school APK installers publish SHA-256 verification metadata onto the school website install page.",
    productLabel: "Mobile Suite (Preview)",
    versionLabel: "v0.1.0-preview",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    previewNotice:
      "Pending Android Build Host Commissioning: Installation documentation reflects implemented metadata routes rather than pre-compiled live binaries.",
    blocks: [
      {
        id: "apk-checksum",
        heading: "Checksum & School Lock Integrity",
        paragraphs: [
          "Public install pages only activate download links after release artifacts pass checksum verification in the build queue.",
        ],
      },
    ],
    relatedSlugs: ["mobile-experiences/android-updates"],
  },
  {
    slug: "mobile-experiences/android-updates",
    groupId: "mobile-experiences",
    title: "Android App Update Policy",
    summary: "How school applications check safe version constraints and communicate mandatory vs optional updates.",
    productLabel: "Mobile Suite (Preview)",
    versionLabel: "v0.1.0-preview",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    previewNotice: "Architecture Preview: Release update policy validated cleanly inside unit tests (`@arclivo/app-generator`).",
    blocks: [
      {
        id: "version-rules",
        heading: "Safe Rollout Verification",
        paragraphs: [
          "Updates evaluate numeric version codes cleanly and point devices solely to the institution's approved domain download channel.",
        ],
      },
    ],
    relatedSlugs: ["mobile-experiences/android-apk-overview"],
  },
  {
    slug: "mobile-experiences/iphone-pwa-overview",
    groupId: "mobile-experiences",
    title: "iPhone Safari PWA Overview",
    summary: "How iPhone and iPad users receive home-screen school web app access via Safari without fake IPA installers.",
    productLabel: "Mobile Suite (Preview)",
    versionLabel: "v0.1.0-preview",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    previewNotice:
      "Physical iPhone hardware Safari install authentication retention testing remains an open pre-release verification gate.",
    blocks: [
      {
        id: "pwa-truth",
        heading: "Honest Safari PWA Standards",
        paragraphs: [
          "Arclivo serves school-branded Web App Manifests scoped to the institution domain. Zero unapproved IPA packages or App Store claims are displayed.",
        ],
      },
    ],
    relatedSlugs: ["mobile-experiences/safari-installation"],
  },
  {
    slug: "mobile-experiences/safari-installation",
    groupId: "mobile-experiences",
    title: "Safari Home Screen Installation",
    summary: "Guided Share → Add to Home Screen steps presented cleanly on each school’s installation portal.",
    productLabel: "Mobile Suite (Preview)",
    versionLabel: "v0.1.0-preview",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    previewNotice: "Pending physical iOS Safari verification on production HTTPS domains.",
    blocks: [
      {
        id: "safari-steps",
        heading: "Three-Step Safari Guidance",
        paragraphs: [
          "Families open the school-specific launch URL in Safari and add the branded icon directly onto the device home screen.",
        ],
        steps: [
          "Open the institution's `/app` launch URL inside Safari on iPhone or iPad.",
          "Tap the Safari Share action icon at the bottom navigation bar.",
          "Select Add to Home Screen and confirm the school app name.",
        ],
      },
    ],
    relatedSlugs: ["mobile-experiences/mobile-troubleshooting"],
  },
  {
    slug: "mobile-experiences/mobile-troubleshooting",
    groupId: "mobile-experiences",
    title: "Mobile Readiness Troubleshooting",
    summary: "Verify domain HTTPS certificates, manifest icons, and school code locks when inspecting mobile companion state.",
    productLabel: "Mobile Suite (Preview)",
    versionLabel: "v0.1.0-preview",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "manifest-checks",
        heading: "Common Diagnostics",
        paragraphs: [
          "Safari Add-to-Home-Screen prompts require valid HTTPS domains and square raster PNG icons rather than inline SVGs.",
        ],
      },
    ],
    relatedSlugs: ["mobile-experiences/iphone-pwa-overview"],
  },

  // 7. Security and Access (4)
  {
    slug: "security-and-access/user-roles",
    groupId: "security-and-access",
    title: "Built-In & Custom User Roles",
    summary: "Understand separation between Platform Ops, School Owner, Principal, Admin, Teacher, Bursar, Parent, Student, and Employee.",
    productLabel: "Security",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "separation-of-duties",
        heading: "Platform vs Tenant Boundary",
        paragraphs: [
          "Platform administration tokens never casually browse confidential student dossiers or school ledger journals.",
        ],
      },
    ],
    relatedSlugs: ["security-and-access/permissions"],
  },
  {
    slug: "security-and-access/permissions",
    groupId: "security-and-access",
    title: "Server-Side Permission Enforcement",
    summary: "Why browser navigation states never determine authorization—every API mutation evaluates membership and permission scopes.",
    productLabel: "Security",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "server-verification",
        heading: "Fail-Closed Transaction Guards",
        paragraphs: [
          "API route handlers reject unauthenticated sessions and verify institutional permissions inside the active transaction boundary.",
        ],
      },
    ],
    relatedSlugs: ["security-and-access/school-specific-data-access"],
  },
  {
    slug: "security-and-access/account-security",
    groupId: "security-and-access",
    title: "Credential Recovery & Sessions",
    summary: "Session expiration, explicit revocation flows, and safe credential recovery without relying on student birthdates.",
    productLabel: "Security",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "recovery-rules",
        heading: "Time-Limited Reset Flows",
        paragraphs: [
          "Password recovery tokens expire cleanly after short intervals and invalidate prior compromised tokens upon password change.",
        ],
      },
    ],
    relatedSlugs: ["getting-started/account-access"],
  },
  {
    slug: "security-and-access/school-specific-data-access",
    groupId: "security-and-access",
    title: "School-Specific Data Access (PostgreSQL RLS)",
    summary: "How transaction-local settings and non-owner database roles block cross-tenant data leakage.",
    productLabel: "Security",
    versionLabel: "v0.1.0",
    lastReviewed: "2026-12-15",
    status: "PUBLISHED",
    blocks: [
      {
        id: "rls-execution",
        heading: "Row-Level Security Pattern",
        paragraphs: [
          "Application runtime connections use a non-superuser role without `BYPASSRLS`, scoping rows reliably per institutional transaction.",
        ],
        codeExample: "SELECT set_config('app.current_school_id', $schoolId, true);",
      },
    ],
    relatedSlugs: ["security-and-access/permissions"],
  },

  // Intentional Draft Doc (must NEVER appear on /docs or search!)
  {
    slug: "internal/unreleased-draft-guide",
    groupId: "security-and-access",
    title: "Internal Draft Security Protocol (Unpublished)",
    summary: "Must remain inaccessible until reviewed and approved.",
    productLabel: "Internal Draft",
    versionLabel: "draft",
    lastReviewed: "2026-12-15",
    status: "DRAFT",
    blocks: [],
    relatedSlugs: [],
  },
] as const;

export function listPublishedDocs(): DocumentationArticle[] {
  return DOCUMENTATION_ARTICLES.filter((doc) => doc.status === "PUBLISHED");
}

export function getPublishedDocBySlug(slug: string): {
  doc: DocumentationArticle;
  previous: DocumentationArticle | null;
  next: DocumentationArticle | null;
} | null {
  const published = listPublishedDocs();
  const idx = published.findIndex((item) => item.slug === slug);
  if (idx === -1) return null;
  return {
    doc: published[idx]!,
    previous: idx > 0 ? published[idx - 1]! : null,
    next: idx < published.length - 1 ? published[idx + 1]! : null,
  };
}
