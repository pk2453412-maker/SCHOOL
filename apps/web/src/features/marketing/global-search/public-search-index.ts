import { websiteTemplateRegistry } from "@arclivo/website-builder";
import { ACADEMY_TUTORIALS } from "@/features/marketing/academy/academy-catalog";
import { blogArticlesCatalog } from "@/features/marketing/blog/blog-catalog";
import { listPublishedChangelogEntries } from "@/features/marketing/changelog/changelog-registry";
import type { MarketingFeatureStatus } from "@/features/marketing/config/marketing-config";
import { listPublishedDocs } from "@/features/marketing/documentation/docs-catalog";
import { helpDocumentationCatalog } from "@/features/marketing/help-center/help-catalog";
import { marketingProductRegistry } from "@/features/marketing/product-content/product-registry";
import { featureCatalogCategories } from "@/features/marketing/products/catalog/feature-catalog-data";
import { editorialResourceCatalog } from "@/features/marketing/resources/resource-catalog";
import { listApprovedPublicRoadmapItems } from "@/features/marketing/roadmap/roadmap-registry";

export type PublicSearchCategory =
  | "Products"
  | "Features"
  | "Documentation"
  | "Academy"
  | "Changelog"
  | "Company"
  | "Tools"
  | "Templates"
  | "Help"
  | "Resources";

export interface PublicSearchIndexItem {
  id: string;
  category: PublicSearchCategory;
  title: string;
  titleHi?: string;
  description: string;
  href: string;
  keywords: readonly string[];
  status?: MarketingFeatureStatus;
}

const RESTRICTED_PREFIXES = [
  "/portal",
  "/admin",
  "/self-service",
  "/api",
  "/platform",
  "/sales",
  "/dev",
  "/login",
] as const;

export function isAllowedPublicSearchHref(href: string): boolean {
  const lower = href.toLowerCase();
  if (!lower.startsWith("/")) return false;
  return !RESTRICTED_PREFIXES.some(
    (prefix) => lower === prefix || lower.startsWith(`${prefix}/`),
  );
}

