import type { MarketingFeatureStatus } from "@/features/marketing/config/marketing-config";
import type { LocalizedText } from "@/features/marketing/localization";

export interface ErpSelectorProfile {
  schoolSize: "small" | "medium" | "large";
  branches: "single" | "multi";
  currentProcess: "paper" | "spreadsheets" | "fragmented";
  attendanceNeed: "daily" | "period_plus_leave";
  financeNeed: "receipts_only" | "full_ledger";
  academicsNeed: "basic" | "exams_timetable";
  learningNeed: "none" | "homework_quizzes";
  websiteNeed: "none" | "new_website";
  mobileNeed: "none" | "explore_branded_app";
  communicationNeed: "notices" | "automated_workflows";
  reportingNeed: "basic_lists" | "leadership_dashboards";
}

export interface ErpRecommendationItem {
  id: string;
  tier: "ESSENTIAL" | "RECOMMENDED" | "OPTIONAL";
  name: LocalizedText;
  route: string;
  status: MarketingFeatureStatus;
  reason: LocalizedText;
}

export interface ErpSelectionReport {
  essential: ErpRecommendationItem[];
  recommended: ErpRecommendationItem[];
  optional: ErpRecommendationItem[];
  architectureSummary: LocalizedText;
}

export function evaluateErpSelectionGuide(
  profile: ErpSelectorProfile,
): ErpSelectionReport {
  const essential: ErpRecommendationItem[] = [
    {
      id: "school-erp",
      tier: "ESSENTIAL",
      name: { en: "Core School ERP & Admissions", hi: "मुख्य स्कूल ईआरपी एवं प्रवेश" },
      route: "/products/school-erp",
      status: "AVAILABLE",
      reason: {
        en:
          profile.branches === "multi"
            ? "Essential for unifying multiple campus branches with strict branch & session separation."
            : "Establishes a single authoritative student, guardian, and enrollment record.",
        hi: "छात्रों, अभिभावकों और सत्रों का एक सुरक्षित संस्थागत रिकॉर्ड तैयार करता है।",
      },
    },
    {
      id: "attendance",
      tier: "ESSENTIAL",
      name: { en: "Attendance & Leave Tracking", hi: "उपस्थिति एवं अवकाश प्रणाली" },
      route: "/products/attendance",
      status: "AVAILABLE",
      reason: {
        en:
          profile.attendanceNeed === "period_plus_leave"
            ? "Tracks period registers alongside faculty leave and substitution schedules."
            : "Keeps Unmarked sections clearly distinct from Present and Absent registers.",
        hi: "दैनिक एवं कालांश उपस्थिति को सटीकता से ट्रैक करता है।",
      },
    },
  ];

  const recommended: ErpRecommendationItem[] = [];
  const optional: ErpRecommendationItem[] = [];

  if (profile.financeNeed === "full_ledger" || profile.schoolSize !== "small") {
    essential.push({
      id: "finance",
      tier: "ESSENTIAL",
      name: { en: "Fees & Double-Entry Accounting", hi: "शुल्क एवं डबल-एंट्री लेखा" },
      route: "/products/finance",
      status: "AVAILABLE",
      reason: {
        en: "Replaces spreadsheet fee trackers with minor-unit receipts synced directly to ledger accounts.",
        hi: "सटीक रसीदों और लेखांकन जर्नल को स्वतः जोड़ता है।",
      },
    });
  } else {
    recommended.push({
      id: "finance",
      tier: "RECOMMENDED",
      name: { en: "Fees & Receipt Ledger", hi: "शुल्क एवं रसीद बही" },
      route: "/products/finance",
      status: "AVAILABLE",
      reason: {
        en: "Provides clean itemized fee vouchers even for compact single-campus setups.",
        hi: "छोटे विद्यालयों के लिए स्पष्ट रसीद प्रबंधन।",
      },
    });
  }

  if (profile.academicsNeed === "exams_timetable") {
    recommended.push({
      id: "examinations",
      tier: "RECOMMENDED",
      name: { en: "Timetables & Examinations", hi: "समय-सारणी एवं परीक्षा" },
      route: "/products/examinations",
      status: "AVAILABLE",
      reason: {
        en: "Adds clash-checked timetable checks, mark moderation, and report cards.",
        hi: "टकराव रहित समय-सारणी व सुरक्षित परीक्षा परिणाम प्रकाशन।",
      },
    });
  } else {
    optional.push({
      id: "examinations",
      tier: "OPTIONAL",
      name: { en: "Academic Scheduling & Exams", hi: "शैक्षणिक अनुसूची एवं परीक्षा" },
      route: "/products/examinations",
      status: "AVAILABLE",
      reason: {
        en: "Can be activated cleanly whenever digital marks moderation becomes a priority.",
        hi: "आवश्यकता पड़ने पर भविष्य में सक्षम किया जा सकता है।",
      },
    });
  }

  if (profile.learningNeed === "homework_quizzes") {
    recommended.push({
      id: "lms",
      tier: "RECOMMENDED",
      name: { en: "Learning Management (LMS)", hi: "डिजिटल शिक्षण (LMS)" },
      route: "/products/lms",
      status: "AVAILABLE",
      reason: {
        en: "Organizes subject units, rubric homework revisions, and server-timed assessments.",
        hi: "गृहकार्य समीक्षा व विषय सामग्री को व्यवस्थित करता है।",
      },
    });
  } else {
    optional.push({
      id: "lms",
      tier: "OPTIONAL",
      name: { en: "Learning Management (LMS)", hi: "डिजिटल शिक्षण (LMS)" },
      route: "/products/lms",
      status: "AVAILABLE",
      reason: {
        en: "Optional digital classroom module ready when teachers transition beyond circulars.",
        hi: "डिजिटल कक्षा विस्तार के लिए वैकल्पिक मॉड्यूल।",
      },
    });
  }

  if (profile.websiteNeed === "new_website") {
    recommended.push({
      id: "website-builder",
      tier: "RECOMMENDED",
      name: { en: "School Website Builder", hi: "विद्यालय वेबसाइट बिल्डर" },
      route: "/studio/website",
      status: "AVAILABLE",
      reason: {
        en: "Launches one of 20 vetted school templates connected directly to approved public circulars.",
        hi: "विद्यालय के डोमेन पर 20 तैयार टेम्पलेट के साथ वेबसाइट प्रकाशित करता है।",
      },
    });
  }

  if (profile.communicationNeed === "automated_workflows") {
    recommended.push({
      id: "automation",
      tier: "RECOMMENDED",
      name: { en: "Consent-Guarded Automation", hi: "नियम-आधारित स्वचालन" },
      route: "/products/automation",
      status: "AVAILABLE",
      reason: {
        en: "Runs conditional queue workflows respecting opt-in rules for reminders and alerts.",
        hi: "सहमति नियमों के अनुसार स्वचालित अनुवर्ती सूचनाएँ।",
      },
    });
  }

  if (profile.reportingNeed === "leadership_dashboards" || profile.branches === "multi") {
    recommended.push({
      id: "analytics",
      tier: "RECOMMENDED",
      name: { en: "Institutional Analytics", hi: "संस्थागत विश्लेषण" },
      route: "/products/analytics",
      status: "AVAILABLE",
      reason: {
        en: "Provides scoped collection aging and branch attendance overview without spreadsheet merging.",
        hi: "शाखा-वार उपस्थिति और शुल्क आँकड़ों का स्पष्ट विश्लेषण।",
      },
    });
  }

  if (profile.mobileNeed === "explore_branded_app") {
    optional.push({
      id: "mobile-apps",
      tier: "OPTIONAL",
      name: {
        en: "School-Branded Android APK & iPhone PWA (Architecture Preview)",
        hi: "स्कूल-ब्रांडेड मोबाइल ऐप (आर्किटेक्चर प्रीव्यू)",
      },
      route: "/studio/mobile-app",
      status: "PREVIEW",
      reason: {
        en: "Configurable in School Studio as Architecture Preview; native signed Android distribution awaits build host provisioning.",
        hi: "स्कूल स्टूडियो में आर्किटेक्चर प्रीव्यू के रूप में देखा जा सकता है; पूर्ण प्रकाशन निर्माण अवसंरचना पर निर्भर है।",
      },
    });
  }

  const architectureSummary: LocalizedText =
    profile.branches === "multi"
      ? {
          en: "Multi-Branch Foundation — prioritized cross-campus isolation, ledger precision, and role dashboards without inflating unnecessary extras.",
          hi: "बहु-शाखा परिसर वास्तुकला — कड़े डेटा अलगाव व लेखांकन स्पष्टता पर केंद्रित।",
        }
      : profile.schoolSize === "small" && profile.currentProcess === "paper"
        ? {
            en: "Focused Day-One Rollout — start with core records, attendance, and fee clarity before layering LMS or automation.",
            hi: "केंद्रित प्रथम-चरण शुरुआत — पहले छात्र रिकॉर्ड, उपस्थिति और शुल्क सरल बनाएँ।",
          }
        : {
            en: "Connected Campus Rollout — balanced academic, operational, and community web architecture suited to growing schools.",
            hi: "संतुलित संयुक्त परिसर विन्यास — प्रशासन, शिक्षण और वेबसाइट को एक साथ जोड़ें।",
          };

  return {
    essential,
    recommended,
    optional,
    architectureSummary,
  };
}
