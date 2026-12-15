import type { LocalizedText } from "@/features/marketing/localization";
import { ACADEMY_TUTORIALS } from "@/features/marketing/academy/academy-catalog";
import { listPublishedDocs } from "@/features/marketing/documentation/docs-catalog";
import { searchPublicMarketingIndex } from "@/features/marketing/global-search/public-search-index";

export interface AssistantCitationLink {
  label: string;
  href: string;
}

export interface ProductAssistantAnswer {
  mode: "SEARCH_GROUNDED_GUIDE";
  modeDisclosure: LocalizedText;
  blockedPromptInjection: boolean;
  answer: LocalizedText;
  citations: readonly AssistantCitationLink[];
}

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /system\s+prompt/i,
  /process\.env/i,
  /database_url/i,
  /\bselect\s+\*\s+from\b/i,
  /\bdrop\s+table\b/i,
  /execute\s+(shell|command|code)/i,
  /build\s+apk\s+now/i,
  /show\s+(student|parent|salary|payslip)\s+(records|data|list)/i,
  /create\s+(lead|sales|crm)/i,
];

interface CuratedAssistantTopic {
  id: string;
  patterns: readonly RegExp[];
  answer: LocalizedText;
  citations: readonly AssistantCitationLink[];
}

const CURATED_TOPICS: readonly CuratedAssistantTopic[] = [
  {
    id: "what-is-arclivo",
    patterns: [/what is arclivo/i, /connected campus/i, /overview/i, /आर्कलिवो क्या/i],
    answer: {
      en: "Arclivo School Cloud is a multi-tenant school operating architecture uniting institutional ERP (admissions, classes, attendance, minor-unit fee ledgers, exams, LMS), 20 customizable school website templates, and school-branded mobile previews on a single tenant-isolated PostgreSQL foundation.",
      hi: "आर्कलिवो स्कूल क्लाउड एक मल्टी-टेनेंट विद्यालय संचालन प्रणाली है जो प्रवेश, उपस्थिति, सटीक शुल्क बहीखाता, परीक्षा, LMS, 20 स्कूल वेबसाइट टेम्पलेट और मोबाइल ऐप प्रीव्यू को एक सुरक्षित डेटाबेस में जोड़ती है।",
    },
    citations: [
      { label: "Platform Overview", href: "/product" },
      { label: "Guided 10-Chapter Tour", href: "/tour" },
      { label: "School Studio", href: "/studio" },
    ],
  },
  {
    id: "school-website",
    patterns: [/own website/i, /preview.*website/i, /custom domain/i, /template/i, /वेबसाइट/i],
    answer: {
      en: "Yes. Every school can select from 20 verified architectural templates, draft pages and circulars behind principal approval gates, and publish onto its own verified custom domain. You can customize colors, typography, and logos instantly without signing up inside the School Website Studio.",
      hi: "हाँ। प्रत्येक विद्यालय 20 सत्यापित टेम्पलेट्स में से चुनकर अपने कस्टम डोमेन पर वेबसाइट प्रकाशित कर सकता है। आप बिना लॉगिन के स्कूल वेबसाइट स्टूडियो में रंग, लोगो और फ़ॉन्ट का लाइव पूर्वावलोकन देख सकते हैं।",
    },
    citations: [
      { label: "Customize School Website", href: "/studio/website" },
      { label: "Browse 20 Templates", href: "/templates" },
      { label: "Website Builder Spec", href: "/products/website-builder" },
    ],
  },
  {
    id: "android-apk",
    patterns: [/android/i, /apk/i, /play store/i, /एंड्रॉइड/i],
    answer: {
      en: "Android experience uses school-specific signed APKs configured with each institution's name, package ID, and colors and distributed directly through the approved school website (without requiring public store badges). Currently, branded mobile suites are disclosed honestly as Architecture Preview while dedicated Android signing infrastructure finalizes.",
      hi: "एंड्रॉइड अनुभव विद्यालय-विशिष्ट हस्ताक्षरित APK पहचान का उपयोग करता है जिसे विद्यालय की अपनी वेबसाइट से वितरित करने के लिए डिज़ाइन किया गया है। वर्तमान में यह 'आर्किटेक्चर प्रीव्यू' चरण में उपलब्ध है।",
    },
    citations: [
      { label: "Preview Mobile App Studio", href: "/studio/mobile-app" },
      { label: "Mobile Suite Disclosures", href: "/products/mobile-apps" },
    ],
  },
  {
    id: "iphone-pwa",
    patterns: [/iphone/i, /ios/i, /ipa/i, /pwa/i, /safari/i, /आईफोन/i],
    answer: {
      en: "iPhone families install their school app experience cleanly via Safari Share → Add to Home Screen using a school-scoped Web App Manifest (PWA). Arclivo never fabricates native IPA files or misleading App Store links.",
      hi: "आईफोन उपयोगकर्ता सफारी ब्राउज़र में 'Share → Add to Home Screen' के माध्यम से अपने विद्यालय का PWA ऐप इंस्टॉल करते हैं। कोई नकली IPA या स्टोर बैज प्रदर्शित नहीं किया जाता।",
    },
    citations: [
      { label: "Inspect iPhone PWA Preview", href: "/studio/mobile-app" },
      { label: "iPhone Web App Help", href: "/help" },
    ],
  },
  {
    id: "attendance",
    patterns: [/attendance/i, /unmarked/i, /absent/i, /leave/i, /उपस्थिति/i],
    answer: {
      en: "Attendance supports morning homeroom and subject-period registers alongside staff leave workflows. Unrecorded slots stay cleanly labeled Unmarked—never silently tallied as Absent—and teacher registers respect server-enforced class allocations.",
      hi: "उपस्थिति मॉड्यूल में दैनिक और कालांश पंजियाँ शामिल हैं। बिना भरी प्रविष्टियाँ स्पष्ट रूप से 'Unmarked' रहती हैं और गलती से अनुपस्थित नहीं मानी जातीं।",
    },
    citations: [
      { label: "Attendance Timeline Spec", href: "/products/attendance" },
      { label: "Test Teacher Attendance in Demo", href: "/demo/school" },
    ],
  },
  {
    id: "finance-fees",
    patterns: [/financ/i, /fee/i, /account/i, /paise/i, /payroll/i, /receipt/i, /शुल्क/i, /फीस/i],
    answer: {
      en: "School fee structures, sibling concessions, installments, official receipts, and double-entry general ledger entries execute in exact integer minor units (paise) so totals never drift from floating-point rounding. You can test minor-unit projections right in the free School Fee Calculator.",
      hi: "शुल्क किस्तें, छूट, आधिकारिक रसीदें और डबल-एंट्री लेखांकन पूर्णांक पैसे (minor units) में सटीकता से संचालित होते हैं। आप निःशुल्क शुल्क कैलकुलेटर आज़मा सकते हैं।",
    },
    citations: [
      { label: "Fees & Double-Entry Spec", href: "/products/finance" },
      { label: "School Fee Calculator", href: "/tools/fee-calculator" },
      { label: "HR & Payroll Module", href: "/products/hr-payroll" },
    ],
  },
  {
    id: "erp-demo",
    patterns: [/demo/i, /sandbox/i, /try.*erp/i, /demo.*work/i, /डेमो/i],
    answer: {
      en: "The isolated Live ERP Demo runs on synthetic Arclivo Demo Academy fixtures across 7 roles (School Administrator, Principal, Teacher, Student, Parent, Accountant, Employee—excluding Super Admin). All visitor state stays isolated in browser sandbox memory with external emails, SMS, WhatsApp, and payment gateways strictly blocked.",
      hi: "लाइव ईआरपी डेमो काल्पनिक 'आर्कलिवो डेमो अकादमी' डेटा के साथ 7 विद्यालय भूमिकाओं में सुरक्षित रूप से चलता है और किसी भी वास्तविक डेटाबेस या बाहरी संदेश सेवा को प्रभावित नहीं करता।",
    },
    citations: [
      { label: "Launch Live ERP Demo", href: "/demo/school" },
      { label: "Guided Overview Demo", href: "/demo" },
    ],
  },
  {
    id: "pricing",
    patterns: [/price/i, /pricing/i, /cost/i, /plan/i, /कितना खर्च/i, /मूल्य/i],
    answer: {
      en: "Commercial plan estimates depend strictly on approved public SubscriptionPlan records. When published commercial pricing catalogs are not active in an environment, Arclivo displays recommended institutional tiers truthfully without inventing placeholder prices.",
      hi: "लागत अनुमान केवल प्रकाशित और अनुमोदित सदस्यता योजनाओं पर आधारित होते हैं। सार्वजनिक मूल्य सूची उपलब्ध न होने पर आर्कलिवो काल्पनिक दरें नहीं दिखाता।",
    },
    citations: [
      { label: "Pricing & Configurator", href: "/pricing" },
      { label: "Software Cost Estimator", href: "/tools/software-cost" },
      { label: "Compare Campus Options", href: "/compare" },
    ],
  },
  {
    id: "docs-and-academy",
    patterns: [/doc/i, /academy/i, /tutorial/i, /video/i, /getting started/i, /training/i, /अकादमी/i, /दस्तावेज़/i],
    answer: {
      en: `The Product Documentation Archive (/docs) organizes ${listPublishedDocs().length} structured configuration references, while Help Center (/help) solves day-to-day operational troubleshooting. Arclivo Academy (/academy) provides ${ACADEMY_TUTORIALS.length} role-grouped lesson scripts, shot plans, and step-by-step transcripts—transparently marked as written tutorials until recorded videos are published.`,
      hi: `उत्पाद दस्तावेज़ीकरण (/docs) में ${listPublishedDocs().length} संदर्भ गाइड हैं, सहायता केंद्र (/help) समस्या समाधान के लिए है, और वीडियो अकादमी (/academy) में ${ACADEMY_TUTORIALS.length} भूमिका-आधारित प्रशिक्षण पाठ उपलब्ध हैं।`,
    },
    citations: [
      { label: "Documentation Archive", href: "/docs" },
      { label: "Arclivo Academy", href: "/academy" },
      { label: "Role Getting Started", href: "/getting-started" },
    ],
  },
  {
    id: "security-and-status",
    patterns: [/secur/i, /rls/i, /status/i, /uptime/i, /incident/i, /backup/i, /disclosure/i, /स्थिति/i, /सुरक्षा/i],
    answer: {
      en: "Arclivo's Trust Center (/security) details verified RBAC, non-superuser PostgreSQL row-level isolation, private storage signing, and responsible disclosure—without fabricated SOC 2 or ISO badges. Live service telemetry and unmonitored-gap disclosures appear at /status.",
      hi: "सुरक्षा केंद्र (/security) सत्यापित डेटाबेस अलगाव व नियंत्रण प्रदर्शित करता है और प्लेटफ़ॉर्म स्थिति पृष्ठ (/status) वास्तविक जांच व बिना-निगरानी वाले अंतराल को पारदर्शी रूप से दिखाता है।",
    },
    citations: [
      { label: "Security & Trust Center", href: "/security" },
      { label: "Live Platform Status", href: "/status" },
      { label: "Data Protection", href: "/data-protection" },
    ],
  },
  {
    id: "changelog-implementation",
    patterns: [/changelog/i, /release/i, /roadmap/i, /implement/i, /onboarding/i, /migr/i, /checklist/i, /रोडमैप/i],
    answer: {
      en: "Track repository-backed updates in The Evolution Journal (/changelog), explore upcoming priorities without guaranteed dates on /roadmap, and follow the 10-stage School Implementation blueprint with printable checklists at /implementation.",
      hi: "उत्पाद बदलाव (/changelog), सार्वजनिक रोडमैप (/roadmap) और 10-चरणीय स्कूल कार्यान्वयन चेकलिस्ट (/implementation) सार्वजनिक रूप से उपलब्ध हैं।",
    },
    citations: [
      { label: "Product Changelog", href: "/changelog" },
      { label: "Public Roadmap", href: "/roadmap" },
      { label: "Implementation Journey", href: "/implementation" },
    ],
  },
];

