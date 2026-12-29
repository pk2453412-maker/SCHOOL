import type { teacherDashboardAccess } from "@arclivo/portal-core";
import { teacherRoleKeys } from "@arclivo/portal-core";

export type TeacherPortalAccess = ReturnType<typeof teacherDashboardAccess>;

export const DEFAULT_TEACHER_ACCESS: TeacherPortalAccess = {
  attendance: true,
  homework: true,
  reviews: true,
  marks: true,
  exams: true,
  meetings: false,
  lessons: true,
  quizzes: true,
  materials: true,
  syllabus: true,
};

export interface TeacherShellContext {
  libraryDuty?:boolean;
  schoolId: string;
  userId: string;
  employeeId: string;
  teacherName: string | null;
  employeeCode: string | null;
  designation: string | null;
  branchId: string | null;
  branchName: string | null;
  academicSessionId: string | null;
  academicSessionName: string | null;
  isArchivedSession: boolean;
  isClassTeacher: boolean;
  classTeacherSummary: string | null;
  hasTeachingAssignment: boolean;
  access: TeacherPortalAccess;
}

export type TeacherNavGroupKey =
  | "workspace"
  | "teaching"
  | "assessments"
  | "communication"
  | "employee"
  | "personal";

export type TeacherNavIconKey =
  | "dashboard"
  | "classes"
  | "schedule"
  | "attendance"
  | "students"
  | "tasks"
  | "calendar"
  | "homework"
  | "lessonPlans"
  | "syllabus"
  | "materials"
  | "quizzes"
  | "examinations"
  | "marks"
  | "analytics"
  | "classTeacher"
  | "messages"
  | "announcements"
  | "meetings"
  | "notifications"
  | "employee"
  | "myAttendance"
  | "leave"
  | "payslips"
  | "documents"
  | "assets"
  | "profile"
  | "settings"
  | "security"
  | "support";

export interface TeacherNavItem {
  key: string;
  label: string;
  href: string;
  icon: TeacherNavIconKey;
  group: TeacherNavGroupKey;
  exact?: boolean;
  classTeacherOnly?: boolean;
}

export interface TeacherNavGroup {
  key: TeacherNavGroupKey;
  label: string;
  items: TeacherNavItem[];
}

export const TEACHER_ROLE_KEYS = new Set<string>(teacherRoleKeys);

const NON_TEACHER_PRIMARY_ROLES = new Set([
  "SCHOOL_OWNER",
  "SCHOOL_ADMIN",
  "BRANCH_ADMIN",
  "PRINCIPAL",
  "VICE_PRINCIPAL",
  "ADMISSION_MANAGER",
  "WEBSITE_MANAGER",
  "ACADEMIC_COORDINATOR",
  "EXAMINATION_CONTROLLER",
  "ACCOUNTANT",
  "HR_MANAGER",
  "LIBRARIAN",
  "TRANSPORT_MANAGER",
  "HOSTEL_WARDEN",
  "INVENTORY_MANAGER",
  "PROCUREMENT_MANAGER",
  "ASSET_MANAGER",
  "RECEPTIONIST",
  "STUDENT",
  "PARENT",
]);

/**
 * True when an authenticated staff member holds TEACHER / CLASS_TEACHER / SUBJECT_TEACHER
 * without broader school-admin, principal, HR, finance, librarian, operations, student,
 * or parent primary roles. Multi-role accounts preserve the full SchoolPortalLayout switcher.
 */
export function isTeacherOnlyActor(roleKeys: readonly string[]): boolean {
  const normalized = roleKeys.map((k) => k.toUpperCase());
  if (normalized.some((k) => NON_TEACHER_PRIMARY_ROLES.has(k))) return false;
  return normalized.some((k) => TEACHER_ROLE_KEYS.has(k));
}

export function isClassTeacherRole(roleKeys: readonly string[]): boolean {
  return roleKeys.some((k) => k.toUpperCase() === "CLASS_TEACHER");
}

/**
 * Reconciled Phase 1 Teacher Workspace navigation mirroring the Teacher Mobile App
 * (apps/mobile/app/(teacher)/). Zero administrative entries, zero academic session
 * management, zero Business Services group, zero dead placeholder links.
 */
