import type { EditorialPhotoKey } from "./editorial-photos";
import type { MarketingFeatureStatus } from "../config/marketing-config";

export interface ProductPortalPreview {
  id: "admin" | "principal" | "teacher" | "parent" | "student";
  label: string;
  portalPath: string;
  headline: string;
  summary: string;
  roleOwner: string;
  sidebarItems: readonly string[];
  stats: readonly { label: string; value: string; note: string }[];
  rows: readonly { title: string; detail: string; status: string; tone: "blue" | "green" | "amber" | "neutral" }[];
}

export const homepageProductPreviews: readonly ProductPortalPreview[] = [
  {
    id: "admin",
    label: "School Administration",
    portalPath: "/portal/overview",
    headline: "Admissions, student rosters, and daily desk workflows in one place.",
    summary:
      "Office staff process new applications, update student and guardian records, issue fee receipts, and coordinate transport or hostel allocations without switching tools.",
    roleOwner: "Office Coordinator & Admissions Desk",
    sidebarItems: ["Overview", "Admissions", "Students", "Fees & Receipts", "Transport", "Certificates"],
    stats: [
      { label: "Admissions Queue", value: "18 Active", note: "Document check & interview stages" },
      { label: "Fee Counter Sync", value: "Double-Entry", note: "Receipts link straight to accounts" },
      { label: "Branch Scope", value: "Active Session", note: "Academic Year 2026–27" },
    ],
    rows: [
      { title: "Inquiry #ADM-214 · Class VI", detail: "Transfer certificate uploaded; ready for section assignment", status: "Review Ready", tone: "blue" },
      { title: "Term II Receipt #REC-1094", detail: "UPI settlement confirmed; student ledger updated", status: "Issued", tone: "green" },
      { title: "Bonafide Request · Ananya Verma", detail: "Verified against guardian account before download", status: "Pending Sign-off", tone: "amber" },
    ],
  },
  {
    id: "principal",
    label: "Principal",
    portalPath: "/portal/principal",
    headline: "See daily attendance, fee status, and pending approvals at a glance.",
    summary:
      "Principals review which classes have marked morning registers, check teacher substitution coverage, approve exam results before publishing, and sign off website updates.",
    roleOwner: "Principal & Academic Head",
    sidebarItems: ["Campus Brief", "Attendance", "Timetable", "Exam Approvals", "Staff Leave", "Website Drafts"],
    stats: [
      { label: "Class Registers", value: "38 / 40", note: "2 classes still marked Unmarked" },
      { label: "Faculty Leave", value: "2 Requests", note: "Period substitutions mapped" },
      { label: "Exam Moderation", value: "Term I Draft", note: "Locked until principal approval" },
    ],
    rows: [
      { title: "Class IX Science Substitution", detail: "Period 3 covered by Mr. R. Kulkarni (free slot verified)", status: "Assigned", tone: "blue" },
      { title: "Mid-Term Result Publication", detail: "All subject marks verified; absent students kept distinct", status: "Ready to Publish", tone: "green" },
      { title: "Annual Day Circular Draft", detail: "Staged in Website Builder for homepage release", status: "Awaiting Approval", tone: "amber" },
    ],
  },
  {
    id: "teacher",
    label: "Teacher",
    portalPath: "/portal/teacher",
    headline: "Mark attendance, post homework, and enter marks for your assigned classes.",
    summary:
      "Teachers open their daily timetable directly into class registers, lesson materials, and mark sheets—scoped solely to the sections and subjects they teach.",
    roleOwner: "Class & Subject Faculty",
    sidebarItems: ["My Timetable", "Attendance", "Classrooms", "Homework", "Gradebook", "Leave"],
    stats: [
      { label: "Today’s Periods", value: "5 Classes", note: "Grades VIII-A, IX-B, X-A" },
      { label: "Homeroom Register", value: "Grade VIII-A", note: "Unmarked rows stay distinct" },
      { label: "Pending Review", value: "14 Sheets", note: "Science Worksheet #06" },
    ],
    rows: [
      { title: "08:30 AM · Grade VIII-A Register", detail: "34 Present, 1 Approved Leave, 0 Unmarked", status: "Submitted", tone: "green" },
      { title: "Homework · Force & Pressure", detail: "PDF notes + rubric attached for Friday submission", status: "Published", tone: "blue" },
      { title: "Unit Test Marks Entry", detail: "2 absent students marked Absent (Pending), never 0", status: "Draft Saved", tone: "amber" },
    ],
  },
  {
    id: "parent",
    label: "Parent",
    portalPath: "/portal/parent",
    headline: "Follow attendance, homework, fee dues, and notices for every linked child.",
    summary:
      "Verified parents switch cleanly between children in the same family, view daily attendance and school circulars, and download official fee receipts anytime.",
    roleOwner: "Parents & Verified Guardians",
    sidebarItems: ["Child Overview", "Attendance", "Homework", "Fee Ledger", "Report Cards", "Notices"],
    stats: [
      { label: "Verified Children", value: "2 Linked", note: "Aarav (VIII-A) & Meera (V-B)" },
      { label: "Today’s Attendance", value: "Present", note: "Morning homeroom recorded" },
      { label: "Next Installment", value: "Term III", note: "PDF receipts available anytime" },
    ],
    rows: [
      { title: "Morning Attendance Update", detail: "Aarav Sharma marked Present at 08:35 AM", status: "Recorded", tone: "green" },
      { title: "Mathematics Problem Sheet", detail: "Due Thursday · Uploaded by Mrs. S. Iyer", status: "Assigned", tone: "blue" },
      { title: "Term II Tuition Receipt", detail: "Official school receipt PDF ready to download", status: "Paid", tone: "green" },
    ],
  },
  {
    id: "student",
    label: "Student",
    portalPath: "/portal/student",
    headline: "Keep track of today’s timetable, lessons, assignments, and published results.",
    summary:
      "Students log into a focused study space with their daily class schedule, teacher notes, assignment uploads, library due dates, and released report cards.",
    roleOwner: "Provisioned Student Account",
    sidebarItems: ["My Day", "Subjects", "Homework", "Quizzes", "Library", "Results"],
    stats: [
      { label: "Next Class", value: "10:15 AM", note: "Social Science · Room B-12" },
      { label: "Open Homework", value: "2 Tasks", note: "Revision upload history kept" },
      { label: "Library Books", value: "1 Issued", note: "Due next Tuesday" },
    ],
    rows: [
      { title: "Chapter 04 · Cell Structure Notes", detail: "Teacher lesson sheet and revision guide", status: "Open", tone: "blue" },
      { title: "English Essay Draft", detail: "Revision #1 uploaded before 05:00 PM deadline", status: "Submitted", tone: "green" },
      { title: "Term I Report Card", detail: "Published by examination cell", status: "Available", tone: "neutral" },
    ],
  },
];

