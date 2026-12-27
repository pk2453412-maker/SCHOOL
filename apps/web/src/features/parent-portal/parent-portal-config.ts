export interface ParentLinkedChild {
  id: string;
  relationshipId: string;
  relationshipType: string;
  isPrimaryContact: boolean;
  name: string;
  admissionNumber: string;
  rollNumber: string | null;
  className: string | null;
  sectionName: string | null;
  branchName: string | null;
  academicSessionId: string | null;
  academicSessionName: string | null;
  enrollmentStatus: string | null;
  photoUrl: string | null;
  permissions: {
    academics: boolean;
    attendance: boolean;
    fees: boolean;
    documents: boolean;
    notifications: boolean;
  };
  hasTransport?: boolean;
  hasHostel?: boolean;
  hasLibrary?: boolean;
}

export interface ParentShellContext {
  guardianName: string | null;
  guardianEmail: string | null;
  guardianPhone: string | null;
  schoolLogoUrl: string | null;
  schoolTimezone: string;
  children: ParentLinkedChild[];
}

export type ParentNavGroupKey = "workspace" | "academics" | "services" | "communication" | "account";

export type ParentNavIconKey =
  | "dashboard"
  | "children"
  | "calendar"
  | "notifications"
  | "timetable"
  | "attendance"
  | "subjects"
  | "homework"
  | "learning"
  | "examinations"
  | "academics"
  | "fees"
  | "payments"
  | "transport"
  | "library"
  | "hostel"
  | "leave"
  | "documents"
  | "requests"
  | "messages"
  | "meetings"
  | "announcements"
  | "profile"
  | "settings"
  | "help";

export interface ParentNavItem {
  key: string;
  label: string;
  href: string;
  icon: ParentNavIconKey;
  group: ParentNavGroupKey;
  exact?: boolean;
  permission?: keyof ParentLinkedChild["permissions"];
  requiresModule?: "hasTransport" | "hasLibrary" | "hasHostel";
}

export interface ParentNavGroup {
  key: ParentNavGroupKey;
  label: string;
  items: ParentNavItem[];
}

const STAFF_ADMIN_OR_STUDENT_ROLES = new Set([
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
  "STUDENT",
]);

export function isParentOnlyActor(
  roleKeys: readonly string[],
  membershipType?: string | null,
): boolean {
  const normalized = roleKeys.map((k) => k.toUpperCase());
  if (normalized.some((k) => STAFF_ADMIN_OR_STUDENT_ROLES.has(k))) return false;
  if (normalized.includes("PARENT")) return true;
  return (membershipType ?? "").toUpperCase() === "PARENT" || (membershipType ?? "").toUpperCase() === "GUARDIAN";
}

/**
 * Reconciled Phase 1 Parent Sidebar navigation.
 * Exposes ONLY functional, permission-gated routes (no dead Phase 2/3 placeholders).
 */
export const ALL_PARENT_NAV_GROUPS: readonly ParentNavGroup[] = [
  {
    key: "workspace",
    label: "Workspace",
    items: [
      { key: "dashboard", label: "Dashboard", href: "/portal/parent", icon: "dashboard", group: "workspace", exact: true },
      { key: "children", label: "My Children", href: "/portal/parent/children", icon: "children", group: "workspace" },
      { key: "calendar", label: "Calendar", href: "/portal/parent/calendar", icon: "calendar", group: "workspace" },
      { key: "notifications", label: "Notifications", href: "/portal/account/notifications", icon: "notifications", group: "workspace" },
    ],
  },
  {
    key: "academics",
    label: "Academics",
    items: [
      { key: "timetable", label: "Timetable", href: "/portal/parent/timetable", icon: "timetable", group: "academics", permission: "academics" },
      { key: "attendance", label: "Attendance", href: "/portal/parent/attendance", icon: "attendance", group: "academics", permission: "attendance" },
      { key: "subjects", label: "Subjects & Syllabus", href: "/portal/parent/subjects", icon: "subjects", group: "academics", permission: "academics" },
      { key: "homework", label: "Homework & Assignments", href: "/portal/parent/homework", icon: "homework", group: "academics", permission: "academics" },
      { key: "learning", label: "Learning Resources", href: "/portal/parent/learning", icon: "learning", group: "academics", permission: "academics" },
      { key: "examinations", label: "Examinations & Results", href: "/portal/parent/examinations", icon: "examinations", group: "academics", permission: "academics" },
    ],
  },
  {
    key: "services",
    label: "School Services",
    items: [
      { key: "fees", label: "Fees & Dues", href: "/portal/parent/fees", icon: "fees", group: "services", permission: "fees" },
      { key: "payments", label: "Payments & Receipts", href: "/portal/parent/payments", icon: "payments", group: "services", permission: "fees" },
      { key: "transport", label: "Transport", href: "/portal/parent/transport", icon: "transport", group: "services", requiresModule: "hasTransport" },
      { key: "library", label: "Library", href: "/portal/parent/library", icon: "library", group: "services", requiresModule: "hasLibrary" },
      { key: "hostel", label: "Hostel", href: "/portal/parent/hostel", icon: "hostel", group: "services", requiresModule: "hasHostel" },
      { key: "leave", label: "Leave Requests", href: "/portal/parent/leave", icon: "leave", group: "services", permission: "attendance" },
      { key: "documents", label: "Documents", href: "/portal/parent/documents", icon: "documents", group: "services", permission: "documents" },
      { key: "requests", label: "My Requests", href: "/portal/account/requests", icon: "requests", group: "services" },
    ],
  },
  {
    key: "communication",
    label: "Communication",
    items: [
      { key: "messages", label: "Teacher Communication", href: "/portal/parent/messages", icon: "messages", group: "communication", permission: "academics" },
      { key: "meetings", label: "Parent-Teacher Meetings", href: "/portal/parent/meetings", icon: "meetings", group: "communication", permission: "academics" },
      { key: "announcements", label: "School Announcements", href: "/portal/parent/announcements", icon: "announcements", group: "communication", permission: "notifications" },
    ],
  },
  {
    key: "account",
    label: "Account",
    items: [
      { key: "profile", label: "My Profile", href: "/portal/parent/profile", icon: "profile", group: "account" },
      { key: "settings", label: "Settings", href: "/portal/parent/settings", icon: "settings", group: "account" },
      { key: "help", label: "Help & Support", href: "/portal/parent/help", icon: "help", group: "account" },
    ],
  },
];

