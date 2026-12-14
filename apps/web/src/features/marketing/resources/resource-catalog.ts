export interface ResourceCategoryInfo {
  slug: string;
  label: string;
  description: string;
}

export const resourceCategories: readonly ResourceCategoryInfo[] = [
  { slug: "school-management", label: "School Management", description: "Governance, operations, and institutional coordination." },
  { slug: "educational-technology", label: "Educational Technology", description: "Architectural fundamentals behind sustainable school software." },
  { slug: "digital-school-websites", label: "Digital School Websites", description: "Publishing custom-domain institutional websites." },
  { slug: "school-applications", label: "School Applications", description: "Branded Android APK and Safari Web App architecture." },
  { slug: "admissions", label: "Admissions", description: "Transparent inquiry intake and cohort conversion workflows." },
  { slug: "fees-accounting", label: "Fees & Accounting", description: "Minor-unit tuition billing paired with double-entry ledgers." },
  { slug: "academic-management", label: "Academic Management", description: "Timetables, attendance states, and examination moderation." },
  { slug: "school-automation", label: "School Automation", description: "Condition-guarded follow-ups respecting consent rules." },
  { slug: "product-updates", label: "Product Updates", description: "Milestone announcements across the Arclivo suite." },
  { slug: "guides-resources", label: "Guides & Resources", description: "Practical playbooks for principals and implementation coordinators." },
];

export interface ResourceArticleEntry {
  slug: string;
  categorySlug: string;
  title: string;
  subtitle: string;
  summary: string;
  byline: string;
  publishedAt: string;
  readingMinutes: number;
  featured?: boolean;
  status: "PUBLISHED" | "DRAFT";
  relatedProducts: readonly { label: string; href: string }[];
  sections: readonly { id: string; heading: string; paragraphs: readonly string[] }[];
}

/**
 * 12 original institutional articles requested in Phase 3 Section 38.
 * Published items render in `/resources` and `/resources/[slug]`.
 * DRAFT items remain strictly hidden from public lists & slug lookups until published via CMS review.
 */
