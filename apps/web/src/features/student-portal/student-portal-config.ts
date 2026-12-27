export interface StudentServiceCapabilities {
  canViewHomework: boolean;
  canViewResults: boolean;
  canViewExams: boolean;
  canViewFees: boolean;
  hasLibrary: boolean;
  hasTransport: boolean;
  hasHostel: boolean;
  hasDocuments: boolean;
}

export interface StudentShellContext {
  studentName: string | null;
  admissionNumber: string | null;
  rollNumber: string | null;
  className: string | null;
  sectionName: string | null;
  academicSessionName: string | null;
  branchName: string | null;
  photoUrl: string | null;
  schoolLogoUrl: string | null;
  isArchivedSession: boolean;
  capabilities: StudentServiceCapabilities;
}

export type StudentNavGroupKey = "workspace" | "academics" | "services" | "account";

export type StudentNavIconKey =
  | "dashboard"
  | "calendar"
  | "notifications"
  | "timetable"
  | "subjects"
  | "homework"
  | "learning"
  | "examinations"
  | "results"
  | "attendance"
  | "fees"
  | "library"
  | "transport"
  | "hostel"
  | "documents"
  | "requests"
  | "profile"
  | "settings"
  | "help";

export interface StudentNavItem {
  key: string;
  label: string;
  href: string;
  icon: StudentNavIconKey;
  group: StudentNavGroupKey;
  keywords: string[];
  matchPrefix?: boolean;
  exact?: boolean;
  capability?: keyof StudentServiceCapabilities;
}

export interface StudentNavGroup {
  key: StudentNavGroupKey;
  label: string;
  items: StudentNavItem[];
}

const STAFF_AND_ADMIN_ROLE_KEYS = new Set([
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
  "RECEPTIONIST",
  "LIBRARIAN",
  "TRANSPORT_MANAGER",
  "HOSTEL_WARDEN",
  "CLASS_TEACHER",
  "TEACHER",
  "SUBJECT_TEACHER",
  "PARENT",
]);

export function isStudentOnlyActor(
  roleKeys: readonly string[],
  membershipType?: string | null,
): boolean {
  const normalizedRoles = roleKeys.map((k) => k.toUpperCase());
  const hasStaffOrAdmin = normalizedRoles.some((k) => STAFF_AND_ADMIN_ROLE_KEYS.has(k));
  if (hasStaffOrAdmin) return false;
  if (normalizedRoles.includes("STUDENT")) return true;
  return (membershipType ?? "").toUpperCase() === "STUDENT";
}

