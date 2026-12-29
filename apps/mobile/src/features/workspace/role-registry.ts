import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";

export type PhaseTargetRoleKey =
  | "SCHOOL_OWNER"
  | "SCHOOL_ADMIN"
  | "BRANCH_ADMIN"
  | "PRINCIPAL"
  | "VICE_PRINCIPAL"
  | "ACADEMIC_COORDINATOR"
  | "RECEPTIONIST"
  | "TRANSPORT_MANAGER"
  | "TRANSPORT_DRIVER"
  | "HOSTEL_WARDEN"
  | "EXAMINATION_CONTROLLER"
  | "INVENTORY_MANAGER";

export interface RoleTabDescriptor {
  id: string;
  label: string;
  labelHi: string;
  route: string;
}

export interface RoleQuickActionDescriptor {
  id: string;
  label: string;
  labelHi: string;
  subtitle: string;
  subtitleHi: string;
  route: string;
  requiredAnyPermissions?: readonly string[];
  requiredModule?: string;
}

export interface TargetRoleWorkspaceSpec {
  roleKey: PhaseTargetRoleKey;
  aliases: readonly string[];
  displayName: string;
  displayNameHi: string;
  targetPhase: number;
  workspaceFamily: MobileWorkspaceRole;
  landingRoute: string;
  requiredModule?: string;
  requiredAnyPermissions: readonly string[];
  operationalFlag?: keyof MobileBootstrapPayload["workspaces"]["operationalRoles"];
  bottomTabs: readonly RoleTabDescriptor[];
  quickActions: readonly RoleQuickActionDescriptor[];
  supportsEmployeeSelfService: boolean;
}

export const ROLE_WORKSPACE_ALIASES: Record<string, PhaseTargetRoleKey> = {
  SCHOOL_OWNER: "SCHOOL_OWNER",
  "SCHOOL OWNER": "SCHOOL_OWNER",
  OWNER: "SCHOOL_OWNER",
  SCHOOL_ADMIN: "SCHOOL_ADMIN",
  "SCHOOL ADMIN": "SCHOOL_ADMIN",
  BRANCH_ADMIN: "BRANCH_ADMIN",
  "BRANCH ADMIN": "BRANCH_ADMIN",
  PRINCIPAL: "PRINCIPAL",
  VICE_PRINCIPAL: "VICE_PRINCIPAL",
  "VICE PRINCIPAL": "VICE_PRINCIPAL",
  ACADEMIC_COORDINATOR: "ACADEMIC_COORDINATOR",
  "ACADEMIC COORDINATOR": "ACADEMIC_COORDINATOR",
  RECEPTIONIST: "RECEPTIONIST",
  FRONT_OFFICE_STAFF: "RECEPTIONIST",
  "FRONT OFFICE STAFF": "RECEPTIONIST",
  "FRONT DESK": "RECEPTIONIST",
  TRANSPORT_MANAGER: "TRANSPORT_MANAGER",
  "TRANSPORT MANAGER": "TRANSPORT_MANAGER",
  TRANSPORT_DRIVER: "TRANSPORT_DRIVER",
  "TRANSPORT DRIVER": "TRANSPORT_DRIVER",
  DRIVER: "TRANSPORT_DRIVER",
  HOSTEL_WARDEN: "HOSTEL_WARDEN",
  "HOSTEL WARDEN": "HOSTEL_WARDEN",
  EXAMINATION_CONTROLLER: "EXAMINATION_CONTROLLER",
  "EXAMINATION CONTROLLER": "EXAMINATION_CONTROLLER",
  EXAM_CONTROLLER: "EXAMINATION_CONTROLLER",
  "EXAM CONTROLLER": "EXAMINATION_CONTROLLER",
  INVENTORY_MANAGER: "INVENTORY_MANAGER",
  "INVENTORY MANAGER": "INVENTORY_MANAGER",
  INVENTORY_CLERK: "INVENTORY_MANAGER",
  "INVENTORY CLERK": "INVENTORY_MANAGER",
};

