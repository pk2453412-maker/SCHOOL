export type MarketingFeatureStatus = "AVAILABLE" | "PREVIEW" | "PLANNED" | "UNAVAILABLE";

export interface MarketingCapabilityAvailability {
  key: string;
  label: string;
  status: MarketingFeatureStatus;
  statusNote: string;
}

export const marketingAvailabilityLabels: Record<MarketingFeatureStatus, string> = {
  AVAILABLE: "Platform Module",
  PREVIEW: "Architecture Preview",
  PLANNED: "Forthcoming Release",
  UNAVAILABLE: "Currently Unavailable",
};

/**
 * Validated public marketing routes inside the Next.js App Router.
 * Strictly separated from authenticated portal, tenant site, PWA, and mobile routes.
 */
export const marketingRoutes = {
  home: "/",
  login: "/login",
  product: "/product",
  features: "/features",
  pricing: "/pricing",
  templates: "/templates",
  demo: "/demo",
  demoSchool: "/demo/school",
  studio: "/studio",
  studioWebsite: "/studio/website",
  studioMobileApp: "/studio/mobile-app",
  tour: "/tour",
  tools: "/tools",
  toolsReadiness: "/tools/readiness",
  toolsSoftwareCost: "/tools/software-cost",
  toolsFeeCalculator: "/tools/fee-calculator",
  toolsErpSelector: "/tools/erp-selector",
  toolsWebsiteAudit: "/tools/website-audit",
  compare: "/compare",
  bookDemo: "/book-demo",
  about: "/about",
  vision: "/company/vision",
  technology: "/technology",
  brandCenter: "/brand",
  changelog: "/changelog",
  roadmap: "/roadmap",
  implementation: "/implementation",
  docs: "/docs",
  gettingStarted: "/getting-started",
  academy: "/academy",
  customers: "/customers",
  contact: "/contact",
  security: "/security",
  trustCenter: "/trust-center",
  careers: "/careers",
  blog: "/blog",
  tutorials: "/tutorials",
  support: "/customer-support",
  updates: "/updates",
  helpCenter: "/help",
  resources: "/resources",
  faq: "/faq",
  privacyPolicy: "/privacy",
  terms: "/terms",
  termsAndConditions: "/terms-and-conditions",
  dataProtection: "/data-protection",
  dataPrivacy: "/data-privacy",
  refundPolicy: "/refund-policy",
  cancellationPolicy: "/cancellation-policy",
  cookiePolicy: "/cookie-policy",
  acceptableUse: "/acceptable-use",
  pricingCalculator: "/pricing-calculator",
  requestQuote: "/request-quote",
  requestCallback: "/request-callback",
  partners: "/partners",
  systemStatus: "/status",
  systemStatusIncidents: "/status/incidents",
  sections: {
    campus: "/#hero",
    overview: "/#product-preview",
    schoolDay: "/#school-day",
    ecosystem: "/#school-erp",
    productExperience: "/#product-preview",
    academics: "/#academic-management",
    finance: "/#administration-finance",
    transport: "/#school-transport",
    websiteStudio: "/#school-websites",
    mobileApps: "/#mobile-experience",
    roles: "/#roles",
    multiSchool: "/#multi-school",
    automation: "/#school-erp",
    infrastructure: "/#security-privacy",
    onboarding: "/#onboarding",
    pricingPreview: "/#pricing-preview",
    faq: "/#faq",
    bookDemo: "/book-demo",
  },
} as const;