const STUDIO_AND_TOOLS_ENTRIES: readonly PublicSearchIndexItem[] = [
  {
    id: "tool-studio",
    category: "Tools",
    title: "Arclivo School Studio — Customize Website & App Branding",
    titleHi: "आर्कलिवो स्कूल स्टूडियो — वेबसाइट एवं ऐप ब्रांडिंग",
    description:
      "Customize school name, temporary logo crest, accessible palettes, website templates, and mobile app concepts with zero sign-up.",
    href: "/studio",
    keywords: ["studio", "branding", "logo", "customize", "preview", "school studio", "स्टूडियो", "ब्रांडिंग"],
    status: "AVAILABLE",
  },
  {
    id: "tool-studio-website",
    category: "Tools",
    title: "School Website Customization Studio",
    titleHi: "विद्यालय वेबसाइट कस्टमाइज़ेशन स्टूडियो",
    description:
      "Test 20 school templates interactively across Desktop, Laptop, Tablet, and Mobile viewports.",
    href: "/studio/website",
    keywords: ["website", "template", "responsive", "school website", "वेबसाइट", "टेम्पलेट"],
    status: "AVAILABLE",
  },
  {
    id: "tool-studio-mobile",
    category: "Tools",
    title: "School Mobile App Branding Studio (Android APK & iPhone PWA)",
    titleHi: "स्कूल मोबाइल ऐप स्टूडियो",
    description:
      "Preview Splash, Login, Student, Parent, Teacher, Attendance, Homework, Fees, and Results screens.",
    href: "/studio/mobile-app",
    keywords: ["mobile", "android", "apk", "iphone", "pwa", "safari", "मोबाइल", "ऐप"],
    status: "PREVIEW",
  },
  {
    id: "tool-live-demo",
    category: "Tools",
    title: "Arclivo Demo Academy — Role-Isolated Live ERP Sandbox",
    titleHi: "आर्कलिवो डेमो अकादमी — लाइव ईआरपी सैंडबॉक्स",
    description:
      "Switch across School Admin, Principal, Teacher, Student, Parent, Accountant, and Employee portals safely.",
    href: "/demo/school",
    keywords: ["demo", "erp", "role", "sandbox", "teacher", "parent", "student", "डेमो", "ईआरपी"],
    status: "AVAILABLE",
  },
  {
    id: "tool-guided-tour",
    category: "Tools",
    title: "Guided Product Tour — 10 Campus Chapters",
    titleHi: "उत्पाद यात्रा — 10 परिसर अध्याय",
    description:
      "Walk through administration, academics, attendance, finance, LMS, website, mobile, automation, analytics, and RBAC.",
    href: "/tour",
    keywords: ["tour", "walkthrough", "chapters", "owner", "principal", "यात्रा", "गाइड"],
    status: "AVAILABLE",
  },
  {
    id: "tool-directory",
    category: "Tools",
    title: "Free School Management Tools Directory",
    titleHi: "निःशुल्क विद्यालय उपकरण निर्देशिका",
    description:
      "Self-assessment readiness scorecard, minor-unit fee calculator, ERP guide, cost estimator, and website hygiene check.",
    href: "/tools",
    keywords: ["tools", "calculators", "free", "utilities", "निःशुल्क", "उपकरण"],
    status: "AVAILABLE",
  },
  {
    id: "tool-readiness",
    category: "Tools",
    title: "School Digital Readiness Assessment (0–100 Score)",
    titleHi: "विद्यालय डिजिटल तैयारी मूल्यांकन",
    description:
      "22 practical questions across 10 campus categories with instant scoring and downloadable benchmark summary.",
    href: "/tools/readiness",
    keywords: ["readiness", "assessment", "score", "audit", "evaluation", "तैयारी", "मूल्यांकन"],
    status: "AVAILABLE",
  },
  {
    id: "tool-fee-calculator",
    category: "Tools",
    title: "School Fee Collection Calculator",
    titleHi: "विद्यालय शुल्क संग्रह कैलकुलेटर",
    description:
      "Calculate gross expected fees, concessions, net receivables, and outstanding balances in paise accuracy.",
    href: "/tools/fee-calculator",
    keywords: ["fee", "fees", "calculator", "collection", "tuition", "शुल्क", "फीस", "कैलकुलेटर"],
    status: "AVAILABLE",
  },
  {
    id: "tool-software-cost",
    category: "Tools",
    title: "School Software Cost Estimator",
    titleHi: "स्कूल सॉफ्टवेयर लागत अनुमानक",
    description:
      "Match student count, branches, and modules against published subscription plan catalogs transparently.",
    href: "/tools/software-cost",
    keywords: ["cost", "pricing", "software cost", "budget", "estimate", "लागत", "मूल्य"],
    status: "AVAILABLE",
  },
  {
    id: "tool-erp-selector",
    category: "Tools",
    title: "School ERP Selection Guide",
    titleHi: "स्कूल ईआरपी चयन मार्गदर्शक",
    description:
      "Deterministic module recommendations across Essential, Recommended, and Optional school capabilities.",
    href: "/tools/erp-selector",
    keywords: ["selector", "erp guide", "recommend", "modules", "चयन", "मॉड्यूल"],
    status: "AVAILABLE",
  },
  {
    id: "tool-website-audit",
    category: "Tools",
    title: "School Website Hygiene Audit Tool",
    titleHi: "स्कूल वेबसाइट स्वास्थ्य जाँच",
    description:
      "SSRF-safe check for HTTPS, title metadata, viewport config, heading hierarchy, image alt text, and same-origin links.",
    href: "/tools/website-audit",
    keywords: ["website audit", "seo", "accessibility", "ssrf", "html", "जाँच"],
    status: "AVAILABLE",
  },
  {
    id: "tool-compare",
    category: "Products",
    title: "Compare Connected Campus vs Manual & Point Tools",
    titleHi: "एकीकृत परिसर बनाम मैन्युअल तुलना",
    description:
      "Neutral side-by-side matrix comparing manual habits, disconnected software, Arclivo Connected Campus, and plans.",
    href: "/compare",
    keywords: ["compare", "comparison", "matrix", "plans", "तुलना"],
    status: "AVAILABLE",
  },
  {
    id: "company-about",
    category: "Company",
    title: "About Arclivo School Cloud",
    titleHi: "आर्कलिवो स्कूल क्लाउड के बारे में",
    description: "Architectural philosophy behind The Connected Campus and ArclivoLabs.",
    href: "/about",
    keywords: ["about", "company", "arclivo", "arclivolabs", "संस्थान"],
    status: "AVAILABLE",
  },
  {
    id: "company-vision",
    category: "Company",
    title: "Mission & Vision Manifesto — Connected Education",
    titleHi: "मिशन एवं विज़न घोषणापत्र",
    description: "Long-term institutional principles prioritizing clarity, ownership, and truthful engineering.",
    href: "/company/vision",
    keywords: ["vision", "mission", "manifesto", "philosophy", "दृष्टिकोण"],
    status: "AVAILABLE",
  },
  {
    id: "company-technology",
    category: "Company",
    title: "Platform Technology & Interactive Architecture Schematic",
    titleHi: "प्लेटफ़ॉर्म तकनीक एवं आर्किटेक्चर",
    description: "Explore how public websites, school portals, Android APK, Safari PWA, RBAC API, and PostgreSQL tenant boundaries fit together.",
    href: "/technology",
    keywords: ["technology", "architecture", "topology", "engineering", "multi-tenant", "तकनीक"],
    status: "AVAILABLE",
  },
  {
    id: "company-security",
    category: "Company",
    title: "Security & Trust Center (Capability Registry & RLS Isolation)",
    titleHi: "सुरक्षा एवं विश्वास केंद्र",
    description:
      "Verified vs preview security controls, PostgreSQL RLS isolation, backup readiness, and responsible disclosure.",
    href: "/security",
    keywords: ["security", "rls", "trust", "backup", "vulnerability", "disclosure", "सुरक्षा"],
    status: "AVAILABLE",
  },
  {
    id: "company-data-protection",
    category: "Company",
    title: "Data Protection & Safeguarding Center",
    titleHi: "डेटा सुरक्षा एवं गोपनीयता केंद्र",
    description:
      "Role-scoped student and guardian record handling, private file delivery, retention, and school ownership.",
    href: "/data-protection",
    keywords: ["data protection", "privacy", "safeguarding", "guardian", "export", "गोपनीयता"],
    status: "AVAILABLE",
  },
  {
    id: "company-brand",
    category: "Company",
    title: "Brand & Media Center",
    titleHi: "ब्रांड एवं मीडिया केंद्र",
    description:
      "Approved SVG wordmarks, twin-wing geometric crest downloads, palette swatches, and clear-space rules.",
    href: "/brand",
    keywords: ["brand", "logo", "svg", "wordmark", "colors", "media", "ब्रांड"],
    status: "AVAILABLE",
  },
  {
    id: "company-implementation",
    category: "Company",
    title: "School Implementation Journey (10 Stages & Checklist)",
    titleHi: "विद्यालय कार्यान्वयन मार्गदर्शिका",
    description:
      "10-stage institutional launch path from school metadata setup to training and verification, with printable checklist.",
    href: "/implementation",
    keywords: ["implementation", "rollout", "onboarding", "checklist", "migration", "कार्यान्वयन"],
    status: "AVAILABLE",
  },
  {
    id: "company-roadmap",
    category: "Changelog",
    title: "Public Product Roadmap",
    titleHi: "सार्वजनिक उत्पाद रोडमैप",
    description:
      "Transparent view of released source milestones, preview infrastructure, active engineering, and exploratory priorities.",
    href: "/roadmap",
    keywords: ["roadmap", "future", "upcoming", "planned", "रोडमैप"],
    status: "AVAILABLE",
  },
  {
    id: "company-customers",
    category: "Company",
    title: "Customer Case Study Framework",
    titleHi: "विद्यालय केस स्टडी ढाँचा",
    description:
      "Verification gates for published institution case studies—with zero fabricated testimonials or partner logos.",
    href: "/customers",
    keywords: ["customers", "case studies", "testimonials", "schools", "ग्राहक"],
    status: "AVAILABLE",
  },
  {
    id: "company-status",
    category: "Company",
    title: "Live Platform Status & Telemetry Disclosure",
    titleHi: "प्लेटफ़ॉर्म सेवा स्थिति",
    description:
      "Real-time database and health snapshot status distinguishing measured operational checks from unmonitored intervals.",
    href: "/status",
    keywords: ["status", "uptime", "incidents", "health", "outage", "स्थिति"],
    status: "AVAILABLE",
  },
  {
    id: "company-getting-started",
    category: "Documentation",
    title: "Role-Specific Getting Started Hub",
    titleHi: "भूमिका-आधारित प्रारंभिक मार्गदर्शक",
    description:
      "Tailored first-week launch sequences for School Owners, Principals, Admins, Teachers, Parents, Students, and Accountants.",
    href: "/getting-started",
    keywords: ["getting started", "roles", "first steps", "setup", "शुरुआत"],
    status: "AVAILABLE",
  },
  {
    id: "company-faq",
    category: "Help",
    title: "Frequently Asked Questions (FAQ)",
    titleHi: "अक्सर पूछे जाने वाले प्रश्न (FAQ)",
    description:
      "Answers covering single platform tenancy, custom domains, mobile previews, teacher UX, and privacy.",
    href: "/faq",
    keywords: ["faq", "questions", "answers", "प्रश्न"],
    status: "AVAILABLE",
  },
  {
    id: "company-careers",
    category: "Company",
    title: "Careers at ArclivoLabs — Areas of Work & Inquiries",
    description:
      "Engineering, Product Design, School Implementation, Customer Support, and partnership inquiry paths.",
    href: "/careers",
    keywords: ["careers", "jobs", "hiring", "work", "arclivolabs"],
    status: "AVAILABLE",
  },
  {
    id: "company-support",
    category: "Help",
    title: "Customer Support Center & Role Assistance",
    description:
      "Help Center guides, product documentation, login help, and portal support paths by user role.",
    href: "/customer-support",
    keywords: ["support", "help", "assistance", "ticket", "login help"],
    status: "AVAILABLE",
  },
  {
    id: "company-trust-center",
    category: "Company",
    title: "Security & Trust Center (/trust-center)",
    description:
      "PostgreSQL isolation, verified access controls, child safeguarding, and backup architecture.",
    href: "/trust-center",
    keywords: ["trust center", "security", "privacy", "safeguarding"],
    status: "AVAILABLE",
  },
  {
    id: "company-updates",
    category: "Changelog",
    title: "Product Updates & Release History (/updates)",
    description:
      "Chronological verified improvements, bug fixes, and product announcements.",
    href: "/updates",
    keywords: ["updates", "changelog", "releases", "release notes"],
    status: "AVAILABLE",
  },
  {
    id: "commercial-pricing",
    category: "Products",
    title: "Pricing Plans, Comparison & Licensing (/pricing)",
    description:
      "Compare school capabilities, student tiers, billing cadences, and optional services.",
    href: "/pricing",
    keywords: ["pricing", "plans", "subscription", "tiers", "cost", "quote"],
    status: "AVAILABLE",
  },
  {
    id: "commercial-calculator",
    category: "Tools",
    title: "Interactive School Pricing Calculator (/pricing-calculator)",
    description:
      "Calculate plan totals or prepare a structured quotation scope for your campus.",
    href: "/pricing-calculator",
    keywords: ["pricing calculator", "calculator", "students", "branches", "quote", "estimate"],
    status: "AVAILABLE",
  },
  {
    id: "commercial-book-demo",
    category: "Company",
    title: "Book a Guided School Demo (/book-demo)",
    description:
      "Schedule an institutional walkthrough tailored to your school modules and campuses.",
    href: "/book-demo",
    keywords: ["book demo", "walkthrough", "consultation", "schedule", "demo"],
    status: "AVAILABLE",
  },
  {
    id: "commercial-request-quote",
    category: "Company",
    title: "Request a Formal School Quotation (/request-quote)",
    description:
      "4-step school proposal request for trustees, directors, principals, and multi-branch groups.",
    href: "/request-quote",
    keywords: ["request quote", "quotation", "proposal", "enterprise quote", "pricing"],
    status: "AVAILABLE",
  },
  {
    id: "commercial-request-callback",
    category: "Company",
    title: "Request a School Callback (/request-callback)",
    description:
      "Lightweight phone follow-up request with your preferred time window.",
    href: "/request-callback",
    keywords: ["callback", "phone call", "call", "request callback"],
    status: "AVAILABLE",
  },
  {
    id: "commercial-partners",
    category: "Company",
    title: "Become an Arclivo School Partner (/partners)",
    description:
      "Verified Sales Partner application, status tracking, and partner portal access.",
    href: "/partners",
    keywords: ["partner", "partners", "sales partner", "channel", "apply"],
    status: "AVAILABLE",
  },
  {
    id: "legal-policies",
    category: "Company",
    title: "Privacy, Terms, Refund, Cancellation & Cookie Policies",
    description:
      "Institutional data governance, child safeguarding, refund, cancellation, cookie, and acceptable use policies.",
    href: "/privacy",
    keywords: ["privacy", "terms", "refund", "cancellation", "cookie", "acceptable use", "legal"],
    status: "AVAILABLE",
  },
];