export const TARGET_12_ROLE_REGISTRY: Record<PhaseTargetRoleKey, TargetRoleWorkspaceSpec> = {
  SCHOOL_OWNER: {
    roleKey: "SCHOOL_OWNER",
    aliases: ["OWNER", "School Owner"],
    displayName: "School Owner",
    displayNameHi: "विद्यालय स्वामी",
    targetPhase: 2,
    workspaceFamily: "ADMIN",
    landingRoute: "/(owner)",
    requiredAnyPermissions: ["school.dashboard.view", "school.finance.dashboard.view", "school.reports.view"],
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(owner)" },
      { id: "branches", label: "Branches", labelHi: "शाखाएँ", route: "/(owner)/branches" },
      { id: "finance", label: "Finance", labelHi: "वित्त", route: "/(owner)/finance" },
      { id: "reports", label: "Reports", labelHi: "रिपोर्ट", route: "/(owner)/reports" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(owner)/more" },
    ],
    quickActions: [
      {
        id: "finance",
        label: "Finance Overview",
        labelHi: "वित्तीय सारांश",
        subtitle: "Fee collections, dues & expenses",
        subtitleHi: "शुल्क संग्रह, बकाया और व्यय",
        route: "/(leadership)/finance",
        requiredAnyPermissions: ["school.finance.dashboard.view", "school.fees.collect"],
      },
      {
        id: "approvals",
        label: "Pending Approvals",
        labelHi: "लंबित स्वीकृतियाँ",
        subtitle: "Leave, corrections & school requests",
        subtitleHi: "अवकाश, सुधार और विद्यालय अनुरोध",
        route: "/(admin)/approvals",
        requiredAnyPermissions: ["leave.approve", "leave.view", "attendance.approve"],
      },
      {
        id: "reports",
        label: "Executive Reports",
        labelHi: "प्रबंधन रिपोर्ट",
        subtitle: "Saved analytics & school summaries",
        subtitleHi: "सहेजे गए विश्लेषण और सारांश",
        route: "/(admin)/reports",
        requiredAnyPermissions: ["school.reports.view"],
        requiredModule: "advanced-reports",
      },
      {
        id: "hr",
        label: "HR & Workforce",
        labelHi: "मानव संसाधन",
        subtitle: "Headcount, onboarding & payroll",
        subtitleHi: "कर्मचारी संख्या, ऑनबोर्डिंग व वेतन",
        route: "/(leadership)/hr",
        requiredAnyPermissions: ["hr.reports.view"],
      },
      {
        id: "website",
        label: "School Website",
        labelHi: "विद्यालय वेबसाइट",
        subtitle: "Pages, media & publish status",
        subtitleHi: "पृष्ठ, मीडिया और प्रकाशन स्थिति",
        route: "/(leadership)/website",
        requiredAnyPermissions: ["school.website.view"],
      },
    ],
    supportsEmployeeSelfService: true,
  },
  SCHOOL_ADMIN: {
    roleKey: "SCHOOL_ADMIN",
    aliases: ["School Admin"],
    displayName: "School Admin",
    displayNameHi: "विद्यालय प्रशासक",
    targetPhase: 3,
    workspaceFamily: "ADMIN",
    landingRoute: "/(admin)",
    requiredAnyPermissions: ["school.dashboard.view", "students.view"],
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(admin)" },
      { id: "people", label: "People", labelHi: "लोग", route: "/(admin)/people" },
      { id: "manage", label: "Approvals", labelHi: "स्वीकृतियाँ", route: "/(admin)/approvals" },
      { id: "reports", label: "Reports", labelHi: "रिपोर्ट", route: "/(admin)/reports" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(admin)/more" },
    ],
    quickActions: [],
    supportsEmployeeSelfService: true,
  },
  BRANCH_ADMIN: {
    roleKey: "BRANCH_ADMIN",
    aliases: ["Branch Admin"],
    displayName: "Branch Admin",
    displayNameHi: "शाखा प्रशासक",
    targetPhase: 5,
    workspaceFamily: "ADMIN",
    landingRoute: "/(branch)",
    requiredAnyPermissions: ["school.dashboard.view", "students.view"],
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(branch)" },
      { id: "people", label: "People", labelHi: "लोग", route: "/(branch)/people" },
      { id: "ops", label: "Operations", labelHi: "संचालन", route: "/(branch)/operations" },
      { id: "reports", label: "Reports", labelHi: "रिपोर्ट", route: "/(branch)/reports" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(branch)/more" },
    ],
    quickActions: [
      {
        id: "people",
        label: "Branch Directory",
        labelHi: "शाखा निर्देशिका",
        subtitle: "Students & employees in current branch",
        subtitleHi: "वर्तमान शाखा के छात्र व कर्मचारी",
        route: "/(admin)/people",
        requiredAnyPermissions: ["students.view", "hr.employees.view", "employees.view"],
      },
      {
        id: "attendance",
        label: "Attendance",
        labelHi: "उपस्थिति",
        subtitle: "Daily student & staff register",
        subtitleHi: "दैनिक छात्र व स्टाफ रजिस्टर",
        route: "/(leadership)/attendance",
        requiredAnyPermissions: ["attendance.view"],
      },
      {
        id: "admissions",
        label: "Admissions",
        labelHi: "प्रवेश",
        subtitle: "Branch applications & enquiries",
        subtitleHi: "शाखा आवेदन और पूछताछ",
        route: "/(leadership)/admissions",
        requiredAnyPermissions: ["admissions.view", "school.admission_enquiries.view"],
      },
      {
        id: "approvals",
        label: "Branch Approvals",
        labelHi: "शाखा स्वीकृतियाँ",
        subtitle: "Leave & operational requests",
        subtitleHi: "अवकाश और संचालन अनुरोध",
        route: "/(admin)/approvals",
        requiredAnyPermissions: ["leave.approve", "leave.view"],
      },
    ],
    supportsEmployeeSelfService: true,
  },
  PRINCIPAL: {
    roleKey: "PRINCIPAL",
    aliases: ["Principal"],
    displayName: "Principal",
    displayNameHi: "प्रधानाचार्य",
    targetPhase: 6,
    workspaceFamily: "ADMIN",
    landingRoute: "/(principal)",
    requiredAnyPermissions: ["school.dashboard.view", "classes.view"],
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(principal)" },
      { id: "academics", label: "Academics", labelHi: "शिक्षण", route: "/(principal)/academics" },
      { id: "people", label: "People", labelHi: "लोग", route: "/(principal)/people" },
      { id: "approvals", label: "Approvals", labelHi: "स्वीकृतियाँ", route: "/(principal)/approvals" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(principal)/more" },
    ],
    quickActions: [],
    supportsEmployeeSelfService: true,
  },
  VICE_PRINCIPAL: {
    roleKey: "VICE_PRINCIPAL",
    aliases: ["Vice Principal"],
    displayName: "Vice Principal",
    displayNameHi: "उप-प्रधानाचार्य",
    targetPhase: 7,
    workspaceFamily: "ADMIN",
    landingRoute: "/(vice-principal)",
    requiredAnyPermissions: ["school.dashboard.view", "classes.view", "attendance.view"],
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(vice-principal)" },
      { id: "operations", label: "Operations", labelHi: "संचालन", route: "/(vice-principal)/operations" },
      { id: "academics", label: "Academics", labelHi: "शिक्षण", route: "/(vice-principal)/academics" },
      { id: "approvals", label: "Approvals", labelHi: "स्वीकृतियाँ", route: "/(vice-principal)/approvals" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(vice-principal)/more" },
    ],
    quickActions: [
      {
        id: "substitutes",
        label: "Substitutions",
        labelHi: "स्थानापन्न शिक्षक",
        subtitle: "Manage daily teacher coverage",
        subtitleHi: "दैनिक शिक्षक व्यवस्था देखें",
        route: "/(leadership)/academics/substitutes",
        requiredAnyPermissions: ["timetable.manage_substitutions", "timetable.view"],
      },
      {
        id: "attendance",
        label: "Attendance Monitor",
        labelHi: "उपस्थिति निगरानी",
        subtitle: "Student & staff exceptions",
        subtitleHi: "छात्र व स्टाफ उपस्थिति स्थिति",
        route: "/(leadership)/attendance",
        requiredAnyPermissions: ["attendance.view"],
      },
      {
        id: "timetable",
        label: "Timetable",
        labelHi: "समय-सारिणी",
        subtitle: "Class & teacher schedules",
        subtitleHi: "कक्षा और शिक्षक समय-सारिणी",
        route: "/(leadership)/academics/timetable",
        requiredAnyPermissions: ["timetable.view"],
      },
      {
        id: "approvals",
        label: "Pending Approvals",
        labelHi: "लंबित स्वीकृतियाँ",
        subtitle: "Review authorized requests",
        subtitleHi: "स्वीकृत अनुरोधों की समीक्षा करें",
        route: "/(principal)/approvals",
        requiredAnyPermissions: ["leave.approve", "attendance.approve", "leave.view"],
      },
    ],
    supportsEmployeeSelfService: true,
  },
  ACADEMIC_COORDINATOR: {
    roleKey: "ACADEMIC_COORDINATOR",
    aliases: ["Academic Coordinator"],
    displayName: "Academic Coordinator",
    displayNameHi: "शैक्षणिक समन्वयक",
    targetPhase: 8,
    workspaceFamily: "ADMIN",
    landingRoute: "/(academic-coordinator)",
    requiredAnyPermissions: ["classes.view", "subjects.view", "timetable.view", "academics.view", "school.lms.view"],
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(academic-coordinator)" },
      { id: "academics", label: "Academics", labelHi: "शिक्षण", route: "/(academic-coordinator)/academics" },
      { id: "schedule", label: "Schedule", labelHi: "समय-सारणी", route: "/(academic-coordinator)/schedule" },
      { id: "progress", label: "Progress", labelHi: "प्रगति", route: "/(academic-coordinator)/progress" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(academic-coordinator)/more" },
    ],
    quickActions: [
      {
        id: "lesson-plans",
        label: "Lesson Plan Review",
        labelHi: "पाठ योजना समीक्षा",
        subtitle: "Approve objectives or request revisions",
        subtitleHi: "पाठ योजना स्वीकृत या संशोधित करें",
        route: "/(academic-coordinator)/lesson-plans",
        requiredAnyPermissions: ["school.lms.view", "school.lms.lesson_plans.approve", "homework.view"],
      },
      {
        id: "syllabus",
        label: "Syllabus Progress",
        labelHi: "पाठ्यक्रम प्रगति",
        subtitle: "Chapters, topics & learning outcomes",
        subtitleHi: "अध्याय व शिक्षण परिणाम ट्रैक करें",
        route: "/(academic-coordinator)/syllabus",
        requiredAnyPermissions: ["school.lms.view", "curriculum.view", "classes.view"],
      },
      {
        id: "timetables",
        label: "Timetable Master",
        labelHi: "मास्टर समय-सारणी",
        subtitle: "Generate, verify conflicts & publish",
        subtitleHi: "समय-सारणी जाँच व प्रकाशन",
        route: "/(academic-coordinator)/timetables",
        requiredAnyPermissions: ["timetable.view", "timetable.generate", "timetable.publish"],
      },
      {
        id: "workload",
        label: "Teacher Workload",
        labelHi: "शिक्षक कार्यभार",
        subtitle: "Balanced period allocation",
        subtitleHi: "संतुलित पीरियड आवंटन",
        route: "/(leadership)/academics/workload",
        requiredAnyPermissions: ["academics.assign_teachers", "timetable.view", "academics.view"],
      },
    ],
    supportsEmployeeSelfService: true,
  },
  RECEPTIONIST: {
    roleKey: "RECEPTIONIST",
    aliases: ["FRONT_OFFICE_STAFF", "Front Office Staff", "Front Desk", "Receptionist"],
    displayName: "Receptionist",
    displayNameHi: "रिसेप्शन / फ्रंट डेस्क",
    targetPhase: 9,
    workspaceFamily: "ADMIN",
    landingRoute: "/(receptionist)",
    requiredAnyPermissions: ["visitors.view", "visitors.create", "school.admission_enquiries.view"],
    operationalFlag: "reception",
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(receptionist)" },
      { id: "visitors", label: "Visitors", labelHi: "आगंतुक", route: "/(receptionist)/visitors" },
      { id: "enquiries", label: "Enquiries", labelHi: "पूछताछ", route: "/(receptionist)/enquiries" },
      { id: "appointments", label: "Appointments", labelHi: "मुलाकातें", route: "/(receptionist)/appointments" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(receptionist)/more" },
    ],
    quickActions: [
      {
        id: "register-visitor",
        label: "Register Visitor",
        labelHi: "आगंतुक दर्ज करें",
        subtitle: "Check in visitor & issue QR pass",
        subtitleHi: "आगंतुक चेक-इन और पास जारी करें",
        route: "/(receptionist)/visitors",
        requiredAnyPermissions: ["visitors.create", "visitors.view"],
      },
      {
        id: "enquiries",
        label: "Admission Enquiries",
        labelHi: "प्रवेश पूछताछ",
        subtitle: "Log walk-in leads & follow-ups",
        subtitleHi: "प्रवेश पूछताछ एवं फ़ॉलो-अप",
        route: "/(receptionist)/enquiries",
        requiredAnyPermissions: ["school.admission_enquiries.view", "school.contact_enquiries.view"],
      },
      {
        id: "pickup-releases",
        label: "Student Early Departure",
        labelHi: "छात्र शीघ्र प्रस्थान",
        subtitle: "Verify authorized guardian handover",
        subtitleHi: "अभिभावक अनुमति व पहचान सत्यापन",
        route: "/(receptionist)/pickup-releases",
        requiredAnyPermissions: ["visitors.view"],
      },
    ],
    supportsEmployeeSelfService: true,
  },
  TRANSPORT_MANAGER: {
    roleKey: "TRANSPORT_MANAGER",
    aliases: ["Transport Manager"],
    displayName: "Transport Manager",
    displayNameHi: "परिवहन प्रबंधक",
    targetPhase: 10,
    workspaceFamily: "EMPLOYEE",
    landingRoute: "/(transport)",
    requiredModule: "transport",
    requiredAnyPermissions: [
      "transport.view",
      "transport.manage_vehicles",
      "transport.manage_routes",
      "transport.manage_trips",
      "transport.assign_students",
    ],
    operationalFlag: "transport",
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(transport)" },
      { id: "live-map", label: "Live Map", labelHi: "लाइव मैप", route: "/(transport)/live-map" },
      { id: "trips", label: "Trips", labelHi: "यात्राएँ", route: "/(transport)/trips" },
      { id: "fleet", label: "Fleet", labelHi: "बेड़ा", route: "/(transport)/fleet" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(transport)/more" },
    ],
    quickActions: [
      {
        id: "vehicles",
        label: "Vehicles & Docs",
        labelHi: "वाहन व दस्तावेज़",
        subtitle: "Manage fleet status, odometer & compliance",
        subtitleHi: "वाहन स्थिति व दस्तावेज़ प्रबंधन",
        route: "/(transport)/vehicles",
        requiredAnyPermissions: ["transport.view", "transport.manage_vehicles"],
      },
      {
        id: "trips",
        label: "Trips & Attendance",
        labelHi: "यात्राएँ व उपस्थिति",
        subtitle: "Start trips, delay alerts & passenger boarding",
        subtitleHi: "दैनिक यात्रा व यात्री उपस्थिति",
        route: "/(transport)/trips",
        requiredAnyPermissions: ["transport.manage_trips", "transport.record_attendance"],
      },
      {
        id: "allocations",
        label: "Student Allocation",
        labelHi: "छात्र आवंटन",
        subtitle: "Assign routes, stops & verify capacity",
        subtitleHi: "रूट, स्टॉप व सीट क्षमता प्रबंधन",
        route: "/(transport)/allocations",
        requiredAnyPermissions: ["transport.assign_students"],
      },
    ],
    supportsEmployeeSelfService: true,
  },
  TRANSPORT_DRIVER: {
    roleKey: "TRANSPORT_DRIVER",
    aliases: ["DRIVER", "Driver", "Transport Driver"],
    displayName: "Driver",
    displayNameHi: "चालक",
    targetPhase: 11,
    workspaceFamily: "EMPLOYEE",
    landingRoute: "/(roles)/driver",
    requiredModule: "transport",
    requiredAnyPermissions: ["transport.view", "transport.manage_trips"],
    operationalFlag: "transport",
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(roles)/driver" },
      { id: "route", label: "Route", labelHi: "मार्ग", route: "/(roles)/driver-route" },
      { id: "trip", label: "Trip", labelHi: "यात्रा", route: "/(roles)/driver-trip" },
      { id: "students", label: "Students", labelHi: "विद्यार्थी", route: "/(roles)/driver-students" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(roles)/driver-more" },
    ],
    quickActions: [],
    supportsEmployeeSelfService: true,
  },
  HOSTEL_WARDEN: {
    roleKey: "HOSTEL_WARDEN",
    aliases: ["Hostel Warden"],
    displayName: "Hostel Warden",
    displayNameHi: "छात्रावास वार्डन",
    targetPhase: 12,
    workspaceFamily: "EMPLOYEE",
    landingRoute: "/(roles)/hostel",
    requiredModule: "hostel",
    requiredAnyPermissions: ["hostel.view", "hostel.mark_attendance", "hostel.assign_beds"],
    operationalFlag: "hostel",
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(roles)/hostel" },
      { id: "hostel", label: "Hostel", labelHi: "छात्रावास", route: "/(roles)/hostel-rooms" },
      { id: "attendance", label: "Attendance", labelHi: "उपस्थिति", route: "/(roles)/hostel-attendance" },
      { id: "requests", label: "Requests", labelHi: "अनुरोध", route: "/(roles)/hostel-requests" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(roles)/hostel-more" },
    ],
    quickActions: [],
    supportsEmployeeSelfService: true,
  },
  EXAMINATION_CONTROLLER: {
    roleKey: "EXAMINATION_CONTROLLER",
    aliases: ["EXAM_CONTROLLER", "Exam Controller", "Examination Controller"],
    displayName: "Examination Controller",
    displayNameHi: "परीक्षा नियंत्रक",
    targetPhase: 13,
    workspaceFamily: "ADMIN",
    landingRoute: "/(roles)/exams",
    requiredModule: "examinations",
    requiredAnyPermissions: ["examinations.view", "examinations.approve_results", "examinations.publish_results"],
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(roles)/exams" },
      { id: "exams", label: "Exams", labelHi: "परीक्षाएँ", route: "/(roles)/exams-list" },
      { id: "marks", label: "Marks", labelHi: "अंक", route: "/(roles)/exams-marks" },
      { id: "results", label: "Results", labelHi: "परिणाम", route: "/(roles)/exams-results" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(roles)/exams-more" },
    ],
    quickActions: [
      {
        id: "exams-list",
        label: "Exams & Timetable",
        labelHi: "परीक्षा व समय सारणी",
        subtitle: "Setup, calendar & room scheduling",
        subtitleHi: "निर्माण, कैलेंडर व कक्ष सारणी",
        route: "/(roles)/exams-list",
        requiredAnyPermissions: ["examinations.view"],
        requiredModule: "examinations",
      },
      {
        id: "marks-entry",
        label: "Marks & Verification",
        labelHi: "अंक व सत्यापन",
        subtitle: "Enter, import, verify & lock marks",
        subtitleHi: "अंक प्रविष्टि, आयात व लॉक",
        route: "/(roles)/exams-marks",
        requiredAnyPermissions: ["examinations.view", "marks.enter"],
        requiredModule: "examinations",
      },
      {
        id: "results-publish",
        label: "Results & Report Cards",
        labelHi: "परिणाम व प्रगति पत्र",
        subtitle: "Calculate, approve & publish results",
        subtitleHi: "गणना, स्वीकृति व प्रकाशन",
        route: "/(roles)/exams-results",
        requiredAnyPermissions: ["examinations.view", "examinations.approve_results"],
        requiredModule: "examinations",
      },
      {
        id: "calendar",
        label: "Exam Calendar",
        labelHi: "परीक्षा कैलेंडर",
        subtitle: "Academic deadlines & shifts",
        subtitleHi: "तिथियाँ, पाली व समयसीमा",
        route: "/(roles)/exams-calendar",
        requiredAnyPermissions: ["examinations.view", "calendar.view"],
      },
    ],
    supportsEmployeeSelfService: true,
  },
  INVENTORY_MANAGER: {
    roleKey: "INVENTORY_MANAGER",
    aliases: ["INVENTORY_CLERK", "Inventory Clerk", "Inventory Manager"],
    displayName: "Inventory Manager",
    displayNameHi: "इन्वेंटरी प्रबंधक",
    targetPhase: 14,
    workspaceFamily: "EMPLOYEE",
    landingRoute: "/(roles)/inventory",
    requiredModule: "inventory",
    requiredAnyPermissions: ["inventory.view", "inventory.receive", "inventory.issue"],
    operationalFlag: "inventory",
    bottomTabs: [
      { id: "home", label: "Home", labelHi: "होम", route: "/(roles)/inventory" },
      { id: "inventory", label: "Inventory", labelHi: "भंडार", route: "/(roles)/inventory-items" },
      { id: "scan", label: "Scan", labelHi: "स्कैन", route: "/(roles)/inventory-scan" },
      { id: "requests", label: "Requests", labelHi: "अनुरोध", route: "/(roles)/inventory-requests" },
      { id: "more", label: "More", labelHi: "अधिक", route: "/(roles)/inventory-more" },
    ],
    quickActions: [
      {
        id: "inv-scan",
        label: "Barcode & QR Scan",
        labelHi: "बारकोड व QR स्कैन",
        subtitle: "Identify items, assets & counts",
        subtitleHi: "सामान, संपत्ति व सत्यापन",
        route: "/(roles)/inventory-scan",
        requiredAnyPermissions: ["inventory.view", "assets.view"],
        requiredModule: "inventory",
      },
      {
        id: "inv-inward",
        label: "Stock Inward",
        labelHi: "स्टॉक प्राप्ति",
        subtitle: "Receive goods & GRN batches",
        subtitleHi: "सामान व GRN प्रविष्टि",
        route: "/(roles)/inventory-inward",
        requiredAnyPermissions: ["inventory.receive", "procurement.receive"],
        requiredModule: "inventory",
      },
      {
        id: "inv-issue",
        label: "Issue & Return",
        labelHi: "जारी व वापसी",
        subtitle: "Departments, students & staff",
        subtitleHi: "विभाग, छात्र व कर्मचारी",
        route: "/(roles)/inventory-requests",
        requiredAnyPermissions: ["inventory.issue", "inventory.view"],
        requiredModule: "inventory",
      },
      {
        id: "inv-assets",
        label: "Fixed Assets",
        labelHi: "संपत्ति प्रबंधन",
        subtitle: "Assign, maintain & track",
        subtitleHi: "आवंटन व रखरखाव",
        route: "/(roles)/inventory-assets",
        requiredAnyPermissions: ["assets.view", "inventory.view"],
        requiredModule: "inventory",
      },
    ],
    supportsEmployeeSelfService: true,
  },
};

