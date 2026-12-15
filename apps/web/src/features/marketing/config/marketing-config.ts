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
 * Validated routes grounded in the Next.js App Router structure of Arclivo School Cloud.
 * Dedicated product, solution, commercial, help, resource, and legal experiences
 * are implemented in the marketing route group. Keep these public destinations
 * separate from authenticated platform and tenant routes.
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
  helpCenter: "/help",
  resources: "/resources",
  faq: "/faq",
  privacyPolicy: "/privacy",
  terms: "/terms",
  dataProtection: "/data-protection",
  refundPolicy: "/refund-policy",
  systemStatus: "/status",
  systemStatusIncidents: "/status/incidents",
  sections: {
    campus: "/#campus",
    overview: "/#platform-overview",
    schoolDay: "/#school-day",
    ecosystem: "/#ecosystem",
    productExperience: "/#product-experience",
    websiteStudio: "/#website-studio",
    mobileApps: "/#mobile-apps",
    roles: "/#roles",
    automation: "/#automation",
    infrastructure: "/#infrastructure",
    onboarding: "/#onboarding",
    faq: "/#faq",
    bookDemo: "/book-demo",
  },
} as const;

export const marketingCapabilityRegistry: Record<string, MarketingCapabilityAvailability> = {
  erpCore: {
    key: "erpCore",
    label: "Core School ERP & Multi-Branch Ledger",
    status: "AVAILABLE",
    statusNote: "Implemented centralized multi-tenant platform covering admissions, academics, finance, HR, and operations.",
  },
  rolePortals: {
    key: "rolePortals",
    label: "Student, Parent, Teacher & Employee Portals",
    status: "AVAILABLE",
    statusNote: "Unified role-switched workspace bound server-side by RBAC and verified institutional memberships.",
  },
  websiteStudio: {
    key: "websiteStudio",
    label: "School Website Builder & Custom Domain Publishing",
    status: "AVAILABLE",
    statusNote: "20 curated templates, section designer, approval workflow, sitemap generation, and host routing.",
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
    statusNote: "Dedicated product experiences, interactive demo studio, pricing configurator, and CRM consultation intake are implemented.",
  },
};

export interface TopNavigationItem {
  id: string;
  label: string;
  href: string;
  hasMegaMenu?: boolean;
  forthcomingNote?: string;
}

export const marketingTopNavigation: readonly TopNavigationItem[] = [
  { id: "platform", label: "Platform", href: "/product", hasMegaMenu: true },
  { id: "solutions", label: "Solutions", href: "/solutions/schools", hasMegaMenu: true },
  { id: "resources", label: "Resources", href: "/resources", hasMegaMenu: true },
  { id: "pricing", label: "Pricing", href: "/pricing" },
  { id: "company", label: "Company", href: "/about", hasMegaMenu: true },
];

export const marketingResourceLinks: readonly SolutionNavEntry[] = [
  {
    title: "Personalized School Studio",
    subtitle: "Customize your school name, logo crest, palette, website & mobile app preview",
    href: "/studio",
  },
  {
    title: "Live Role-Based ERP Demo",
    subtitle: "Experience Arclivo Demo Academy across 7 isolated roles safely",
    href: "/demo/school",
  },
  {
    title: "10-Chapter Guided Tour",
    subtitle: "Interactive architectural walkthrough filtered by school leadership roles",
    href: "/tour",
  },
  {
    title: "Free School Management Tools",
    subtitle: "Readiness audit, fee calculator, ERP selector, cost & website audit",
    href: "/tools",
  },
  {
    title: "Product & Architecture Compare",
    subtitle: "Side-by-side comparison of manual tools, point utilities & Connected Campus",
    href: "/compare",
  },
  {
    title: "Website Template Gallery",
    subtitle: "Inspect 20 school website designs and interactive theme sandboxes",
    href: "/templates",
  },
  {
    title: "Documentation Archive",
    subtitle: "Structured architecture, ERP, Website Builder, and role access guides",
    href: "/docs",
  },
  {
    title: "Arclivo Video Academy",
    subtitle: "Step-by-step transcripts, lesson scripts, and role training curricula",
    href: "/academy",
  },
  {
    title: "Implementation Journey",
    subtitle: "10-stage institutional launch blueprint with downloadable checklists",
    href: "/implementation",
  },
  {
    title: "Help Center & FAQ",
    subtitle: "Operational troubleshooting across 13 campus categories and instant answers",
    href: "/help",
  },
  {
    title: "Product Changelog",
    subtitle: "Truthful evolution journal grounded in repository releases and build gates",
    href: "/changelog",
  },
  {
    title: "Resources & Editorial Journal",
    subtitle: "Deep guides on school ERP, fee accounting, and safe rollouts",
    href: "/resources",
  },
];