export function buildPublicMarketingSearchIndex(): PublicSearchIndexItem[] {
  const items: PublicSearchIndexItem[] = [];

  for (const prod of marketingProductRegistry) {
    items.push({
      id: `prod-${prod.id}`,
      category: "Products",
      title: `${prod.displayName} — ${prod.creativeConcept}`,
      description: prod.shortDescription,
      href: prod.route,
      keywords: [prod.displayName, prod.category, ...prod.supportedUseCases],
      status: prod.availability,
    });
  }

  const dedicatedPhase2Routes: readonly {
    id: string;
    title: string;
    description: string;
    href: string;
    keywords: readonly string[];
    status?: MarketingFeatureStatus;
  }[] = [
    {
      id: "p2-student-management",
      title: "Student Information System — Student Profiles & Guardians",
      description: "Student records, sibling mapping, verified guardian links, promotions, and documents.",
      href: "/products/student-management",
      keywords: ["students", "sis", "guardians", "promotions", "records"],
    },
    {
      id: "p2-admissions",
      title: "Admission Management — Enquiries to Enrolled Rolls",
      description: "Enquiry intake, application dossiers, document checks, and enrolment progression.",
      href: "/products/admissions",
      keywords: ["admissions", "enquiries", "applications", "enrollment"],
    },
    {
      id: "p2-timetable",
      title: "Timetable Management — Class Schedules & Cover",
      description: "Clash-free period timetables, subject load balance, and faculty substitutions.",
      href: "/products/timetable",
      keywords: ["timetable", "schedule", "periods", "substitutions"],
    },
    {
      id: "p2-homework",
      title: "Homework & Assignments — Classroom Submission Workflow",
      description: "Create homework, distribute files, track due dates, and share teacher feedback.",
      href: "/products/homework",
      keywords: ["homework", "assignments", "worksheets", "submissions"],
    },
    {
      id: "p2-library",
      title: "Library Management — ISBN Catalogue & Circulation",
      description: "Book catalogue, barcode issue and return, reservations, overdue tracking, and stock checks.",
      href: "/products/library",
      keywords: ["library", "books", "isbn", "barcode", "circulation"],
    },
    {
      id: "p2-transport",
      title: "Transport Management — Routes, Stops & Vehicles",
      description: "School buses, stop timings, driver assignments, student transport rosters, and trip logs.",
      href: "/products/transport",
      keywords: ["transport", "bus", "routes", "stops", "drivers"],
    },
    {
      id: "p2-hostel",
      title: "Hostel Management — Rooms, Roll Call & Visitors",
      description: "Residential blocks, bed allocation, warden attendance, and authorized gate passes.",
      href: "/products/hostel",
      keywords: ["hostel", "boarding", "rooms", "wardens", "gate pass"],
    },
    {
      id: "p2-inventory",
      title: "Inventory Management — Stock Ledgers & Assets",
      description: "Non-negative stock tracking, purchase orders, department issuances, and asset registers.",
      href: "/products/inventory",
      keywords: ["inventory", "stock", "store", "purchase", "assets"],
    },
    {
      id: "p2-communication",
      title: "School Communication — Circulars & Parent Updates",
      description: "School notices, circulars, in-app portals, and configurable SMTP/SMS/WhatsApp channels.",
      href: "/products/communication",
      keywords: ["communication", "notices", "circulars", "announcements", "parents"],
    },
    {
      id: "p2-documents",
      title: "ID Cards & Certificates — Print-Ready Documents",
      description: "Student and employee photo ID cards, transfer certificates, and bonafide letters.",
      href: "/products/documents",
      keywords: ["id cards", "certificates", "tc", "transfer", "bonafide"],
    },
    {
      id: "p2-multi-branch",
      title: "Multi-Branch Management — Campus Group Governance",
      description: "Manage sister school campuses with branch isolation and central trust visibility.",
      href: "/products/multi-branch",
      keywords: ["multi-branch", "branches", "campus", "trust", "group"],
    },
    {
      id: "sol-owners",
      title: "Solutions for School Owners & Trustees",
      description: "Financial oversight, staffing accountability, and multi-campus reporting.",
      href: "/solutions/school-owners",
      keywords: ["owners", "trustees", "directors", "management"],
    },
    {
      id: "sol-principals",
      title: "Solutions for Principals & Vice Principals",
      description: "Daily attendance overview, substitutions, exam moderation, and circular sign-off.",
      href: "/solutions/principals",
      keywords: ["principal", "vice principal", "academic head"],
    },
    {
      id: "sol-administrators",
      title: "Solutions for School Administrators",
      description: "Admissions workflows, student records, certificates, and front-office operations.",
      href: "/solutions/administrators",
      keywords: ["administrators", "office", "clerk", "admissions desk"],
    },
    {
      id: "sol-teachers",
      title: "Solutions for Teachers",
      description: "Homeroom registers, daily timetable, homework tasks, and unit marks entry.",
      href: "/solutions/teachers",
      keywords: ["teachers", "faculty", "educators"],
    },
    {
      id: "sol-parents",
      title: "Solutions for Parents & Guardians",
      description: "Check child attendance, homework, report cards, notices, and fee receipts.",
      href: "/solutions/parents",
      keywords: ["parents", "guardians", "family"],
    },
    {
      id: "sol-students",
      title: "Solutions for Students",
      description: "Daily timetable, homework uploads, study files, library loans, and results.",
      href: "/solutions/students",
      keywords: ["students", "learners"],
    },
    {
      id: "sol-accountants",
      title: "Solutions for School Accountants & Bursars",
      description: "Fee schedules, concessions, daily counter reconciliation, and expense logs.",
      href: "/solutions/accountants",
      keywords: ["accountants", "bursar", "finance", "fees"],
    },
    {
      id: "sol-multi-branch-schools",
      title: "Solutions for Multi-Branch Schools",
      description: "Central governance respecting branch websites, schedules, and ledgers.",
      href: "/solutions/multi-branch-schools",
      keywords: ["multi-branch schools", "school chains", "campuses"],
    },
    {
      id: "sol-residential-schools",
      title: "Solutions for Residential & Boarding Schools",
      description: "Hostel allocations, evening roll call, visitor logs, and student welfare.",
      href: "/solutions/residential-schools",
      keywords: ["residential", "boarding", "hostel"],
    },
    {
      id: "sol-operations",
      title: "Solutions for School Operations Teams",
      description: "Dedicated guides for librarians, receptionists, drivers, storekeepers, and exam cells.",
      href: "/solutions/school-operations",
      keywords: ["operations", "librarian", "receptionist", "driver", "warden", "inventory"],
    },
  ];

  for (const item of dedicatedPhase2Routes) {
    items.push({
      id: item.id,
      category: "Products",
      title: item.title,
      description: item.description,
      href: item.href,
      keywords: item.keywords,
      status: item.status ?? "AVAILABLE",
    });
  }

  for (const tool of STUDIO_AND_TOOLS_ENTRIES) {
    items.push(tool);
  }

  for (const group of featureCatalogCategories) {
    for (const feat of group.items) {
      items.push({
        id: `feat-${feat.id}`,
        category: "Features",
        title: feat.title,
        description: `${group.name}: ${feat.summary}`,
        href: feat.productRoute,
        keywords: [group.name, feat.productName, feat.title],
        status: feat.status,
      });
    }
  }

  for (const tpl of websiteTemplateRegistry) {
    if (!tpl.available) continue;
    items.push({
      id: `tpl-${tpl.key}`,
      category: "Templates",
      title: `${tpl.name} (${tpl.category} Template)`,
      description: tpl.description,
      href: `/templates/${tpl.key}`,
      keywords: [tpl.name, tpl.category, tpl.key, "website template"],
      status: "AVAILABLE",
    });
  }

  for (const guide of helpDocumentationCatalog) {
    items.push({
      id: `help-${guide.slug}`,
      category: "Help",
      title: guide.title,
      description: guide.summary,
      href: `/help/${guide.slug}`,
      keywords: [guide.productName, guide.categorySlug, "help"],
      status: guide.previewNotice ? "PREVIEW" : "AVAILABLE",
    });
  }

  // Strictly enforce PUBLISHED documentation & changelog entries (DRAFT excluded)
  for (const doc of listPublishedDocs()) {
    items.push({
      id: `doc-${doc.slug}`,
      category: "Documentation",
      title: `${doc.title} (${doc.productLabel} Docs)`,
      description: doc.summary,
      href: `/docs/${doc.slug}`,
      keywords: [doc.productLabel, doc.groupId, doc.title, "docs", "documentation", "reference"],
      status: doc.previewNotice ? "PREVIEW" : "AVAILABLE",
    });
  }

  for (const lesson of ACADEMY_TUTORIALS) {
    items.push({
      id: `acad-${lesson.slug}`,
      category: "Academy",
      title: `${lesson.lessonNumber}. ${lesson.title.en}`,
      titleHi: lesson.title.hi,
      description: lesson.summary.en,
      href: `/academy/${lesson.slug}`,
      keywords: [lesson.category, ...lesson.rolePaths, "academy", "tutorial", "training", "video script"],
      status: "AVAILABLE",
    });
  }

  for (const entry of listPublishedChangelogEntries()) {
    items.push({
      id: `chg-${entry.slug}`,
      category: "Changelog",
      title: `${entry.version} — ${entry.title}`,
      description: entry.summary,
      href: `/changelog/${entry.slug}`,
      keywords: [entry.version, ...entry.categories, "changelog", "release"],
      status: entry.availability,
    });
  }

  for (const rm of listApprovedPublicRoadmapItems()) {
    items.push({
      id: `rm-${rm.slug}`,
      category: "Changelog",
      title: `${rm.title.en} (Roadmap)`,
      titleHi: rm.title.hi,
      description: rm.publicDescription.en,
      href: "/roadmap",
      keywords: [rm.productCategory, rm.status, "roadmap", "plan"],
      status: rm.status === "RELEASED" ? "AVAILABLE" : rm.status === "PREVIEW" ? "PREVIEW" : "PLANNED",
    });
  }

  // Strictly enforce status === "PUBLISHED" — DRAFT articles stay hidden!
  for (const article of editorialResourceCatalog) {
    if (article.status !== "PUBLISHED") continue;
    items.push({
      id: `res-${article.slug}`,
      category: "Resources",
      title: article.title,
      description: article.summary,
      href: `/resources/${article.slug}`,
      keywords: [article.categorySlug, article.subtitle, "resource", "guide"],
      status: "AVAILABLE",
    });
  }

  for (const post of blogArticlesCatalog) {
    items.push({
      id: `blog-${post.slug}`,
      category: "Resources",
      title: post.title,
      description: post.summary,
      href: `/blog/${post.slug}`,
      keywords: [post.topicSlug, "blog", "guide", "school insights"],
      status: "AVAILABLE",
    });
  }

  return items.filter((item) => isAllowedPublicSearchHref(item.href));
}