export const marketingCapabilityRegistry: Record<string, MarketingCapabilityAvailability> = {
  erpCore: {
    key: "erpCore",
    label: "Core School ERP & Multi-Branch Ledger",
    status: "AVAILABLE",
    statusNote:
      "Implemented centralized multi-tenant platform covering admissions, academics, finance, HR, and operations.",
  },
  rolePortals: {
    key: "rolePortals",
    label: "Student, Parent, Teacher & Employee Portals",
    status: "AVAILABLE",
    statusNote:
      "Unified role-switched workspace bound server-side by RBAC and verified institutional memberships.",
  },
  websiteStudio: {
    key: "websiteStudio",
    label: "School Website Builder & Custom Domain Publishing",
    status: "AVAILABLE",
    statusNote:
      "20 curated templates, section designer, approval workflow, sitemap generation, and host routing.",
  },
  mobileWhiteLabel: {
    key: "mobileWhiteLabel",
    label: "School-Branded Android APK & iPhone Safari PWA",
    status: "PREVIEW",
    statusNote:
      "Branded app configuration, PWA manifest engine, and QR guides are built in-platform; native signed APKs require dedicated Android build host provisioning before school distribution.",
  },
  automationEngine: {
    key: "automationEngine",
    label: "Automated Attendance, Fee & Communication Flows",
    status: "AVAILABLE",
    statusNote: "Validated graph workflows queued through BullMQ with consent and template checks.",
  },
  dedicatedProductPages: {
    key: "dedicatedProductPages",
    label: "Expanded Product Pages, Commercial Configurator & Lead Intake",
    status: "AVAILABLE",
    statusNote:
      "Dedicated product experiences, interactive demo studio, pricing configurator, and CRM consultation intake are implemented.",
  },
};

export interface TopNavigationItem {
  id: "products" | "solutions" | "resources" | "pricing" | "company";
  label: string;
  href: string;
  hasMegaMenu?: boolean;
  forthcomingNote?: string;
}

export const marketingTopNavigation: readonly TopNavigationItem[] = [
  { id: "products", label: "Products", href: "/product", hasMegaMenu: true },
  { id: "solutions", label: "Solutions", href: "/solutions/schools", hasMegaMenu: true },
  { id: "resources", label: "Resources", href: "/resources", hasMegaMenu: true },
  { id: "pricing", label: "Pricing", href: "/pricing" },
  { id: "company", label: "Company", href: "/about", hasMegaMenu: true },
];

export type MegaMenuIconKey =
  | "building"
  | "users"
  | "clipboard"
  | "calendarCheck"
  | "wallet"
  | "award"
  | "briefcase"
  | "library"
  | "bus"
  | "home"
  | "globe"
  | "smartphone"
  | "grid"
  | "bookOpen"
  | "workflow"
  | "barChart";

export interface MegaMenuLinkItem {
  title: string;
  description: string;
  href: string;
  status: MarketingFeatureStatus;
  icon?: MegaMenuIconKey;
}

export interface MegaMenuGroup {
  number: string;
  category: string;
  tagline: string;
  items: readonly MegaMenuLinkItem[];
}