export interface SchoolDayStep {
  id: string;
  time: string;
  title: string;
  role: string;
  headline: string;
  description: string;
  photoKey: EditorialPhotoKey;
  workflowPoints: readonly string[];
  snapshotTitle: string;
  snapshotRows: readonly { label: string; meta: string; badge: string }[];
}

export const schoolDayTimelineSteps: readonly SchoolDayStep[] = [
  {
    id: "transport",
    time: "07:30 AM",
    title: "School Transport",
    role: "Transport & Drivers",
    headline: "Morning pickup rosters and route readiness start before the bell.",
    description:
      "Bus drivers and attendants follow verified stop schedules and student pickup lists while transport coordinators record departure readiness and route updates.",
    photoKey: "school-transport-pickup",
    workflowPoints: [
      "Pre-trip vehicle and document readiness checks",
      "Stop-by-stop student pickup manifest",
      "Morning delay notifications when traffic shifts schedules",
    ],
    snapshotTitle: "Route R-04 · Morning Pickup Log",
    snapshotRows: [
      { label: "Stop 02 · Shastri Nagar", meta: "6 students scheduled · Boarding marked", badge: "Boarded" },
      { label: "Pre-Trip Checklist", meta: "Vehicle fitness & attendance confirmed", badge: "Ready" },
      { label: "Campus Gate Arrival", meta: "Morning handover logged at reception", badge: "Arrived" },
    ],
  },
  {
    id: "attendance",
    time: "08:30 AM",
    title: "Classroom Attendance",
    role: "Class Teachers",
    headline: "Homeroom registers record present, leave, and absent states accurately.",
    description:
      "Teachers mark daily attendance quickly on desktop or mobile. Classes not yet submitted stay clearly marked Unmarked rather than turning into false absences.",
    photoKey: "teacher-classroom-attendance",
    workflowPoints: [
      "Unmarked slots stay separate from confirmed absences",
      "Approved guardian leave pre-fills before homeroom",
      "Late arrivals and corrections retain an audit trail",
    ],
    snapshotTitle: "Grade VIII-A · Morning Register",
    snapshotRows: [
      { label: "Homeroom Marking", meta: "34 Present · 1 Medical Leave · 1 Absent", badge: "Saved" },
      { label: "Grade VI-B Register", meta: "Substitute teacher mapped on timetable", badge: "Unmarked" },
      { label: "Absentee Follow-Up", meta: "Sent to verified guardian after consent check", badge: "Logged" },
    ],
  },
  {
    id: "principal",
    time: "10:00 AM",
    title: "Principal Overview",
    role: "Principal & Leadership",
    headline: "Leadership sees staffing cover, attendance completion, and approvals.",
    description:
      "Instead of calling across departments for updates, the principal reviews period substitutions, leave approvals, and campus summaries in one structured view.",
    photoKey: "principal-evening-review",
    workflowPoints: [
      "Department-wise attendance completion overview",
      "Teacher absence matched with free-period substitutes",
      "Pending academic and website release approvals",
    ],
    snapshotTitle: "Mid-Morning Campus Brief",
    snapshotRows: [
      { label: "Morning Registers", meta: "95% of homerooms submitted on schedule", badge: "On Track" },
      { label: "Faculty Substitution", meta: "2 leave classes covered cleanly", badge: "Covered" },
      { label: "Exam Schedule Draft", meta: "Awaiting final principal publish gate", badge: "Pending" },
    ],
  },
  {
    id: "fees",
    time: "11:30 AM",
    title: "Fee Collection",
    role: "Accounts & Reception",
    headline: "Counter receipts and online fee payments reconcile in the same ledger.",
    description:
      "Whether a parent pays online or at the school office, every settlement posts in exact minor units to the student ledger and double-entry books together.",
    photoKey: "school-finance-office",
    workflowPoints: [
      "Sibling concessions and installment plans applied accurately",
      "Receipts generated strictly for verified settlements",
      "Outstanding dues clear immediately for parents and office",
    ],
    snapshotTitle: "Accounts Desk · Daily Ledger",
    snapshotRows: [
      { label: "Term II Fee Settlement", meta: "Student account credited & journal balanced", badge: "Receipt Issued" },
      { label: "Concession Approval", meta: "Sibling adjustment recorded with reason", badge: "Approved" },
      { label: "Reconciliation Check", meta: "Daily debits match credits across heads", badge: "Balanced" },
    ],
  },
  {
    id: "homework",
    time: "01:00 PM",
    title: "Homework and Assignments",
    role: "Teachers & Students",
    headline: "Classroom instruction connects straight to structured homework.",
    description:
      "Teachers attach worksheets, reading notes, and clear submission deadlines to their subject spaces so students never hunt across unorganized chat groups.",
    photoKey: "connected-classroom",
    workflowPoints: [
      "Private file storage for notes and study sheets",
      "Clear submission deadlines per class and section",
      "Revision history preserved when students re-upload",
    ],
    snapshotTitle: "Grade IX · Digital Classroom",
    snapshotRows: [
      { label: "Chemistry · Acids & Bases", meta: "Reference PDF shared with Section A & B", badge: "Published" },
      { label: "Practice Sheet #07", meta: "Submission window open until Friday 05:00 PM", badge: "Open" },
      { label: "Unit Quiz Window", meta: "Server-timed evaluation ready for evening", badge: "Scheduled" },
    ],
  },
  {
    id: "dismissal",
    time: "02:30 PM",
    title: "School Dismissal",
    role: "Transport & Security Gate",
    headline: "Afternoon boarding and verified guardian pickup stay organised.",
    description:
      "Bus attendants mark boarding per afternoon route while reception and gate staff log authorized guardian pickups and early gate passes with clear records.",
    photoKey: "school-morning-arrival",
    workflowPoints: [
      "Afternoon drop boarding lists per bus route",
      "Gate pass verification against linked guardians",
      "End-of-trip completion sign-off for peace of mind",
    ],
    snapshotTitle: "Afternoon Dismissal Checklist",
    snapshotRows: [
      { label: "Route R-04 Afternoon", meta: "28 students boarded; departure logged", badge: "In Transit" },
      { label: "Early Gate Pass #GP-12", meta: "Approved for verified parent pickup", badge: "Verified" },
      { label: "Trip Completion Log", meta: "All route stops reconciled at close", badge: "Completed" },
    ],
  },
  {
    id: "parent-updates",
    time: "05:00 PM",
    title: "Parent Updates",
    role: "Parents & Families",
    headline: "Families stay informed at home without chasing school offices.",
    description:
      "Parents check homework expectations, attendance summaries, upcoming fee installments, and school notices from the web portal or their school’s branded app.",
    photoKey: "parent-school-connection",
    workflowPoints: [
      "Single login across multiple children in the school",
      "Official notices separated from informal messaging",
      "Downloadable fee receipts and published report cards",
    ],
    snapshotTitle: "Family Portal · Evening Summary",
    snapshotRows: [
      { label: "Attendance Today", meta: "Marked Present across morning & afternoon", badge: "Present" },
      { label: "Homework Due Tomorrow", meta: "1 Mathematics worksheet pending upload", badge: "1 Task" },
      { label: "Annual Day Circular", meta: "Published by school administration", badge: "Unread" },
    ],
  },
];