export const ALL_TEACHER_NAV_GROUPS: readonly TeacherNavGroup[] = [
  {
    key: "workspace",
    label: "Workspace",
    items: [
      { key: "dashboard", label: "Dashboard", href: "/portal/teacher", icon: "dashboard", group: "workspace", exact: true },
      { key: "classes", label: "My Classes", href: "/portal/teacher/classes", icon: "classes", group: "workspace" },
      { key: "schedule", label: "My Timetable", href: "/portal/teacher/schedule", icon: "schedule", group: "workspace" },
      { key: "attendance", label: "Student Attendance", href: "/portal/teacher/attendance", icon: "attendance", group: "workspace" },
      { key: "students", label: "My Students", href: "/portal/teacher/students", icon: "students", group: "workspace" },
      { key:"library-duty", label:"Library", href:"/portal/library", icon:"homework", group:"workspace" },
      { key: "tasks", label: "My Tasks", href: "/portal/teacher/tasks", icon: "tasks", group: "workspace" },
      { key: "calendar", label: "Calendar", href: "/portal/calendar", icon: "calendar", group: "workspace" },
    ],
  },
  {
    key: "teaching",
    label: "Teaching & Learning",
    items: [
      { key: "homework", label: "Homework & Review", href: "/portal/teacher/homework", icon: "homework", group: "teaching" },
      { key: "lessonPlans", label: "Lesson Plans", href: "/portal/teacher/lesson-plans", icon: "lessonPlans", group: "teaching" },
      { key: "syllabus", label: "Subjects & Syllabus", href: "/portal/lms/syllabus", icon: "syllabus", group: "teaching" },
      { key: "materials", label: "Study Materials", href: "/portal/lms/materials", icon: "materials", group: "teaching" },
      { key: "quizzes", label: "Quizzes & Tests", href: "/portal/lms/quizzes", icon: "quizzes", group: "teaching" },
    ],
  },
  {
    key: "assessments",
    label: "Assessments",
    items: [
      { key: "examinations", label: "Examinations", href: "/portal/teacher/examinations", icon: "examinations", group: "assessments" },
      { key: "marks", label: "Marks Entry", href: "/portal/teacher/marks", icon: "marks", group: "assessments" },
      { key: "analytics", label: "Student Performance", href: "/portal/teacher/analytics", icon: "analytics", group: "assessments" },
    ],
  },
  {
    key: "communication",
    label: "Communication",
    items: [
      { key: "classTeacher", label: "Class Teacher Workspace", href: "/portal/teacher/class-teacher", icon: "classTeacher", group: "communication", classTeacherOnly: true },
      { key: "messages", label: "Messages", href: "/portal/teacher/messages", icon: "messages", group: "communication" },
      { key: "announcements", label: "Announcements", href: "/portal/teacher/announcements", icon: "announcements", group: "communication" },
      { key: "meetings", label: "Parent Meetings", href: "/portal/teacher/meetings", icon: "meetings", group: "communication" },
      { key: "notifications", label: "Notifications", href: "/portal/account/notifications", icon: "notifications", group: "communication" },
    ],
  },
  {
    key: "employee",
    label: "Employee Services",
    items: [
      { key: "employee", label: "Employee Hub", href: "/portal/employee", icon: "employee", group: "employee", exact: true },
      { key: "myAttendance", label: "My Attendance", href: "/portal/employee/attendance", icon: "myAttendance", group: "employee" },
      { key: "leave", label: "Leave Requests", href: "/portal/employee/leave", icon: "leave", group: "employee" },
      { key: "payslips", label: "Payslips", href: "/portal/employee/payslips", icon: "payslips", group: "employee" },
      { key: "documents", label: "HR Documents", href: "/portal/employee/documents", icon: "documents", group: "employee" },
      { key: "assets", label: "My Assets", href: "/portal/employee/assets", icon: "assets", group: "employee" },
    ],
  },
  {
    key: "personal",
    label: "Personal",
    items: [
      { key: "profile", label: "My Profile", href: "/portal/employee/profile", icon: "profile", group: "personal" },
      { key: "settings", label: "Settings", href: "/portal/account/preferences", icon: "settings", group: "personal" },
      { key: "support", label: "Help & Support", href: "/portal/teacher/help", icon: "support", group: "personal" },
    ],
  },
];

