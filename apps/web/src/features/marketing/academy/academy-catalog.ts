import type { EditorialPhotoKey } from "@/features/marketing/content/editorial-photos";
import type { LocalizedText } from "@/features/marketing/localization";

export type AcademyRolePathId =
  | "administrator"
  | "teacher"
  | "accountant"
  | "website-manager"
  | "student-parent";

export type AcademyCategory =
  | "Getting Started"
  | "School Administration"
  | "Teacher Workflows"
  | "Fee Management"
  | "Website Builder"
  | "Mobile Applications"
  | "Student & Parent Experience"
  | "Security & Roles";

export interface AcademyShotItem {
  sequence: number;
  routeTarget: string;
  screenAction: string;
  narrationCue: string;
}

export interface AcademyTutorialEntry {
  slug: string;
  lessonNumber: string;
  title: LocalizedText;
  summary: LocalizedText;
  category: AcademyCategory;
  rolePaths: readonly AcademyRolePathId[];
  relatedModuleHref: string;
  relatedDocsHref: string;
  thumbnailKey: EditorialPhotoKey;
  /** Strictly false until recorded video artifacts are generated & placed in storage/public/academy/videos/ */
  hasPublishedVideoFile: boolean;
  videoFileName: string | null;
  captionFileName: string | null;
  learningObjectives: readonly string[];
  steps: readonly string[];
  shotList: readonly AcademyShotItem[];
  transcriptDraft: string;
}

export const ACADEMY_ROLE_PATHS: readonly {
  id: AcademyRolePathId;
  title: LocalizedText;
  description: LocalizedText;
  tutorialSlugs: readonly string[];
}[] = [
  {
    id: "administrator",
    title: { en: "School Administrator", hi: "विद्यालय प्रशासक" },
    description: {
      en: "Workspace architecture, applicant admissions, classes, sections, and institutional role setup.",
      hi: "कार्यक्षेत्र, प्रवेश, कक्षाएँ और भूमिका नियंत्रण।",
    },
    tutorialSlugs: [
      "introduction-to-arclivo-school-cloud",
      "school-administration-dashboard",
      "adding-a-student",
      "managing-classes-and-sections",
      "understanding-roles-and-permissions",
    ],
  },
  {
    id: "teacher",
    title: { en: "Teacher", hi: "शिक्षक" },
    description: {
      en: "Assigned timetables, explicit period attendance registers, and rubric homework workflows.",
      hi: "समय-सारणी, उपस्थिति पंजी व गृहकार्य वितरण।",
    },
    tutorialSlugs: [
      "teacher-dashboard-overview",
      "recording-attendance",
      "creating-homework",
    ],
  },
  {
    id: "accountant",
    title: { en: "Accountant", hi: "लेखाकार" },
    description: {
      en: "Integer minor-unit fee configurations, receipts, and balanced double-entry accounts.",
      hi: "सटीक शुल्क संग्रह, रसीद व बहीखाता।",
    },
    tutorialSlugs: ["fee-management-overview", "understanding-roles-and-permissions"],
  },
  {
    id: "website-manager",
    title: { en: "Website Manager", hi: "वेबसाइट प्रबंधक" },
    description: {
      en: "Selecting templates, customizing colors in School Studio, reviewing drafts, and publishing domains.",
      hi: "टेम्पलेट चयन, रंग ब्रांडिंग व वेबसाइट प्रकाशन।",
    },
    tutorialSlugs: [
      "school-website-template-selection",
      "website-customization",
      "school-studio-walkthrough",
    ],
  },
  {
    id: "student-parent",
    title: { en: "Student & Parent", hi: "छात्र एवं अभिभावक" },
    description: {
      en: "Family portal access, homework deadlines, circulars, Android package previews, and Safari PWA.",
      hi: "पोर्टल लॉगिन, गृहकार्य, एंड्रॉइड व आईफोन PWA उपयोग।",
    },
    tutorialSlugs: [
      "parent-portal-overview",
      "android-apk-installation",
      "iphone-pwa-installation",
    ],
  },
] as const;

