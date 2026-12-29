export type LibrarianNavGroupKey =
  | "workspace"
  | "catalog"
  | "circulation"
  | "members"
  | "operations"
  | "account";

export type LibrarianNavIconKey =
  | "dashboard"
  | "notifications"
  | "catalog"
  | "categories"
  | "copies"
  | "locations"
  | "barcodes"
  | "issue"
  | "overdue"
  | "reservations"
  | "members"
  | "fines"
  | "policies"
  | "acquisition"
  | "stock"
  | "lost"
  | "reports"
  | "employee"
  | "profile"
  | "settings"
  | "requests";

export interface LibrarianNavItem {
  key: string;
  label: string;
  href: string;
  icon: LibrarianNavIconKey;
  group: LibrarianNavGroupKey;
  exact?: boolean;
}

export interface LibrarianNavGroup {
  key: LibrarianNavGroupKey;
  label: string;
  items: LibrarianNavItem[];
}

const NON_LIBRARIAN_PRIMARY_ROLES = new Set([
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
  "TRANSPORT_MANAGER",
  "HOSTEL_WARDEN",
  "STUDENT",
  "PARENT",
]);

/**
 * True when an authenticated staff member holds LIBRARIAN without broader
 * school-admin, principal, HR, finance, teacher-admin, student, or parent primary roles.
 * Multi-role accounts keep the existing SchoolPortalLayout switcher.
 */
export function isLibrarianOnlyActor(roleKeys: readonly string[]): boolean {
  const normalized = roleKeys.map((k) => k.toUpperCase());
  if (normalized.some((k) => NON_LIBRARIAN_PRIMARY_ROLES.has(k))) return false;
  return normalized.includes("LIBRARIAN");
}

/**
 * Reconciled Phase 2 Arclivo Library Desk navigation.
 * Every entry maps to a real, implemented route (zero dead placeholder links).
 */
export const ALL_LIBRARIAN_NAV_GROUPS: readonly LibrarianNavGroup[] = [
  {
    key: "workspace",
    label: "Workspace",
    items: [
      { key: "dashboard", label: "Library Desk", href: "/portal/library", icon: "dashboard", group: "workspace", exact: true },
      { key: "notifications", label: "Notifications", href: "/portal/library/notifications", icon: "notifications", group: "workspace" },
    ],
  },
  {
    key: "catalog",
    label: "Catalog & Inventory",
    items: [
      { key: "catalog", label: "Book Catalog", href: "/portal/library/catalog", icon: "catalog", group: "catalog" },
      { key: "categories", label: "Categories", href: "/portal/library/categories", icon: "categories", group: "catalog" },
      { key: "copies", label: "Book Copies", href: "/portal/library/copies", icon: "copies", group: "catalog" },
      { key: "locations", label: "Shelves & Locations", href: "/portal/library/locations", icon: "locations", group: "catalog" },
      { key: "barcodes", label: "Barcode Labels", href: "/portal/library/barcodes", icon: "barcodes", group: "catalog" },
    ],
  },
  {
    key: "circulation",
    label: "Circulation",
    items: [
      { key: "issue", label: "Issue & Return", href: "/portal/library/issue", icon: "issue", group: "circulation" },
      { key: "overdue", label: "Overdue Books", href: "/portal/library/overdue", icon: "overdue", group: "circulation" },
      { key: "reservations", label: "Reservations", href: "/portal/library/reservations", icon: "reservations", group: "circulation" },
    ],
  },
  {
    key: "members",
    label: "Members & Policy",
    items: [
      { key: "members", label: "Library Members", href: "/portal/library/members", icon: "members", group: "members" },
      { key: "fines", label: "Fines & Quotes", href: "/portal/library/fines", icon: "fines", group: "members" },
      { key: "policies", label: "Policies & Fines", href: "/portal/library/policies", icon: "policies", group: "members" },
    ],
  },
  {
    key: "operations",
    label: "Library Operations",
    items: [
      { key: "acquisition", label: "Book Acquisition", href: "/portal/library/acquisition", icon: "acquisition", group: "operations" },
      { key: "stock", label: "Stock Verification", href: "/portal/library/stock-verification", icon: "stock", group: "operations" },
      { key: "lost", label: "Lost & Damaged", href: "/portal/library/lost-damaged", icon: "lost", group: "operations" },
      { key: "reports", label: "Reports & Analytics", href: "/portal/library/reports", icon: "reports", group: "operations" },
    ],
  },
  {
    key: "account",
    label: "My Account",
    items: [
      { key: "employee", label: "Employee Self-Service", href: "/portal/employee", icon: "employee", group: "account" },
      { key: "requests", label: "My Requests", href: "/portal/account/requests", icon: "requests", group: "account" },
      { key: "profile", label: "My Profile", href: "/portal/account/profile", icon: "profile", group: "account" },
      { key: "settings", label: "Settings", href: "/portal/account/preferences/notifications", icon: "settings", group: "account" },
    ],
  },
];