export function resolveParentNavigationGroups(
  activeChild: ParentLinkedChild | null,
): ParentNavGroup[] {
  return ALL_PARENT_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.requiresModule) {
        if (!activeChild || !activeChild[item.requiresModule]) return false;
      }
      if (!item.permission) return true;
      if (!activeChild) return false;
      return Boolean(activeChild.permissions[item.permission]);
    }),
  })).filter((group) => group.items.length > 0);
}

export function isParentNavItemActive(item: ParentNavItem, currentPath: string): boolean {
  const clean = currentPath.split("?")[0]?.replace(/\/+$/, "") || "/";
  if (item.exact) return clean === item.href;
  if (clean === item.href || clean.startsWith(`${item.href}/`)) return true;
  if (
    item.key === "settings" &&
    (clean.startsWith("/portal/account/preferences") || clean.startsWith("/portal/account/security"))
  ) {
    return true;
  }
  return false;
}

export function resolveParentPageTitle(pathname: string): string {
  const clean = pathname.split("?")[0]?.replace(/\/+$/, "") || "/portal/parent";
  if (clean === "/portal/parent") return "Dashboard";
  if (clean.startsWith("/portal/parent/children")) return "My Children";
  if (clean.startsWith("/portal/parent/calendar")) return "Calendar";
  if (clean.startsWith("/portal/parent/timetable")) return "Timetable";
  if (clean.startsWith("/portal/parent/attendance")) return "Attendance";
  if (clean.startsWith("/portal/parent/subjects")) return "Subjects & Syllabus";
  if (clean.startsWith("/portal/parent/homework")) return "Homework & Assignments";
  if (clean.startsWith("/portal/parent/learning")) return "Learning Resources";
  if (clean.startsWith("/portal/parent/examinations")) return "Examinations & Results";
  if (clean.startsWith("/portal/parent/academics")) return "Academics & Results";
  if (clean.startsWith("/portal/parent/fees")) return "Fees & Dues";
  if (clean.startsWith("/portal/parent/payments")) return "Payments & Receipts";
  if (clean.startsWith("/portal/parent/transport")) return "Transport";
  if (clean.startsWith("/portal/parent/library")) return "Library";
  if (clean.startsWith("/portal/parent/hostel")) return "Hostel";
  if (clean.startsWith("/portal/parent/leave")) return "Leave Requests";
  if (clean.startsWith("/portal/parent/documents")) return "Documents";
  if (clean.startsWith("/portal/parent/messages")) return "Teacher Communication";
  if (clean.startsWith("/portal/parent/meetings")) return "Parent-Teacher Meetings";
  if (clean.startsWith("/portal/parent/announcements")) return "School Announcements";
  if (clean.startsWith("/portal/parent/profile")) return "My Profile";
  if (clean.startsWith("/portal/parent/settings")) return "Settings";
  if (clean.startsWith("/portal/parent/help")) return "Help & Support";
  if (clean.startsWith("/portal/account/notifications")) return "Notifications";
  if (clean.startsWith("/portal/account/requests")) return "My Requests";
  if (clean.startsWith("/portal/account/security")) return "Security";
  if (clean.startsWith("/portal/account/preferences")) return "Settings";
  return "Parent Portal";
}