export const ALL_STUDENT_NAV_GROUPS: readonly StudentNavGroup[] = [
  {
    key: "workspace",
    label: "Workspace",
    items: [
      {
        key: "dashboard",
        label: "Overview",
        href: "/portal/student",
        icon: "dashboard",
        group: "workspace",
        exact: true,
        keywords: ["home", "today", "my school day", "overview", "dashboard", "summary"],
      },
      {
        key: "calendar",
        label: "Calendar",
        href: "/portal/student/calendar",
        icon: "calendar",
        group: "workspace",
        keywords: ["events", "holidays", "deadlines", "schedule"],
      },
      {
        key: "notifications",
        label: "Notifications",
        href: "/portal/account/notifications",
        icon: "notifications",
        group: "workspace",
        keywords: ["alerts", "notices", "updates", "inbox"],
      },
    ],
  },
  {
    key: "academics",
    label: "Academics",
    items: [
      {
        key: "timetable",
        label: "Timetable",
        href: "/portal/student/timetable",
        icon: "timetable",
        group: "academics",
        keywords: ["classes", "periods", "weekly", "schedule"],
      },
      {
        key: "subjects",
        label: "My Subjects",
        href: "/portal/student/subjects",
        icon: "subjects",
        group: "academics",
        keywords: ["courses", "teachers", "syllabus", "chapters"],
      },
      {
        key: "homework",
        capability: "canViewHomework",
        label: "Assignments",
        href: "/portal/student/homework",
        icon: "homework",
        group: "academics",
        keywords: ["tasks", "assignments", "homework", "due", "submit"],
      },
      {
        key: "learning",
        label: "Learning Resources",
        href: "/portal/student/learning",
        icon: "learning",
        group: "academics",
        keywords: ["materials", "notes", "pdfs", "lessons", "videos", "lms"],
      },
      {
        key: "examinations",
        capability: "canViewExams",
        label: "Exams",
        href: "/portal/student/examinations",
        icon: "examinations",
        group: "academics",
        keywords: ["exams", "admit card", "quizzes", "datesheet", "test"],
      },
      {
        key: "results",
        capability: "canViewResults",
        label: "Results & Report Cards",
        href: "/portal/student/results",
        icon: "results",
        group: "academics",
        keywords: ["marks", "grades", "scores", "report card", "performance"],
      },
      {
        key: "attendance",
        label: "Attendance",
        href: "/portal/student/attendance",
        icon: "attendance",
        group: "academics",
        keywords: ["present", "absent", "leave", "percentage"],
      },
    ],
  },
  {
    key: "services",
    label: "Student Services",
    items: [
      {
        key: "fees",
        label: "Fees & Receipts",
        href: "/portal/student/fees",
        icon: "fees",
        group: "services",
        capability: "canViewFees",
        keywords: ["dues", "invoices", "payments", "receipts"],
      },
      {
        key: "library",
        label: "Library",
        href: "/portal/student/library",
        icon: "library",
        group: "services",
        capability: "hasLibrary",
        keywords: ["books", "loans", "borrow", "renew", "catalog"],
      },
      {
        key: "transport",
        label: "Transport",
        href: "/portal/student/transport",
        icon: "transport",
        group: "services",
        capability: "hasTransport",
        keywords: ["bus", "route", "stop", "pickup", "drop"],
      },
      {
        key: "hostel",
        label: "Hostel",
        href: "/portal/student/hostel",
        icon: "hostel",
        group: "services",
        capability: "hasHostel",
        keywords: ["room", "bed", "warden", "boarding"],
      },
      {
        key: "documents",
        label: "My Documents",
        href: "/portal/student/documents",
        icon: "documents",
        group: "services",
        keywords: ["id card", "certificates", "pdfs", "report cards"],
      },
      {
        key: "requests",
        label: "My Requests",
        href: "/portal/account/requests",
        icon: "requests",
        group: "services",
        keywords: ["support", "tickets", "correction", "enquiry"],
      },
    ],
  },
  {
    key: "account",
    label: "Account",
    items: [
      {
        key: "profile",
        label: "My Profile",
        href: "/portal/student/profile",
        icon: "profile",
        group: "account",
        keywords: ["identity", "admission", "roll number", "guardian"],
      },
      {
        key: "settings",
        label: "Settings",
        href: "/portal/student/settings",
        icon: "settings",
        group: "account",
        keywords: ["theme", "appearance", "language", "security", "password", "preferences"],
      },
      {
        key: "help",
        label: "Help & Support",
        href: "/portal/student/help",
        icon: "help",
        group: "account",
        keywords: ["faq", "guide", "contact", "assistance"],
      },
    ],
  },
];

export const DEFAULT_STUDENT_CAPABILITIES: StudentServiceCapabilities = {
  canViewHomework: false,
  canViewResults: false,
  canViewExams: false,
  canViewFees: false,
  hasLibrary: false,
  hasTransport: false,
  hasHostel: false,
  hasDocuments: true,
};

export function resolveStudentNavigationGroups(
  capabilities: StudentServiceCapabilities,
): StudentNavGroup[] {
  return ALL_STUDENT_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (!item.capability) return true;
      return Boolean(capabilities[item.capability]);
    }),
  })).filter((group) => group.items.length > 0);
}

