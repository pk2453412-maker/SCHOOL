export interface SchoolDayChapter {
  id: "morning" | "classroom" | "fees" | "evening-work" | "leadership";
  time: string;
  phaseNumber: string;
  title: string;
  roleBadge: string;
  headline: string;
  summary: string;
  activeTouchpoints: readonly string[];
  sampleSnapshot: {
    caption: string;
    primaryMetricLabel: string;
    primaryMetricValue: string;
    items: readonly { label: string; detail: string; status: string }[];
  };
}

export const schoolDayChapters: readonly SchoolDayChapter[] = [
  {
    id: "morning",
    time: "07:30 AM",
    phaseNumber: "Chapter 01",
    title: "Morning Campus Operations",
    roleBadge: "Operations & Faculty",
    headline: "The campus wakes to synchronized attendance and route updates.",
    summary:
      "As buses arrive and morning homeroom begins, faculty mark period attendance while approved staff leave automatically updates daily substitution rosters.",
    activeTouchpoints: ["Student Attendance", "Substitution Roster", "Transport Allocation"],
    sampleSnapshot: {
      caption: "Illustrative morning operational flow",
      primaryMetricLabel: "Homeroom state",
      primaryMetricValue: "Morning Period 01",
      items: [
        { label: "Grade 8-A Register", detail: "Teacher check-in ready", status: "Active" },
        { label: "Route North-02", detail: "Assigned guardian stops published", status: "Published" },
        { label: "Substitution Desk", detail: "1 approved faculty cover mapped", status: "Assigned" },
      ],
    },
  },
  {
    id: "classroom",
    time: "09:15 AM",
    phaseNumber: "Chapter 02",
    title: "Classroom Learning",
    roleBadge: "Teachers & Students",
    headline: "Timetables connect directly to structured lessons and coursework.",
    summary:
      "Teachers move cleanly from scheduled classes into digital classroom units, releasing study sheets, reference guides, and scoped assignment deadlines.",
    activeTouchpoints: ["Digital Classrooms", "Subject Syllabus", "Scheduled Timetables"],
    sampleSnapshot: {
      caption: "Illustrative mid-morning class flow",
      primaryMetricLabel: "Instruction",
      primaryMetricValue: "Coursework & LMS",
      items: [
        { label: "Unit 04 · Cell Biology", detail: "Lesson material released to Grade 9", status: "Published" },
        { label: "Lab Safety Worksheet", detail: "Homework uploaded to student portal", status: "Open" },
        { label: "Physics Quiz Window", detail: "Server-timed window active", status: "Timed" },
      ],
    },
  },
  {
    id: "fees",
    time: "01:30 PM",
    phaseNumber: "Chapter 03",
    title: "Fees & Parent Communication",
    roleBadge: "Guardians & Finance Office",
    headline: "Clear fee statements and verified receipts keep families informed.",
    summary:
      "Parents inspect child-specific fee schedules, settle invoices through school-configured gateways, and receive balanced official receipts without office queues.",
    activeTouchpoints: ["Student Fee Ledger", "Verified Receipts", "Guardian Inbox"],
    sampleSnapshot: {
      caption: "Illustrative afternoon family flow",
      primaryMetricLabel: "Ledger integrity",
      primaryMetricValue: "Double-entry sync",
      items: [
        { label: "Term II Tuition Invoice", detail: "Minor-unit schedule posted", status: "Billed" },
        { label: "Receipt PDF #REC-204", detail: "Generated after verified gateway callback", status: "Issued" },
        { label: "Science Fair Notice", detail: "Delivered to linked guardian inbox", status: "Read" },
      ],
    },
  },
  {
    id: "evening-work",
    time: "04:00 PM",
    phaseNumber: "Chapter 04",
    title: "Homework & Examinations",
    roleBadge: "Students & Academic Evaluators",
    headline: "Afternoon submissions enter audited assessment and rubric queues.",
    summary:
      "Students submit evening assignments and practice attempts from desktop or mobile while examination cells validate seat maps and result approval rules.",
    activeTouchpoints: ["Assignment Submissions", "Rubric Grading", "Result Approvals"],
    sampleSnapshot: {
      caption: "Illustrative after-school workflow",
      primaryMetricLabel: "Assessment",
      primaryMetricValue: "Audit-guarded",
      items: [
        { label: "Geometry Problem Set", detail: "Revision history preserved per student", status: "Submitted" },
        { label: "Mid-Term Moderation", detail: "Marks locked pending principal approval", status: "Protected" },
        { label: "Admit Card Access", detail: "Downloadable for published exam cycles", status: "Ready" },
      ],
    },
  },
  {
    id: "leadership",
    time: "06:00 PM",
    phaseNumber: "Chapter 05",
    title: "Leadership Overview",
    roleBadge: "Principal & School Director",
    headline: "Every branch settles cleanly into one quiet leadership brief.",
    summary:
      "At close of day, principals review attendance completion, outstanding receivables, pending staff approvals, and publication drafts—strictly inside their school scope.",
    activeTouchpoints: ["Branch Summaries", "Approval Inbox", "Financial Reconciliation"],
    sampleSnapshot: {
      caption: "Illustrative evening leadership view",
      primaryMetricLabel: "Oversight",
      primaryMetricValue: "Tenant-isolated",
      items: [
        { label: "Staff Leave Queue", detail: "Awaiting department sign-off", status: "2 Pending" },
        { label: "Website Draft Update", detail: "Annual Day page ready for review", status: "Review" },
        { label: "Journal Balance Check", detail: "Debits match credits across ledgers", status: "Balanced" },
      ],
    },
  },
];