export const productsMegaMenuGroups: readonly MegaMenuGroup[] = [
  {
    number: "01",
    category: "Administration & People",
    tagline: "Admissions, records, and campus hierarchy",
    items: [
      {
        title: "School ERP",
        description: "Multi-branch setup, sessions, and daily school console.",
        href: "/products/school-erp",
        status: "AVAILABLE",
        icon: "building",
      },
      {
        title: "Student Management",
        description: "Student profiles, sibling links, promotions, and guardians.",
        href: "/products/student-management",
        status: "AVAILABLE",
        icon: "users",
      },
      {
        title: "Admissions",
        description: "Enquiry tracking, dossier checks, and roll enrollment.",
        href: "/products/admissions",
        status: "AVAILABLE",
        icon: "clipboard",
      },
      {
        title: "HR and Payroll",
        description: "Employee records, leave balances, and private payslips.",
        href: "/products/hr-payroll",
        status: "AVAILABLE",
        icon: "briefcase",
      },
      {
        title: "Multi-Branch",
        description: "Unified governance across affiliated school campuses.",
        href: "/products/multi-branch",
        status: "AVAILABLE",
        icon: "building",
      },
    ],
  },
  {
    number: "02",
    category: "Academics & Classrooms",
    tagline: "Timetables, attendance, homework, and exams",
    items: [
      {
        title: "Attendance",
        description: "Daily and period registers with clear unmarked states.",
        href: "/products/attendance",
        status: "AVAILABLE",
        icon: "calendarCheck",
      },
      {
        title: "Timetable",
        description: "Class periods, room clarity, and clash-checked cover.",
        href: "/products/timetable",
        status: "AVAILABLE",
        icon: "calendarCheck",
      },
      {
        title: "Homework & Assignments",
        description: "Worksheets, student submissions, and teacher feedback.",
        href: "/products/homework",
        status: "AVAILABLE",
        icon: "bookOpen",
      },
      {
        title: "Examination",
        description: "Schedules, mark approvals, and official report cards.",
        href: "/products/examinations",
        status: "AVAILABLE",
        icon: "award",
      },
      {
        title: "All Features",
        description: "Browse all 15 institutional capability categories.",
        href: "/features",
        status: "AVAILABLE",
        icon: "grid",
      },
    ],
  },
  {
    number: "03",
    category: "Finance & Campus Operations",
    tagline: "Fees, transport, library, hostels, and store stock",
    items: [
      {
        title: "Fees and Finance",
        description: "Minor-unit fee billing, receipts, and double-entry books.",
        href: "/products/fees-finance",
        status: "AVAILABLE",
        icon: "wallet",
      },
      {
        title: "Library",
        description: "ISBN catalogue, barcode circulation, and overdue returns.",
        href: "/products/library",
        status: "AVAILABLE",
        icon: "library",
      },
      {
        title: "Transport",
        description: "Vehicles, routes, stop schedules, and boarding logs.",
        href: "/products/transport",
        status: "AVAILABLE",
        icon: "bus",
      },
      {
        title: "Hostel",
        description: "Room and bed capacity tracking with boarding rosters.",
        href: "/products/hostel",
        status: "AVAILABLE",
        icon: "home",
      },
      {
        title: "Inventory",
        description: "Store stock ledgers, purchase orders, and asset registers.",
        href: "/products/inventory",
        status: "AVAILABLE",
        icon: "clipboard",
      },
    ],
  },
  {
    number: "04",
    category: "Digital Campus & Intelligence",
    tagline: "Websites, mobile, communication, documents, and analytics",
    items: [
      {
        title: "School Website",
        description: "20 school templates with draft review and custom domains.",
        href: "/products/school-website",
        status: "AVAILABLE",
        icon: "globe",
      },
      {
        title: "School Communication",
        description: "Official circulars, notices, and parent messaging history.",
        href: "/products/communication",
        status: "AVAILABLE",
        icon: "workflow",
      },
      {
        title: "ID Cards & Certificates",
        description: "Photo IDs, transfer certificates, and bonafide letters.",
        href: "/products/documents",
        status: "AVAILABLE",
        icon: "award",
      },
      {
        title: "Mobile Experience",
        description: "School-branded Android APK setup and iPhone Safari PWA.",
        href: "/products/mobile-app",
        status: "PREVIEW",
        icon: "smartphone",
      },
      {
        title: "Analytics & Reports",
        description: "Role-scoped school reports and formula-safe exports.",
        href: "/products/analytics",
        status: "AVAILABLE",
        icon: "barChart",
      },
    ],
  },
];

// Backward-compatible export alias for existing marketing pages/tests
export const platformMegaMenuGroups = productsMegaMenuGroups;

export interface SolutionNavEntry {
  title: string;
  subtitle: string;
  href: string;
  group?: "By Role" | "By Institution";
}

export const marketingSolutionLinks: readonly SolutionNavEntry[] = [
  {
    title: "School Owners",
    subtitle: "Branch oversight, fee reconciliation, and institutional visibility",
    href: "/solutions/school-owners",
    group: "By Role",
  },
  {
    title: "Principals",
    subtitle: "Attendance completion, exam approvals, and academic governance",
    href: "/solutions/principals",
    group: "By Role",
  },
  {
    title: "Administrators",
    subtitle: "Admissions conversion, student dossiers, and daily operations",
    href: "/solutions/administrators",
    group: "By Role",
  },
  {
    title: "Teachers",
    subtitle: "Timetables, homeroom attendance, homework, and mark entry",
    href: "/solutions/teachers",
    group: "By Role",
  },
  {
    title: "Parents",
    subtitle: "Verified child records, fee receipts, and school circulars",
    href: "/solutions/parents",
    group: "By Role",
  },
  {
    title: "Students",
    subtitle: "Class timetables, study notes, submissions, and report cards",
    href: "/solutions/students",
    group: "By Role",
  },
  {
    title: "Accountants",
    subtitle: "Counter reconciliation, fee receipts, concessions, and ledgers",
    href: "/solutions/accountants",
    group: "By Role",
  },
  {
    title: "Multi-Branch Schools",
    subtitle: "Shared platform core across independent sister campuses",
    href: "/solutions/multi-branch-schools",
    group: "By Institution",
  },
  {
    title: "Residential Schools",
    subtitle: "Hostel wings, bed capacity, evening roll call, and gate passes",
    href: "/solutions/residential-schools",
    group: "By Institution",
  },
  {
    title: "School Operations Teams",
    subtitle: "Librarians, receptionists, drivers, storekeepers, and exam cells",
    href: "/solutions/school-operations",
    group: "By Institution",
  },
];

