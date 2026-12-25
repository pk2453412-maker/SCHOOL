import type { HostelRecordKind } from "./workspace";

export const hostelModules: {
  kind: HostelRecordKind;
  en: string;
  hi: string;
  group: "requests" | "more";
  student?: boolean;
  room?: boolean;
}[] = [
  { kind: "VISITOR", en: "Visitors", hi: "आगंतुक", group: "requests", student: true },
  {
    kind: "COMPLAINT",
    en: "Complaints",
    hi: "शिकायतें",
    group: "requests",
    student: true,
    room: true,
  },
  { kind: "MAINTENANCE", en: "Maintenance", hi: "रखरखाव", group: "requests", room: true },
  {
    kind: "EXCEPTION",
    en: "Absence & exceptions",
    hi: "अनुपस्थिति और अपवाद",
    group: "requests",
    student: true,
    room: true,
  },
  { kind: "MENU", en: "Food menu", hi: "भोजन सूची", group: "more" },
  { kind: "MEAL", en: "Meal participation", hi: "भोजन भागीदारी", group: "more", student: true },
  {
    kind: "MESS_ENROLLMENT",
    en: "Mess enrollment",
    hi: "भोजनालय नामांकन",
    group: "more",
    student: true,
  },
  { kind: "INSPECTION", en: "Room inspections", hi: "कमरे का निरीक्षण", group: "more", room: true },
  { kind: "HOUSEKEEPING", en: "Housekeeping", hi: "साफ सफाई", group: "more", room: true },
  { kind: "DISCIPLINE", en: "Discipline", hi: "अनुशासन", group: "more", student: true },
  { kind: "WELFARE", en: "Student welfare", hi: "विद्यार्थी कल्याण", group: "more", student: true },
  { kind: "MEDICAL", en: "Medical assistance", hi: "चिकित्सा सहायता", group: "more", student: true },
  { kind: "EMERGENCY", en: "Emergency center", hi: "आपातकाल केंद्र", group: "more", room: true },
  { kind: "DUTY", en: "Staff duties", hi: "कर्मचारी ड्यूटी", group: "more" },
  { kind: "HANDOVER", en: "Shift handover", hi: "पाली हस्तांतरण", group: "more" },
  {
    kind: "ACTIVITY",
    en: "Study & activities",
    hi: "अध्ययन और गतिविधियाँ",
    group: "more",
    room: true,
  },
  { kind: "NOTICE", en: "Notice board", hi: "सूचना पट्ट", group: "more", room: true },
  {
    kind: "FEE_QUERY",
    en: "Hostel fee enquiries",
    hi: "छात्रावास शुल्क पूछताछ",
    group: "more",
    student: true,
  },
];

