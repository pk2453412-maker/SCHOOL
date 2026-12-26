import type { EditorialPhotoKey } from "../content/editorial-photos";

export interface BlogTopic {
  slug: string;
  label: string;
  description: string;
}

export interface BlogSection {
  id: string;
  heading: string;
  paragraphs: readonly string[];
  checklist?: readonly string[];
}

export interface BlogArticleEntry {
  slug: string;
  topicSlug: string;
  title: string;
  subtitle: string;
  summary: string;
  attribution: string;
  coverPhoto: EditorialPhotoKey;
  featured?: boolean;
  sections: readonly BlogSection[];
  relatedProducts: readonly { label: string; href: string }[];
  relatedSlugs: readonly string[];
  readingMinutes: number;
}

function estimateReadingMinutes(sections: readonly BlogSection[]): number {
  const words = sections.reduce((sum, sec) => {
    const pWords = sec.paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
    const cWords = (sec.checklist ?? []).join(" ").split(/\s+/).filter(Boolean).length;
    return sum + sec.heading.split(/\s+/).length + pWords + cWords;
  }, 0);
  return Math.max(3, Math.ceil(words / 170));
}

export const blogTopics: readonly BlogTopic[] = [
  {
    slug: "selection-implementation",
    label: "Selection & Rollout",
    description: "Evaluating school software, replacing spreadsheets, and preparing campus data.",
  },
  {
    slug: "academics-classroom",
    label: "Academics & Teachers",
    description: "Digital attendance registers, exam moderation, report cards, and teacher tooling.",
  },
  {
    slug: "administration-finance",
    label: "Administration & Fees",
    description: "Student records, structured tuition ledgers, receipts, and branch coordination.",
  },
  {
    slug: "families-communication",
    label: "Parents & Communication",
    description: "Clear circulars, notice hygiene, and reducing dependency on chat groups.",
  },
] as const;

type RawBlogInput = Omit<BlogArticleEntry, "readingMinutes">;

