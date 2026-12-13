export type WorkspaceKind = "STUDENT" | "PARENT" | "TEACHER" | "EMPLOYEE";

export interface PortalIdentityLinks {
  student: boolean;
  parent: boolean;
  teacher: boolean;
  employee: boolean;
}

export interface PortalCapabilityContext {
  userId: string;
  schoolId: string;
  membershipId: string;
  workspace: WorkspaceKind;
  capabilities: readonly string[];
}

const capabilitiesByWorkspace: Record<WorkspaceKind, readonly string[]> = {
  STUDENT: [
    "profile.self",
    "timetable.self",
    "attendance.self",
    "learning.self",
    "results.published.self",
    "documents.self",
    "requests.self",
  ],
  PARENT: [
    "children.verified",
    "attendance.linked",
    "academics.linked",
    "fees.linked",
    "requests.linked",
    "documents.linked",
  ],
  TEACHER: [
    "classes.assigned",
    "attendance.assigned",
    "learning.assigned",
    "communication.assigned",
    "requests.self",
  ],
  EMPLOYEE: [
    "profile.self",
    "attendance.self",
    "leave.self",
    "payslips.self",
    "tasks.assigned",
    "documents.self",
    "requests.self",
  ],
};

export function availablePortalWorkspaces(links: PortalIdentityLinks): WorkspaceKind[] {
  const result: WorkspaceKind[] = [];
  if (links.student) result.push("STUDENT");
  if (links.parent) result.push("PARENT");
  if (links.teacher) result.push("TEACHER");
  if (links.employee) result.push("EMPLOYEE");
  return result;
}

export function resolvePortalCapabilities(
  identity: Omit<PortalCapabilityContext, "capabilities">,
  verifiedLinks: PortalIdentityLinks,
): PortalCapabilityContext {
  if (!availablePortalWorkspaces(verifiedLinks).includes(identity.workspace)) {
    throw new Error("The selected portal workspace is not linked to this verified account.");
  }
  return { ...identity, capabilities: capabilitiesByWorkspace[identity.workspace] };
}

export const portalNavigation: Readonly<
  Record<WorkspaceKind, readonly { label: string; href: string }[]>
> = {
  STUDENT: [
    { label: "Overview", href: "/portal/student" },
    { label: "Timetable", href: "/portal/student/timetable" },
    { label: "Attendance", href: "/portal/student/attendance" },
    { label: "Learning", href: "/portal/student/learning" },
    { label: "Results", href: "/portal/student/results" },
    { label: "Documents", href: "/portal/student/documents" },
    { label: "Profile", href: "/portal/student/profile" },
  ],
  PARENT: [
    { label: "Family overview", href: "/portal/parent" },
    { label: "Attendance", href: "/portal/parent/attendance" },
    { label: "Academics", href: "/portal/parent/academics" },
    { label: "Fees", href: "/portal/parent/fees" },
    { label: "Leave requests", href: "/portal/parent/leave" },
    { label: "Payments and receipts", href: "/portal/parent/payments" },
    { label: "Meetings", href: "/portal/parent/meetings" },
    { label: "Documents", href: "/portal/parent/documents" },
  ],
  TEACHER: [
    { label: "Overview", href: "/portal/teacher" },
    { label: "Classes", href: "/portal/teacher/classes" },
    { label: "Homework", href: "/portal/teacher/homework" },
    { label: "Lesson plans", href: "/portal/teacher/lesson-plans" },
    { label: "Marks", href: "/portal/teacher/marks" },
  ],
  EMPLOYEE: [
    { label: "Overview", href: "/portal/employee" },
    { label: "My attendance", href: "/portal/employee/attendance" },
    { label: "Leave", href: "/portal/employee/leave" },
    { label: "Payslips", href: "/portal/employee/payslips" },
    { label: "Documents", href: "/portal/employee/documents" },
    { label: "Assigned tasks", href: "/portal/employee/tasks" },
    { label: "Assigned assets", href: "/portal/employee/assets" },
    { label: "Profile", href: "/portal/employee/profile" },
  ],
};

export type MobileWorkspaceKind = WorkspaceKind | "ADMIN";
export type PortalLocale = "en" | "hi";

export interface OperationalCapabilitiesInput {
  librarian: boolean;
  transport: boolean;
  hostel: boolean;
  inventory: boolean;
  reception: boolean;
}

export interface MobileTabDescriptor {
  key: string;
  label: string;
  route: string;
}

export const mobileTabNavigation: Readonly<
  Record<MobileWorkspaceKind, readonly MobileTabDescriptor[]>
> = {
  STUDENT: [
    { key: "index", label: "Home", route: "/(student)" },
    { key: "learning", label: "Learning", route: "/(student)/learning" },
    { key: "calendar", label: "Calendar", route: "/(student)/calendar" },
    { key: "results", label: "Results", route: "/(student)/results" },
    { key: "more", label: "More", route: "/(student)/more" },
  ],
  PARENT: [
    { key: "index", label: "Home", route: "/(parent)" },
    { key: "academics", label: "Academics", route: "/(parent)/academics" },
    { key: "fees", label: "Fees", route: "/(parent)/fees" },
    { key: "messages", label: "Messages", route: "/(parent)/messages" },
    { key: "more", label: "More", route: "/(parent)/more" },
  ],
  TEACHER: [
    { key: "index", label: "Home", route: "/(teacher)" },
    { key: "classes", label: "Classes", route: "/(teacher)/classes" },
    { key: "attendance", label: "Attendance", route: "/(teacher)/attendance" },
    { key: "homework", label: "Homework", route: "/(teacher)/homework" },
    { key: "more", label: "More", route: "/(teacher)/more" },
  ],
  EMPLOYEE: [
    { key: "index", label: "Home", route: "/(employee)" },
    { key: "attendance", label: "Attendance", route: "/(employee)/attendance" },
    { key: "tasks", label: "Tasks", route: "/(employee)/tasks" },
    { key: "leave", label: "Leave", route: "/(employee)/leave" },
    { key: "more", label: "More", route: "/(employee)/more" },
  ],
  ADMIN: [
    { key: "index", label: "Overview", route: "/(admin)" },
    { key: "people", label: "People", route: "/(admin)/people" },
    { key: "approvals", label: "Approvals", route: "/(admin)/approvals" },
    { key: "reports", label: "Reports", route: "/(admin)/reports" },
    { key: "more", label: "More", route: "/(admin)/more" },
  ],
};