export interface ErpModuleCategory {
  id: string;
  number: string;
  name: string;
  tagline: string;
  summary: string;
  primaryUsers: string;
  capabilities: readonly { title: string; detail: string }[];
  routeHref: string;
  routeLabel: string;
}

export const erpModuleCategories: readonly ErpModuleCategory[] = [
  {
    id: "academics",
    number: "01",
    name: "Academics",
    tagline: "Classes, timetables, homework, and examinations",
    summary:
      "Organize academic sessions, section enrollments, clash-checked timetables, digital lessons, and moderated examinations in one connected academic flow.",
    primaryUsers: "Principals, Coordinators, Teachers",
    capabilities: [
      { title: "Classes & Sections", detail: "Academic session setup, promotion workflows, and subject allocations." },
      { title: "Timetables & Substitutions", detail: "Clash detection across teachers and rooms with daily cover mapping." },
      { title: "Digital Classrooms & LMS", detail: "Unit notes, homework submissions with revisions, and timed quizzes." },
      { title: "Examinations & Report Cards", detail: "Exam schedules, admit cards, moderated marks, and printable report cards." },
    ],
    routeHref: "/products/examinations",
    routeLabel: "Explore Academics & Exams",
  },
  {
    id: "administration",
    number: "02",
    name: "Administration",
    tagline: "Admissions, student registry, and campus governance",
    summary:
      "Replace scattered spreadsheets with structured admissions pipelines, longitudinal student dossiers, custom school roles, and branch controls.",
    primaryUsers: "School Owners, Principals, Office Staff",
    capabilities: [
      { title: "Admissions Pipeline", detail: "Enquiry intake, document checks, seat conversion, and admission numbering." },
      { title: "Student Records", detail: "Verified guardian links, sibling mapping, transfers, and historical terms." },
      { title: "Role & Branch Governance", detail: "Granular permissions enforced server-side across campuses and sessions." },
      { title: "Reception & Front Office", detail: "Visitor logs, postal registers, and verified student gate passes." },
    ],
    routeHref: "/products/school-erp",
    routeLabel: "Explore School ERP",
  },
  {
    id: "finance",
    number: "03",
    name: "Finance",
    tagline: "Fee schedules, receipts, accounting, and payroll",
    summary:
      "Handle term fee plans, sibling concessions, counter and gateway settlements, balanced double-entry journals, and monthly payroll cycles accurately.",
    primaryUsers: "Accountants, Cashiers, School Owners",
    capabilities: [
      { title: "Fee Structures & Installments", detail: "Minor-unit precision prevents rounding drift across concessions and fines." },
      { title: "Verified Receipts & Dues", detail: "Receipts issue solely upon confirmed settlement; drafts stay separate." },
      { title: "Double-Entry Accounting", detail: "Balanced journal postings, expense vouchers, and ledger reconciliations." },
      { title: "Financial Exports", detail: "Formula-safe CSV summaries and receivable reports for management review." },
    ],
    routeHref: "/products/fees-finance",
    routeLabel: "Explore Fees & Finance",
  },
  {
    id: "communication",
    number: "04",
    name: "Communication",
    tagline: "Circulars, notices, and workflow alerts",
    summary:
      "Keep school announcements clear and auditable across in-app portals and configured SMS, Email, or WhatsApp channels with recipient consent rules.",
    primaryUsers: "Administration, Teachers, Parents",
    capabilities: [
      { title: "School Circulars & Notices", detail: "Publish targeted notices by branch, class, section, or staff group." },
      { title: "Permission-Guarded Inbox", detail: "Structured communication channels respecting child safeguarding defaults." },
      { title: "Automated Triggers", detail: "Absence confirmations and fee due reminders queued reliably." },
      { title: "Delivery Logs", detail: "Inspect queued, sent, and skipped notifications with full audit visibility." },
    ],
    routeHref: "/products/communication",
    routeLabel: "Explore School Communication",
  },
  {
    id: "operations",
    number: "05",
    name: "Operations",
    tagline: "Transport, library, hostel, inventory, and assets",
    summary:
      "Bring daily physical campus operations onto the same record system so book loans, bus routes, hostel beds, and stock balances stay accurate.",
    primaryUsers: "Transport, Library, Hostel & Store Teams",
    capabilities: [
      { title: "School Transport", detail: "Vehicles, routes, stop schedules, driver checklists, and student allocations." },
      { title: "Library Management", detail: "Catalog titles, issue/return tracking, and overdue reminders." },
      { title: "Hostel Management", detail: "Hostel wings, room/bed allocation, and warden attendance." },
      { title: "Inventory & Assets", detail: "Append-only stock movements, purchase receipts, and asset registers." },
    ],
    routeHref: "/products/transport",
    routeLabel: "Explore Transport & Operations",
  },
  {
    id: "student-services",
    number: "06",
    name: "Student Services",
    tagline: "ID cards, health logs, sports, and counselling",
    summary:
      "Support whole-campus student care with printable ID cards, verifiable certificates, privacy-scoped health profiles, and counsellor scheduling.",
    primaryUsers: "Counsellors, Medical Staff, Coordinators",
    capabilities: [
      { title: "ID Cards & Certificates", detail: "Generate ID cards and transfer/bonafide certificates with verification QR." },
      { title: "Medical & Health Profiles", detail: "Privacy-restricted infirmary visits and allergy records." },
      { title: "Counselling Appointments", detail: "Structured scheduling with confidential session boundaries." },
      { title: "Sports & Laboratories", detail: "Facility bookings, equipment tracking, and activity participation." },
    ],
    routeHref: "/products/student-management",
    routeLabel: "Explore Student Management",
  },
  {
    id: "staff-management",
    number: "07",
    name: "Staff Management",
    tagline: "HR directory, leave tracking, and private payslips",
    summary:
      "Manage faculty and non-teaching staff records, attendance, leave approvals, substitution readiness, and private monthly salary runs together.",
    primaryUsers: "HR Coordinators, Principals, Payroll Officers",
    capabilities: [
      { title: "Employee Directory & Contracts", detail: "Maintain departments, designations, joining records, and documents." },
      { title: "Leave & Attendance Sync", detail: "Route staff leave through department sign-off into timetable & payroll." },
      { title: "Payroll Preparation", detail: "Structured salary components adjusted cleanly for approved or unpaid leave." },
      { title: "Private Payslips", detail: "Salary sheets remain restricted solely to payroll officers and each employee." },
    ],
    routeHref: "/products/hr-payroll",
    routeLabel: "Explore HR & Payroll",
  },
  {
    id: "digital-campus",
    number: "08",
    name: "Digital Campus",
    tagline: "School websites, custom domains, and branded mobile",
    summary:
      "Give your school an authentic public website and consistent mobile presence powered by the exact same core system as your ERP.",
    primaryUsers: "School Management, Website Team, Families",
    capabilities: [
      { title: "20 School Website Templates", detail: "Customize sections, draft safely, and publish on your custom domain." },
      { title: "Online Admission Enquiries", detail: "Website enquiry forms route straight into your admissions pipeline." },
      { title: "iPhone Safari PWA", detail: "School-scoped web application installable directly from the school website." },
      { title: "Android Branded App Config", detail: "Architecture preview for school-branded Android APK distribution." },
    ],
    routeHref: "/products/school-website",
    routeLabel: "Explore School Websites",
  },
];

