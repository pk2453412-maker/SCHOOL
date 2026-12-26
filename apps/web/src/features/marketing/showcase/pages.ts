import type { EditorialPhotoKey } from "../content/editorial-photos";

type PageInfo = {
  label: string;
  title: string;
  emphasis: string;
  description: string;
  photo: EditorialPhotoKey;
  action: string;
  href: string;
};
export const pages = {
  overview: {
    label: "School management software",
    title: "One platform.",
    emphasis: "An entire school, connected.",
    description:
      "Explore the software your school uses from the first admission enquiry to the final report card.",
    photo: "connected-school-campus",
    action: "Browse products",
    href: "/products",
  },
  catalog: {
    label: "All features",
    title: "What does your",
    emphasis: "school need?",
    description:
      "Search by task or department. Check which features you can use today and which are available to preview.",
    photo: "campus-library-collaboration",
    action: "Find a feature",
    href: "/features",
  },
  erp: {
    label: "School ERP",
    title: "One record for",
    emphasis: "every student.",
    description:
      "Start with a name on an application. Carry the same details into class lists, fee accounts, attendance and report cards.",
    photo: "school-administration-office",
    action: "Explore the ERP",
    href: "/products/school-erp",
  },
  admissions: {
    label: "Admissions",
    title: "From first enquiry",
    emphasis: "to the first day.",
    description:
      "Follow each application, check documents and offer a seat. Once a family accepts, use those details to enrol the student.",
    photo: "school-admissions-desk",
    action: "See the process",
    href: "/products/admissions",
  },
  "student-management": {
    label: "Student management",
    title: "A record that",
    emphasis: "grows with them.",
    description:
      "Find a guardian’s number, check a document or move a child into the next class. Keep their school history together.",
    photo: "secondary-school-classroom",
    action: "Explore a record",
    href: "/products/student-management",
  },
  attendance: {
    label: "Attendance & leave",
    title: "Who’s in class",
    emphasis: "this morning?",
    description:
      "Take the register, check approved leave and see which classes still need to report before contacting a family.",
    photo: "teacher-classroom-attendance",
    action: "Try the register",
    href: "/products/attendance",
  },
  people: {
    label: "HR & payroll",
    title: "From joining day",
    emphasis: "to payday.",
    description:
      "Keep contracts, class duties and leave records together so your accounts team can prepare each month’s payslips.",
    photo: "school-teacher-team",
    action: "Explore payroll",
    href: "/products/hr-payroll",
  },
  finance: {
    label: "Fees & finance",
    title: "Every payment",
    emphasis: "has a paper trail.",
    description:
      "Follow a fee from the first instalment to the family’s receipt and the corresponding entry in your accounts.",
    photo: "school-finance-office",
    action: "Try the calculator",
    href: "/products/fees-finance",
  },
  documents: {
    label: "ID cards & certificates",
    title: "From the register",
    emphasis: "to the printer.",
    description:
      "Prepare student ID cards and certificates with details already on file. Check names, classes and photographs before printing.",
    photo: "student-attendance-administration",
    action: "Preview documents",
    href: "/products/documents",
  },
  timetable: {
    label: "Timetable",
    title: "A change of plan,",
    emphasis: "a class covered.",
    description:
      "Build the week around teachers, rooms and class periods. Find cover when a teacher is away and spot clashes before publishing.",
    photo: "connected-classroom",
    action: "View a timetable",
    href: "/products/timetable",
  },
  homework: {
    label: "Homework & assignments",
    title: "From the lesson",
    emphasis: "to the study table.",
    description:
      "Set a due date, share the worksheet and follow each student’s submission through feedback and revisions.",
    photo: "student-evening-study",
    action: "Follow an assignment",
    href: "/products/homework",
  },
  lms: {
    label: "Learning Management",
    title: "Pick up where",
    emphasis: "class left off.",
    description:
      "Share notes, collect assignments and run timed quizzes. Students can return to the materials for their own class at home.",
    photo: "digital-learning-library",
    action: "Explore a lesson",
    href: "/products/lms",
  },
  examinations: {
    label: "Examinations",
    title: "From first marks",
    emphasis: "to final results.",
    description:
      "Schedule papers, collect marks and review each report card. An absence stays distinct from a score of zero.",
    photo: "school-assessment-classroom",
    action: "View a report card",
    href: "/products/examinations",
  },
  library: {
    label: "School library",
    title: "Which shelf?",
    emphasis: "Which reader?",
    description:
      "Look up a book by title or barcode. See who has a copy, when it’s due and which copies are available to borrow.",
    photo: "campus-library-collaboration",
    action: "Search the library",
    href: "/products/library",
  },
  communication: {
    label: "School communication",
    title: "A note home,",
    emphasis: "to the right family.",
    description:
      "Send a notice to one class or the whole school. Keep replies with the original message and check delivery records.",
    photo: "parent-school-connection",
    action: "Explore messages",
    href: "/products/communication",
  },
  "website-builder": {
    label: "School website",
    title: "Your school’s",
    emphasis: "front door online.",
    description:
      "Choose a layout, publish school news and collect enquiries on your own domain. Preview pages before families see them.",
    photo: "template-heritage-school",
    action: "Try the builder",
    href: "/products/school-website",
  },
  "mobile-apps": {
    label: "School mobile app",
    title: "Your school,",
    emphasis: "in their hands.",
    description:
      "Preview your colours and name on a family’s phone. Explore the Android app configuration and the iPhone home screen web app.",
    photo: "school-mobile-experience",
    action: "Preview the app",
    href: "/products/mobile-app",
  },
  transport: {
    label: "School transport",
    title: "Every stop,",
    emphasis: "every school day.",
    description:
      "Plan the route, assign students to stops and give the bus team a clear list for the morning and afternoon runs.",
    photo: "school-transport-pickup",
    action: "Explore a route",
    href: "/products/transport",
  },
  hostel: {
    label: "Hostel management",
    title: "After the last bell,",
    emphasis: "a home on campus.",
    description:
      "Allocate rooms, check the evening roll and record visits. Wardens can see which students are away with permission.",
    photo: "template-boarding-campus",
    action: "Explore the hostel",
    href: "/products/hostel",
  },
  inventory: {
    label: "Inventory & assets",
    title: "From the store",
    emphasis: "to the classroom.",
    description:
      "Record incoming supplies, issue equipment to staff and check what’s left before placing another order.",
    photo: "school-inventory-store",
    action: "Follow an item",
    href: "/products/inventory",
  },
  "multi-branch": {
    label: "Multi-branch management",
    title: "The whole group,",
    emphasis: "branch by branch.",
    description:
      "Compare enrolment and fees across schools while each campus looks after its own timetable, staff and families.",
    photo: "campus-network-modern",
    action: "Compare campuses",
    href: "/products/multi-branch",
  },
  automation: {
    label: "Automation",
    title: "Decide what",
    emphasis: "happens next.",
    description:
      "Choose the event, check the rule and see what gets sent. Test a reminder or an attendance alert with sample records.",
    photo: "digital-school-management",
    action: "Try a rule",
    href: "/products/automation",
  },
  analytics: {
    label: "Analytics & reports",
    title: "See what changed",
    emphasis: "this term.",
    description:
      "Start with a question about fees, enrolment or attendance. Compare the figures and check the records behind them.",
    photo: "school-leadership-planning",
    action: "Explore reports",
    href: "/products/analytics",
  },
  Solutions: {
    label: "Solutions",
    title: "Many roles.",
    emphasis: "One school day.",
    description:
      "Find the right tools for the people who run a school, teach a class or support a child at home.",
    photo: "school-morning-arrival",
    action: "Find your role",
    href: "/solutions",
  },
  Schools: {
    label: "Single campus schools",
    title: "As the school grows,",
    emphasis: "the work changes.",
    description:
      "Explore how a primary, secondary or senior secondary school can organise classes, manage fees and share progress with families.",
    photo: "campus-network-primary",
    action: "Choose a school type",
    href: "/solutions/schools",
  },
  SchoolGroups: {
    label: "School groups",
    title: "A shared direction.",
    emphasis: "A local identity.",
    description:
      "Give each school its own website, identity and records while your trust coordinates how new campuses are set up.",
    photo: "campus-network-traditional",
    action: "Explore a group",
    href: "/solutions/school-groups",
  },
  SchoolOwners: {
    label: "School owners",
    title: "How is your",
    emphasis: "school doing?",
    description:
      "Review admissions, collections and attendance together. Follow up with a branch or department when a figure needs a closer look.",
    photo: "school-leadership-planning",
    action: "See an overview",
    href: "/solutions/school-owners",
  },
  Principals: {
    label: "Principals",
    title: "Start the day",
    emphasis: "with a clear plan.",
    description:
      "Spot classes waiting for cover, check missing registers and review the results that need your approval.",
    photo: "principal-evening-review",
    action: "See a principal’s day",
    href: "/solutions/principals",
  },
  Administrators: {
    label: "Administrators",
    title: "One desk for",
    emphasis: "the school office.",
    description:
      "Handle a new enquiry, check a student’s details and issue a certificate without asking a family for the same information twice.",
    photo: "school-administration-office",
    action: "Explore the office",
    href: "/solutions/administrators",
  },
  Accountants: {
    label: "Accountants",
    title: "Follow the figures",
    emphasis: "to the receipt.",
    description:
      "Match a payment to a student, check outstanding instalments and see how a waiver affects the accounts.",
    photo: "school-finance-office",
    action: "Follow a payment",
    href: "/solutions/accountants",
  },
  Teachers: {
    label: "Teachers",
    title: "More time for",
    emphasis: "your students.",
    description:
      "Take attendance, share the day’s work and review submissions from the classes you teach.",
    photo: "connected-classroom",
    action: "Explore a school day",
    href: "/solutions/teachers",
  },
  Parents: {
    label: "Parents",
    title: "A window into",
    emphasis: "their school day.",
    description:
      "Check whether your child reached class, see tonight’s homework and find a fee receipt without calling the office.",
    photo: "parent-school-connection",
    action: "See family updates",
    href: "/solutions/parents",
  },
  Students: {
    label: "Students",
    title: "What’s due",
    emphasis: "tomorrow?",
    description:
      "Look up your next class, open a lesson and hand in your work. Come back later for feedback and results.",
    photo: "senior-secondary-learning",
    action: "Explore student life",
    href: "/solutions/students",
  },
  SchoolOperations: {
    label: "School operations",
    title: "Before the bell",
    emphasis: "and after it.",
    description:
      "See how the transport team, librarian, storekeeper and wardens keep the campus running throughout the day.",
    photo: "school-inventory-store",
    action: "Meet the teams",
    href: "/solutions/school-operations",
  },
  MultiBranchSchools: {
    label: "Multi-branch schools",
    title: "Every campus,",
    emphasis: "in context.",
    description:
      "See what’s happening across your branches while each school manages its own staff, fee cycles and class schedules.",
    photo: "template-international-school",
    action: "Compare branches",
    href: "/solutions/multi-branch-schools",
  },
  ResidentialSchools: {
    label: "Residential schools",
    title: "When school is",
    emphasis: "also home.",
    description:
      "Connect the classroom register with room assignments, evening roll calls and authorised trips away from campus.",
    photo: "template-boarding-campus",
    action: "See hostel routines",
    href: "/solutions/residential-schools",
  },
} as const satisfies Record<string, PageInfo>;
export type PageKey = keyof typeof pages;
const byPath = new Map<string, PageInfo>(Object.values(pages).map((item) => [item.href, item]));
const aliases: Record<string, PageKey> = {
  "/product": "overview",
  "/products/finance": "finance",
  "/products/website-builder": "website-builder",
  "/products/mobile-apps": "mobile-apps",
};
export function pageAt(href: string) {
  const alias = aliases[href];
  return alias ? pages[alias] : byPath.get(href);
}