export const hostelLabels: Record<string, [string, string]> = {
  home: ["Home", "होम"],
  hostel: ["Hostel", "छात्रावास"],
  attendance: ["Attendance", "उपस्थिति"],
  requests: ["Requests", "अनुरोध"],
  more: ["More", "अधिक"],
  AVAILABLE: ["Available", "उपलब्ध"],
  OCCUPIED: ["Occupied", "आवंटित"],
  RESERVED: ["Reserved", "आरक्षित"],
  MAINTENANCE: ["Maintenance", "रखरखाव"],
  UNDER_MAINTENANCE: ["Under maintenance", "रखरखाव में"],
  INACTIVE: ["Inactive", "निष्क्रिय"],
  OUT_OF_SERVICE: ["Out of service", "सेवा से बाहर"],
  ACTIVE: ["Active", "सक्रिय"],
  PRESENT: ["Present", "उपस्थित"],
  ABSENT: ["Absent", "अनुपस्थित"],
  ON_LEAVE: ["Approved leave", "स्वीकृत छुट्टी"],
  OUTPASS_ACTIVE: ["Active outpass", "सक्रिय अनुमति"],
  EXCEPTION: ["Attendance exception", "उपस्थिति अपवाद"],
  PENDING: ["Attendance pending", "उपस्थिति बाकी"],
  UNKNOWN: ["Verification pending", "सत्यापन बाकी"],
  MORNING: ["Morning", "सुबह"],
  AFTERNOON: ["Afternoon", "दोपहर"],
  EVENING: ["Evening", "शाम"],
  NIGHT: ["Night", "रात्रि"],
  STUDY: ["Study", "अध्ययन"],
  SPECIAL: ["Special", "विशेष"],
  SUBMITTED: ["Submitted", "जमा किया गया"],
  ACKNOWLEDGED: ["Acknowledged", "प्राप्ति की पुष्टि"],
  ASSIGNED: ["Assigned", "सौंपा गया"],
  IN_PROGRESS: ["In progress", "कार्य जारी"],
  AWAITING_MATERIAL: ["Awaiting material", "सामग्री प्रतीक्षित"],
  COMPLETED: ["Completed", "पूर्ण"],
  RESOLVED: ["Resolved", "समाधान हुआ"],
  CLOSED: ["Closed", "बंद"],
  REOPENED: ["Reopened", "फिर खोला गया"],
  APPROVED: ["Approved", "स्वीकृत"],
  REJECTED: ["Rejected", "अस्वीकृत"],
  PUBLISHED: ["Published", "प्रकाशित"],
  CHECKED_IN: ["Checked in", "प्रवेश दर्ज"],
  CHECKED_OUT: ["Checked out", "प्रस्थान दर्ज"],
  RELEASED: ["Checked out", "बाहर प्रस्थान दर्ज"],
  RETURNED: ["Returned", "वापसी दर्ज"],
  EXPIRED: ["Expired", "समाप्त"],
  CANCELLED: ["Cancelled", "रद्द"],
  ESCALATED: ["Escalated", "उच्च अधिकारी को भेजा"],
  CLEARED: ["Cleared", "स्वीकृत"],
  ACKNOWLEDGE: ["Acknowledge", "प्राप्ति की पुष्टि करें"],
  ASSIGN: ["Assign", "सौंपें"],
  START: ["Start work", "काम शुरू करें"],
  WAIT_MATERIAL: ["Await material", "सामग्री प्रतीक्षा"],
  COMPLETE: ["Complete", "पूर्ण करें"],
  RESOLVE: ["Resolve", "समाधान दर्ज करें"],
  CLOSE: ["Close", "बंद करें"],
  REOPEN: ["Reopen", "फिर खोलें"],
  APPROVE: ["Approve", "स्वीकृत करें"],
  REJECT: ["Reject", "अस्वीकृत करें"],
  PUBLISH: ["Publish", "प्रकाशित करें"],
  CHECK_IN: ["Check in", "प्रवेश दर्ज करें"],
  CHECK_OUT: ["Check out", "प्रस्थान दर्ज करें"],
  ESCALATE: ["Escalate", "उच्च अधिकारी को भेजें"],
  FOLLOW_UP: ["Record follow-up", "अनुवर्ती कार्रवाई"],
  CLEAR_ROOM: ["Clear room", "कमरे को उपलब्ध करें"],
  NORMAL: ["Normal", "सामान्य"],
  LOW: ["Low", "कम"],
  HIGH: ["High", "उच्च"],
  URGENT: ["Urgent", "अत्यावश्यक"],
  BREAKFAST: ["Breakfast", "नाश्ता"],
  MID_MORNING: ["Mid-morning snack", "पूर्वाह्न नाश्ता"],
  LUNCH: ["Lunch", "दोपहर का भोजन"],
  EVENING_SNACK: ["Evening snack", "शाम का नाश्ता"],
  DINNER: ["Dinner", "रात्रि भोजन"],
  WEEKEND: ["Weekend", "सप्ताहांत"],
  SINGLE: ["Single room", "एकल कमरा"],
  DOUBLE_SHARING: ["Double sharing", "दो बिस्तर कमरा"],
  TRIPLE_SHARING: ["Triple sharing", "तीन बिस्तर कमरा"],
  MULTI_SHARING: ["Multi-sharing", "बहु-साझा कमरा"],
  DORMITORY: ["Dormitory", "शयनकक्ष"],
  SPECIAL_ACCOMMODATION: ["Special accommodation", "विशेष आवास"],
  STANDARD: ["Standard room", "मानक कमरा"],
  BED_CHANGE: ["Bed change", "बिस्तर बदलना"],
  ROOM_CHANGE: ["Room change", "कमरा बदलना"],
  FLOOR_CHANGE: ["Floor change", "मंजिल बदलना"],
  BUILDING_CHANGE: ["Building change", "भवन बदलना"],
  TEMPORARY_ACCOMMODATION: ["Temporary accommodation", "अस्थायी आवास"],
  MAINTENANCE_TRANSFER: ["Maintenance transfer", "रखरखाव स्थानांतरण"],
};

