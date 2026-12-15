import type { MarketingFeatureStatus } from "@/features/marketing/config/marketing-config";
import type { LocalizedText } from "@/features/marketing/localization";

export type TourChapterId =
  | "administration"
  | "academics"
  | "attendance"
  | "fees"
  | "lms"
  | "website"
  | "mobile"
  | "automation"
  | "analytics"
  | "rbac";

export type TourAudienceRoleId =
  | "all"
  | "owner"
  | "principal"
  | "administrator"
  | "teacher"
  | "parent";

export interface TourChapterEntry {
  id: TourChapterId;
  number: string;
  title: LocalizedText;
  status: MarketingFeatureStatus;
  problem: LocalizedText;
  workflow: LocalizedText;
  outcome: LocalizedText;
  visualPoints: readonly LocalizedText[];
  relatedHref: string;
  interactiveRoute: string;
  interactiveLabel: LocalizedText;
}

export const TOUR_AUDIENCE_ROLES: readonly {
  id: TourAudienceRoleId;
  label: LocalizedText;
  subtitle: LocalizedText;
  chapterIds: readonly TourChapterId[];
}[] = [
  {
    id: "all",
    label: { en: "Full 10-Chapter Tour", hi: "संपूर्ण 10-अध्याय यात्रा" },
    subtitle: { en: "Complete campus architecture walkthrough", hi: "पूरे डिजिटल परिसर की वास्तुकला" },
    chapterIds: [
      "administration",
      "academics",
      "attendance",
      "fees",
      "lms",
      "website",
      "mobile",
      "automation",
      "analytics",
      "rbac",
    ],
  },
  {
    id: "owner",
    label: { en: "School Owner", hi: "विद्यालय संचालक" },
    subtitle: { en: "Governance, fee control, brand websites & multi-campus analytics", hi: "शासन, शुल्क नियंत्रण एवं ब्रांड वेबसाइट" },
    chapterIds: ["administration", "fees", "website", "automation", "analytics", "rbac"],
  },
  {
    id: "principal",
    label: { en: "Principal", hi: "प्रधानाचार्य" },
    subtitle: { en: "Academic rigor, attendance registers, classroom quality & publishing approvals", hi: "शिक्षण गुणवत्ता, उपस्थिति एवं वेबसाइट अनुमोदन" },
    chapterIds: ["administration", "academics", "attendance", "lms", "website", "analytics", "rbac"],
  },
  {
    id: "administrator",
    label: { en: "Administrator", hi: "प्रशासक" },
    subtitle: { en: "Admissions, section setups, attendance registers & fee operations", hi: "प्रवेश, कक्षाएँ, उपस्थिति और शुल्क डेस्क" },
    chapterIds: ["administration", "academics", "attendance", "fees", "automation", "rbac"],
  },
  {
    id: "teacher",
    label: { en: "Teacher", hi: "शिक्षक" },
    subtitle: { en: "Timetables, assigned rosters, homework rubrics & moderated marks", hi: "समय-सारणी, उपस्थिति पंजी व गृहकार्य" },
    chapterIds: ["academics", "attendance", "lms", "analytics", "rbac"],
  },
  {
    id: "parent",
    label: { en: "Parent / Guardian", hi: "अभिभावक" },
    subtitle: { en: "Daily attendance updates, clear receipts, website notices & family apps", hi: "उपस्थिति, शुल्क रसीद व पारिवारिक ऐप" },
    chapterIds: ["attendance", "fees", "lms", "website", "mobile"],
  },
] as const;