export function isLibrarianNavItemActive(item: LibrarianNavItem, currentPath: string): boolean {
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

export function resolveLibrarianPageTitle(pathname: string): string {
  const clean = pathname.split("?")[0]?.replace(/\/+$/, "") || "/portal/library";
  if (clean === "/portal/library") return "Library Desk";
  if (clean.startsWith("/portal/library/catalog/")) return "Book Details";
  if (clean.startsWith("/portal/library/catalog")) return "Book Catalog";
  if (clean.startsWith("/portal/library/categories")) return "Categories";
  if (clean.startsWith("/portal/library/copies")) return "Book Copies";
  if (clean.startsWith("/portal/library/locations")) return "Shelves & Locations";
  if (clean.startsWith("/portal/library/barcodes")) return "Barcode Labels";
  if (clean.startsWith("/portal/library/issue")) return "Issue & Return";
  if (clean.startsWith("/portal/library/overdue")) return "Overdue Books";
  if (clean.startsWith("/portal/library/reservations")) return "Reservations";
  if (clean.startsWith("/portal/library/members")) return "Library Members";
  if (clean.startsWith("/portal/library/fines")) return "Fines & Quotes";
  if (clean.startsWith("/portal/library/policies")) return "Policies & Fines";
  if (clean.startsWith("/portal/library/acquisition")) return "Book Acquisition";
  if (clean.startsWith("/portal/library/stock-verification")) return "Stock Verification";
  if (clean.startsWith("/portal/library/lost-damaged")) return "Lost & Damaged";
  if (clean.startsWith("/portal/library/reports")) return "Reports & Analytics";
  if (clean.startsWith("/portal/employee")) return "Employee Self-Service";
  if (clean.startsWith("/portal/library/notifications")) return "Notifications";
  if (clean.startsWith("/portal/account/requests")) return "My Requests";
  if (clean.startsWith("/portal/account/profile")) return "My Profile";
  if (clean.startsWith("/portal/account/security")) return "Account Security";
  if (clean.startsWith("/portal/account/preferences")) return "Settings";
  return "Library Desk";
}

export const LIBRARIAN_HINDI_LABELS: Readonly<Record<string, string>> = {
  "Library Desk": "पुस्तकालय डेस्क",
  "Search title, author or ISBN": "शीर्षक, लेखक या ISBN खोजें",
  "Library access unavailable": "पुस्तकालय उपलब्ध नहीं है",
  "Could not load the library desk.": "पुस्तकालय की जानकारी लोड नहीं हो सकी।",
  "No circulation yet": "अभी कोई गतिविधि नहीं",
  "Ready for pickup": "लेने के लिए तैयार",
  "View all": "सभी देखें",
  "Waiting reservations": "प्रतीक्षारत आरक्षण",
  Overview: "अवलोकन", Collection: "संग्रह", Issued: "जारी", Today: "आज",
  "All loans": "सभी उधार", Overdue: "अतिदेय",
  Library: "पुस्तकालय", Operations: "संचालन", "More tools": "अन्य उपकरण",
  Workspace: "कार्यक्षेत्र",
  "Catalog & Inventory": "सूची और संग्रह",
  Circulation: "परिचालन",
  "Members & Policy": "सदस्य और नीतियाँ",
  "Library Operations": "पुस्तकालय संचालन",
  "My Account": "मेरा खाता",
  Notifications: "सूचनाएँ",
  "Book Catalog": "पुस्तक सूची",
  "Book Details": "पुस्तक विवरण",
  Categories: "श्रेणियाँ",
  "Book Copies": "पुस्तक प्रतियाँ",
  "Shelves & Locations": "अलमारी और स्थान",
  "Barcode Labels": "बारकोड लेबल",
  "Issue & Return": "निर्गम और वापसी",
  "Overdue Books": "अतिदेय पुस्तकें",
  Reservations: "आरक्षण",
  "Library Members": "पुस्तकालय सदस्य",
  "Fines & Quotes": "जुर्माना और अनुमान",
  "Policies & Fines": "नीतियाँ और जुर्माना",
  "Book Acquisition": "पुस्तक अधिग्रहण",
  "Stock Verification": "स्टॉक सत्यापन",
  "Lost & Damaged": "खोई और क्षतिग्रस्त",
  "Reports & Analytics": "रिपोर्ट और विश्लेषण",
  "Employee Self-Service": "कर्मचारी स्वयं-सेवा",
  "My Requests": "मेरे अनुरोध",
  "My Profile": "मेरी प्रोफ़ाइल",
  Settings: "सेटिंग्स",
  "Account Security": "खाता सुरक्षा",
  "Book Titles": "पुस्तक शीर्षक",
  "Physical Copies": "भौतिक प्रतियाँ",
  Available: "उपलब्ध",
  "Active Loans": "सक्रिय निर्गम",
  "Overdue Loans": "अतिदेय पुस्तकें",
  "Ready Reservations": "तैयार आरक्षण",
  "Active Members": "सक्रिय सदस्य",
  "Issued Today": "आज निर्गमित",
  "Returned Today": "आज वापस",
  "Due Today": "आज देय",
  "Today's Desk Activity": "आज की डेस्क गतिविधि",
  "Quick Actions": "त्वरित कार्य",
  "Needs Attention": "ध्यान आवश्यक",
  "Recent Circulation": "हालिया परिचालन",
  "Latest authorized issue and return transactions": "नवीनतम अनुमत निर्गम और वापसी लेन-देन",
  "Unique catalog titles": "अद्वितीय सूची शीर्षक",
  "Past due date": "देय तिथि समाप्त",
  "Students & staff": "विद्यार्थी और कर्मचारी",
  Active: "सक्रिय",
  Returned: "वापस",
  Lost: "खोई हुई",
  "Good morning": "सुप्रभात",
  "Good afternoon": "नमस्कार",
  "Good evening": "शुभ संध्या",
  "Issue Book": "पुस्तक निर्गमित करें",
  "Return Book": "पुस्तक वापस लें",
  "Search Catalog": "सूची खोजें",
  "Find Member": "सदस्य खोजें",
  "Add Book": "पुस्तक जोड़ें",
  "Edit bibliographic record": "पुस्तक विवरण संपादित करें",
  "Sign out": "साइन आउट करें",
  Language: "भाषा",
  Appearance: "रूप-रंग",
  Retry: "पुनः प्रयास करें",
  Desk: "डेस्क",
  Catalog: "सूची",
  Issue: "निर्गम",
  Alerts: "सूचनाएँ",
  More: "और",
};

export function getLibraryGreetingKey(timezone: string, refDate = new Date()): "Good morning" | "Good afternoon" | "Good evening" {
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

export function formatLibraryDate(isoDate: string, locale = "en-IN"): string {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
}