export const STUDENT_MOBILE_PRIMARY_KEYS = [
  "dashboard",
  "timetable",
  "homework",
  "results",
] as const;

export function isStudentNavItemActive(item: StudentNavItem, currentPath: string): boolean {
  const clean = currentPath.split("?")[0]?.replace(/\/+$/, "") || "/";
  if (item.exact) return clean === item.href;
  if (clean === item.href || clean.startsWith(`${item.href}/`)) return true;
  if (item.key === "examinations" && clean.startsWith("/portal/student/quizzes")) return true;
  if (item.key === "settings" && (clean.startsWith("/portal/account/preferences") || clean.startsWith("/portal/account/security"))) {
    return true;
  }
  return false;
}

export function resolveStudentPageTitle(pathname: string): string {
  const clean = pathname.split("?")[0]?.replace(/\/+$/, "") || "/portal/student";
  if (clean === "/portal/student") return "Dashboard";
  if (clean.startsWith("/portal/student/calendar")) return "Calendar";
  if (clean.startsWith("/portal/student/timetable")) return "Timetable";
  if (clean.startsWith("/portal/student/subjects")) return "My Subjects";
  if (clean.startsWith("/portal/student/homework")) return "Homework & Assignments";
  if (clean.startsWith("/portal/student/learning")) return "Learning Resources";
  if (clean.startsWith("/portal/student/examinations")) return "Examinations";
  if (clean.startsWith("/portal/student/quizzes")) return "Online Quizzes";
  if (clean.startsWith("/portal/student/results")) return "Results & Report Cards";
  if (clean.startsWith("/portal/student/attendance")) return "Attendance";
  if (clean.startsWith("/portal/student/fees")) return "Fees & Receipts";
  if (clean.startsWith("/portal/student/library")) return "Library";
  if (clean.startsWith("/portal/student/transport")) return "Transport";
  if (clean.startsWith("/portal/student/hostel")) return "Hostel";
  if (clean.startsWith("/portal/student/documents")) return "My Documents";
  if (clean.startsWith("/portal/student/profile")) return "My Profile";
  if (clean.startsWith("/portal/student/settings")) return "Settings";
  if (clean.startsWith("/portal/student/help")) return "Help & Support";
  if (clean.startsWith("/portal/account/notifications")) return "Notifications";
  if (clean.startsWith("/portal/account/requests")) return "My Requests";
  if (clean.startsWith("/portal/account/security")) return "Security";
  if (clean.startsWith("/portal/account/preferences")) return "Settings";
  return "Student Portal";
}