export interface TransportStop {
  id: string;
  order: string;
  name: string;
  pickupTime: string;
  dropTime: string;
  assignedStudents: number;
  landmark: string;
}

export const sampleTransportStops: readonly TransportStop[] = [
  {
    id: "stop-1",
    order: "01",
    name: "Patel Chowk Terminal",
    pickupTime: "07:10 AM",
    dropTime: "03:20 PM",
    assignedStudents: 9,
    landmark: "Near Central Park North Gate",
  },
  {
    id: "stop-2",
    order: "02",
    name: "Shastri Nagar Market",
    pickupTime: "07:22 AM",
    dropTime: "03:08 PM",
    assignedStudents: 11,
    landmark: "Opposite Metro Pillar 14",
  },
  {
    id: "stop-3",
    order: "03",
    name: "Civil Lines Crossing",
    pickupTime: "07:35 AM",
    dropTime: "02:56 PM",
    assignedStudents: 8,
    landmark: "District Library Corner",
  },
  {
    id: "stop-4",
    order: "04",
    name: "Vidya Vihar Enclave",
    pickupTime: "07:48 AM",
    dropTime: "02:44 PM",
    assignedStudents: 6,
    landmark: "Phase II Community Gate",
  },
  {
    id: "stop-5",
    order: "05",
    name: "Main School Campus",
    pickupTime: "08:05 AM",
    dropTime: "02:30 PM",
    assignedStudents: 34,
    landmark: "East Transport Bay & Gate",
  },
];