export const TOUR_CHAPTERS: readonly TourChapterEntry[] = [
  {
    id: "administration",
    number: "01",
    title: { en: "School Administration", hi: "विद्यालय प्रशासन" },
    status: "AVAILABLE",
    problem: {
      en: "Enquiry forms, admitted dossiers, and branch records drift across scattered spreadsheets at term start.",
      hi: "सत्र की शुरुआत में प्रवेश आवेदन और छात्र रिकॉर्ड अलग-अलग फ़ाइलों में बिखरे रहते हैं।",
    },
    workflow: {
      en: "Convert reviewed admission dossiers directly into enrolled cohorts locked by active academic session and campus branch.",
      hi: "सत्यापित प्रवेश आवेदनों को सीधे सक्रिय सत्र व शाखा-लॉक किए गए नामांकन में बदलें।",
    },
    outcome: {
      en: "One institutional source of truth preventing accidental edits to past academic years.",
      hi: "पिछले शैक्षणिक वर्षों के सुरक्षित लॉक के साथ एक विश्वसनीय छात्र रजिस्टर।",
    },
    visualPoints: [
      { en: "Branch context switcher keeps sibling campuses distinct", hi: "शाखा स्विचर विभिन्न परिसरों को अलग रखता है" },
      { en: "Academic session read-only locks guard alumni archives", hi: "बंद शैक्षणिक सत्र सुरक्षित रहते हैं" },
      { en: "Guardian identity links explicitly verified per learner", hi: "अभिभावक संबंध स्पष्ट रूप से सत्यापित होते हैं" },
    ],
    relatedHref: "/products/school-erp",
    interactiveRoute: "/demo/school",
    interactiveLabel: { en: "Try Admin Admissions in Live Demo", hi: "लाइव डेमो में प्रवेश देखें" },
  },
  {
    id: "academics",
    number: "02",
    title: { en: "Academic Management", hi: "शैक्षणिक प्रबंधन" },
    status: "AVAILABLE",
    problem: {
      en: "Classroom double-bookings and manual exam mark sheets slow down results publishing every term.",
      hi: "कक्षाओं का दोहराव और मैन्युअल अंक-पत्र परीक्षा परिणाम प्रकाशन को धीमा कर देते हैं।",
    },
    workflow: {
      en: "Organize subjects, run automated clash detection across periods, track marks moderation, and keep absent assessments distinct from 0.",
      hi: "समय-सारणी टकराव की जाँच करें और अनुपस्थित अंक को शून्य से अलग रखते हुए परिणाम सत्यापित करें।",
    },
    outcome: {
      en: "Conflict-free schedules and audited academic transcripts released solely after principal sign-off.",
      hi: "बिना टकराव की समय-सारणी और प्रमाणित परीक्षा परिणाम।",
    },
    visualPoints: [
      { en: "Timetable conflict checks block double-assigned classrooms", hi: "डबल-बुकिंग रोकने वाली समय-सारणी जाँच" },
      { en: "Published vs Draft moderation gate protects incomplete grades", hi: "प्रकाशन-पूर्व अनुमोदन गेट" },
      { en: "Longitudinal progress cards tied cleanly to subject syllabi", hi: "विषय-वार प्रगति पत्र" },
    ],
    relatedHref: "/products/examinations",
    interactiveRoute: "/demo/school",
    interactiveLabel: { en: "Inspect Academic Sandbox", hi: "शैक्षणिक सैंडबॉक्स देखें" },
  },
  {
    id: "attendance",
    number: "03",
    title: { en: "Attendance Registers", hi: "दैनिक उपस्थिति पंजी" },
    status: "AVAILABLE",
    problem: {
      en: "Traditional sheets conflate unmarked homerooms with real student absences, eroding trust with parents.",
      hi: "कई प्रणालियाँ अन-चिह्नित (Unmarked) छात्रों को गलत रूप से अनुपस्थित गिन लेती हैं।",
    },
    workflow: {
      en: "Faculty mark Present, Absent, Late, or Approved Leave cleanly while unrecorded periods retain explicit Unmarked state.",
      hi: "उपस्थित, अनुपस्थित, विलंब व अवकाश दर्ज होते हैं; बिना भरी प्रविष्टि स्पष्ट अन-चिह्नित रहती है।",
    },
    outcome: {
      en: "Honest daily registers with full post-submission correction history per teacher seat.",
      hi: "शिक्षक संशोधन इतिहास सहित सटीक दैनिक उपस्थिति रिपोर्ट।",
    },
    visualPoints: [
      { en: "Unmarked never silently collapses into Absent", hi: "Unmarked कभी अपने आप अनुपस्थित नहीं बनता" },
      { en: "Class-allocation lock restricts edits to assigned teachers", hi: "केवल निर्धारित शिक्षक ही कक्षा संशोधित करते हैं" },
      { en: "Staff leave approvals feed directly into substitution view", hi: "अवकाश स्वीकृतियाँ प्रतिस्थापन दृश्य से जुड़ती हैं" },
    ],
    relatedHref: "/products/attendance",
    interactiveRoute: "/demo/school",
    interactiveLabel: { en: "Test Period Register in Demo", hi: "उपस्थिति पंजी का परीक्षण करें" },
  },
  {
    id: "fees",
    number: "04",
    title: { en: "Fees & Double-Entry Finance", hi: "शुल्क एवं बहीखाता" },
    status: "AVAILABLE",
    problem: {
      en: "Floating-point spreadsheet rounding and disconnected receipt books cause recurring reconciliation audits.",
      hi: "रसीद पुस्तकों और लेखांकन में अंतर से लेखा मिलान में कठिनाई होती है।",
    },
    workflow: {
      en: "Compute installment schedules, concessions, and official receipts in exact integer minor units (paise) coupled to balanced double-entry journals.",
      hi: "पूर्णांक पैसे (Minor Units) में शुल्क गणना और संतुलित डबल-एंट्री जर्नल प्रविष्टि।",
    },
    outcome: {
      en: "Zero rounding drift and verifiable separation between SaaS billing and school fee ledgers.",
      hi: "शून्य राउंडिंग त्रुटि और स्पष्ट रसीद इतिहास।",
    },
    visualPoints: [
      { en: "Exact integer arithmetic eliminates decimal rounding drift", hi: "दशमलव त्रुटि से पूर्ण सुरक्षा" },
      { en: "Every tuition collection balances debit/credit accounts", hi: "प्रत्येक शुल्क प्राप्ति संतुलित लेखा जोड़े बनाती है" },
      { en: "Receipt numbers generated monotonically without gaps", hi: "क्रमबद्ध सुरक्षित रसीद संख्याएँ" },
    ],
    relatedHref: "/products/finance",
    interactiveRoute: "/tools/fee-calculator",
    interactiveLabel: { en: "Open Fee Arithmetic Calculator", hi: "शुल्क कैलकुलेटर खोलें" },
  },
  {
    id: "lms",
    number: "05",
    title: { en: "Learning Management (LMS)", hi: "डिजिटल शिक्षण प्रणाली" },
    status: "AVAILABLE",
    problem: {
      en: "Study documents and homework photos vanish inside personal messaging threads without revision control.",
      hi: "अध्ययन सामग्री और गृहकार्य चैट समूहों में खो जाते हैं और मूल्यांकन ट्रैक नहीं होता।",
    },
    workflow: {
      en: "Organize subject modules, track numbered homework submissions & teacher rubrics, and deliver server-timed objective assessments.",
      hi: "विषय इकाइयाँ व्यवस्थित करें, गृहकार्य मूल्यांकन ट्रैक करें और समयबद्ध क्विज़ संचालित करें।",
    },
    outcome: {
      en: "Structured digital classrooms inside private storage accessible by verified students and faculty only.",
      hi: "केवल सत्यापित छात्रों व शिक्षकों के लिए सुरक्षित डिजिटल कक्षाएँ।",
    },
    visualPoints: [
      { en: "Parent views never submit student quizzes", hi: "अभिभावक छात्र की परीक्षा में हस्तक्षेप नहीं कर सकते" },
      { en: "Server-computed submission deadlines remain tamper-resistant", hi: "सर्वर समय द्वारा नियंत्रित कार्य जमा सीमा" },
      { en: "Private study attachments stay behind signed access checks", hi: "दस्तावेज़ निजी स्टोरेज में सुरक्षित रहते हैं" },
    ],
    relatedHref: "/products/lms",
    interactiveRoute: "/demo/school",
    interactiveLabel: { en: "Switch to Teacher & Student Views", hi: "शिक्षक व छात्र दृश्य देखें" },
  },
  {
    id: "website",
    number: "06",
    title: { en: "School Website Studio", hi: "स्कूल वेबसाइट स्टूडियो" },
    status: "AVAILABLE",
    problem: {
      en: "Schools depend on external contractors for weeks just to update admission notices or academic calendars.",
      hi: "सूचना बदलने के लिए विद्यालयों को बाहरी डेवलपर पर निर्भर रहना पड़ता है।",
    },
    workflow: {
      en: "Pick from 20 verified institutional templates, edit drafts safely, submit for principal approval, and publish onto a custom school domain.",
      hi: "20 विद्यालय टेम्पलेट चुनें, ड्राफ्ट संपादित करें और अनुमोदन के बाद कस्टम डोमेन पर प्रकाशित करें।",
    },
    outcome: {
      en: "Drafts remain isolated under PostgreSQL RLS until approved for live public publication.",
      hi: "स्वीकृति से पहले ड्राफ्ट पृष्ठ सार्वजनिक रूप से पूरी तरह गुप्त रहते हैं।",
    },
    visualPoints: [
      { en: "20 curated templates tuned for K-12, STEM, Primary & Trusts", hi: "विभिन्न विद्यालय श्रेणियों हेतु 20 टेम्पलेट" },
      { en: "Draft vs Release snapshot separation built into routing", hi: "प्रकाशन-पूर्व स्नैपशॉट सुरक्षा" },
      { en: "Interactive School Studio lets leaders test colors live", hi: "स्कूल स्टूडियो में लाइव रंग व फ़ॉन्ट पूर्वावलोकन" },
    ],
    relatedHref: "/products/website-builder",
    interactiveRoute: "/studio/website",
    interactiveLabel: { en: "Customize Website in Studio", hi: "स्टूडियो में वेबसाइट बनाएँ" },
  },
  {
    id: "mobile",
    number: "07",
    title: { en: "Branded Mobile Applications", hi: "स्कूल-ब्रांडेड मोबाइल ऐप" },
    status: "PREVIEW",
    problem: {
      en: "Generic vendor apps dilute school identity and complicate iPhone web installation for busy parents.",
      hi: "सामान्य वेंडर ऐप विद्यालय की पहचान कमज़ोर करते हैं और परिवारों को भ्रमित करते हैं।",
    },
    workflow: {
      en: "Configure per-school colorways and crests once for signed Android APKs distributed on the school’s domain and Safari home-screen iPhone PWAs.",
      hi: "एंड्रॉइड APK कॉन्सेप्ट व आईफोन सफारी PWA पहचान को एक ही स्थान से कॉन्फ़िगर करें (आर्किटेक्चर प्रीव्यू)।",
    },
    outcome: {
      en: "Consistent school-first identity — clearly disclosed as Architecture Preview while Android signing infrastructure finalizes.",
      hi: "पूर्ण पारदर्शिता के साथ आर्किटेक्चर प्रीव्यू लेबल सहित ब्रांडेड मोबाइल अनुभव।",
    },
    visualPoints: [
      { en: "Android signed APK package scoped by school code", hi: "विद्यालय कोड आधारित एंड्रॉइड पैकेज पहचान" },
      { en: "iPhone Safari Add-to-Home-Screen PWA manifest (no fake IPA)", hi: "आईफोन सफारी PWA मार्गदर्शन" },
      { en: "Ten functional role screens previewable in Studio", hi: "स्टूडियो में 10 स्क्रीन का लाइव पूर्वावलोकन" },
    ],
    relatedHref: "/products/mobile-apps",
    interactiveRoute: "/studio/mobile-app",
    interactiveLabel: { en: "Preview Android & iPhone Studio", hi: "मोबाइल स्टूडियो खोलें" },
  },
  {
    id: "automation",
    number: "08",
    title: { en: "Condition-Guarded Automation", hi: "नियम-आधारित स्वचालन" },
    status: "AVAILABLE",
    problem: {
      en: "Fragile scripts send duplicate fee reminders or message unverified guardians indiscriminately.",
      hi: "अनियंत्रित स्क्रिप्ट दोहरे संदेश भेज देती हैं या सहमति नियमों का उल्लंघन करती हैं।",
    },
    workflow: {
      en: "Define graph rules executed on isolated Redis + BullMQ queues respecting opt-in consent, schedule windows, and template validation.",
      hi: "सहमति नियमों और कतार सुरक्षा के साथ नियम-आधारित वर्कफ़्लो चलाएँ।",
    },
    outcome: {
      en: "Reliable background processing with clear delivery logs and zero unintended public blasts.",
      hi: "स्पष्ट डिलीवरी लॉग के साथ भरोसेमंद पृष्ठभूमि संचालन।",
    },
    visualPoints: [
      { en: "Condition gates pause rules when invoices settle early", hi: "भुगतान होते ही अनुवर्ती संदेश रुक जाते हैं" },
      { en: "Explicit guardian opt-in checks before external adapters run", hi: "बाह्य संदेश से पहले सहमति सत्यापन" },
      { en: "Audited execution history per campus event", hi: "प्रत्येक घटना का ऑडिट इतिहास" },
    ],
    relatedHref: "/products/automation",
    interactiveRoute: "/compare",
    interactiveLabel: { en: "Compare Automation Architecture", hi: "स्वचालन तुलना देखें" },
  },
  {
    id: "analytics",
    number: "09",
    title: { en: "Institutional Analytics & Exports", hi: "संस्थागत विश्लेषण एवं रिपोर्ट" },
    status: "AVAILABLE",
    problem: {
      en: "Principals wait days for office clerks to aggregate CSV sheets prone to spreadsheet formula injection.",
      hi: "रिपोर्ट तैयार करने में कई दिन लगते हैं और CSV फ़ाइलों में सुरक्षा जोखिम होते हैं।",
    },
    workflow: {
      en: "Read real-time attendance, fee aging, and academic progress inside role-scoped views backed by formula-escaped export generation.",
      hi: "भूमिका-आधारित डैशबोर्ड में वास्तविक समय के आँकड़े देखें और सुरक्षित एक्सपोर्ट प्राप्त करें।",
    },
    outcome: {
      en: "Fast institutional visibility constrained accurately to branch and user authorization.",
      hi: "शाखा और अनुमति सीमाओं के भीतर त्वरित और सुरक्षित रिपोर्टिंग।",
    },
    visualPoints: [
      { en: "Formula prefix escaping protects spreadsheet exports", hi: "स्प्रेडशीट फ़ॉर्मूला इंजेक्शन सुरक्षा" },
      { en: "Zero fabrication: missing metrics stay explicitly unavailable", hi: "अनुपलब्ध डेटा के लिए स्पष्ट सूचना" },
      { en: "Consistent role scoping across charts and downloadable tables", hi: "चार्ट व तालिकाओं में समान भूमिका नियंत्रण" },
    ],
    relatedHref: "/products/analytics",
    interactiveRoute: "/tools/readiness",
    interactiveLabel: { en: "Measure School Digital Readiness", hi: "डिजिटल तैयारी मापें" },
  },
  {
    id: "rbac",
    number: "10",
    title: { en: "Role-Based Access & Tenant Isolation", hi: "भूमिका-आधारित सुरक्षा एवं अलगाव" },
    status: "AVAILABLE",
    problem: {
      en: "Client-side UI hiding leaves student dossiers or salary tables exposed if APIs trust browser tenant IDs.",
      hi: "कमज़ोर अनुमति जाँच से छात्र विवरण या वेतन डेटा असुरक्षित हो सकता है।",
    },
    workflow: {
      en: "Combine verified session membership, non-owner PostgreSQL runtime roles, and row-level tenant policies enforcing isolation across every query.",
      hi: "प्रत्येक क्वेरी पर PostgreSQL RLS और सर्वर-सत्यापित भूमिका जाँच लागू करें।",
    },
    outcome: {
      en: "Defensible child safeguarding, strict payroll secrecy, and separation between school ERP and platform ops.",
      hi: "मज़बूत छात्र सुरक्षा और पूर्ण मल्टी-टेनेंट डेटा अलगाव।",
    },
    visualPoints: [
      { en: "Non-owner PostgreSQL runtime never bypasses Row Level Security", hi: "PostgreSQL RLS कभी बायपास नहीं होता" },
      { en: "Super Admin stays sealed outside tenant school workflows", hi: "सुपर एडमिन विद्यालय संचालन से पृथक रहता है" },
      { en: "Signed short-lived URLs protect student documents & receipts", hi: "निजी दस्तावेज़ हस्ताक्षरित मार्गों से सुरक्षित रहते हैं" },
    ],
    relatedHref: "/security",
    interactiveRoute: "/demo/school",
    interactiveLabel: { en: "Inspect RBAC Policies in Demo", hi: "लाइव डेमो में सुरक्षा देखें" },
  },
] as const;
