export interface RoleExperienceEntry {
  id: "leadership" | "teachers" | "students" | "parents" | "staff";
  roleTitle: string;
  number: string;
  headline: string;
  summary: string;
  dailyOutcomes: readonly string[];
  accessBoundary: string;
  portalPathLabel: string;
}

export const roleExperiences: readonly RoleExperienceEntry[] = [
  {
    id: "leadership",
    number: "01",
    roleTitle: "School Leadership",
    headline: "Maintain branch oversight without sacrificing record integrity.",
    summary:
      "Principals, directors, and school owners oversee institutional readiness, financial balance, staffing levels, and website publishing approvals from one role-scoped seat.",
    dailyOutcomes: [
      "Switch branches and review academic session status calmly",
      "Authorize examination result publications and website releases",
      "Monitor receivable reconciliations alongside payroll sign-offs",
    ],
    accessBoundary: "Restricted strictly to the school’s verified tenant boundary and explicit governance roles.",
    portalPathLabel: "/portal · Leadership Scope",
  },
  {
    id: "teachers",
    number: "02",
    roleTitle: "Teachers",
    headline: "Reclaim hours from administrative duplication back to teaching.",
    summary:
      "Faculty mark period attendance, post digital lessons, grade homework revisions with rubrics, and enter assessment marks solely for assigned classes.",
    dailyOutcomes: [
      "Daily timetable aligned directly to digital classrooms",
      "Fast period register with clear leave and holiday distinction",
      "Marks entry guarded automatically against unapproved post-lock edits",
    ],
    accessBoundary: "Teacher mutations are verified server-side against active class & subject allocations.",
    portalPathLabel: "/portal · Faculty Workspace",
  },
  {
    id: "students",
    number: "03",
    roleTitle: "Students",
    headline: "Follow lessons, deadlines, quizzes, and results in one calm rhythm.",
    summary:
      "Students check today’s periods, complete guided homework uploads, sit server-timed quizzes, and review published report cards.",
    dailyOutcomes: [
      "Clean subject organization with zero distracting clutter",
      "Private lesson documents and coursework feedback per revision",
      "Library loans, exam admit cards, and published scores together",
    ],
    accessBoundary: "School-provisioned accounts with safeguarding defaults and zero unrestricted minor self-signup.",
    portalPathLabel: "/portal/self-service · Student View",
  },
  {
    id: "parents",
    number: "04",
    roleTitle: "Parents & Guardians",
    headline: "Transparency across every verified child without school-office guesswork.",
    summary:
      "Parents switch cleanly between verified children, inspect daily attendance and homework expectations, and download official fee receipts.",
    dailyOutcomes: [
      "Verified parent–child bindings—never guessed by surname or phone number",
      "Installable school-branded mobile experience for daily updates",
      "Clear breakdown of paid receipts and upcoming fee installments",
    ],
    accessBoundary: "Parents see only verified guardian-linked records and cannot impersonate students in quizzes.",
    portalPathLabel: "/portal/self-service · Family View",
  },
  {
    id: "staff",
    number: "05",
    roleTitle: "Administrative Staff",
    headline: "Precision tools for accounts, HR, library, transport, and admissions desks.",
    summary:
      "Specialized staff workspaces enforce branch boundaries, inventory stock safeguards, and separation of duties across operational transactions.",
    dailyOutcomes: [
      "Double-entry receipts and non-negative inventory ledgers",
      "Barcode-ready library circulation and bed/route capacity rules",
      "Structured visitor and gate-pass workflows with guardian confirmation",
    ],
    accessBoundary: "Every staff role grants only explicit task permissions with audited change history.",
    portalPathLabel: "/portal · Operations Desks",
  },
];

export interface ConceptualAutomationFlow {
  id: "attendance-alert" | "fee-reminder";
  title: string;
  triggerLabel: string;
  description: string;
  disclaimer: string;
  steps: readonly { stage: string; label: string; detail: string }[];
}

export const conceptualAutomationFlows: readonly ConceptualAutomationFlow[] = [
  {
    id: "attendance-alert",
    title: "Morning Absence Confirmation Flow",
    triggerLabel: "Trigger: Morning Register Submitted",
    description:
      "When homeroom closes with a confirmed absence and no pre-approved leave on file, Arclivo validates guardian consent and dispatches the approved notice.",
    disclaimer: "Conceptual workflow illustration reflecting platform automation primitives.",
    steps: [
      { stage: "01 · Event", label: "Homeroom Marked Absent", detail: "Teacher submits verified register; unmarked rows excluded." },
      { stage: "02 · Condition", label: "Leave Cross-Check", detail: "System verifies no approved leave request covers today’s date." },
      { stage: "03 · Guardrail", label: "Guardian Consent & Template", detail: "Confirms verified guardian relationship and approved template." },
      { stage: "04 · Delivery", label: "In-App + Configured Channel", detail: "Logged with delivery state cleanly inside communication history." },
    ],
  },
  {
    id: "fee-reminder",
    title: "Structured Term Fee & Receipt Flow",
    triggerLabel: "Trigger: Invoice Due Window / Settlement",
    description:
      "Scheduled invoice reminders respect quiet hours while verified gateway settlements trigger ledger balancing and receipt publication without manual reconciliation.",
    disclaimer: "Conceptual workflow illustration reflecting fee & automation integration.",
    steps: [
      { stage: "01 · Trigger", label: "Due Date Schedule or Payment", detail: "Driven by authoritative invoice state inside minor-unit ledger." },
      { stage: "02 · Ledger", label: "Balanced Journal Posting", detail: "Verified payment creates balanced credit & debit entries idempotently." },
      { stage: "03 · Artifact", label: "Official Receipt PDF", detail: "Issued strictly after settlement confirmation—never on drafts." },
      { stage: "04 · Notify", label: "Parent Workspace Update", detail: "Verified guardians see updated balance and downloadable PDF immediately." },
    ],
  },
];