export interface AudienceSolutionItem {
  id: "owners" | "principals" | "administrators" | "teachers" | "parents" | "students";
  label: string;
  headline: string;
  summary: string;
  photoKey: EditorialPhotoKey;
  benefits: readonly string[];
  previewLabel: string;
  previewHighlights: readonly { label: string; value: string }[];
  ctaLabel: string;
  ctaHref: string;
}

export const roleSolutionsData: readonly AudienceSolutionItem[] = [
  {
    id: "owners",
    label: "School Owners",
    headline: "Maintain clear visibility across enrolments, fee collections, and branches.",
    summary:
      "School owners and management committees review financial health, campus occupancy, staffing ratios, and branch performance without waiting for end-of-month spreadsheets.",
    photoKey: "school-leadership-planning",
    benefits: [
      "Compare collection status, admissions conversion, and branch activity in one view",
      "Keep student fee accounts strictly separated from operational expense approvals",
      "Govern one campus or scale cleanly to multi-branch school trusts",
    ],
    previewLabel: "Management Summary",
    previewHighlights: [
      { label: "Enrolment Visibility", value: "Branch & Session Scoped" },
      { label: "Fee Reconciliation", value: "Minor-Unit Ledger" },
      { label: "Governance Boundary", value: "Role-Verified Access" },
    ],
    ctaLabel: "Explore Owner Solutions",
    ctaHref: "/solutions/school-owners",
  },
  {
    id: "principals",
    label: "Principals",
    headline: "Keep academic standards, attendance, and approvals calm every day.",
    summary:
      "Principals monitor homeroom completion, handle teacher substitutions when faculty are on leave, moderate examination results before release, and approve website updates.",
    photoKey: "principal-evening-review",
    benefits: [
      "Spot unmarked classes early in the morning before lessons get disrupted",
      "Lock approved marks so examination results cannot be altered silently",
      "Review and approve school website circulars prior to public release",
    ],
    previewLabel: "Principal Workspace",
    previewHighlights: [
      { label: "Daily Substitution", value: "Clash-Checked" },
      { label: "Result Publishing", value: "Moderation Lock" },
      { label: "Website Governance", value: "Draft Approval Gate" },
    ],
    ctaLabel: "See Principal Solutions",
    ctaHref: "/solutions/principals",
  },
  {
    id: "administrators",
    label: "Administrators",
    headline: "Handle admissions, fee counters, transport, and records without duplicate entry.",
    summary:
      "Once an admission inquiry converts, the student dossier flows automatically into class lists, fee schedules, library eligibility, and transport stop assignments.",
    photoKey: "school-administration-office",
    benefits: [
      "Convert admitted applicants straight into active student profiles",
      "Issue verified PDF fee receipts, ID cards, and transfer certificates",
      "Coordinate transport, hostel rooms, inventory, and reception together",
    ],
    previewLabel: "Administration Desk",
    previewHighlights: [
      { label: "Admissions Flow", value: "Single-Entry Dossier" },
      { label: "Receipts & Dues", value: "Double-Entry Sync" },
      { label: "Campus Desks", value: "Transport, Hostel & Library" },
    ],
    ctaLabel: "See Administrator Solutions",
    ctaHref: "/solutions/administrators",
  },
  {
    id: "teachers",
    label: "Teachers",
    headline: "Spend less time on registers and more time with your students.",
    summary:
      "Teachers view only their timetable, assigned homerooms, subject classrooms, homework grading queues, and mark entry sheets—free from unrelated finance or admin clutter.",
    photoKey: "school-teacher-team",
    benefits: [
      "Mark homeroom or period attendance in under a minute",
      "Share study PDFs, collect homework revisions, and grade with clear rubrics",
      "Enter examination marks securely inside assigned subject boundaries",
    ],
    previewLabel: "Teacher Workspace",
    previewHighlights: [
      { label: "Class Scope", value: "Assigned Subjects Only" },
      { label: "Register Integrity", value: "Unmarked Stays Explicit" },
      { label: "Coursework", value: "Lesson Units & Quizzes" },
    ],
    ctaLabel: "Explore Teacher Solutions",
    ctaHref: "/solutions/teachers",
  },
  {
    id: "parents",
    label: "Parents",
    headline: "Stay close to your child’s school day without calling the office.",
    summary:
      "Parents log into verified accounts linked specifically to their children to review daily attendance, homework deadlines, fee receipts, exam results, and school notices.",
    photoKey: "parent-school-connection",
    benefits: [
      "Switch smoothly between siblings from a single parent account",
      "Inspect official fee schedules and download receipts whenever needed",
      "Receive verified circulars and absence confirmations without WhatsApp clutter",
    ],
    previewLabel: "Parent Portal & App",
    previewHighlights: [
      { label: "Guardian Links", value: "School-Verified Only" },
      { label: "Fee Transparency", value: "Instant PDF Receipts" },
      { label: "Mobile Access", value: "School Web & PWA" },
    ],
    ctaLabel: "Explore Parent Solutions",
    ctaHref: "/solutions/parents",
  },
  {
    id: "students",
    label: "Students",
    headline: "A quiet, organized study space for timetables, homework, and results.",
    summary:
      "Students check daily classes, download subject notes, upload homework before deadlines, attempt online quizzes, and track library loans and published scores.",
    photoKey: "student-evening-study",
    benefits: [
      "Clean subject view with zero advertising or distracting social feeds",
      "Revision-safe homework uploads so earlier files are never lost",
      "Access published report cards, exam admit cards, and library due dates",
    ],
    previewLabel: "Student Portal",
    previewHighlights: [
      { label: "Account Safety", value: "School-Provisioned" },
      { label: "Submissions", value: "Multi-Revision Safe" },
      { label: "Assessments", value: "Server-Timed Quizzes" },
    ],
    ctaLabel: "Explore Student Solutions",
    ctaHref: "/solutions/students",
  },
];