export function hostelLabel(key: string, language: string) {
  return hostelLabels[key]?.[language === "hi" ? 1 : 0] ?? key;
}

export type HostelAlertItem = {
  id: string;
  code: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "INFO";
  titleEn: string;
  titleHi: string;
  detailEn: string;
  detailHi: string;
  targetTab: "home" | "hostel" | "attendance" | "requests" | "more";
  targetScreen: string;
  filterKey?: string;
  count: number;
};

export type HostelTodaySummary = {
  totalResidents: number;
  totalBuildings: number;
  totalFloors: number;
  totalRooms: number;
  roomsUnderMaintenance: number;
  confirmedPresent: number;
  onApprovedLeave: number;
  activeOutpass: number;
  temporarilyOutside: number;
  returnedToday: number;
  expectedArrivals: number;
  pendingAttendance: number;
  unresolvedAbsences: number;
  requiringFollowUp: number;
  pendingLeaves: number;
  pendingParentConsent: number;
  pendingOutpassesToIssue: number;
  pendingTransfers: number;
  pendingVisitors: number;
  pendingMaintenance: number;
  openComplaints: number;
  pendingInspections: number;
};

export type HostelStaffDirectoryEntry = {
  userId: string;
  employeeId: string | null;
  employeeCode: string | null;
  displayName: string;
  designation: string | null;
  phone: string | null;
  hostelId: string;
  buildingId: string | null;
  floorId: string | null;
  attendanceToday: string | null;
  onApprovedLeave: boolean;
};

export type HostelStudentDetail = {
  studentId: string;
  firstName: string;
  lastName: string;
  displayName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  gender: string | null;
  photoAssetId: string | null;
  guardians: {
    relationshipId: string;
    fullName: string;
    relationshipType: string;
    phone: string | null;
    isPrimary: boolean;
    isAuthorizedPickup: boolean;
  }[];
};