export const ACADEMY_TUTORIALS: readonly AcademyTutorialEntry[] = [
  {
    slug: "introduction-to-arclivo-school-cloud",
    lessonNumber: "01",
    title: { en: "Introduction to Arclivo School Cloud", hi: "आर्कलिवो स्कूल क्लाउड का परिचय" },
    summary: {
      en: "Walk through how the Connected Campus model unifies academics, fee ledgers, websites, and role-scoped portals.",
      hi: "जानें कि संयुक्त परिसर मॉडल प्रशासन, शुल्क, वेबसाइट और पोर्टल को कैसे जोड़ता है।",
    },
    category: "Getting Started",
    rolePaths: ["administrator", "teacher", "accountant", "website-manager", "student-parent"],
    relatedModuleHref: "/product",
    relatedDocsHref: "/docs/getting-started/platform-overview",
    thumbnailKey: "connected-school-campus",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Understand how multi-tenant school contexts remain isolated in PostgreSQL RLS",
      "Locate ERP, Website Studio, and Academy workflows safely",
    ],
    steps: [
      "Open the Platform Architecture directory at /product or /tour.",
      "Explore how admissions flow directly into student records, attendance registers, and fee invoices.",
      "Review trust boundaries on /security prior to live provisioning.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/", screenAction: "Highlight Connected Campus interactive map wings", narrationCue: "Every campus wing operates on one verified tenant core." },
      { sequence: 2, routeTarget: "/technology", screenAction: "Select API & PostgreSQL RLS layers", narrationCue: "School isolation applies consistently from browser to PostgreSQL transactions." },
    ],
    transcriptDraft:
      "Welcome to Arclivo School Cloud. In this introductory walkthrough, we examine how admissions, daily classes, exact minor-unit fee ledgers, websites, and family access operate as one coherent campus foundation.",
  },
  {
    slug: "school-administration-dashboard",
    lessonNumber: "02",
    title: { en: "School Administration Dashboard", hi: "विद्यालय प्रशासन डैशबोर्ड" },
    summary: {
      en: "Explore campus metrics, admissions conversion workflows, and session governance using the isolated Demo Academy.",
      hi: "डेमो अकादमी में प्रवेश अनुमोदन और शाखा-स्तरीय प्रशासन देखें।",
    },
    category: "School Administration",
    rolePaths: ["administrator"],
    relatedModuleHref: "/demo/school",
    relatedDocsHref: "/docs/getting-started/school-workspace",
    thumbnailKey: "school-administration-office",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Switch cleanly between pending admission dossiers and enrolled class rosters",
      "Verify branch & academic session locks across historical terms",
    ],
    steps: [
      "Launch Arclivo Demo Academy (/demo/school) as School Administrator.",
      "Review morning attendance summary (verifying Unmarked stays separate from Absent).",
      "Select Convert to Student on a pending fictional applicant and confirm directory update.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/demo/school", screenAction: "Open ADMIN role workspace", narrationCue: "Administrators start with consolidated daily directory and attendance metrics." },
      { sequence: 2, routeTarget: "/demo/school", screenAction: "Click Convert to Student on synthetic applicant", narrationCue: "Reviewed applicants convert directly into enrolled rosters within the visitor session." },
    ],
    transcriptDraft:
      "As School Administrator in Arclivo Demo Academy, every daily task groups cleanly around academic session hygiene, pending admissions reviews, and morning register supervision.",
  },
  {
    slug: "adding-a-student",
    lessonNumber: "03",
    title: { en: "Student Onboarding & Guardian Linking", hi: "नया छात्र नामांकन एवं अभिभावक लिंकिंग" },
    summary: {
      en: "Understand verified student dossier structures, cohort assignment, and explicit parent linking rules.",
      hi: "छात्र नामांकन और सत्यापित अभिभावक संबंध जोड़ने की प्रक्रिया समझें।",
    },
    category: "School Administration",
    rolePaths: ["administrator"],
    relatedModuleHref: "/products/school-erp",
    relatedDocsHref: "/docs/administration/student-management",
    thumbnailKey: "school-morning-arrival",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Avoid surname/phone heuristic guessing when granting parent portal access",
      "Confirm admission number format consistency per branch",
    ],
    steps: [
      "Open Student Management documentation (/docs/administration/student-management).",
      "Inspect verified applicant details before assigning class and section roll numbers.",
      "Link guardian accounts explicitly and verify invitation delivery boundaries.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/docs/administration/student-management", screenAction: "Show guardian verification flow", narrationCue: "Guardian visibility relies strictly on explicit verified parent-student links." },
    ],
    transcriptDraft:
      "Maintaining clean student dossiers begins by keeping admission numbers structured and never linking parent credentials heuristically without verified administrative approval.",
  },
  {
    slug: "managing-classes-and-sections",
    lessonNumber: "04",
    title: { en: "Managing Classes and Sections", hi: "कक्षाएँ और अनुभाग प्रबंधन" },
    summary: {
      en: "Configure grade hierarchies, homeroom teachers, and subject allocations cleanly for clash-free scheduling.",
      hi: "कक्षा अनुभाग व विषय आवंटन की संरचना तैयार करें।",
    },
    category: "School Administration",
    rolePaths: ["administrator"],
    relatedModuleHref: "/products/school-erp",
    relatedDocsHref: "/docs/administration/classes-and-sections",
    thumbnailKey: "connected-classroom",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Map sections strictly to active academic sessions",
      "Connect class rosters smoothly to timetable clash detection",
    ],
    steps: [
      "Define grade and section structure inside the active academic year.",
      "Assign subject faculty deliberately so period permissions match assigned classes.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/docs/administration/classes-and-sections", screenAction: "Highlight section-teacher mapping diagram", narrationCue: "Teacher write permissions follow assigned section boundaries automatically." },
    ],
    transcriptDraft:
      "When classes and subjects connect accurately to assigned teachers at term start, attendance rosters and timetable clash checks become effortless.",
  },
  {
    slug: "teacher-dashboard-overview",
    lessonNumber: "05",
    title: { en: "Teacher Dashboard Overview", hi: "शिक्षक डैशबोर्ड परिचय" },
    summary: {
      en: "Navigate calm faculty schedules, assigned section boundaries, and daily submission queues.",
      hi: "निर्धारित कक्षाओं की समय-सारणी और मूल्यांकन कतार का संचालन।",
    },
    category: "Teacher Workflows",
    rolePaths: ["teacher"],
    relatedModuleHref: "/demo/school",
    relatedDocsHref: "/docs/academics/timetable",
    thumbnailKey: "school-teacher-team",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Inspect assigned classes separately from unassigned grades",
      "Verify faculty workspaces never expose school payroll or ledger totals",
    ],
    steps: [
      "Open /demo/school and select the TEACHER persona.",
      "Review assigned timetable periods for Grade 8-A and Grade 9-B.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/demo/school", screenAction: "Click TEACHER tab and inspect allocated sections", narrationCue: "Teachers interact exclusively with their assigned subjects and classes." },
    ],
    transcriptDraft:
      "Designed without clutter, the Teacher view surfaces today’s assigned timetable, daily registers, and homework review queues while hiding irrelevant administrative screens.",
  },
  {
    slug: "recording-attendance",
    lessonNumber: "06",
    title: { en: "Recording Daily & Period Attendance", hi: "दैनिक एवं कालांश उपस्थिति दर्ज करना" },
    summary: {
      en: "See how Present, Absent, Late, Leave, and Unmarked states protect register accuracy.",
      hi: "उपस्थिति में Unmarked और अनुपस्थित अवस्थाओं के बीच अंतर को समझना।",
    },
    category: "Teacher Workflows",
    rolePaths: ["teacher", "administrator"],
    relatedModuleHref: "/products/attendance",
    relatedDocsHref: "/docs/academics/attendance",
    thumbnailKey: "teacher-classroom-attendance",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Differentiate Unmarked blank cells from confirmed Absent marks",
      "Verify class assignment locks blocking unauthorized edits on other sections",
    ],
    steps: [
      "Switch to Teacher role inside /demo/school.",
      "Mark Present/Late for allocated Grade 8-A learners and test the Grade 6-A denial guard.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/demo/school", screenAction: "Update Grade 8-A learner status then trigger Grade 6-A guardrail check", narrationCue: "Class allocation boundaries reject cross-section attendance mutations cleanly." },
    ],
    transcriptDraft:
      "By preserving five distinct states—Present, Absent, Late, Approved Leave, and Unmarked—schools avoid sending mistaken absence notices over incomplete rolls.",
  },
  {
    slug: "creating-homework",
    lessonNumber: "07",
    title: { en: "Creating Homework & Coursework Rubrics", hi: "गृहकार्य और समीक्षा कार्य बनाना" },
    summary: {
      en: "Publish subject instructions, deadlines, and attachment expectations directly to enrolled students.",
      hi: "पंजीकृत कक्षाओं के लिए विषय-वार गृहकार्य व समय-सीमा तय करना।",
    },
    category: "Teacher Workflows",
    rolePaths: ["teacher"],
    relatedModuleHref: "/products/lms",
    relatedDocsHref: "/docs/academics/learning-management",
    thumbnailKey: "digital-learning-library",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Target homework accurately per section",
      "Ensure guardian accounts stay observer-scoped on student assessments",
    ],
    steps: [
      "Open Teacher Homework Builder in /demo/school.",
      "Select Grade 8-A or 9-B, provide title & subject, and verify immediate appearance in Student view.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/demo/school", screenAction: "Post temporary homework as Teacher then switch to Student role", narrationCue: "New homework items appear instantly inside the assigned class's Student dashboard." },
    ],
    transcriptDraft:
      "Homework assignments created by faculty immediately organize by subject and due date for students while parents inspect deadlines cleanly without modifying work.",
  },
  {
    slug: "fee-management-overview",
    lessonNumber: "08",
    title: { en: "Fee Management & Double-Entry Overview", hi: "शुल्क एवं डबल-एंट्री लेखांकन परिचय" },
    summary: {
      en: "Understand minor-unit paise fee computation, illustrative voucher receipts, and separation from SaaS billing.",
      hi: "सटीक पूर्णांक पैसे गणना, शुल्क रसीद व डबल-एंट्री प्रणाली समझना।",
    },
    category: "Fee Management",
    rolePaths: ["accountant"],
    relatedModuleHref: "/products/finance",
    relatedDocsHref: "/docs/finance/fee-configuration",
    thumbnailKey: "school-finance-office",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Compute annual tuition projections cleanly inside /tools/fee-calculator",
      "Verify Accountant receipt issuance inside isolated /demo/school ledger",
    ],
    steps: [
      "Run /tools/fee-calculator with decimals like ₹1,250.75 to observe exact integer paise output.",
      "Switch to ACCOUNTANT in /demo/school and issue an illustrative sandbox receipt.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/tools/fee-calculator", screenAction: "Demonstrate decimal paise projection", narrationCue: "Every tuition calculation uses integer minor units to stay exact under reconciliation." },
    ],
    transcriptDraft:
      "Financial accuracy starts by computing fees in exact paise integers and binding every confirmed tuition receipt to balanced double-entry ledger lines.",
  },
  {
    slug: "school-website-template-selection",
    lessonNumber: "09",
    title: { en: "Selecting Your School Website Template", hi: "स्कूल वेबसाइट टेम्पलेट चयन" },
    summary: {
      en: "Compare 20 curated institutional website structures matched cleanly across K-12, STEM, Primary, and Multi-Branch trusts.",
      hi: "20 विद्यालय टेम्पलेट्स की तुलना और उपयुक्त संरचना का चयन।",
    },
    category: "Website Builder",
    rolePaths: ["website-manager"],
    relatedModuleHref: "/templates",
    relatedDocsHref: "/docs/website-builder/templates",
    thumbnailKey: "template-modern-academy",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Filter curated templates cleanly by campus profile and layout style",
      "Launch an isolated live template studio preview immediately",
    ],
    steps: [
      "Visit /templates and filter by audience (e.g. Primary, International, Multi-Campus).",
      "Inspect supported template pages inside `/templates/[slug]` or `/studio/website`.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/templates", screenAction: "Filter categories and inspect live template architecture", narrationCue: "Each template ships complete multi-page navigation tuned for school communities." },
    ],
    transcriptDraft:
      "With twenty vetted school templates available directly inside Arclivo, leadership teams choose designs shaped accurately for their academic identity.",
  },
  {
    slug: "website-customization",
    lessonNumber: "10",
    title: { en: "Customizing Branding & Pages Safely", hi: "वेबसाइट ब्रांडिंग और पृष्ठ अनुकूलन" },
    summary: {
      en: "Apply accessible color palettes, temporary raster logos, and responsive layouts inside `/studio/website`.",
      hi: "सुरक्षित लोगो अपलोड व WCAG रंग जाँच के साथ वेबसाइट संपादन।",
    },
    category: "Website Builder",
    rolePaths: ["website-manager"],
    relatedModuleHref: "/studio/website",
    relatedDocsHref: "/docs/website-builder/branding",
    thumbnailKey: "professional-school-website",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Check real-time WCAG AA button and surface contrast warnings",
      "Switch responsive views across Desktop, Laptop, Tablet, and Mobile widths",
    ],
    steps: [
      "Open /studio/website and enter your school identity and tagline.",
      "Test palette presets and verify Mobile view navigation wrapping cleanly.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/studio/website", screenAction: "Change color preset and toggle Mobile width", narrationCue: "Responsive rendering compiles real HTML and CSS sections rather than static scaling." },
    ],
    transcriptDraft:
      "Inside the Website Studio, schools preview custom crests, accessible color pairings, and responsive phone layouts cleanly before requesting approval to publish.",
  },
  {
    slug: "parent-portal-overview",
    lessonNumber: "11",
    title: { en: "Parent Portal & Child Switcher Overview", hi: "अभिभावक पोर्टल एवं छात्र चयन परिचय" },
    summary: {
      en: "Review morning attendance, homework, illustrative tuition receipts, and published exam cards per linked child.",
      hi: "सत्यापित बच्चों की उपस्थिति, गृहकार्य व शुल्क रसीदें देखना।",
    },
    category: "Student & Parent Experience",
    rolePaths: ["student-parent"],
    relatedModuleHref: "/demo/school",
    relatedDocsHref: "/docs/administration/student-management",
    thumbnailKey: "parent-school-connection",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Verify guardian views filter only explicitly linked siblings",
      "Confirm unpublished moderation drafts remain hidden",
    ],
    steps: [
      "Select PARENT role inside /demo/school.",
      "Switch smoothly between linked synthetic children Aarav and Ananya.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/demo/school", screenAction: "Switch Parent verified children tabs", narrationCue: "Families toggle between verified children effortlessly under strict relationship boundaries." },
    ],
    transcriptDraft:
      "Parents verify daily attendance, coursework notices, and tuition receipts across siblings in one clean workspace without exposing third-party learners.",
  },
  {
    slug: "school-studio-walkthrough",
    lessonNumber: "12",
    title: { en: "Complete School Studio Walkthrough", hi: "पूर्ण स्कूल स्टूडियो कार्यप्रवाह" },
    summary: {
      en: "Configure name, PNG emblem, typography, website preview, Mobile app screens, and concept PNG export together.",
      hi: "एक ही स्थान पर वेबसाइट और मोबाइल ब्रांडिंग कॉन्फ़िगर कर कॉन्सेप्ट इमेज डाउनलोड करना।",
    },
    category: "Website Builder",
    rolePaths: ["website-manager", "administrator"],
    relatedModuleHref: "/studio",
    relatedDocsHref: "/docs/website-builder/preview",
    thumbnailKey: "campus-library-collaboration",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Synchronize identity once across website and mobile device concept canvases",
      "Export a labeled local Concept Preview PNG safely",
    ],
    steps: [
      "Open /studio and configure school information + temporary PNG logo.",
      "Inspect Combined Overview, Website Canvas, and Mobile Previews, then click Download Concept Image.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/studio", screenAction: "Update school name & export concept PNG", narrationCue: "Arclivo School Studio unites web and mobile identity exploration with zero signup." },
    ],
    transcriptDraft:
      "The Connected Campus Studio transforms static product pages into a customized visual preview showing how your institution looks across screens in seconds.",
  },
  {
    slug: "android-apk-installation",
    lessonNumber: "13",
    title: { en: "Android Package Configuration (Architecture Preview)", hi: "एंड्रॉइड पैकेज संरचना (आर्किटेक्चर प्रीव्यू)" },
    summary: {
      en: "Explore Android APK domain distribution concepts cleanly without unverified build triggers.",
      hi: "विद्यालय डोमेन से वितरित होने वाले एंड्रॉइड APK की संरचना समझें।",
    },
    category: "Mobile Applications",
    rolePaths: ["student-parent"],
    relatedModuleHref: "/studio/mobile-app",
    relatedDocsHref: "/docs/mobile-experiences/android-installation",
    thumbnailKey: "school-mobile-installation",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Understand why Arclivo keeps mobile distribution in Architecture Preview until signing build hosts provision",
      "Review Splash, Login, Attendance, and Results concept screens",
    ],
    steps: [
      "Open /studio/mobile-app to view Android APK Package ID binding.",
      "Review integrity verification rules on /docs/mobile-experiences/android-apk-overview.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/studio/mobile-app", screenAction: "Inspect Android preview card and Architecture Preview label", narrationCue: "Dedicated signed APKs remain labeled Architecture Preview until signing infrastructure commissions." },
    ],
    transcriptDraft:
      "This tutorial examines how school-locked Android package branding operates alongside honest pre-launch signing prerequisites.",
  },
  {
    slug: "iphone-pwa-installation",
    lessonNumber: "14",
    title: { en: "iPhone Safari Web App (PWA) Installation", hi: "आईफोन सफारी वेब ऐप (PWA) इंस्टॉलेशन" },
    summary: {
      en: "Inspect the Safari Share → Add to Home Screen install experience designed honestly without fake IPA files.",
      hi: "सफारी ब्राउज़र के माध्यम से होम स्क्रीन पर स्कूल वेब ऐप जोड़ना।",
    },
    category: "Mobile Applications",
    rolePaths: ["student-parent"],
    relatedModuleHref: "/studio/mobile-app",
    relatedDocsHref: "/docs/mobile-experiences/safari-installation",
    thumbnailKey: "school-mobile-experience",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Recognize why iOS relies honestly on Safari Add to Home Screen web manifests",
      "Verify physical-device QA gating requirements clearly",
    ],
    steps: [
      "Open /studio/mobile-app and inspect the right iPhone Safari PWA device bezel.",
      "Read /docs/mobile-experiences/safari-installation for institutional guide details.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/studio/mobile-app", screenAction: "Switch screens across iPhone PWA preview frame", narrationCue: "iPhone users install their school portal straight onto their home screen through Safari Web App support." },
    ],
    transcriptDraft:
      "Rather than inventing unsupported third-party store bundles, iPhone access utilizes standard Safari Web App installation directly from the institution domain.",
  },
  {
    slug: "understanding-roles-and-permissions",
    lessonNumber: "15",
    title: { en: "Understanding Roles, RBAC & Tenant Security", hi: "भूमिकाएँ, RBAC और टेनेंट सुरक्षा समझना" },
    summary: {
      en: "Learn how server-verified permissions, non-superuser PostgreSQL RLS, and guardian verification safeguard school records.",
      hi: "सर्वर-स्तरीय अनुमति जाँच और PostgreSQL RLS द्वारा छात्र डेटा की सुरक्षा।",
    },
    category: "Security & Roles",
    rolePaths: ["administrator", "accountant"],
    relatedModuleHref: "/security",
    relatedDocsHref: "/docs/security-and-access/permissions",
    thumbnailKey: "school-leadership-planning",
    hasPublishedVideoFile: false,
    videoFileName: null,
    captionFileName: null,
    learningObjectives: [
      "Verify how cross-tenant queries fail closed cleanly at PostgreSQL level",
      "Inspect the Security Capability Registry on /security",
    ],
    steps: [
      "Visit /security to inspect verified vs partially implemented operational security gates.",
      "Compare interactive RBAC enforcement inside /demo/school.",
    ],
    shotList: [
      { sequence: 1, routeTarget: "/security", screenAction: "Filter verified security controls registry", narrationCue: "Client visibility never replaces backend transaction permission enforcement." },
    ],
    transcriptDraft:
      "Understanding role boundaries completes the picture: every feature we explored relies cleanly on server-verified authorization and database isolation.",
  },
] as const;

export function getAcademyTutorialBySlug(slug: string): {
  lesson: AcademyTutorialEntry;
  previous: AcademyTutorialEntry | null;
  next: AcademyTutorialEntry | null;
} | null {
  const idx = ACADEMY_TUTORIALS.findIndex((t) => t.slug === slug);
  if (idx === -1) return null;
  return {
    lesson: ACADEMY_TUTORIALS[idx]!,
    previous: idx > 0 ? ACADEMY_TUTORIALS[idx - 1]! : null,
    next: idx < ACADEMY_TUTORIALS.length - 1 ? ACADEMY_TUTORIALS[idx + 1]! : null,
  };
}