export interface MobileWorkflowTab {
  id: "attendance" | "homework" | "notices" | "fees" | "results" | "communication";
  label: string;
  screenTitle: string;
  highlight: string;
  detail: string;
  statusTag: string;
}

export const mobileWorkflowTabs: readonly MobileWorkflowTab[] = [
  {
    id: "attendance",
    label: "Attendance",
    screenTitle: "Daily Register Summary",
    highlight: "Present · Marked at 08:35 AM",
    detail: "Parents see daily attendance and approved leave status cleanly, with unmarked classes never misreported as absent.",
    statusTag: "Updated Today",
  },
  {
    id: "homework",
    label: "Homework",
    screenTitle: "Science & Math Tasks",
    highlight: "2 Active Tasks · Due Friday",
    detail: "Students review assignment instructions, download worksheet PDFs, and upload photos or documents straight from mobile.",
    statusTag: "Due Soon",
  },
  {
    id: "notices",
    label: "Notices",
    screenTitle: "Official School Circulars",
    highlight: "Annual Science Exhibition Schedule",
    detail: "Verified institutional circulars arrive in a dedicated feed sorted by date and class—never buried in chat threads.",
    statusTag: "Published",
  },
  {
    id: "fees",
    label: "Fee Information",
    screenTitle: "Term Fee & Receipts",
    highlight: "Term II Settled · Receipt #REC-204",
    detail: "Review installment schedules, view pending balances, and download official school fee receipt PDFs on demand.",
    statusTag: "Verified Ledger",
  },
  {
    id: "results",
    label: "Exam Results",
    screenTitle: "Published Report Cards",
    highlight: "Mid-Term Assessment Released",
    detail: "Inspect subject-wise marks and teacher remarks once examination officers publish results for the active term.",
    statusTag: "Published",
  },
  {
    id: "communication",
    label: "Parent Communication",
    screenTitle: "Guardian Updates & Support",
    highlight: "PTA Slot & Transport Reminders",
    detail: "Receive attendance confirmations, fee reminders, and parent-teacher updates aligned with guardian contact preferences.",
    statusTag: "Verified Guardian",
  },
];