export const marketingResourceLinks: readonly SolutionNavEntry[] = [
  {
    title: "Resource Center",
    subtitle: "Editorial guides, product playbooks, and school transformation notes",
    href: "/resources",
  },
  {
    title: "Blog and Insights",
    subtitle: "Ten practical guides on ERP evaluation, attendance, fees, and exams",
    href: "/blog",
  },
  {
    title: "Help Center",
    subtitle: "Search troubleshooting documentation across 21 campus categories",
    href: "/help",
  },
  {
    title: "Documentation",
    subtitle: "Structured architecture, ERP, Website Studio, and role references",
    href: "/docs",
  },
  {
    title: "Product Tutorials",
    subtitle: "Role-based training guides for teachers, admins, and parents",
    href: "/tutorials",
  },
  {
    title: "Implementation Guide",
    subtitle: "Interactive 10-stage school rollout and data preparation checklists",
    href: "/implementation",
  },
  {
    title: "Product Updates",
    subtitle: "Repository-backed product improvements and changelog archive",
    href: "/updates",
  },
  {
    title: "FAQs",
    subtitle: "Clear answers across 12 school setup, fee, security, and app topics",
    href: "/faq",
  },
  {
    title: "Live Role-Based ERP Demo",
    subtitle: "Explore Arclivo Demo Academy safely across 7 isolated roles",
    href: "/demo/school",
  },
  {
    title: "Personalized School Studio",
    subtitle: "Preview your school name, crest, website, and mobile app identity",
    href: "/studio",
  },
  {
    title: "Free School Management Tools",
    subtitle: "Readiness audit, fee calculator, ERP selector, and cost tools",
    href: "/tools",
  },
  {
    title: "Website Template Gallery",
    subtitle: "Inspect 20 curated school website designs interactively",
    href: "/templates",
  },
];

export const marketingCompanyLinks: readonly SolutionNavEntry[] = [
  {
    title: "About Arclivo",
    subtitle: "How ArclivoLabs builds dependable software for schools",
    href: "/about",
  },
  {
    title: "Our Vision",
    subtitle: "Calm, reliable institutional technology built for long-term trust",
    href: "/company/vision",
  },
  {
    title: "Careers",
    subtitle: "Areas of work, hiring transparency, and open inquiry path",
    href: "/careers",
  },
  {
    title: "Trust Center",
    subtitle: "Row-Level Security, verified capabilities, and data protection",
    href: "/trust-center",
  },
  {
    title: "Customer Support",
    subtitle: "Help guides, portal login paths, and school assistance channels",
    href: "/customer-support",
  },
  {
    title: "Contact Us",
    subtitle: "Reach our team for consultations, evaluations, or support guidance",
    href: "/contact",
  },
  {
    title: "Become a Partner",
    subtitle: "Sales partner program, school introductions, and verified onboarding portal",
    href: "/partners",
  },
  {
    title: "Pricing & Quotation",
    subtitle: "Compare plan scope, estimate institutional requirements, or request a quote",
    href: "/pricing-calculator",
  },
  {
    title: "Platform Technology",
    subtitle: "Multi-tenant web, mobile, and PostgreSQL isolation architecture",
    href: "/technology",
  },
  {
    title: "Brand & Media Center",
    subtitle: "Approved Arclivo marks, usage rules, and identity assets",
    href: "/brand",
  },
];