export const marketingCompanyLinks: readonly SolutionNavEntry[] = [
  {
    title: "About Arclivo",
    subtitle: "Architectural philosophy behind The Connected Campus",
    href: "/about",
  },
  {
    title: "Mission & Vision Manifesto",
    subtitle: "Calm institutional software principles without exaggerated promises",
    href: "/company/vision",
  },
  {
    title: "Platform Technology",
    subtitle: "Interactive architecture explorer across multi-tenant web and mobile layers",
    href: "/technology",
  },
  {
    title: "Security & Trust Center",
    subtitle: "PostgreSQL RLS isolation, capability registry, and responsible disclosure",
    href: "/security",
  },
  {
    title: "Brand & Media Center",
    subtitle: "Approved twin-wing SVG marks, tokens, and usage spacing rules",
    href: "/brand",
  },
  {
    title: "Public Roadmap & Status",
    subtitle: "Transparent delivery outlook alongside live database health checks",
    href: "/roadmap",
  },
];

export interface SolutionNavEntry {
  title: string;
  subtitle: string;
  href: string;
}

export const marketingSolutionLinks: readonly SolutionNavEntry[] = [
  {
    title: "For Schools",
    subtitle: "Primary, secondary & senior secondary transformation journey",
    href: "/solutions/schools",
  },
  {
    title: "For School Groups",
    subtitle: "Multi-campus trust foundation preserving independent school brands",
    href: "/solutions/school-groups",
  },
];

export interface MegaMenuLinkItem {
  title: string;
  description: string;
  href: string;
  status: MarketingFeatureStatus;
}

export interface MegaMenuGroup {
  number: string;
  category: "Manage" | "Educate" | "Connect" | "Understand";
  tagline: string;
  items: readonly MegaMenuLinkItem[];
}

export const platformMegaMenuGroups: readonly MegaMenuGroup[] = [
  {
    number: "01",
    category: "Manage",
    tagline: "Daily campus administration & ledgers",
    items: [
      {
        title: "School ERP",
        description: "Multi-branch campus hierarchy, sessions, and command console.",
        href: "/products/school-erp",
        status: "AVAILABLE",
      },
      {
        title: "Attendance & Leave",
        description: "Period registers, correction history, and explicit unmarked states.",
        href: "/products/attendance",
        status: "AVAILABLE",
      },
      {
        title: "HR and Payroll",
        description: "Employee lifecycle, leave integration, and private payslip runs.",
        href: "/products/hr-payroll",
        status: "AVAILABLE",
      },
      {
        title: "Fees and Accounting",
        description: "Minor-unit fee billing, receipts, and balanced double-entry journals.",
        href: "/products/finance",
        status: "AVAILABLE",
      },
    ],
  },
  {
    number: "02",
    category: "Educate",
    tagline: "Classrooms, instruction & assessment",
    items: [
      {
        title: "Learning Management",
        description: "Digital classrooms, lesson units, homework revisions, and quizzes.",
        href: "/products/lms",
        status: "AVAILABLE",
      },
      {
        title: "Examinations",
        description: "Exam schedules, mark approvals, report cards, and progress history.",
        href: "/products/examinations",
        status: "AVAILABLE",
      },
      {
        title: "Full Feature Directory",
        description: "Search sixteen institutional capability categories in one ledger.",
        href: "/features",
        status: "AVAILABLE",
      },
    ],
  },
  {
    number: "03",
    category: "Connect",
    tagline: "School identity & community touchpoints",
    items: [
      {
        title: "Website Builder",
        description: "Twenty institutional templates with draft approval and custom domains.",
        href: "/products/website-builder",
        status: "AVAILABLE",
      },
      {
        title: "School Mobile Apps",
        description: "School-branded Android APK and Safari home-screen PWA identity.",
        href: "/products/mobile-apps",
        status: "PREVIEW",
      },
      {
        title: "For Single Schools",
        description: "Guided institutional rollout calibrated by school stage.",
        href: "/solutions/schools",
        status: "AVAILABLE",
      },
      {
        title: "For School Groups",
        description: "One core foundation across independent sister institutions.",
        href: "/solutions/school-groups",
        status: "AVAILABLE",
      },
    ],
  },
  {
    number: "04",
    category: "Understand",
    tagline: "Orchestration & institutional clarity",
    items: [
      {
        title: "Automation",
        description: "Rule-triggered workflows with approval gates and queue safety.",
        href: "/products/automation",
        status: "AVAILABLE",
      },
      {
        title: "Analytics & Reports",
        description: "Scoped dashboards and structured datasets with safe exports.",
        href: "/products/analytics",
        status: "AVAILABLE",
      },
      {
        title: "Platform Overview",
        description: "The architectural directory uniting every campus wing.",
        href: "/product",
        status: "AVAILABLE",
      },
    ],
  },
];