export interface MultiSchoolBranchNode {
  id: string;
  name: string;
  stageLabel: string;
  studentsLabel: string;
  websiteDomain: string;
  statusNote: string;
}

export const multiSchoolBranches: readonly MultiSchoolBranchNode[] = [
  {
    id: "main-campus",
    name: "Vidya Kendra Main Campus",
    stageLabel: "Nursery to Class XII",
    studentsLabel: "Senior Secondary · Science & Commerce",
    websiteDomain: "main.vidyakendra.example",
    statusNote: "Independent timetable, fee structures, and exam schedule",
  },
  {
    id: "east-wing",
    name: "Vidya Kendra East Primary",
    stageLabel: "Montessori to Class V",
    studentsLabel: "Foundational & Preparatory Wing",
    websiteDomain: "east.vidyakendra.example",
    statusNote: "Own admission desk, transport routes, and parent app theme",
  },
  {
    id: "north-campus",
    name: "Vidya Kendra North Campus",
    stageLabel: "Class I to Class X",
    studentsLabel: "Secondary Wing & Hostel Block",
    websiteDomain: "north.vidyakendra.example",
    statusNote: "Branch-scoped staff access with unified trust-level oversight",
  },
];

export interface SecurityTrustItem {
  id: string;
  title: string;
  description: string;
  basis: string;
  status: MarketingFeatureStatus | "VERIFIED";
}

export const securityPrivacyPillars: readonly SecurityTrustItem[] = [
  {
    id: "rbac",
    title: "Role-Based Access Control",
    description:
      "Teachers see their assigned classes, accountants see financial ledgers, and parents see only their verified children. Permissions are checked on the server for every action.",
    basis: "Server-verified role & branch guards",
    status: "VERIFIED",
  },
  {
    id: "tenant-isolation",
    title: "School Data Separation",
    description:
      "Every school operates inside an isolated tenant boundary backed by PostgreSQL Row-Level Security and school-scoped keys so records never cross between schools.",
    basis: "PostgreSQL RLS & school-scoped queries",
    status: "VERIFIED",
  },
  {
    id: "account-protection",
    title: "Account & Session Protection",
    description:
      "Student accounts are provisioned by the school with no open public sign-up, guardian links are explicitly verified, and admin logins remain separate from school portals.",
    basis: "Scoped session & guardian verification",
    status: "AVAILABLE",
  },
  {
    id: "data-privacy",
    title: "Child Safeguarding & Document Privacy",
    description:
      "Student rosters, medical notes, fee receipts, and employee payslips live inside private authenticated storage—completely separated from public school website media.",
    basis: "Private authenticated file streaming",
    status: "AVAILABLE",
  },
  {
    id: "backup-recovery",
    title: "Backup and Recovery Tooling",
    description:
      "Database dump and storage archive automation scripts paired with manifest verification checks help operators verify snapshot freshness prior to institutional go-live.",
    basis: "Automated backup & manifest checks",
    status: "AVAILABLE",
  },
  {
    id: "secure-access",
    title: "Secure Application Architecture",
    description:
      "Custom school websites are isolated per verified hostname, spreadsheet exports are hardened against formula injection, and public tools enforce SSRF protections.",
    basis: "Validated host routing & export safety",
    status: "VERIFIED",
  },
];