export type HostelWorkspaceData = {
  hostels: {
    id: string;
    name: string;
    branchId: string | null;
    code: string;
    accommodationCategory?: string;
    genderPolicy?: string;
    approvedCapacity?: number;
    status?: string;
  }[];
  buildings: { id: string; hostelId: string; name: string; code: string; status: string }[];
  floors: {
    id: string;
    hostelId: string;
    buildingId: string;
    name: string;
    sortOrder?: number;
    status: string;
  }[];
  rooms: {
    id: string;
    hostelId: string;
    buildingId: string;
    floorId: string | null;
    roomNumber: string;
    buildingName: string;
    floorName: string | null;
    roomType?: string;
    facilities?: string[];
    approvedOccupancy: number;
    status: string;
  }[];
  beds: { id: string; roomId: string; code: string; status: string }[];
  allocations: {
    id: string;
    studentId: string;
    academicSessionId: string;
    hostelId: string;
    roomId: string;
    bedId: string;
    effectiveFrom: string;
    effectiveUntil: string | null;
    checkedIn: boolean;
    student?: { id: string; firstName: string; lastName: string; admissionNumber: string };
  }[];
  leaves: {
    id: string;
    allocationId: string;
    studentId: string;
    status: string;
    guardianRelationshipId: string;
    guardianAuthorizedAt: string | null;
    reason: string;
    destination: string;
    departureAt: string;
    returnBy: string;
    decisionReason?: string | null;
  }[];
  passes: {
    id: string;
    leaveRequestId: string;
    passNumber: string;
    status: string;
    pickupPersonName: string;
    purpose?: string;
    validUntil: string;
    releasedAt: string | null;
    returnedAt: string | null;
  }[];
  observations: {
    id: string;
    allocationId: string;
    session: string;
    status: string;
    version: number;
    locked: boolean;
    remarks: string;
  }[];
  records: {
    id: string;
    kind: HostelRecordKind;
    hostelId: string;
    roomId: string | null;
    studentId: string | null;
    allocationId?: string | null;
    title: string;
    status: string;
    priority: string;
    version: number;
    dueAt: string | null;
    assignedUserId: string | null;
    createdAt: string;
    confidential?: boolean;
    independentReview?: boolean;
    payload: {
      request?: {
        description?: string;
        category?: string;
        data?: Record<string, unknown>;
        checklist?: { label: string; checked: boolean }[];
        isTemporary?: boolean;
      };
      result?: Record<string, unknown>;
      notificationStatus?: string;
    };
  }[];
  events: {
    id: string;
    recordId: string;
    action: string;
    createdAt: string;
    payload: { remarks?: string };
  }[];
  permissions: string[];
  occupancy: {
    total: number;
    occupied: number;
    available: number;
    reserved: number;
    unavailable: number;
    inactive: number;
    percentage: number;
  };
  totalRecords: number;
  nextCursor: string | null;
  asOf: string;
  guardians?: { id: string; studentId: string; name: string }[];
  assignments: {
    id: string;
    hostelId: string;
    userId: string;
    buildingId: string | null;
    floorId: string | null;
  }[];
  wardenProfile?: {
    employeeId: string | null;
    employeeCode: string | null;
    displayName: string;
    photoAssetId: string | null;
    schoolName: string;
    schoolShortName: string | null;
    schoolCode: string;
    schoolLogoUrl: string | null;
    branchName: string | null;
    academicSessionName: string | null;
  } | null;
  staffDirectory?: HostelStaffDirectoryEntry[];
  studentDetails?: HostelStudentDetail[];
  todaySummary?: HostelTodaySummary;
  importantAlerts?: HostelAlertItem[];
  messSummary?: {
    enrolledCount: number;
    approvedLeaveCount: number;
    activeOutpassCount: number;
    temporaryExclusions: number;
    expectedMealCount: number;
    pendingMessComplaints: number;
  };
  attendanceHistory?: {
    date: string;
    session: string;
    total: number;
    present: number;
    absent: number;
    onLeave: number;
    outpass: number;
    pending: number;
    locked: boolean;
  }[];
  hostelNotifications?: {
    id: string;
    category: string;
    severity: string;
    title: string;
    body: string;
    createdAt: string;
    readAt: string | null;
    actionHref: string | null;
    entityId: string | null;
  }[];
  employeeSelfSummary?: {
    attendanceToday: string | null;
    firstCheckInAt: string | null;
    lastCheckOutAt: string | null;
    leaveBalances: { id: string; code: string; name: string; availableDays: number }[];
    pendingTasksCount: number;
  } | null;
};

export type HostelIntegrations = {
  fees: {
    id: string;
    studentId: string;
    category: string;
    description: string;
    amountMinor: string;
    invoiceNumber: string;
    invoiceStatus: string;
    dueDate: string;
    currency: string;
  }[];
  items: { id: string; name: string; unitCode: string }[];
  warehouses: { id: string; name: string }[];
  requests: { id: string; reason: string; status: string; createdAt: string }[];
};

export type GuardianHostelOverview = {
  requests: {
    id: string;
    destination: string;
    reason: string;
    departureAt: string;
    returnBy: string;
    status: string;
    guardianAuthorizedAt: string | null;
  }[];
  notices: {
    id: string;
    kind: string;
    title: string;
    payload: {
      request?: {
        description?: string;
        data?: { date?: string; meal?: string; servingTime?: string; allergens?: string };
      };
    };
  }[];
  attendanceSummary?: {
    date: string;
    session: string;
    status: string;
    remarks: string;
  }[];
};