export const ALL_12_TARGET_ROLES: readonly TargetRoleWorkspaceSpec[] = [
  TARGET_12_ROLE_REGISTRY.SCHOOL_OWNER,
  TARGET_12_ROLE_REGISTRY.SCHOOL_ADMIN,
  TARGET_12_ROLE_REGISTRY.BRANCH_ADMIN,
  TARGET_12_ROLE_REGISTRY.PRINCIPAL,
  TARGET_12_ROLE_REGISTRY.VICE_PRINCIPAL,
  TARGET_12_ROLE_REGISTRY.ACADEMIC_COORDINATOR,
  TARGET_12_ROLE_REGISTRY.RECEPTIONIST,
  TARGET_12_ROLE_REGISTRY.TRANSPORT_MANAGER,
  TARGET_12_ROLE_REGISTRY.TRANSPORT_DRIVER,
  TARGET_12_ROLE_REGISTRY.HOSTEL_WARDEN,
  TARGET_12_ROLE_REGISTRY.EXAMINATION_CONTROLLER,
  TARGET_12_ROLE_REGISTRY.INVENTORY_MANAGER,
];

export function hasAnyPermission(
  bootstrap: MobileBootstrapPayload | null | undefined,
  required?: readonly string[],
): boolean {
  if (!required || required.length === 0) return true;
  if (!bootstrap) return false;
  const set = new Set(bootstrap.capabilities.permissions ?? []);
  return required.some((p) => set.has(p));
}