export const STUDENT_HINDI_LABELS: Readonly<Record<string, string>> = {
  "Student Portal": "विद्यार्थी पोर्टल",
  Dashboard: "डैशबोर्ड",
  Drafts: "ड्राफ़्ट",
  "All subjects": "सभी विषय",
  "Due soonest": "पहले देय",
  "Title A–Z": "शीर्षक A–Z",
  "Search homework...": "गृहकार्य खोजें...",
  period: "पीरियड",
  periods: "पीरियड",
  Workspace: "कार्यक्षेत्र",
  Academics: "शिक्षा",
  "Student Services": "विद्यार्थी सेवाएँ",
  Account: "खाता",
  Calendar: "कैलेंडर",
  Notifications: "सूचनाएँ",
  Timetable: "समय-सारणी",
  "My Subjects": "मेरे विषय",
  "Homework & Assignments": "गृहकार्य और असाइनमेंट",
  "Learning Resources": "अध्ययन सामग्री",
  Examinations: "परीक्षाएँ",
  "Online Quizzes": "ऑनलाइन क्विज़",
  "Results & Report Cards": "परिणाम और रिपोर्ट कार्ड",
  Attendance: "उपस्थिति",
  "Fees & Receipts": "शुल्क और रसीदें",
  Library: "पुस्तकालय",
  Transport: "परिवहन",
  Hostel: "छात्रावास",
  "My Documents": "मेरे दस्तावेज़",
  "My Requests": "मेरे अनुरोध",
  "My Profile": "मेरी प्रोफ़ाइल",
  Settings: "सेटिंग्स",
  "Help & Support": "सहायता एवं समर्थन",
  "Good morning": "सुप्रभात",
  "Good afternoon": "नमस्कार",
  "Good evening": "शुभ संध्या",
  "Next Class": "अगली कक्षा",
  "Today's Schedule": "आज की समय-सारणी",
  "View full timetable": "पूरी समय-सारणी देखें",
  "Homework Due": "देय गृहकार्य",
  "View all homework": "सभी गृहकार्य देखें",
  "Due today": "आज देय",
  Upcoming: "आगामी",
  Overdue: "अतिदेय",
  Submitted: "जमा",
  Reviewed: "समीक्षित",
  Returned: "लौटाया गया",
  Pending: "लंबित",
  "Attendance Summary": "उपस्थिति सारांश",
  "View attendance": "उपस्थिति देखें",
  "Upcoming Examinations": "आगामी परीक्षाएँ",
  "View exams": "परीक्षाएँ देखें",
  "Academic Performance": "शैक्षणिक प्रदर्शन",
  "View results": "परिणाम देखें",
  "Notices & Updates": "सूचनाएँ और अपडेट",
  "Quick Access": "त्वरित पहुँच",
  "Digital ID": "डिजिटल आईडी",
  "Report Cards": "रिपोर्ट कार्ड",
  "Leave Request": "अवकाश अनुरोध",
  "Search portal...": "पोर्टल में खोजें...",
  "Search subjects, homework, notices...": "विषय, गृहकार्य, सूचनाएँ खोजें...",
  "No classes today": "आज कोई कक्षा नहीं है",
  "No pending homework": "कोई लंबित गृहकार्य नहीं है",
  "No upcoming examinations": "कोई आगामी परीक्षा नहीं है",
  "No published results yet": "अभी कोई प्रकाशित परिणाम नहीं है",
  "No notices right now": "अभी कोई सूचना नहीं है",
  "No learning materials available": "कोई अध्ययन सामग्री उपलब्ध नहीं है",
  "Classes today": "आज की कक्षाएँ",
  "Pending homework": "लंबित गृहकार्य",
  "Latest result": "नवीनतम परिणाम",
  "Present days": "उपस्थित दिन",
  "Absent days": "अनुपस्थित दिन",
  "Approved leave": "स्वीकृत अवकाश",
  "Late days": "विलंब दिन",
  "Unmarked": "चिह्नित नहीं",
  "Current period": "वर्तमान कक्षा",
  Break: "अवकाश",
  "Sign out": "साइन आउट करें",
  Appearance: "रूप-रंग",
  Language: "भाषा",
  System: "सिस्टम",
  Light: "लाइट",
  Dark: "डार्क",
  Retry: "पुनः प्रयास करें",
  More: "और",
  "Academic Session": "शैक्षणिक सत्र",
  "All caught up": "सभी कार्य पूरे हैं",
};

export function formatStudentTime(timeStr: string | null | undefined): string {
  if (!timeStr) return "";
  const [hRaw, mRaw] = timeStr.split(":");
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return timeStr;
  const suffix = h >= 12 ? "PM" : "AM";
  const hr12 = h % 12 === 0 ? 12 : h % 12;
  return `${hr12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatMinutesToTime(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  const hr12 = h % 12 === 0 ? 12 : h % 12;
  return `${hr12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function getGreetingKey(timezone: string, referenceDate = new Date()): "Good morning" | "Good afternoon" | "Good evening" {
  try {
    const hourStr = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      hour12: false,
    }).format(referenceDate);
    const hour = Number(hourStr);
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  } catch {
    const hour = referenceDate.getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }
}

export function formatReadableDate(isoDate: string, locale = "en-IN"): string {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function formatShortDate(isoDate: string, locale = "en-IN"): string {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
}