export interface OnboardingJourneyStep {
  step: string;
  title: string;
  description: string;
  outcome: string;
}

export const onboardingFiveSteps: readonly OnboardingJourneyStep[] = [
  {
    step: "01",
    title: "Discuss your school requirements",
    description:
      "Share your class structure, branches, fee cycles, and current workflows in a consultation walkthrough.",
    outcome: "Clear rollout scope",
  },
  {
    step: "02",
    title: "Configure your school",
    description:
      "Set up branches, academic sessions, classes, fee structures, and your school website template.",
    outcome: "Workspace & domain ready",
  },
  {
    step: "03",
    title: "Prepare existing records",
    description:
      "Organize and validate student rosters, guardian contacts, staff records, and opening fee balances.",
    outcome: "Clean institutional data",
  },
  {
    step: "04",
    title: "Set up staff access",
    description:
      "Assign tailored roles for principals, coordinators, teachers, accountants, and transport teams.",
    outcome: "Role-scoped accounts",
  },
  {
    step: "05",
    title: "Begin using the platform",
    description:
      "Start daily attendance, fee collection, classrooms, and family updates from one connected system.",
    outcome: "Connected campus live",
  },
];

export interface HomepageFaqItem {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

export const homepageFaqItems: readonly HomepageFaqItem[] = [
  {
    id: "school-setup",
    topic: "School Setup",
    question: "How is a new school set up on Arclivo School Cloud?",
    answer:
      "We begin by reviewing your school structure, academic sessions, branches, and fee policies, then configure your isolated school workspace, assign roles, and verify your school website domain before opening access to staff and families.",
  },
  {
    id: "available-modules",
    topic: "Available Modules",
    question: "Which school modules are included in the platform?",
    answer:
      "Arclivo includes admissions, student management, timetables, attendance, homework and LMS, examinations and report cards, fees and double-entry accounting, HR and payroll, library, transport, hostel, inventory, and the school website builder.",
  },
  {
    id: "data-migration",
    topic: "Data Migration",
    question: "Can we bring over existing student, staff, and fee records?",
    answer:
      "Yes. During onboarding, our team helps you organize and validate existing student lists, guardian relationships, staff details, and fee schedules cleanly before daily operations begin.",
  },
  {
    id: "parent-access",
    topic: "Parent Access",
    question: "How do parents access their child’s attendance, homework, and fee receipts?",
    answer:
      "Parents log in with school-verified guardian accounts on the web or through your school’s mobile web experience. Families with multiple children at the school switch between verified child profiles from one login.",
  },
  {
    id: "teacher-access",
    topic: "Teacher Access",
    question: "What do teachers see when they log into Arclivo?",
    answer:
      "Teachers see a focused workspace containing their daily timetable, homeroom and period attendance registers, digital classrooms, homework reviews, and mark entry sheets restricted strictly to their assigned classes and subjects.",
  },
  {
    id: "android-pwa",
    topic: "Android & PWA",
    question: "How do the Android and iPhone mobile experiences work?",
    answer:
      "Every school can offer an installable Safari Home Screen web app for iPhone users and school-branded Android configuration from its own school website. Branded mobile app configuration is currently in Architecture Preview while dedicated native Android APK signing environments are provisioned per deployment.",
  },
  {
    id: "school-branding",
    topic: "School Branding",
    question: "Can we run our own school website on our own domain name?",
    answer:
      "Yes. Using the Website Studio, your team picks from twenty structured educational templates, updates pages and circulars in draft mode, routes changes for principal approval, and publishes on your verified custom domain.",
  },
  {
    id: "multiple-branches",
    topic: "Multiple Branches",
    question: "Does Arclivo support school groups with multiple branches?",
    answer:
      "Yes. Multi-branch organizations manage multiple campuses under one shared foundation while keeping branch staff permissions, timetables, fee cycles, and school websites cleanly separated.",
  },
  {
    id: "subscription-plans",
    topic: "Subscription Plans",
    question: "How are subscription plans structured for schools?",
    answer:
      "Plans are tailored to your student strength, branch count, and required modules. You can review your institutional fit on our Pricing page or request a formal proposal during a walkthrough without unverified online estimates.",
  },
  {
    id: "customer-support",
    topic: "Customer Support",
    question: "How does ongoing support work for our school office and teachers?",
    answer:
      "Registered school administrators and staff access guided documentation in the Help Center alongside authenticated workspace support inside the portal, ensuring requests stay tied to your verified school account.",
  },
  {
    id: "data-security",
    topic: "Data Security",
    question: "How is student, parent, and financial data kept private and separated?",
    answer:
      "Each school’s records are isolated using PostgreSQL Row-Level Security, server-side role verification, and private authenticated storage for student documents, receipts, and payslips—keeping institutional records completely separate from public website assets.",
  },
];
