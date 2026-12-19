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
    { key: "learning", label: "Classes", route: "/(student)/learning" },
    { key: "homework", label: "Tasks", route: "/(student)/homework" },
    { key: "results", label: "Results", route: "/(student)/results" },
    { key: "profile", label: "Profile", route: "/(student)/profile" },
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
  Updates: "अपडेट",
  "Switch child": "बच्चा बदलें",
  "Select child": "बच्चा चुनें",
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
  "Official School Portal App": "आधिकारिक विद्यालय पोर्टल ऐप",
  "Select your school once to load authorized sign-in options and branding.": "प्राधिकृत साइन-इन विकल्प और ब्रांडिंग लोड करने के लिए अपना विद्यालय एक बार चुनें।",
  "School Code": "विद्यालय कोड",
  "e.g. SUNRISE": "जैसे SUNRISE",
  "School codes identify your institution before sign-in.": "साइन-इन से पहले विद्यालय कोड आपकी संस्था पहचानता है।",
  "Continue with School Code": "विद्यालय कोड से आगे बढ़ें",
  "Verifying school...": "विद्यालय सत्यापित हो रहा है...",
  "Retry verification": "सत्यापन फिर से करें",
  "Verified School": "सत्यापित विद्यालय",
  "Confirm this is your institution before proceeding.": "आगे बढ़ने से पहले पुष्टि करें कि यह आपका विद्यालय है।",
  "Proceed to Sign In": "साइन इन करने के लिए आगे बढ़ें",
  "New Account or Invitation?": "नया अकाउंट या आमंत्रण?",
  "Student, parent, teacher, and staff accounts are provisioned by your school administrator. Use an official invitation token to activate your password.": "विद्यार्थी, अभिभावक, शिक्षक और कर्मचारी अकाउंट आपके विद्यालय प्रशासक द्वारा बनाए जाते हैं। अपना पासवर्ड सक्रिय करने के लिए आधिकारिक आमंत्रण टोकन का उपयोग करें।",
  "Activate School Invitation": "विद्यालय आमंत्रण सक्रिय करें",
  "Enter a valid school code issued by your school.": "अपने विद्यालय से प्राप्त वैध विद्यालय कोड दर्ज करें।",
  "No active school matches this code. Confirm the code with your school office.": "इस कोड से कोई सक्रिय विद्यालय नहीं मिला। विद्यालय कार्यालय से कोड की पुष्टि करें।",
  "Unable to verify school code right now.": "अभी विद्यालय कोड सत्यापित नहीं किया जा सकता।",
  "Unable to reach Arclivo School Cloud. Check your connection and retry.": "Arclivo School Cloud तक पहुँच नहीं हो रही। अपना कनेक्शन जाँचें और फिर प्रयास करें।",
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
  "No internet connection.": "इंटरनेट कनेक्शन नहीं है।",
  "Couldn't connect. Try again.": "कनेक्शन नहीं हो पाया। फिर से प्रयास करें।",
  "Session expired. Sign in again.": "सत्र समाप्त हो गया है। फिर से साइन इन करें।",
  "This session was signed out or revoked. Sign in again.": "यह सत्र लॉग आउट या रद्द किया गया है। फिर से साइन इन करें।",
  "You don't have access.": "आपको इसकी अनुमति नहीं है।",
  "No students found.": "कोई विद्यार्थी नहीं मिला।",
  "No employees found.": "कोई कर्मचारी नहीं मिला।",
  "Something went wrong.": "कुछ गड़बड़ हो गई।",
  "Configuration Required": "कॉन्फ़िगरेशन आवश्यक है",
  "Connection Unavailable": "कनेक्शन उपलब्ध नहीं है",
  "Try again": "पुनः प्रयास करें",
  Students: "विद्यार्थी",
  Employees: "कर्मचारी",
  "Pending Approvals": "लंबित अनुमोदन",
  "Run Report": "रिपोर्ट चलाएँ",
  "Saved Reports": "सहेजी गई रिपोर्ट",
  "No saved reports": "कोई सहेजी गई रिपोर्ट नहीं है",
  "Developer Diagnostics": "डेवलपर डायग्नोस्टिक्स",
  "Change school": "विद्यालय बदलें",
  "Workspaces & Context": "कार्यक्षेत्र और संदर्भ",
  "Sign-in failed. Verify your credentials and try again.": "साइन इन विफल रहा। अपनी जानकारी जांचें और फिर प्रयास करें।",
  "Preferences": "प्राथमिकताएँ",
  Security: "सुरक्षा",
  Settings: "सेटिंग्स",
  "Permission required": "अनुमति आवश्यक है",
  "Academic Context": "शैक्षणिक संदर्भ",
  "All caught up": "सभी कार्य पूरे हैं",
  "Find your school": "अपना विद्यालय खोजें",
  Continue: "आगे बढ़ें",
  "Activate invitation": "आमंत्रण सक्रिय करें",
  Change: "बदलें",
  "Email or login ID": "ईमेल या लॉगिन आईडी",
  Password: "पासवर्ड",
  "Forgot password?": "पासवर्ड भूल गए?",
  "Activate account": "अकाउंट सक्रिय करें",
  "Two-factor verification": "दो-चरणीय सत्यापन",
  "Reset password": "पासवर्ड रीसेट करें",
  Account: "खाता",
  Support: "सहायता",
  Session: "सत्र",
  Appearance: "रूप-रंग",
  System: "सिस्टम",
  Light: "लाइट",
  Dark: "डार्क",
  Day: "दिन",
  Week: "सप्ताह",
  Agenda: "कार्यसूची",
  Profile: "प्रोफ़ाइल",
  Requests: "अनुरोध",
  Clear: "साफ़ करें",
  "No matching": "कोई मिलान नहीं",
  "No pending approvals": "कोई लंबित अनुमोदन नहीं",
  "No classes today": "आज कोई कक्षा नहीं",
  "No new notifications": "कोई नई सूचना नहीं",
  "Fee Balance": "शेष शुल्क",
  "Pending Homework": "लंबित गृहकार्य",
  "Today's Classes": "आज की कक्षाएँ",
  "Upcoming Examinations": "आगामी परीक्षाएँ",
  Announcements: "सूचनाएँ",
  "All Students": "सभी विद्यार्थी",
  "All Staff": "सभी कर्मचारी",
  Operations: "संचालन",
  Finance: "वित्त",
  Documents: "दस्तावेज़",
  "Quick Actions": "त्वरित कार्य",
  "Mark Attendance": "उपस्थिति दर्ज करें",
  "Assign Homework": "गृहकार्य दें",
  "Approve Leave & Corrections": "अवकाश व सुधार अनुमोदन",
  "School code": "विद्यालय कोड",
  Assets: "संपत्तियाँ",
  "New Request": "नया अनुरोध",
  "Next class": "अगली कक्षा",
  "Total Students": "कुल विद्यार्थी",
  "Staff & Faculty": "शिक्षक व कर्मचारी",
  "Today's Attendance": "आज की उपस्थिति",
  "Active enrollments": "सक्रिय नामांकन",
  "Active employees": "सक्रिय कर्मचारी",
  "Campus Operations": "परिसर संचालन",
  "Web ERP Console": "वेब ईआरपी कंसोल",
  Alerts: "चेतावनियाँ",
  Default: "डिफ़ॉल्ट",
  "Clear Downloaded Cache": "डाउनलोड कैश साफ़ करें",
  All: "सभी",
  Staff: "कर्मचारी",
  Admissions: "प्रवेश",
  "Admission Intake": "प्रवेश आवेदन",
  Guardians: "अभिभावक",
  "Fee Collection": "शुल्क संग्रह",
  "Collect Fee": "शुल्क जमा करें",
  "Outstanding Fees": "बकाया शुल्क",
  Expenses: "व्यय",
  Examinations: "परीक्षाएँ",
  "Report Cards": "रिपोर्ट कार्ड",
  "No report cards released": "कोई रिपोर्ट कार्ड जारी नहीं हुआ",
  "Previous month": "पिछला महीना",
  "Next month": "अगला महीना",
  "Visitor check-in": "आगंतुक प्रवेश",
  "Visitor name": "आगंतुक का नाम",
  "Visitor count (1–20)": "आगंतुकों की संख्या (1–20)",
  Purpose: "आने का कारण",
  Visitors: "आगंतुक",
  "Check in": "प्रवेश दर्ज करें",
  "Check out": "प्रस्थान दर्ज करें",
  "Checked in": "प्रवेश दर्ज",
  "Visitor checked out": "आगंतुक का प्रस्थान दर्ज",
  "Check out visitor": "आगंतुक का प्रस्थान दर्ज करें",
  "No visitors recorded": "किसी आगंतुक का रिकॉर्ड नहीं है",
  "Workforce reports": "कर्मचारी रिपोर्ट",
  "By department": "विभाग के अनुसार",
  "By branch": "शाखा के अनुसार",
  "By employment type": "रोज़गार के प्रकार के अनुसार",
  "By status": "स्थिति के अनुसार",
  "No workforce records found": "कोई कर्मचारी रिकॉर्ड नहीं मिला",
  Notices: "सूचनाएँ",
  "Notices & Calendar": "सूचनाएँ और कैलेंडर",
  "Academic Calendar": "शैक्षणिक कैलेंडर",
  Substitutes: "स्थानापन्न शिक्षक",
  "Teacher Workload": "शिक्षक कार्यभार",
  "Lesson Plans": "पाठ योजनाएँ",
  "Classes & Sections": "कक्षाएँ और अनुभाग",
  Subjects: "विषय",
  "ID Cards & Certificates": "पहचान पत्र और प्रमाणपत्र",
  Principal: "प्रधानाचार्य",
  Search: "खोजें",
  "Universal Search": "स्कूल खोज",
  "Add Student": "छात्र जोड़ें",
  "Student Profile": "छात्र प्रोफ़ाइल",
  "Staff Profile": "कर्मचारी प्रोफ़ाइल",
  Approve: "स्वीकृत करें",
  Reject: "अस्वीकृत करें",
  "Save Draft": "ड्राफ्ट सहेजें",
  Previous: "पिछला",
  Next: "अगला",
  "Apply Filters": "फ़िल्टर लागू करें",
  Reset: "रीसेट करें",
  "School overview": "स्कूल अवलोकन",
  "Scheduled classes": "निर्धारित कक्षाएँ",
  "Absent teachers": "अनुपस्थित शिक्षक",
  "Pending approvals": "लंबित स्वीकृतियाँ",
  "Upcoming exams": "आगामी परीक्षाएँ",
  "Recent activity": "हाल की गतिविधि",
  Communication: "संचार",
  "School management": "स्कूल प्रबंधन",
  "No results found": "कोई परिणाम नहीं मिला",
  "Help & Support": "सहायता एवं समर्थन",
  // Phase 4 Student Application Localization
  Syllabus: "पाठ्यक्रम",
  Lessons: "पाठ",
  Materials: "अध्ययन सामग्री",
  "Study Materials": "अध्ययन सामग्री",
  "Today's Schedule": "आज की समय-सारणी",
  "Weekly Timetable": "साप्ताहिक समय-सारणी",
  "Important Tasks": "महत्वपूर्ण कार्य",
  "Recent Updates": "हाल के अपडेट",
  "No pending homework": "कोई लंबित गृहकार्य नहीं",
  "No classes scheduled": "कोई कक्षा निर्धारित नहीं है",
  "School closed today": "आज विद्यालय बंद है",
  "Weekend break": "सप्ताहांत अवकाश",
  "Examination period": "परीक्षा अवधि",
  "Classes finished for today": "आज की कक्षाएँ समाप्त हो गई हैं",
  "Before school hours": "विद्यालय समय से पहले",
  "Classes in progress": "कक्षाएँ चल रही हैं",
  "Due today": "आज देय",
  Upcoming: "आगामी",
  Overdue: "अतिदेय",
  Submitted: "जमा किया गया",
  Reviewed: "समीक्षित",
  "Returned for correction": "सुधार हेतु लौटाया गया",
  Draft: "ड्राफ्ट",
  Graded: "मूल्यांकित",
  "Not started": "शुरू नहीं हुआ",
  "Personal Planner": "व्यक्तिगत योजना",
  "Personal Reminders": "व्यक्तिगत अनुस्मारक",
  "School Assignments": "विद्यालय कार्य",
  "Submit Assignment": "कार्य जमा करें",
  Resubmit: "पुनः जमा करें",
  "Add attachment": "फ़ाइल जोड़ें",
  "Remove attachment": "फ़ाइल हटाएँ",
  "Teacher Feedback": "शिक्षक प्रतिक्रिया",
  "Assignment Details": "गृहकार्य विवरण",
  "Due date": "अंतिम तिथि",
  "Assigned date": "दिया गया दिनांक",
  "Maximum marks": "अधिकतम अंक",
  "Written response": "लिखित उत्तर",
  "Submission locked": "जमा करना लॉक है",
  "Saved locally (not yet submitted)": "स्थानीय ड्राफ्ट (अभी जमा नहीं हुआ)",
  "Present days": "उपस्थित दिन",
  "Absent days": "अनुपस्थित दिन",
  "Approved leave": "स्वीकृत अवकाश",
  Holiday: "अवकाश",
  Weekend: "सप्ताहांत",
  "Attendance Calendar": "उपस्थिति कैलेंडर",
  "Attendance Correction": "उपस्थिति सुधार",
  "Request Correction": "सुधार का अनुरोध करें",
  "Leave Requests": "अवकाश अनुरोध",
  "Guardian approval required": "अभिभावक अनुमोदन आवश्यक",
  "Active Examinations": "चल रही परीक्षाएँ",
  "Completed Examinations": "पूर्ण परीक्षाएँ",
  "Examination Timetable": "परीक्षा समय-सारणी",
  "Examination Preparation": "परीक्षा तैयारी",
  "Admit Card": "प्रवेश पत्र",
  "Online Quizzes": "ऑनलाइन क्विज़",
  "Start Quiz": "क्विज़ शुरू करें",
  "Submit Quiz": "क्विज़ जमा करें",
  "Academic Progress": "शैक्षणिक प्रगति",
  "Subject Performance": "विषयवार प्रदर्शन",
  "Published Marks": "प्रकाशित अंक",
  "Digital ID Card": "डिजिटल पहचान पत्र",
  "Full Screen": "पूर्ण स्क्रीन",
  Certificates: "प्रमाणपत्र",
  "Document Center": "दस्तावेज़ केंद्र",
  Library: "पुस्तकालय",
  Transport: "परिवहन",
  Hostel: "छात्रावास",
  "Fee Information": "शुल्क विवरण",
  "Borrowed Books": "उधार ली गई पुस्तकें",
  "Reserve Book": "पुस्तक आरक्षित करें",
  "Renew Loan": "अवधि बढ़ाएँ",
  Teachers: "शिक्षक",
  "Teacher Directory": "शिक्षक निर्देशिका",
  Events: "कार्यक्रम",
  "School Events": "विद्यालय कार्यक्रम",
  "School Services": "विद्यालय सेवाएँ",
  "Academic Session": "शैक्षणिक सत्र",
  "Archived Session (Read-only)": "संग्रहीत सत्र (केवल देखने योग्य)",
  "Admission No.": "प्रवेश संख्या",
  "Roll No.": "अनुक्रमांक",
  "Request Profile Correction": "प्रोफ़ाइल सुधार का अनुरोध करें",
  "Completed lessons": "पूर्ण पाठ",
  "Teacher progress": "शिक्षक द्वारा प्रगति",
  "Mark as completed": "पूर्ण चिह्नित करें",
  "Previous lesson": "पिछला पाठ",
  "Next lesson": "अगला पाठ",
  Chapters: "अध्याय",
  Progress: "प्रगति",
  "Profile & Services": "प्रोफ़ाइल एवं सेवाएँ",
  "Request Attendance Correction": "उपस्थिति सुधार अनुरोध",
  "Campus Services": "परिसर सेवाएँ",
  "Assigned Teachers": "नियुक्त शिक्षक",
  Academic: "शैक्षणिक",
  Exams: "परीक्षाएँ",
  Borrowed: "उधार ली गई",
  Catalog: "सूची",
  Reservations: "आरक्षण",
  "School Calendar": "विद्यालय कैलेंडर",
  "Account & Appearance": "खाता और रूप-रंग",
  "Request correction": "सुधार अनुरोध",
  "Archived records": "संग्रहीत अभिलेख",
  "Not Marked": "चिह्नित नहीं",
  "Overall attendance": "कुल उपस्थिति",
  "Monthly attendance": "मासिक उपस्थिति",
  "Examination list": "परीक्षा सूची",
  "Examination timetable": "परीक्षा समय-सारणी",
  "Open admit card": "प्रवेश पत्र खोलें",
  "View published results": "प्रकाशित परिणाम देखें",
  Preparation: "तैयारी",
  "Show front": "सामने का भाग देखें",
  "Show verification side": "सत्यापन भाग देखें",
  "Full-screen view": "पूर्ण स्क्रीन दृश्य",
  "Official PDF": "आधिकारिक पीडीएफ",
  "Request Certificate": "प्रमाणपत्र अनुरोध",
  "Issued certificates": "जारी प्रमाणपत्र",
  "Certificate requests": "प्रमाणपत्र अनुरोध",
  "Academic Records": "शैक्षणिक अभिलेख",
  "Fee Receipts": "शुल्क रसीदें",
  "Learning Documents": "अध्ययन दस्तावेज़",
  "Fee installments": "शुल्क किस्तें",
  "Issued receipts": "जारी रसीदें",
  "Acknowledge Notice": "सूचना की पुष्टि करें",
  "Class discussions": "कक्षा चर्चा",
  "Academic Support Request": "शैक्षणिक सहायता अनुरोध",
  "Sign Out": "साइन आउट करें",
  "Reason": "कारण",
  "Submit Request": "अनुरोध जमा करें",
  "Request Renewal": "नवीनीकरण अनुरोध",
  Available: "उपलब्ध",
  "Checked out": "जारी की गई",
  Eligible: "पात्र",
  "Eligibility pending": "पात्रता लंबित",
  Seat: "सीट",
  Route: "मार्ग",
  Vehicle: "वाहन",
  Pickup: "पिकअप",
  "Drop-off": "ड्रॉप-ऑफ़",
  "Recent trips": "हाल की यात्राएँ",
  "Room & Bed": "कमरा और बिस्तर",
  Practice: "अभ्यास",
  Live: "लाइव",
  "Up next": "अगली कक्षा",
  "Current period": "वर्तमान पीरियड",
  "Syllabus, chapters, lessons & study materials": "पाठ्यक्रम, अध्याय, पाठ और अध्ययन सामग्री",
  "Timed assessments & practice": "समयबद्ध परीक्षाएँ और अभ्यास",
  "ID card, report cards & certificates": "पहचान पत्र, रिपोर्ट कार्ड और प्रमाणपत्र",
  "All authorized PDFs & records": "सभी अधिकृत पीडीएफ और अभिलेख",
  "Issued certificates & document requests": "जारी प्रमाणपत्र और दस्तावेज़ अनुरोध",
  "View all report cards, admit cards & certificates": "सभी रिपोर्ट कार्ड, प्रवेश पत्र और प्रमाणपत्र देखें",
  "Class & Section": "कक्षा और अनुभाग",
  Email: "ईमेल",
  "Linked guardians": "संबद्ध अभिभावक",
  Archived: "संग्रहीत",
  "Library, Transport & Events": "पुस्तकालय, परिवहन और कार्यक्रम",
  "Notices & Announcements": "सूचनाएँ और घोषणाएँ",
  "Student Request Center": "विद्यार्थी अनुरोध केंद्र",
  Grade: "ग्रेड",
  PASS: "उत्तीर्ण",
  PASSED: "उत्तीर्ण",
  PRESENT: "उपस्थित",
  ABSENT: "अनुपस्थित",
  LATE: "देरी से",
  PENDING: "लंबित",
  "EXCUSED LEAVE": "स्वीकृत अवकाश",
  "Excused leave": "स्वीकृत अवकाश",
  "Class teacher": "कक्षा शिक्षक",
  Valid: "वैधता",
  "Official Verification": "आधिकारिक सत्यापन",
  Files: "फ़ाइलें",
  "LMS Classrooms & Courses": "एलएमएस कक्षाएँ और पाठ्यक्रम",
  Sun: "रवि",
  Mon: "सोम",
  Tue: "मंगल",
  Wed: "बुध",
  Thu: "गुरु",
  Fri: "शुक्र",
  Sat: "शनि",
  Personal: "व्यक्तिगत",
  ACTIVE: "सक्रिय",
  "Draft saved": "ड्राफ़्ट सहेजा गया",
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