export const editorialResourceCatalog: readonly ResourceArticleEntry[] = [
  {
    slug: "practical-guide-to-digital-school-management",
    categorySlug: "school-management",
    title: "A Practical Guide to Digital School Management",
    subtitle: "Moving from disconnected registers and message threads to one shared campus record.",
    summary:
      "How school owners and principals evaluate core ERP foundations—covering admissions, academics, finance, and safeguarding—without disrupting live terms.",
    byline: "Arclivo Editorial Team",
    publishedAt: "2026-12-01",
    readingMinutes: 6,
    featured: true,
    status: "PUBLISHED",
    relatedProducts: [
      { label: "School ERP Command Center", href: "/products/school-erp" },
      { label: "For Single Schools", href: "/solutions/schools" },
    ],
    sections: [
      {
        id: "shared-foundation",
        heading: "Start With Shared Data, Not Extra Spreadsheets",
        paragraphs: [
          "Most operational friction in schools does not stem from missing software; it stems from maintaining three conflicting copies of a student's enrollment details across the admissions register, attendance sheet, and fee ledger.",
          "Before configuring automated notices or websites, establish one authoritative record boundary where class enrollments, guardian relationships, and fee categories reference one single institutional directory.",
        ],
      },
      {
        id: "governance-first",
        heading: "Keep Roles Explicit From Day One",
        paragraphs: [
          "Digital maturity requires role boundaries that protect both teachers and families. Educators need quiet classrooms and fast attendance registers—never buried inside accounting ledgers or configuration screens.",
          "Using server-verified permissions ensures section advisors, academic moderators, bursars, and branch principals interact cleanly within their exact campus mandate.",
        ],
      },
    ],
  },
  {
    slug: "how-to-evaluate-school-erp-software",
    categorySlug: "educational-technology",
    title: "How to Evaluate School ERP Software Without Marketing Hype",
    subtitle: "Six concrete technical questions trustees should ask before signing multi-year contracts.",
    summary:
      "Distinguish true multi-tenant database isolation, integer financial accuracy, and role security from superficial dashboard screenshots.",
    byline: "Arclivo Architecture Group",
    publishedAt: "2026-12-02",
    readingMinutes: 7,
    featured: true,
    status: "PUBLISHED",
    relatedProducts: [
      { label: "Fees & Accounting", href: "/products/finance" },
      { label: "Security & Trust Center", href: "/security" },
    ],
    sections: [
      {
        id: "financial-precision",
        heading: "Verify Integer Arithmetic Over Receipt Templates",
        paragraphs: [
          "Ask whether student fee installments, sibling concessions, and double-entry general ledger entries share one atomic posting transaction. Cosmetic invoice generators break down quickly once partial payments or refunds enter circulation.",
        ],
      },
      {
        id: "isolation-check",
        heading: "Ask How Student Files Stay Isolated",
        paragraphs: [
          "Inspect whether private student birth certificates and teacher salary documents are served via authenticated permission checks rather than guessable public links.",
        ],
      },
    ],
  },
  {
    slug: "building-a-professional-school-website",
    categorySlug: "digital-school-websites",
    title: "Building a Professional School Website Parents Actually Trust",
    subtitle: "Organizing statutory clarity, campus admissions, and safe updates without external agencies.",
    summary:
      "Design clarity, clear navigation, draft review gates, and mobile readability tailored to prospective parents researching admissions.",
    byline: "Arclivo Design Studio",
    publishedAt: "2026-12-04",
    readingMinutes: 5,
    status: "PUBLISHED",
    relatedProducts: [
      { label: "Website Design Studio", href: "/products/website-builder" },
      { label: "Template Gallery", href: "/templates" },
    ],
    sections: [
      {
        id: "editorial-clarity",
        heading: "Prioritize Calm Navigation Over Flashing Banners",
        paragraphs: [
          "Prospective families visit a school website for three concrete facts: curriculum affiliation, admissions calendar dates, and transparent campus ethos. Clear editorial typography and fast mobile pages serve parents far better than heavy carousels.",
        ],
      },
      {
        id: "approval-workflow",
        heading: "Protect Public Pages With Review Gates",
        paragraphs: [
          "Keeping communications coordinator drafts cleanly separated from the live published release lets principals review announcements calmly prior to publication.",
        ],
      },
    ],
  },
  {
    slug: "android-apk-and-iphone-pwa-explained",
    categorySlug: "school-applications",
    title: "Android APK and iPhone Safari PWA Distribution Explained",
    subtitle: "Why direct school website distribution helps schools keep independent identity.",
    summary:
      "Understand how direct signed Android packages and Safari Home Screen web apps provide school-branded presence without public consumer store fragmentation.",
    byline: "Arclivo Mobile Architecture",
    publishedAt: "2026-12-06",
    readingMinutes: 6,
    status: "PUBLISHED",
    relatedProducts: [
      { label: "Mobile Apps Suite (Preview)", href: "/products/mobile-apps" },
      { label: "Solutions for School Groups", href: "/solutions/school-groups" },
    ],
    sections: [
      {
        id: "dual-platforms",
        heading: "Two Platforms, Honest Native Mechanics",
        paragraphs: [
          "On Android devices, verified institutions host signed APK downloads directly from their approved school website download portal (subject to build SDK provisioning and Android security verification). On iPhone, Safari supports clean Add to Home Screen web apps running directly inside the school's domain origin without requiring fake IPA bundles.",
        ],
      },
    ],
  },
  {
    slug: "improving-student-attendance-administration",
    categorySlug: "academic-management",
    title: "Improving Student Attendance Administration With Explicit States",
    subtitle: "Why distinguishing unmarked periods from confirmed absences stops unnecessary parent alarm.",
    summary:
      "Structure daily homeroom registers, medical leaves, late arrivals, and retrospective audit corrections cleanly.",
    byline: "Arclivo Academic Operations",
    publishedAt: "2026-12-08",
    readingMinutes: 5,
    status: "PUBLISHED",
    relatedProducts: [
      { label: "Attendance & Leave", href: "/products/attendance" },
      { label: "Automation Canvas", href: "/products/automation" },
    ],
    sections: [
      {
        id: "unmarked-distinction",
        heading: "Never Coerce Blank Rows Into Absences",
        paragraphs: [
          "When a teacher is delayed covering homeroom or substitutes have just stepped in, marking blank attendance rows automatically as 'Absent' creates panic across guardian phones. Treating UNMARKED explicitly eliminates false alerts.",
        ],
      },
    ],
  },
  {
    slug: "managing-school-fee-records",
    categorySlug: "fees-accounting",
    title: "Managing School Fee Records & Double-Entry Reconciliation",
    subtitle: "Connecting parent invoices, concessions, payment settlements, and school ledgers cleanly.",
    summary:
      "An operational look at fee schedule governance, preventing duplicate gateway webhooks, and separating school collections from SaaS charges.",
    byline: "Arclivo Finance Group",
    publishedAt: "2026-12-10",
    readingMinutes: 6,
    status: "PUBLISHED",
    relatedProducts: [
      { label: "Fees & Accounting", href: "/products/finance" },
      { label: "Analytics & Reports", href: "/products/analytics" },
    ],
    sections: [
      {
        id: "settled-only-receipts",
        heading: "Issue Receipts Only Upon Verified Settlement",
        paragraphs: [
          "Official sequential PDF receipts must tie cleanly to confirmed payment settlements and posted double-entry ledger entries—never to draft fee proformas.",
        ],
      },
    ],
  },
  // Remaining 6 planned editorial articles kept safely as unpublished DRAFTs until authorized editorial publication:
  {
    slug: "organizing-school-admission-workflows",
    categorySlug: "admissions",
    title: "Organizing School Admission Workflows From Enquiry to Enrollment",
    subtitle: "Draft editorial guide on admissions stage transitions.",
    summary: "Structured admissions intake, guardian verification, and seat placement workflows.",
    byline: "Arclivo Editorial Team",
    publishedAt: "2026-12-14",
    readingMinutes: 5,
    status: "DRAFT",
    relatedProducts: [{ label: "School ERP", href: "/products/school-erp" }],
    sections: [{ id: "draft", heading: "Editorial Draft", paragraphs: ["Pending editorial sign-off prior to publication."] }],
  },
  {
    slug: "connecting-parents-and-teachers-digitally",
    categorySlug: "guides-resources",
    title: "Connecting Parents and Teachers Digitally Without Burnout",
    subtitle: "Draft guide on quiet institutional communication schedules.",
    summary: "Replacing ad-hoc late-night chat groups with structured portal messages.",
    byline: "Arclivo Editorial Team",
    publishedAt: "2026-12-14",
    readingMinutes: 5,
    status: "DRAFT",
    relatedProducts: [{ label: "Learning Management", href: "/products/lms" }],
    sections: [{ id: "draft", heading: "Editorial Draft", paragraphs: ["Pending editorial sign-off prior to publication."] }],
  },
  {
    slug: "planning-a-school-data-migration",
    categorySlug: "guides-resources",
    title: "Planning a Clean School Data Migration Between Terms",
    subtitle: "Draft implementation playbook.",
    summary: "Checklist for cleansing student IDs, guardian phone mappings, and opening fee balances.",
    byline: "Arclivo Implementation Team",
    publishedAt: "2026-12-14",
    readingMinutes: 7,
    status: "DRAFT",
    relatedProducts: [{ label: "For Single Schools", href: "/solutions/schools" }],
    sections: [{ id: "draft", heading: "Editorial Draft", paragraphs: ["Pending editorial sign-off prior to publication."] }],
  },
  {
    slug: "understanding-role-based-school-access",
    categorySlug: "school-management",
    title: "Understanding Role-Based Access Control Across Campuses",
    subtitle: "Draft technical primer for school coordinators.",
    summary: "How branch, class, subject, and verified guardian policies bound daily portal access.",
    byline: "Arclivo Security Team",
    publishedAt: "2026-12-14",
    readingMinutes: 6,
    status: "DRAFT",
    relatedProducts: [{ label: "Trust Center", href: "/security" }],
    sections: [{ id: "draft", heading: "Editorial Draft", paragraphs: ["Pending editorial sign-off prior to publication."] }],
  },
  {
    slug: "reducing-repetitive-administrative-work",
    categorySlug: "school-automation",
    title: "Reducing Repetitive Administrative Work With Guarded Workflows",
    subtitle: "Draft operations essay.",
    summary: "Setting up automated absence follow-ups and fee notices responsibly.",
    byline: "Arclivo Editorial Team",
    publishedAt: "2026-12-14",
    readingMinutes: 5,
    status: "DRAFT",
    relatedProducts: [{ label: "Automation Canvas", href: "/products/automation" }],
    sections: [{ id: "draft", heading: "Editorial Draft", paragraphs: ["Pending editorial sign-off prior to publication."] }],
  },
  {
    slug: "preparing-a-school-for-digital-transformation",
    categorySlug: "product-updates",
    title: "Preparing a School Leadership Team for Digital Transformation",
    subtitle: "Draft leadership monograph.",
    summary: "Aligning faculty habits, family orientation, and gradual module rollouts.",
    byline: "Arclivo Editorial Team",
    publishedAt: "2026-12-14",
    readingMinutes: 6,
    status: "DRAFT",
    relatedProducts: [{ label: "For School Groups", href: "/solutions/school-groups" }],
    sections: [{ id: "draft", heading: "Editorial Draft", paragraphs: ["Pending editorial sign-off prior to publication."] }],
  },
];