export function isTeacherNavItemPermitted(
  item: TeacherNavItem,
  context?: Pick<TeacherShellContext, "isClassTeacher" | "access" | "libraryDuty"> | null,
): boolean {
  if (item.key==="library-duty")return !!context?.libraryDuty;
  if (!context) {
    return !item.classTeacherOnly && item.key !== "meetings";
  }
  if (item.classTeacherOnly && !context.isClassTeacher) return false;
  switch (item.key) {
    case "attendance":
      return context.access.attendance;
    case "homework":
      return context.access.homework || context.access.reviews;
    case "quizzes":
      return context.access.quizzes;
    case "materials":
      return context.access.materials;
    case "syllabus":
      return context.access.syllabus;
    case "lessonPlans":
      return context.access.lessons;
    case "examinations":
      return context.access.exams;
    case "marks":
      return context.access.marks;
    case "meetings":
      return context.access.meetings;
    default:
      return true;
  }
}

export function resolveTeacherNavigationGroups(
  context?: Pick<TeacherShellContext, "isClassTeacher" | "access" | "libraryDuty"> | null,
): TeacherNavGroup[] {
  return ALL_TEACHER_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => isTeacherNavItemPermitted(item, context)),
  })).filter((group) => group.items.length > 0);
}

export function isTeacherNavItemActive(item: TeacherNavItem, currentPath: string): boolean {
  const clean = currentPath.split("?")[0]?.replace(/\/+$/, "") || "/";
  if (item.exact) return clean === item.href;
  if (clean === item.href || clean.startsWith(`${item.href}/`)) return true;
  if (
    item.key === "settings" &&
    (clean.startsWith("/portal/account/preferences") || clean.startsWith("/portal/account/security"))
  ) {
    return true;
  }
  if (
    item.key === "homework" &&
    (clean.startsWith("/portal/lms/homework") ||
      clean.startsWith("/portal/lms/submissions") ||
      clean.startsWith("/portal/lms/assignments"))
  ) {
    return true;
  }
  if (
    item.key === "quizzes" &&
    (clean.startsWith("/portal/lms/question-bank") || clean.startsWith("/portal/lms/quiz-results"))
  ) {
    return true;
  }
  if (
    item.key === "materials" &&
    (clean.startsWith("/portal/lms/lessons") ||
      clean.startsWith("/portal/lms/courses") ||
      clean.startsWith("/portal/learning-materials"))
  ) {
    return true;
  }
  return false;
}

export function resolveTeacherPageTitle(pathname: string): string {
  const clean = pathname.split("?")[0]?.replace(/\/+$/, "") || "/portal/teacher";
  if (clean === "/portal/teacher") return "Teacher Dashboard";
  if (clean.startsWith("/portal/teacher/classes/")) return "Class Details";
  if (clean.startsWith("/portal/teacher/classes")) return "My Classes";
  if (clean.startsWith("/portal/teacher/schedule")) return "My Timetable";
  if (clean.startsWith("/portal/teacher/attendance")) return "Student Attendance";
  if (clean.startsWith("/portal/teacher/students/")) return "Student Profile";
  if (clean.startsWith("/portal/teacher/students")) return "My Students";
  if (clean.startsWith("/portal/teacher/tasks")) return "My Tasks";
  if (clean.startsWith("/portal/teacher/homework")) return "Homework & Review";
  if (clean.startsWith("/portal/teacher/lesson-plans")) return "Lesson Plans";
  if (clean.startsWith("/portal/teacher/examinations")) return "Examinations";
  if (clean.startsWith("/portal/teacher/marks")) return "Marks Entry";
  if (clean.startsWith("/portal/teacher/analytics")) return "Student Performance";
  if (clean.startsWith("/portal/teacher/class-teacher")) return "Class Teacher";
  if (clean.startsWith("/portal/teacher/messages")) return "Messages";
  if (clean.startsWith("/portal/teacher/announcements")) return "Announcements";
  if (clean.startsWith("/portal/teacher/meetings")) return "Parent Meetings";
  if (clean.startsWith("/portal/teacher/search")) return "Search";
  if (clean.startsWith("/portal/calendar")) return "Calendar";
  if (clean.startsWith("/portal/lms/syllabus")) return "Subjects & Syllabus";
  if (clean.startsWith("/portal/lms/materials")) return "Study Materials";
  if (clean.startsWith("/portal/lms/quizzes")) return "Quizzes & Tests";
  if (clean.startsWith("/portal/lms/question-bank")) return "Question Bank";
  if (clean.startsWith("/portal/lms/quiz-results")) return "Quiz Results";
  if (clean.startsWith("/portal/lms/homework")) return "Homework & Review";
  if (clean.startsWith("/portal/lms/submissions")) return "Submissions";
  if (clean.startsWith("/portal/lms/assignments")) return "Homework & Review";
  if (clean.startsWith("/portal/lms/lesson-plans")) return "Lesson Plans";
  if (clean.startsWith("/portal/employee/attendance")) return "My Attendance";
  if (clean.startsWith("/portal/employee/leave")) return "Leave Requests";
  if (clean.startsWith("/portal/employee/payslips")) return "Payslips";
  if (clean.startsWith("/portal/employee/documents")) return "HR Documents";
  if (clean.startsWith("/portal/employee/assets")) return "My Assets";
  if (clean.startsWith("/portal/employee/profile")) return "My Profile";
  if (clean.startsWith("/portal/employee")) return "Employee Hub";
  if (clean.startsWith("/portal/account/notifications")) return "Notifications";
  if (clean.startsWith("/portal/account/preferences")) return "Settings";
  if (clean.startsWith("/portal/account/security")) return "Account Security";
  if (clean.startsWith("/portal/account/requests")) return "My Requests";
  if (clean.startsWith("/portal/support") || clean.startsWith("/portal/teacher/help")) return "Help & Support";
  return "Teacher Workspace";
}