export interface InfrastructurePrinciple {
  code: string;
  title: string;
  summary: string;
  architecturalBasis: string;
}

export const infrastructurePrinciples: readonly InfrastructurePrinciple[] = [
  {
    code: "ARCH-01",
    title: "Centralized Engine, Strict Tenant Isolation",
    summary:
      "Every school runs inside one centralized platform backed by PostgreSQL Row-Level Security and composite tenant-safe foreign keys.",
    architecturalBasis: "Designed to prevent cross-school record leaks at both API authorization and database query scope.",
  },
  {
    code: "ARCH-02",
    title: "Server-Verified RBAC Across Every Workspace",
    summary:
      "Hiding a menu tab in the browser never governs access. Permissions, branch limits, and teacher class assignments are validated server-side.",
    architecturalBasis: "Granular built-in and custom role policies evaluated on every authenticated route and mutation.",
  },
  {
    code: "ARCH-03",
    title: "Protected Private Storage & Document Delivery",
    summary:
      "Public school images stay strictly separated from private student files, fee receipts, medical records, and educational PDFs.",
    architecturalBasis: "Authenticated internal file streaming validates tenant ownership and MIME signatures.",
  },
  {
    code: "ARCH-04",
    title: "Child Safeguarding by Default",
    summary:
      "Student profiles never expose public directories, minor accounts follow school provisioning rules, and guardian links require verification.",
    architecturalBasis: "Privacy-first architecture aligned around verifiable institutional trust rather than ad tracking.",
  },
];

export interface OnboardingStage {
  step: string;
  title: string;
  summary: string;
  deliverable: string;
}

export const onboardingJourneyStages: readonly OnboardingStage[] = [
  {
    step: "01",
    title: "Configure Your School",
    summary: "Establish campus branches, academic sessions, user roles, fee policies, and staff permissions cleanly.",
    deliverable: "Verified School Workspace & RBAC Registry",
  },
  {
    step: "02",
    title: "Launch School Website",
    summary: "Select an architectural website template, shape institutional pages, review drafts, and map your domain.",
    deliverable: "Published Custom-Domain School Website",
  },
  {
    step: "03",
    title: "Connect School Community",
    summary: "Invite parents, students, and educators via verified accounts and branded mobile web/app configuration.",
    deliverable: "Role-Scoped Portals & School App Identity",
  },
  {
    step: "04",
    title: "Operate with Clarity",
    summary: "Run daily classes, attendance, homework, balanced ledgers, and workflows from one connected system.",
    deliverable: "Ongoing Audited Multi-Term Operations",
  },
];

export interface EditorialFaqItem {
  id: string;
  question: string;
  answer: string;
}

export const editorialFaqItems: readonly EditorialFaqItem[] = [
  {
    id: "unified-codebase",
    question: "Why does Arclivo run every school from one unified platform instead of separate installs?",
    answer:
      "Maintaining one centralized Next.js and PostgreSQL architecture ensures every participating institution receives security patches, schema integrity, and module improvements together—while keeping each school’s records isolated via server authorization and Row-Level Security.",
  },
  {
    id: "school-branded-apps",
    question: "How do schools offer branded Android and iPhone experiences without managing app store accounts?",
    answer:
      "Arclivo configures unique branding per school so verified institutions can present an installable iPhone Safari Web App alongside an Android APK configuration directly from their own school website. Native APK release compilation requires a configured Android build environment per deployment.",
  },
  {
    id: "website-customization",
    question: "Can each school use its own custom domain and visual website identity?",
    answer:
      "Yes. Through the built-in Website Studio, schools start from twenty distinct architectural templates, customize approved color tokens and pages in draft mode, publish after review, and serve traffic on their verified domain without altering Arclivo’s core ERP.",
  },
  {
    id: "teacher-adoption",
    question: "Is onboarding practical for faculty and office staff who prefer simple tools?",
    answer:
      "Each role sees only the modules relevant to its daily responsibility. Teachers interact primarily with their timetable, homeroom register, lessons, and mark sheets rather than finance or system settings.",
  },
  {
    id: "data-ownership",
    question: "Who controls institutional student, family, and financial data?",
    answer:
      "Each school remains the institutional steward of its academic, employee, guardian, and fee records. Public websites never expose private student rosters, and role checks govern every internal view and export.",
  },
];