export interface OperationalRoleDescriptor {
  key: keyof OperationalCapabilitiesInput;
  title: string;
  description: string;
}

export const OPERATIONAL_ROLE_DESCRIPTORS: readonly OperationalRoleDescriptor[] = [
  {
    key: "librarian",
    title: "Library Desk",
    description: "Barcode book scanning, member lookup, issue, and returns.",
  },
  {
    key: "transport",
    title: "Transport Crew",
    description: "Assigned trips, passenger roster, boarding/drop logs, and trip exceptions.",
  },
  {
    key: "hostel",
    title: "Hostel Warden",
    description: "Resident roster, hostel roll call, leave approvals, and gate return logs.",
  },
  {
    key: "inventory",
    title: "Inventory Store",
    description: "Item stock lookup, barcode asset scanning, stocktakes, and maintenance.",
  },
  {
    key: "reception",
    title: "Reception & Gate Security",
    description: "Visitor check-in, visitor/gate pass verification, and authorized child pickup release.",
  },
];

export function resolveAvailableMobileWorkspaces(
  baseWorkspaces: readonly WorkspaceKind[],
  hasAdminAccess: boolean,
): MobileWorkspaceKind[] {
  const result: MobileWorkspaceKind[] = [...baseWorkspaces];
  if (hasAdminAccess && !result.includes("ADMIN")) {
    result.push("ADMIN");
  }
  return result;
}

export const SHARED_HINDI_DICTIONARY: Readonly<Record<string, string>> = {
  Home: "होम",
  Overview: "अवलोकन",
  Learning: "पढ़ाई",
  Calendar: "कैलेंडर",
  Results: "परिणाम",
  More: "और",
  Academics: "शिक्षा",
  Fees: "शुल्क",
  Messages: "संदेश",
  Classes: "कक्षाएँ",
  Attendance: "उपस्थिति",
  Homework: "गृहकार्य",
  Tasks: "कार्य",
  Leave: "अवकाश",
  People: "सदस्य",
  Approvals: "अनुमोदन",
  Reports: "रिपोर्ट",
  Student: "विद्यार्थी",
  Parent: "अभिभावक",
  Teacher: "शिक्षक",
  Employee: "कर्मचारी",
  "School Admin": "विद्यालय प्रशासन",
  Timetable: "समय-सारणी",
  "My documents": "मेरे दस्तावेज़",
  "My profile": "मेरी प्रोफ़ाइल",
  "My tasks": "मेरे कार्य",
  "My assets": "मेरी संपत्तियाँ",
  Payslips: "वेतन पर्चियाँ",
  "Lesson plans": "पाठ योजनाएँ",
  Marks: "अंक",
  "Switch school": "विद्यालय बदलें",
  "Switch role": "भूमिका बदलें",
  "Switch branch": "शाखा बदलें",
  "Academic session": "शैक्षणिक सत्र",
  Language: "भाषा",
  English: "अंग्रेज़ी",
  Hindi: "हिंदी",
  "Enter school code": "विद्यालय कोड दर्ज करें",
  "Sign in": "साइन इन करें",
  "Sign out": "साइन आउट करें",
  "Biometric lock": "बायोमेट्रिक लॉक",
  "Low bandwidth mode": "कम डेटा मोड",
  "Offline queue": "ऑफ़लाइन कतार",
  "Sync now": "अभी सिंक करें",
  "Scan QR / Barcode": "क्यूआर / बारकोड स्कैन करें",
  Notifications: "सूचनाएँ",
  "Pay online": "ऑनलाइन भुगतान करें",
  Pending: "लंबित",
  Approved: "स्वीकृत",
  Rejected: "अस्वीकृत",
  Present: "उपस्थित",
  Absent: "अनुपस्थित",
  Late: "विलंब",
  "Not marked": "चिह्नित नहीं",
  "Library Desk": "पुस्तकालय डेस्क",
  "Transport Crew": "परिवहन दल",
  "Hostel Warden": "छात्रावास वार्डन",
  "Inventory Store": "भंडार और संपत्ति",
  "Reception & Gate Security": "स्वागत और गेट सुरक्षा",
  Retry: "पुनः प्रयास करें",
  Cancel: "रद्द करें",
  Save: "सहेजें",
  Submit: "जमा करें",
  Loading: "लोड हो रहा है",
  Offline: "ऑफ़लाइन",
  "Maintenance in progress": "रखरखाव जारी है",
  "Update required": "अपडेट आवश्यक है",
};

export function translatePortalText(language: PortalLocale, english: string): string {
  if (language === "hi") {
    return SHARED_HINDI_DICTIONARY[english] ?? english;
  }
  return english;
}

export function formatPortalCurrency(
  amount: number,
  currencyCode = "INR",
  language: PortalLocale = "en",
): string {
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currencyCode || "INR",
      maximumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `${currencyCode} ${Number.isFinite(amount) ? amount.toFixed(2) : "0.00"}`;
  }
}

export function formatPortalDate(
  input: string | Date,
  language: PortalLocale = "en",
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return typeof input === "string" ? input : "-";
  }
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