export const PARENT_HINDI_LABELS: Readonly<Record<string, string>> = {
  "Parent Portal": "अभिभावक पोर्टल",
  Dashboard: "डैशबोर्ड",
  Overview: "अवलोकन",
  Class: "कक्षा",
  "Roll No.": "अनुक्रमांक",
  "In session": "कक्षा जारी है",
  "Next Class": "अगली कक्षा",
  "Classes finished for today": "आज की कक्षाएँ समाप्त हुईं",
  "Today's Schedule": "आज की समय-सारिणी",
  "No classes today": "आज कोई कक्षा नहीं है",
  "View timetable": "समय-सारिणी देखें",
  "View all": "सभी देखें",
  "No pending homework": "कोई गृहकार्य लंबित नहीं है",
  "No matching pages": "कोई पृष्ठ नहीं मिला",
  "Search portal": "पोर्टल में खोजें",
  "Unavailable": "उपलब्ध नहीं",
  "Half day": "आधा दिन",
  "Holiday": "अवकाश",
  Weekend: "सप्ताहांत",
  Assignments: "असाइनमेंट",
  "Due today": "आज जमा करें",
  Overdue: "समय सीमा समाप्त",
  Returned: "सुधार हेतु वापस",
  Draft: "प्रारूप",
  Pending: "लंबित",
  Homework: "गृहकार्य",
  "Fees due": "बकाया शुल्क",
  "View attendance": "उपस्थिति देखें",
  "View results": "परिणाम देखें",
  "No access for this child": "इस बच्चे के लिए अनुमति नहीं है",
  Workspace: "कार्यक्षेत्र",
  Academics: "शिक्षा",
  "School Services": "विद्यालय सेवाएँ",
  Communication: "संचार",
  Account: "खाता",
  "My Children": "मेरे बच्चे",
  Calendar: "कैलेंडर",
  Notifications: "सूचनाएँ",
  Attendance: "उपस्थिति",
  Timetable: "समय-सारिणी",
  "Subjects & Syllabus": "विषय और पाठ्यक्रम",
  "Homework & Assignments": "गृहकार्य और असाइनमेंट",
  "Learning Resources": "अध्ययन संसाधन",
  "Examinations & Results": "परीक्षाएँ और परिणाम",
  "Academics & Results": "शिक्षा और परिणाम",
  "Fees & Dues": "शुल्क और बकाया",
  "Payments & Receipts": "भुगतान और रसीदें",
  Transport: "परिवहन",
  Library: "पुस्तकालय",
  Hostel: "छात्रावास",
  "Digital Student ID": "डिजिटल छात्र पहचान पत्र",
  "Leave Requests": "अवकाश अनुरोध",
  Documents: "दस्तावेज़",
  "My Requests": "मेरे अनुरोध",
  "Teacher Communication": "शिक्षक संवाद",
  "Parent-Teacher Meetings": "अभिभावक–शिक्षक बैठकें",
  "School Announcements": "विद्यालय घोषणाएँ",
  "My Profile": "मेरी प्रोफ़ाइल",
  Settings: "सेटिंग्स",
  "Help & Support": "सहायता एवं समर्थन",
  Today: "आज",
  Week: "सप्ताह",
  Agenda: "एजेंडा",
  Month: "महीना",
  Present: "उपस्थित",
  Absent: "अनुपस्थित",
  Late: "विलंबित",
  "Approved leave": "स्वीकृत अवकाश",
  "Not marked": "अंकित नहीं",
  "Report Card": "रिपोर्ट कार्ड",
  "Admit Card": "प्रवेश पत्र",
  "Published Results": "प्रकाशित परिणाम",
  "Send message": "संदेश भेजें",
  Acknowledge: "स्वीकृति दें",
  Acknowledged: "स्वीकृत",
  "Book slot": "स्लॉट बुक करें",
  "Cancel booking": "बुकिंग रद्द करें",
  "Good morning": "सुप्रभात",
  "Good afternoon": "नमस्कार",
  "Good evening": "शुभ संध्या",
  "Today at School": "आज विद्यालय में",
  "Needs Your Attention": "आपका ध्यान आवश्यक",
  "Academic Performance": "शैक्षणिक प्रदर्शन",
  "Upcoming Events": "आगामी कार्यक्रम",
  "Quick Actions": "त्वरित कार्य",
  "Pending Homework": "लंबित गृहकार्य",
  "Outstanding Fees": "बकाया शुल्क",
  "Latest Result": "नवीनतम परिणाम",
  "Switch child": "बच्चा बदलें",
  "View Calendar": "कैलेंडर देखें",
  "View child profile": "बच्चे की प्रोफ़ाइल देखें",
  "Open child dashboard": "डैशबोर्ड खोलें",
  "No linked child": "कोई बच्चा जुड़ा नहीं है",
  "Sign out": "साइन आउट करें",
  Appearance: "रूप-रंग",
  Language: "भाषा",
  System: "सिस्टम",
  Light: "लाइट",
  Dark: "डार्क",
  More: "और",
  Alerts: "सूचनाएँ",
  Fees: "शुल्क",
  Home: "होम",
  Retry: "पुनः प्रयास करें",
};

export function getParentGreetingKey(timezone: string, refDate = new Date()): "Good morning" | "Good afternoon" | "Good evening" {
  try {
    const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", hour12: false }).format(refDate));
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  } catch {
    const h = refDate.getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  }
}

export function formatParentMoney(minor: number | bigint, currency = "INR"): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: Number(minor) % 100 ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(Number(minor) / 100);
  } catch {
    return `${currency} ${(Number(minor) / 100).toFixed(2)}`;
  }
}

export function formatParentDate(isoDate: string, locale = "en-IN"): string {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
}