const RAW_BLOG_ARTICLES: readonly RawBlogInput[] = [
  {
    slug: "how-to-choose-school-management-software",
    topicSlug: "selection-implementation",
    title: "How to Choose School Management Software",
    subtitle: "What school owners, principals, and bursars should inspect before selecting an ERP platform.",
    summary:
      "Evaluate tenant isolation, fee ledger math, teacher usability, and website integration cleanly before committing your academic calendar to any vendor.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "school-erp-evaluation",
    featured: true,
    relatedProducts: [
      { label: "Complete School ERP", href: "/products/school-erp" },
      { label: "ERP Readiness Assessment", href: "/tools/erp-selector" },
    ],
    relatedSlugs: [
      "preparing-a-school-for-erp-implementation",
      "moving-school-administration-away-from-spreadsheets",
    ],
    sections: [
      {
        id: "start-with-daily-roles",
        heading: "Start With Daily Classroom and Office Routines",
        paragraphs: [
          "During a product demonstration, it is easy to focus on summary charts while overlooking how fast a homeroom teacher can record morning attendance or how clearly an accounts clerk issues a partial-fee receipt.",
          "Invite at least one class teacher, one front-desk coordinator, and the school accountant into evaluation sessions. Ask to perform everyday workflows such as converting an enquiry to an admission roll, marking a student late without calling parents unnecessarily, or generating a Transfer Certificate.",
        ],
        checklist: [
          "Confirm admissions enquiries carry straight into active student files without re-typing.",
          "Verify whether class teachers see a focused workspace without billing clutter.",
          "Check if unmarked attendance stays visually separate from confirmed absences.",
        ],
      },
      {
        id: "inspect-financial-architecture",
        heading: "Check How the System Handles Fee Ledgers and Sessions",
        paragraphs: [
          "Fee discrepancies usually surface months after rollout when sibling concessions, mid-year transport stops, or bounced cheques need adjustment. Confirm that every settled payment generates sequential official receipts without altering historical academic session records.",
          "Also check whether the platform separates public school website management from confidential student records and staff payroll.",
        ],
      },
      {
        id: "ask-about-data-ownership",
        heading: "Clarify School Data Separation and Exit Exports",
        paragraphs: [
          "A multi-tenant school platform should keep every school's records strictly partitioned inside database boundaries and allow structured class list and ledger exports without spreadsheet formula hazards.",
        ],
      },
    ],
  },
  {
    slug: "practical-guide-to-digital-school-attendance",
    topicSlug: "academics-classroom",
    title: "A Practical Guide to Digital School Attendance",
    subtitle: "Separating unmarked homerooms from confirmed absences across the school morning.",
    summary:
      "How reliable register states, late-arrival logging, and leave pre-approvals improve school accuracy between 08:30 AM assembly and morning reporting.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "teacher-classroom-attendance",
    featured: true,
    relatedProducts: [
      { label: "Attendance Management", href: "/products/attendance" },
      { label: "Solutions for Principals", href: "/solutions/principals" },
    ],
    relatedSlugs: [
      "what-teachers-need-from-a-school-management-app",
      "improving-communication-between-schools-and-parents",
    ],
    sections: [
      {
        id: "unmarked-is-not-absent",
        heading: "Why Unmarked Must Never Equal Absent",
        paragraphs: [
          "In poorly designed software, any class register not submitted by a fixed deadline defaults all learners to Absent. That single oversight causes anxious telephone calls from parents whose children are sitting right inside class.",
          "Explicit status separation—Present, Confirmed Absent, Late Arrival, Excused Leave, and Unmarked—allows principals to notice simply that a substitute teacher has not yet opened the register for Period 1.",
        ],
      },
      {
        id: "morning-workflow",
        heading: "Keep Homeroom Marking Under Sixty Seconds",
        paragraphs: [
          "Pre-populating approved medical leaves and defaulting active students cleanly with a rapid single-tap exception list helps faculty settle homerooms and start teaching on schedule.",
        ],
        checklist: [
          "Pre-populate guardian-requested leaves approved prior to assembly.",
          "Record retrospective time-stamped audit trails when front desk verifies late bus arrivals.",
          "Keep attendance corrections locked behind academic coordinator confirmation after window close.",
        ],
      },
    ],
  },
  {
    slug: "managing-school-fees-and-outstanding-payments",
    topicSlug: "administration-finance",
    title: "Managing School Fees and Outstanding Payments",
    subtitle: "Practical accounts discipline for quarterly instalments, sibling concessions, and receipts.",
    summary:
      "Organize tuition heads, transport slabs, manual concessions, and pending dues without mismatched counter cashbooks or public student embarrassment.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "school-finance-office",
    relatedProducts: [
      { label: "Fees & Finance Management", href: "/products/fees-finance" },
      { label: "Solutions for Accountants", href: "/solutions/accountants" },
    ],
    relatedSlugs: [
      "moving-school-administration-away-from-spreadsheets",
      "how-to-choose-school-management-software",
    ],
    sections: [
      {
        id: "structure-installments-clearly",
        heading: "Structure Fee Heads and Concessions Clearly",
        paragraphs: [
          "Indian K-12 institutions frequently pair tuition quarters with annual science laboratory fees, optional bus zone charges, or hostel boarding bills. Treating each head distinctly inside one student invoice keeps counter receipts transparent to families.",
          "Whenever sibling rebates, staff-ward waivers, or merit scholarships are granted, record the waiver amount alongside an authorizing coordinator remark rather than altering the base tuition schedule.",
        ],
        checklist: [
          "Use sequential, non-reusable receipt numbering tied directly to confirmed settlement.",
          "Keep cheques in pending clearance status until bank realization is confirmed.",
          "Separate internal vendor expenses cleanly from student fee cashbooks.",
        ],
      },
      {
        id: "respectful-followup",
        heading: "Keep Dues Follow-Up Private Between School and Guardian",
        paragraphs: [
          "Pending instalment notices belong strictly on verified guardian accounts and private administrative due lists—never disclosed publicly on student boards or allowed to block hall admit cards automatically.",
        ],
      },
    ],
  },
  {
    slug: "preparing-a-school-for-erp-implementation",
    topicSlug: "selection-implementation",
    title: "Preparing a School for ERP Implementation",
    subtitle: "A step-by-step data and departmental readiness checklist before opening a new digital term.",
    summary:
      "Clean admission numbers, guardian phone numbers, section rosters, and fee structures determine whether ERP rollout feels smooth for teachers and parents.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "digital-school-management",
    relatedProducts: [
      { label: "Implementation Journey", href: "/implementation" },
      { label: "School Readiness Check", href: "/tools/readiness" },
    ],
    relatedSlugs: [
      "organising-student-records-digitally",
      "moving-school-administration-away-from-spreadsheets",
    ],
    sections: [
      {
        id: "clean-master-records",
        heading: "Before Importing Records, Reconcile Master Identifiers",
        paragraphs: [
          "Before introducing a new school management system, prepare your class lists, student records, staff details, and existing fee structures. Most implementation delays happen because one student carries two slightly different admission numbers between the front office and accounts.",
        ],
        checklist: [
          "Finalize unique admission numbers for all active continuing learners.",
          "Verify active parent telephone numbers and sibling links explicitly.",
          "List exact classes, sections, subjects, and assigned teachers for the upcoming session.",
          "Lock current opening fee balances per student prior to issuing fresh term invoices.",
        ],
      },
      {
        id: "sequence-departments",
        heading: "Roll Out by Operational Dependence",
        paragraphs: [
          "Bring admissions, student records, and class sections live first, followed closely by daily attendance registers and fee counters. Academic homework, library barcoding, and school website enhancements layer naturally over clean foundational data.",
        ],
      },
    ],
  },
  {
    slug: "improving-communication-between-schools-and-parents",
    topicSlug: "families-communication",
    title: "Improving Communication Between Schools and Parents",
    subtitle: "Replacing noisy messaging threads with traceable, grade-targeted circulars.",
    summary:
      "How organized school noticeboards, verified guardian links, and clear homework schedules build consistent trust with families.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "parent-school-connection",
    relatedProducts: [
      { label: "School Communication", href: "/products/communication" },
      { label: "Solutions for Parents", href: "/solutions/parents" },
    ],
    relatedSlugs: [
      "what-teachers-need-from-a-school-management-app",
      "practical-guide-to-digital-school-attendance",
    ],
    sections: [
      {
        id: "separate-official-notices",
        heading: "Keep Official Circulars Out of Casual Chat Groups",
        paragraphs: [
          "When PTM timings, holiday changes, and exam guidelines share space inside informal messenger threads, parents miss crucial attachments or act on cropped forwards. Dedicated notice history keeps official circulars searchable alongside past archives.",
        ],
      },
      {
        id: "one-login-multiple-children",
        heading: "Make Sibling Tracking Effortless",
        paragraphs: [
          "Parents with children in Class III and Class VIII should switch seamlessly inside one guardian login to inspect homework, attendance, and bus timings without maintaining multiple passwords.",
        ],
      },
    ],
  },
  {
    slug: "organising-student-records-digitally",
    topicSlug: "administration-finance",
    title: "Organising Student Records Digitally",
    subtitle: "Designing durable student dossiers from admissions intake through alumni records.",
    summary:
      "Centralize academic rolls, guardian verifications, health notes, ID cards, and certificate generation in one auditable longitudinal record.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "school-admissions-desk",
    relatedProducts: [
      { label: "Student Management (SIS)", href: "/products/student-management" },
      { label: "ID Cards & Certificates", href: "/products/documents" },
    ],
    relatedSlugs: [
      "preparing-a-school-for-erp-implementation",
      "moving-school-administration-away-from-spreadsheets",
    ],
    sections: [
      {
        id: "beyond-name-columns",
        heading: "Keep Confidential and Daily Academic Fields Properly Scoped",
        paragraphs: [
          "A student record serves multiple teams simultaneously. Classroom teachers need section lists and emergency contacts; clinic nurses need allergy records; accounts staff need concession notes. Keeping every category scoped behind role permissions prevents accidental over-sharing.",
        ],
        checklist: [
          "Link mothers, fathers, and guardians explicitly instead of surname matching.",
          "Archive past academic sessions read-only once students promote to the next grade.",
          "Populate Transfer Certificates and Bonafide letters directly from verified master records.",
        ],
      },
    ],
  },
  {
    slug: "preparing-examination-results-and-report-cards",
    topicSlug: "academics-classroom",
    title: "Preparing Examination Results and Report Cards",
    subtitle: "Structured marks entry, moderation review, and timely report card release.",
    summary:
      "Avoid missing marks accidentally becoming zero and keep exam review orderly before families access term transcripts.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "school-assessment-classroom",
    relatedProducts: [
      { label: "Examinations & Report Cards", href: "/products/examinations" },
      { label: "Timetable Management", href: "/products/timetable" },
    ],
    relatedSlugs: [
      "practical-guide-to-digital-school-attendance",
      "what-teachers-need-from-a-school-management-app",
    ],
    sections: [
      {
        id: "preserve-absent-distinction",
        heading: "Never Collapse Missing Assessments Into Zero",
        paragraphs: [
          "When a student misses a paper due to medical leave, recording zero distorts cohort averages and marksheets. Explicit Absent flags preserve genuine assessment accuracy while coordinators sign off prior to result publication.",
        ],
        checklist: [
          "Restrict mark sheet entry strictly to teachers assigned to that section and subject.",
          "Lock marks once department moderation completes prior to report card generation.",
          "Omit punitive peer class rank tables where institutional policy favors wholesome progress views.",
        ],
      },
    ],
  },
  {
    slug: "managing-multiple-school-branches",
    topicSlug: "administration-finance",
    title: "Managing Multiple School Branches",
    subtitle: "Balancing consolidated management visibility with campus-level autonomy.",
    summary:
      "Operate sister schools and regional campuses across one shared core while keeping individual fee books, timetables, and websites separate.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "campus-network-modern",
    relatedProducts: [
      { label: "Multi-Branch Management", href: "/products/multi-branch" },
      { label: "Solutions for Multi-Branch Schools", href: "/solutions/multi-branch-schools" },
    ],
    relatedSlugs: [
      "how-to-choose-school-management-software",
      "managing-school-fees-and-outstanding-payments",
    ],
    sections: [
      {
        id: "autonomy-and-oversight",
        heading: "Give Principals Local Authority and Trustees Clear Visibility",
        paragraphs: [
          "A primary campus and a residential senior secondary wing rarely share identical bell timings, bus corridors, or tuition slabs. A clean multi-branch system scopes daily transactions strictly per branch while aggregating attendance, admissions, and collections for trust directors.",
        ],
      },
    ],
  },
  {
    slug: "what-teachers-need-from-a-school-management-app",
    topicSlug: "academics-classroom",
    title: "What Teachers Need from a School Management App",
    subtitle: "Designing calm, practical classroom tools tailored for everyday faculty workloads.",
    summary:
      "Faculty adoption rises sharply when teachers see only their periods, class attendance registers, homework queues, and unit marksheets cleanly.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "connected-classroom",
    relatedProducts: [
      { label: "Solutions for Teachers", href: "/solutions/teachers" },
      { label: "Homework & Assignments", href: "/products/homework" },
    ],
    relatedSlugs: [
      "practical-guide-to-digital-school-attendance",
      "improving-communication-between-schools-and-parents",
    ],
    sections: [
      {
        id: "cut-menu-clutter",
        heading: "Remove Administrative Noise From Teacher Screens",
        paragraphs: [
          "Teachers do not need twenty links to vendor purchase orders or campus transport permits blocking morning login screens. Putting Period 1 schedules, single-tap homeroom registers, and clear homework review queues upfront respects teaching hours.",
        ],
      },
    ],
  },
  {
    slug: "moving-school-administration-away-from-spreadsheets",
    topicSlug: "selection-implementation",
    title: "Moving School Administration Away from Spreadsheets",
    subtitle: "Why formula-prone spreadsheets break as student strength grows—and how to transition calmly.",
    summary:
      "Prevent version conflicts, deleted rows, and broken cross-sheet fee lookups by adopting a unified campus database at your school's pace.",
    attribution: "Arclivo Editorial Team",
    coverPhoto: "school-administration-office",
    relatedProducts: [
      { label: "School Administration Solution", href: "/solutions/administrators" },
      { label: "Complete Feature Directory", href: "/features" },
    ],
    relatedSlugs: [
      "preparing-a-school-for-erp-implementation",
      "organising-student-records-digitally",
    ],
    sections: [
      {
        id: "hidden-spreadsheet-risk",
        heading: "The Hidden Cost of Shared Office Workbooks",
        paragraphs: [
          "A workbook shared between front desk and accounts quickly develops conflicting copies (`Fees_Final_v3_Updated.xlsx`). Moving into structured role-checked tables preserves audit logs on every fee adjustment, student section transfer, and document release.",
        ],
      },
    ],
  },
];

export const blogArticlesCatalog: readonly BlogArticleEntry[] = RAW_BLOG_ARTICLES.map((item) => ({
  ...item,
  readingMinutes: estimateReadingMinutes(item.sections),
}));

export function getBlogArticleBySlug(slug: string): BlogArticleEntry | undefined {
  return blogArticlesCatalog.find((article) => article.slug === slug);
}