export function getTeacherGreetingKey(hour: number): "Good morning" | "Good afternoon" | "Good evening" {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export const TEACHER_HINDI_LABELS: Record<string, string> = {
  // Groups
  Workspace: "कार्यक्षेत्र",
  "Teaching & Learning": "शिक्षण एवं अधिगम",
  Assessments: "मूल्यांकन",
  Communication: "संचार",
  "Employee Services": "कर्मचारी सेवाएँ",
  Personal: "व्यक्तिगत",

  // Navigation & Page titles
  "Teacher Workspace": "शिक्षक कार्यक्षेत्र",
  "Teacher Dashboard": "शिक्षक डैशबोर्ड",
  Dashboard: "डैशबोर्ड",
  Home: "होम",
  Classes: "कक्षाएँ",
  "My Classes": "मेरी कक्षाएँ",
  "Class Details": "कक्षा विवरण",
  "My Timetable": "मेरी समय-सारणी",
  Timetable: "समय-सारणी",
  "Student Attendance": "छात्र उपस्थिति",
  Attendance: "उपस्थिति",
  "My Students": "मेरे छात्र",
  "Student Profile": "छात्र प्रोफ़ाइल",
  "My Tasks": "मेरे कार्य",
  Tasks: "कार्य",
  Calendar: "कैलेंडर",
  More: "अधिक",
  "Homework & Review": "गृहकार्य एवं समीक्षा",
  Library: "पुस्तकालय",
  Homework: "गृहकार्य",
  Submissions: "जमा कार्य",
  "Lesson Plans": "पाठ योजनाएँ",
  "Lesson Plan": "पाठ योजना",
  "Subjects & Syllabus": "विषय एवं पाठ्यक्रम",
  "Study Materials": "अध्ययन सामग्री",
  "Quizzes & Tests": "क्विज़ एवं परीक्षण",
  Examinations: "परीक्षाएँ",
  "Marks Entry": "अंक प्रविष्टि",
  "Student Performance": "छात्र प्रदर्शन",
  "Class Teacher": "कक्षा शिक्षक",
  Messages: "संदेश",
  Announcements: "घोषणाएँ",
  "Parent Meetings": "अभिभावक बैठकें",
  Notifications: "सूचनाएँ",
  "Employee Hub": "कर्मचारी केंद्र",
  "Employee Self-Service": "कर्मचारी स्वयं-सेवा",
  "My Attendance": "मेरी उपस्थिति",
  "Leave Requests": "अवकाश अनुरोध",
  Payslips: "वेतन पर्ची",
  "HR Documents": "मानव संसाधन दस्तावेज़",
  "My Assets": "मेरी संपत्तियाँ",
  "My Profile": "मेरी प्रोफ़ाइल",
  "My Requests": "मेरे अनुरोध",
  Settings: "सेटिंग्स",
  "Account Security": "खाता सुरक्षा",
  "Help & Support": "सहायता एवं समर्थन",
  Search: "खोजें",
  "Search teaching workspace": "शिक्षण कार्यक्षेत्र खोजें",
  "Sign out": "साइन आउट",
  Language: "भाषा",

  // Dashboard & actions
  "Good morning": "सुप्रभात",
  "Good afternoon": "नमस्कार",
  "Good evening": "शुभ संध्या",
  "Next Class": "अगली कक्षा",
  "Current Class": "वर्तमान कक्षा",
  Now: "अभी",
  "Today's Timetable": "आज की समय-सारणी",
  "Today's Classes": "आज की कक्षाएँ",
  "Quick Actions": "त्वरित कार्य",
  "Pending Work": "लंबित कार्य",
  "Pending Attendance": "लंबित उपस्थिति",
  "Homework to Review": "समीक्षा हेतु गृहकार्य",
  "Pending Marks": "लंबित अंक",
  "PTM Requests": "अभिभावक बैठक अनुरोध",
  "Upcoming Examinations": "आगामी परीक्षाएँ",
  "Recent Announcements": "हाल की घोषणाएँ",
  "New Homework": "नया गृहकार्य",
  "Review Submissions": "जमा कार्य देखें",
  "Enter Marks": "अंक दर्ज करें",
  "Mark Attendance": "उपस्थिति दर्ज करें",
  "Open Class": "कक्षा खोलें",
  "Weekly View": "साप्ताहिक दृश्य",
  "View All": "सभी देखें",
  Manage: "प्रबंधित करें",
  Retry: "पुनः प्रयास करें",
  Refresh: "ताज़ा करें",
  Unavailable: "उपलब्ध नहीं",
  Substitute: "प्रतिस्थापित",
  Scheduled: "निर्धारित",
  Holiday: "अवकाश",
  "Free Period": "खाली कालांश",
  Room: "कक्ष",
  "No periods scheduled today": "आज कोई कक्षा निर्धारित नहीं है",
  "No recent announcements": "कोई हाल की घोषणा नहीं है",
  "No pending work right now": "अभी कोई लंबित कार्य नहीं है",
  "No classes assigned yet": "अभी कोई कक्षा आवंटित नहीं है",
  "Homeroom attendance, student leave approvals and remarks": "कक्षा उपस्थिति, छात्र अवकाश स्वीकृति और टिप्पणियाँ",
  "View and manage your assigned classes and students": "अपनी आवंटित कक्षाएँ और छात्र देखें",
  "Track daily attendance sessions and correction requests": "दैनिक उपस्थिति सत्र और सुधार अनुरोध देखें",
  "Publish class announcements and review past notices": "कक्षा घोषणाएँ प्रकाशित करें और पुरानी सूचनाएँ देखें",
  "Reply to parent conversations linked to your classes": "अपनी कक्षाओं से जुड़े अभिभावक संदेशों का उत्तर दें",
  "View exam schedules, assigned subjects and marks entry": "परीक्षा समय-सारणी, विषय और अंक प्रविष्टि देखें",
  "Subject-wise exam averages, syllabus and assignment completion": "विषयवार औसत अंक, पाठ्यक्रम और असाइनमेंट प्रगति",
  "Prioritized teaching actions awaiting your attention": "आपकी प्रतीक्षा कर रहे प्राथमिकता वाले शिक्षण कार्य",
  "Mark Complete": "पूर्ण चिह्नित करें",
  "Publish Announcement": "घोषणा प्रकाशित करें",
  Send: "भेजें",
  "Back to Inbox": "इनबॉक्स पर लौटें",
  "Today": "आज",
  "History": "इतिहास",
  "Weekly": "साप्ताहिक",
  "All": "सभी",
  "Loading...": "लोड हो रहा है...",
  "Unable to load data": "डेटा लोड नहीं हो सका",
  "Class Teacher Workspace": "कक्षा शिक्षक कार्यक्षेत्र",
  "Subject Teacher": "विषय शिक्षक",
  "Collapse sidebar": "साइडबार संक्षिप्त करें",
  "Expand sidebar": "साइडबार विस्तृत करें",
  Overview: "अवलोकन",
  Appearance: "दिखावट",
  "Search portal...": "पोर्टल में खोजें...",
  "View timetable": "समय-सारणी देखें",
  "Today's timetable": "आज की समय-सारणी",
  "No classes today": "आज कोई कक्षा नहीं",
  "Classes finished for today": "आज की कक्षाएँ समाप्त हो गई हैं",
  "No teaching assignment": "कोई शिक्षण कार्य आवंटित नहीं",
  "Assignment setup": "शिक्षण कार्य सेटअप",
  "Timetable temporarily unavailable": "समय-सारणी अस्थायी रूप से अनुपलब्ध है",
  "No teaching classes are currently assigned to your account in this session.": "इस सत्र में आपके खाते को अभी कोई शिक्षण कक्षा आवंटित नहीं की गई है।",
  "Some dashboard data is unavailable.": "डैशबोर्ड की कुछ जानकारी उपलब्ध नहीं है।",
  "Attendance drafts": "उपस्थिति के मसौदे",
  "Homework to review": "जाँच के लिए गृहकार्य",
  "Pending marks": "लंबित अंक",
  "PTM requests": "अभिभावक बैठक अनुरोध",
  Drafts: "मसौदे",
  Reviews: "समीक्षा",
  Marks: "अंक",
  Meetings: "बैठकें",
  "Pending work": "लंबित काम",
  "Quick actions": "त्वरित कार्य",
  "Upcoming exams": "आगामी परीक्षाएँ",
  "No upcoming exams": "कोई आगामी परीक्षा नहीं",
  "Lesson plans": "पाठ योजनाएँ",
  Review: "समीक्षा",
  Ongoing: "चल रही है",
  "All >": "सभी >",
  "Unable to load dashboard": "डैशबोर्ड लोड नहीं हो सका",
  "Session expired. Please sign in again.": "सत्र समाप्त हो गया है। कृपया फिर से साइन इन करें।",
  "Your account is not authorized for the Teacher Portal.": "आपका खाता शिक्षक पोर्टल के लिए अधिकृत नहीं है।",
  "Unable to reach Arclivo School Cloud. Check your connection and retry.": "Arclivo School Cloud तक पहुँच नहीं हो रही। अपना कनेक्शन जाँचें और फिर प्रयास करें।",
  Offline: "ऑफ़लाइन",
  "You are currently offline. Data will refresh when reconnected.": "आप अभी ऑफ़लाइन हैं। कनेक्शन वापस आने पर डेटा ताज़ा होगा।",
  "Archived academic session": "संग्रहीत शैक्षणिक सत्र",
  "You are viewing records from a previous or locked session.": "आप पिछले या लॉक किए गए सत्र के रिकॉर्ड देख रहे हैं।",
  // Phase 4 Web LMS labels
  "Create Homework": "गृहकार्य बनाएँ",
  "Assignment Type": "असाइनमेंट प्रकार",
  "Submission Method": "जमा करने का तरीका",
  "Maximum Marks": "अधिकतम अंक",
  "Available From": "उपलब्ध होने की तिथि",
  "Due Date": "अंतिम तिथि",
  "Due Time": "अंतिम समय",
  "Allow Late Submission": "विलंब से जमा की अनुमति दें",
  "Grace Period": "छूट अवधि",
  "Allow Resubmission": "पुनः जमा करने की अनुमति दें",
  "Save Draft": "ड्राफ्ट सहेजें",
  "Continue Editing": "संपादन जारी रखें",
  "Publish Now": "अभी प्रकाशित करें",
  "Schedule Later": "बाद के लिए निर्धारित करें",
  Published: "प्रकाशित",
  Closed: "बंद",
  Archived: "संग्रहीत",
  "Pending Review": "समीक्षा लंबित",
  Submitted: "जमा किया गया",
  "Submitted Late": "विलंब से जमा",
  "Returned for Correction": "सुधार हेतु वापस",
  Resubmitted: "पुनः जमा किया गया",
  "Marks Obtained": "प्राप्त अंक",
  Feedback: "प्रतिक्रिया",
  "Save Evaluation": "मूल्यांकन सहेजें",
  "Publish Feedback": "प्रतिक्रिया प्रकाशित करें",
  "Return for Correction": "सुधार हेतु वापस करें",
  "Learning Objectives": "शिक्षण उद्देश्य",
  "Teaching Resources": "शिक्षण संसाधन",
  "Upload File": "फ़ाइल अपलोड करें",
  "Download File": "फ़ाइल डाउनलोड करें",
  Preview: "पूर्वावलोकन",
  "Chapter Progress": "अध्याय प्रगति",
  "Question Bank": "प्रश्न बैंक",
  "Quiz Duration": "क्विज़ अवधि",
  "Attempt Limit": "प्रयास सीमा",
  "Quiz Results": "क्विज़ परिणाम",
  Instructions: "निर्देश",
  Project: "परियोजना",
  Classwork: "कक्षा कार्य",
  Assignments: "असाइनमेंट",
};