function boundedLevenshtein(a: string, b: string, maxDist = 2): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp: number[] = Array.from({ length: rows * cols }, () => 0);

  for (let i = 0; i < rows; i++) dp[i * cols] = i;
  for (let j = 0; j < cols; j++) dp[j] = j;

  for (let i = 1; i < rows; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(
        dp[(i - 1) * cols + j]! + 1,
        dp[i * cols + (j - 1)]! + 1,
        dp[(i - 1) * cols + (j - 1)]! + cost,
      );
      dp[i * cols + j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }

  return dp[(rows - 1) * cols + (cols - 1)]!;
}

export interface SearchGroupedResult {
  category: PublicSearchCategory;
  items: PublicSearchIndexItem[];
}

export function searchPublicMarketingIndex(
  rawQuery: string,
  limitPerGroup = 4,
): {
  query: string;
  totalCount: number;
  groups: SearchGroupedResult[];
  flatItems: PublicSearchIndexItem[];
} {
  const index = buildPublicMarketingSearchIndex();
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return { query: "", totalCount: 0, groups: [], flatItems: [] };
  }

  const queryLower = trimmed.toLowerCase();
  const queryTokens = queryLower.split(/\s+/).filter(Boolean);

  const scored: Array<{ item: PublicSearchIndexItem; score: number }> = [];

  for (const item of index) {
    const titleLower = item.title.toLowerCase();
    const titleHiLower = (item.titleHi ?? "").toLowerCase();
    const descLower = item.description.toLowerCase();
    const keywordsJoined = item.keywords.join(" ").toLowerCase();

    let score = 0;

    if (titleLower === queryLower || titleHiLower === queryLower) {
      score += 120;
    } else if (titleLower.includes(queryLower) || titleHiLower.includes(queryLower)) {
      score += 70;
    }

    if (keywordsJoined.includes(queryLower)) score += 45;
    if (descLower.includes(queryLower)) score += 30;

    const hayWords = `${titleLower} ${titleHiLower} ${keywordsJoined}`
      .split(/[\s\-—,/()]+/)
      .filter((w) => w.length >= 3);

    for (const token of queryTokens) {
      if (titleLower.includes(token) || titleHiLower.includes(token)) {
        score += 22;
      } else if (keywordsJoined.includes(token)) {
        score += 14;
      } else if (descLower.includes(token)) {
        score += 8;
      } else if (token.length >= 4) {
        const fuzzy = hayWords.some(
          (w) => w.length >= 4 && boundedLevenshtein(token, w, token.length >= 6 ? 2 : 1) <= 2,
        );
        if (fuzzy) score += 9;
      }
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const order: readonly PublicSearchCategory[] = [
    "Products",
    "Documentation",
    "Academy",
    "Tools",
    "Features",
    "Changelog",
    "Company",
    "Templates",
    "Help",
    "Resources",
  ];

  const groups: SearchGroupedResult[] = [];
  const flatItems: PublicSearchIndexItem[] = [];

  for (const category of order) {
    const matches = scored
      .filter((s) => s.item.category === category)
      .slice(0, limitPerGroup)
      .map((s) => s.item);

    if (matches.length > 0) {
      groups.push({ category, items: matches });
      flatItems.push(...matches);
    }
  }

  return {
    query: trimmed,
    totalCount: flatItems.length,
    groups,
    flatItems,
  };
}