export function isFeatureModuleEnabled(
  bootstrap: MobileBootstrapPayload | null | undefined,
  moduleKey?: string,
): boolean {
  if (!moduleKey) return true;
  if (!bootstrap) return false;
  const list = bootstrap.capabilities.enabledFeatures ?? [];
  if (list.length === 0) return false;
  return list.includes(moduleKey);
}

export function resolveNormalizedRoleKeys(
  bootstrap: MobileBootstrapPayload | null | undefined,
): PhaseTargetRoleKey[] {
  if (!bootstrap) return [];
  const raw = [
    ...(bootstrap.workspaces.roleKeys ?? []),
    ...(bootstrap.capabilities?.planVersion ? [] : bootstrap.workspaces.roleNames ?? []),
  ];
  const resolved: PhaseTargetRoleKey[] = [];
  const seen = new Set<PhaseTargetRoleKey>();
  for (const item of raw) {
    const key = ROLE_WORKSPACE_ALIASES[item.trim().toUpperCase()];
    if (key && !seen.has(key)) {
      seen.add(key);
      resolved.push(key);
    }
  }
  return resolved;
}

export function filterAuthorizedQuickActions(
  spec: TargetRoleWorkspaceSpec,
  bootstrap: MobileBootstrapPayload | null | undefined,
): RoleQuickActionDescriptor[] {
  return spec.quickActions.filter(
    (qa) =>
      hasAnyPermission(bootstrap, qa.requiredAnyPermissions) &&
      isFeatureModuleEnabled(bootstrap, qa.requiredModule),
  );
}
