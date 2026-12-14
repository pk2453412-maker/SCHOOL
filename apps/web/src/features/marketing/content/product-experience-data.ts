export interface ProductWorkspaceTab {
  id: "overview" | "academics" | "attendance" | "fees" | "learning" | "reports";
  label: string;
  code: string;
  headline: string;
  summary: string;
  keyControls: readonly string[];
  previewHeader: {
    routeTag: string;
    contextLabel: string;
    badgeText: string;
  };
  metrics: readonly { label: string; value: string; note: string }[];
  rows: readonly { title: string; subtitle: string; meta: string; tone: "cobalt" | "mint" | "amber" | "neutral" }[];
}

export const productExperienceTabs: readonly ProductWorkspaceTab[] = [
  {
    id: "overview",
    label: "School Overview",
    code: "ERP-01",
    headline: "One quiet control surface across branches, terms, and approvals.",
    summary:
      "Designed so principals and office coordinators never reconstruct operational status from disconnected chat threads or manual spreadsheets.",
    keyControls: [
      "Branch & academic session context switching",
      "Server-enforced approval workflows for marks, leave, and publishing",
      "Complete separation between academic, financial, and public website duties",
    ],
    previewHeader: {
      routeTag: "/portal/overview",
      contextLabel: "Sample Institutional Workspace · Illustrative Preview",
      badgeText: "Academic Term View",
    },
    metrics: [
      { label: "Core Modules Unified", value: "ERP + Portals", note: "Students, HR, Finance, LMS, Operations" },
      { label: "Tenant Boundary", value: "Row-Level", note: "School-scoped transactions on every query" },
      { label: "Portal Access", value: "5 Roles", note: "Admin, Teacher, Student, Parent, Staff" },
    ],
    rows: [
      { title: "Admission Intake Queue", subtitle: "Structured dossier checklists and seat transitions", meta: "Workflow Active", tone: "cobalt" },
      { title: "Branch Term Calibration", subtitle: "Periods, holiday calendar, and fee cycle linked", meta: "Session Locked", tone: "mint" },
      { title: "Pending Institutional Sign-offs", subtitle: "Website draft release & leave authorizations", meta: "Approval Gated", tone: "amber" },
    ],
  },
  {
    id: "academics",
    label: "Academics",
    code: "ACA-02",
    headline: "Structured classes, teacher allocations, and conflict-free schedules.",
    summary:
      "Keep departments aligned from class creation through syllabus milestones, timetable revisions, and examination publication.",
    keyControls: [
      "Subject-teacher scope bindings restrict edits to assigned sections",
      "Automated detection of room, period, and teacher clashes",
      "Immutable result versioning before report cards go live",
    ],
    previewHeader: {
      routeTag: "/portal/academics",
      contextLabel: "Academic Registry · Illustrative Timetable Matrix",
      badgeText: "Conflict Check Clear",
    },
    metrics: [
      { label: "Schedule Validation", value: "Zero Clashes", note: "Rooms, teachers, and cohorts verified" },
      { label: "Marks Governance", value: "Approval Lock", note: "Post-approval edits require audited correction" },
      { label: "Admit & Report Cards", value: "PDF Ready", note: "Released strictly on publication schedule" },
    ],
    rows: [
      { title: "08:30 – 09:15 · Mathematics", subtitle: "Grade 10-B · Room N-204 · Assigned Instructor", meta: "Regular Slot", tone: "cobalt" },
      { title: "09:20 – 10:05 · Applied Physics", subtitle: "Grade 10-B · Science Lab I · Lab Cohort", meta: "Lab Allocation", tone: "mint" },
      { title: "10:25 – 11:10 · English Literature", subtitle: "Grade 10-B · Library Annex · Substitute Verified", meta: "Substitute Covered", tone: "amber" },
    ],
  },
  {
    id: "attendance",
    label: "Attendance",
    code: "ATT-03",
    headline: "Distinguish unmarked registers, leave, and absences accurately.",
    summary:
      "Daily student and staff attendance feeds directly into parent transparency, academic eligibility rules, and payroll leave accounting.",
    keyControls: [
      "Explicit distinction between unmarked state and confirmed absence",
      "Teacher & coordinator correction history without silent overwrites",
      "Staff leave applications routed through department sign-off",
    ],
    previewHeader: {
      routeTag: "/portal/attendance",
      contextLabel: "Daily & Period Registers · Illustrative Matrix",
      badgeText: "Register State Explicit",
    },
    metrics: [
      { label: "Register States", value: "Explicit", note: "Present, Absent, Leave, Holiday, Unmarked" },
      { label: "Leave Policy", value: "Payroll Linked", note: "Approved vs unpaid leave reconciled cleanly" },
      { label: "Parent Visibility", value: "Live Sync", note: "Verified guardians inspect daily records" },
    ],
    rows: [
      { title: "Daily Homeroom Marking", subtitle: "Submitted by class advisor with timestamp stamp", meta: "Recorded", tone: "mint" },
      { title: "Medical Leave Request #L-18", subtitle: "Guardian attachment uploaded privately", meta: "Approved", tone: "cobalt" },
      { title: "Afternoon Lab Register", subtitle: "Scheduled period awaiting instructor submission", meta: "Unmarked", tone: "neutral" },
    ],
  },
  {
    id: "fees",
    label: "Fees",
    code: "FIN-04",
    headline: "Exact ledger arithmetic paired directly with double-entry books.",
    summary:
      "Replace manual receipt books with deterministic minor-unit fee billing, concession rules, and balanced accounting journals.",
    keyControls: [
      "Integer minor-unit calculations prevent rounding drift",
      "Idempotent online payment callbacks block duplicate ledger entries",
      "School student fee ledgers strictly isolated from SaaS billing",
    ],
    previewHeader: {
      routeTag: "/portal/finance",
      contextLabel: "Fees & Double-Entry Ledger · Illustrative Preview",
      badgeText: "Balanced Journals",
    },
    metrics: [
      { label: "Ledger Math", value: "Minor Units", note: "Exact integer paise/cents calculation" },
      { label: "Receipts", value: "Verified Only", note: "Draft invoices excluded from receipt issuance" },
      { label: "Accounting Sync", value: "Double-Entry", note: "Debits equal credits on every posting" },
    ],
    rows: [
      { title: "Term Fee Structure · Tuition + Lab", subtitle: "Installment schedule linked to cohort", meta: "Assigned", tone: "cobalt" },
      { title: "Payment Webhook Verification", subtitle: "Signature verified before receipt generation", meta: "Idempotent", tone: "mint" },
      { title: "Sibling Concession Adjustment", subtitle: "Reason-coded credit memo on student account", meta: "Audited", tone: "amber" },
    ],
  },
  {
    id: "learning",
    label: "Learning",
    code: "LMS-05",
    headline: "Clean digital classrooms anchored to your curriculum calendar.",
    summary:
      "Teachers curate structured chapters, share private lesson PDFs and video lessons, and run timed digital assessments without losing track of completions.",
    keyControls: [
      "Private tenant-scoped storage for notes, worksheets, and lessons",
      "Server-authoritative quiz timers immune to client reload resets",
      "Sanitized instructional blocks with moderated classroom comments",
    ],
    previewHeader: {
      routeTag: "/portal/learning",
      contextLabel: "Digital Classroom & Homework · Illustrative Preview",
      badgeText: "Revision Safe",
    },
    metrics: [
      { label: "Answer Security", value: "Server Held", note: "Correct options concealed until release rules pass" },
      { label: "Submissions", value: "Revisioned", note: "Resubmissions retain prior files safely" },
      { label: "Syllabus Progress", value: "Tracked", note: "Lesson opens separated from completions" },
    ],
    rows: [
      { title: "Chapter 03 · Watershed Systems", subtitle: "PDF note + recorded walkthrough hosted privately", meta: "Classroom Live", tone: "cobalt" },
      { title: "Weekly Problem Sheet", subtitle: "Supports camera photo, PDF, or workspace text", meta: "Due Tomorrow", tone: "amber" },
      { title: "Unit Evaluation Quiz", subtitle: "Randomized option order per student attempt", meta: "Timer Authoritative", tone: "mint" },
    ],
  },
  {
    id: "reports",
    label: "Reports",
    code: "ANA-06",
    headline: "Factual institutional clarity ready for board and trustee reviews.",
    summary:
      "Inspect structured institutional reports built cleanly from database-verified attendance, academic mastery, and operational ledgers.",
    keyControls: [
      "Formula-escaped CSV exports protect administrative workstations",
      "Strictly scoped datasets aligned to active user permissions",
      "No unverified projections or synthetic numbers in operational reports",
    ],
    previewHeader: {
      routeTag: "/portal/reports",
      contextLabel: "Institutional Reporting Desk · Illustrative Preview",
      badgeText: "Scoped Exports",
    },
    metrics: [
      { label: "Report Catalog", value: "Multi-Domain", note: "Academic, Attendance, Finance, HR, Ops" },
      { label: "Export Safety", value: "Escaped CSV", note: "Spreadsheet formula injection hardened" },
      { label: "Data Scope", value: "Authorized", note: "Restricted to permitted school branches" },
    ],
    rows: [
      { title: "Term Receivable Reconciliation", subtitle: "Matches fee receipts against posted ledger credits", meta: "Finance Report", tone: "cobalt" },
      { title: "Cohort Attendance Summary", subtitle: "Highlights confirmed absences vs approved leaves", meta: "Academic Report", tone: "mint" },
      { title: "Library & Asset Inventory Audit", subtitle: "Reconciles non-negative stock movements", meta: "Operations Report", tone: "neutral" },
    ],
  },
];