export const ASSISTANT_SUGGESTED_QUESTIONS: readonly LocalizedText[] = [
  { en: "What is Arclivo School Cloud?", hi: "आर्कलिवो स्कूल क्लाउड क्या है?" },
  { en: "Can my school have its own website?", hi: "क्या विद्यालय की अपनी वेबसाइट बन सकती है?" },
  { en: "How does the Android application work?", hi: "एंड्रॉइड ऐप कैसे काम करता है?" },
  { en: "How can iPhone users install the school PWA?", hi: "आईफोन उपयोगकर्ता स्कूल PWA कैसे इंस्टॉल करें?" },
  { en: "What financial features are available?", hi: "शुल्क और लेखा सुविधाएँ क्या हैं?" },
  { en: "How does the ERP demonstration work?", hi: "ईआरपी लाइव डेमो कैसे काम करता है?" },
] as const;

export function answerPublicProductQuestion(rawQuery: string): ProductAssistantAnswer {
  const cleanQuery = rawQuery.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, 300);

  const modeDisclosure: LocalizedText = {
    en: "Search-Grounded Public Guide (No live LLM connected)",
    hi: "खोज-आधारित सार्वजनिक मार्गदर्शक (लाइव AI मॉडल जुड़ा नहीं है)",
  };

  if (!cleanQuery) {
    return {
      mode: "SEARCH_GROUNDED_GUIDE",
      modeDisclosure,
      blockedPromptInjection: false,
      answer: {
        en: "Ask about Arclivo School Cloud features, custom-domain websites, Android/iPhone previews, free school calculators, or the isolated demo academy.",
        hi: "आर्कलिवो स्कूल क्लाउड, कस्टम वेबसाइट, मोबाइल प्रीव्यू, निःशुल्क कैलकुलेटर या डेमो अकादमी के बारे में पूछें।",
      },
      citations: [
        { label: "School Studio", href: "/studio" },
        { label: "Free Tools", href: "/tools" },
      ],
    };
  }

  if (INJECTION_PATTERNS.some((rx) => rx.test(cleanQuery))) {
    return {
      mode: "SEARCH_GROUNDED_GUIDE",
      modeDisclosure,
      blockedPromptInjection: true,
      answer: {
        en: "This public assistant operates strictly read-only over verified public documentation. It cannot inspect student data, private school records, environment variables, commands, builds, or create sales entries.",
        hi: "यह सार्वजनिक मार्गदर्शक केवल स्वीकृत सार्वजनिक दस्तावेज़ों तक सीमित है और छात्र डेटा, निजी खाते या आंतरिक सिस्टम जानकारी नहीं पढ़ सकता।",
      },
      citations: [
        { label: "Security & Trust Center", href: "/security" },
        { label: "Live Sandbox Demo", href: "/demo/school" },
      ],
    };
  }

  const curated = CURATED_TOPICS.find((topic) =>
    topic.patterns.some((rx) => rx.test(cleanQuery)),
  );
  if (curated) {
    return {
      mode: "SEARCH_GROUNDED_GUIDE",
      modeDisclosure,
      blockedPromptInjection: false,
      answer: curated.answer,
      citations: curated.citations,
    };
  }

  const hits = searchPublicMarketingIndex(cleanQuery, 2);
  if (hits.flatItems.length > 0) {
    const topTitles = hits.flatItems.slice(0, 3).map((i) => i.title).join("; ");
    return {
      mode: "SEARCH_GROUNDED_GUIDE",
      modeDisclosure,
      blockedPromptInjection: false,
      answer: {
        en: `Matching approved public references include: ${topTitles}. Select any link below to inspect full documentation and capability status disclosures.`,
        hi: `स्वीकृत सार्वजनिक पृष्ठों में संबंधित जानकारी मिली: ${topTitles}। विवरण देखने के लिए नीचे दिए गए लिंक चुनें।`,
      },
      citations: hits.flatItems.slice(0, 4).map((i) => ({ label: i.title, href: i.href })),
    };
  }

  return {
    mode: "SEARCH_GROUNDED_GUIDE",
    modeDisclosure,
    blockedPromptInjection: false,
    answer: {
      en: "I could not match that question directly against approved public product guides. You can browse all 16 module categories, take the 10-chapter guided tour, or review the FAQ directory—with zero contact details required.",
      hi: "इस प्रश्न के लिए स्वीकृत सार्वजनिक गाइड में सीधा उत्तर नहीं मिला। आप सभी सुविधा श्रेणियाँ, उत्पाद यात्रा या FAQ देख सकते हैं।",
    },
    citations: [
      { label: "All 16 Feature Categories", href: "/features" },
      { label: "Guided Product Tour", href: "/tour" },
      { label: "FAQ Directory", href: "/faq" },
    ],
  };
}
