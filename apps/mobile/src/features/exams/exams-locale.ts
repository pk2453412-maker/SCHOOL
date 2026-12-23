import { useMemo } from "react";
import { useAppLocale } from "@/localization/i18n";
import { usePreferencesStore } from "@/stores/preferences.store";

export function useExamStrings() {
  const { language: ctxLanguage } = useAppLocale();
  const prefLanguage = usePreferencesStore((s) => s.language);
  const language = prefLanguage ?? ctxLanguage;
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const isHi = language === "hi";
  const tr = (en: string, hi: string) => (isHi ? hi : en);

  return useMemo(
    () => ({
      language,
      setLanguage,
      isHi,
      tr,
      tabs: {
        home: tr("Home", "होम"),
        exams: tr("Exams", "परीक्षाएँ"),
        marks: tr("Marks", "अंक"),
        results: tr("Results", "परिणाम"),
        more: tr("More", "अधिक"),
      },
      header: {
        controller: tr("Examination Controller", "परीक्षा नियंत्रक"),
        session: tr("Session", "सत्र"),
        branch: tr("Branch", "शाखा"),
        date: tr("Date", "दिनांक"),
        notifications: tr("Exam Notifications", "परीक्षा सूचनाएँ"),
        offline: tr(
          "Offline mode: draft attendance, marks & incident notes only.",
          "ऑफलाइन मोड: केवल उपस्थिति, अंक व घटना मसौदे सुरक्षित हैं।",
        ),
      },
      dashboard: {
        title: tr("Examination Control Desk", "परीक्षा नियंत्रण कक्ष"),
        overview: tr("Examination Overview", "परीक्षा सारांश"),
        progress: tr("Academic Readiness", "शैक्षणिक प्रगति"),
        today: tr("Today's Examinations", "आज की परीक्षाएँ"),
        quickActions: tr("Quick Actions", "त्वरित कार्य"),
        alerts: tr("Important Alerts", "महत्वपूर्ण चेतावनियाँ"),
        noExams: tr("No examination configured yet.", "अभी कोई परीक्षा निर्धारित नहीं है।"),
        noToday: tr("No subject examinations scheduled today.", "आज कोई परीक्षा निर्धारित नहीं है।"),
        noAlerts: tr("All critical readiness checks clear.", "सभी परीक्षा जाँच सामान्य हैं।"),
      },
      status: {
        COMPLETED: tr("Completed", "पूर्ण"),
        VERIFIED: tr("Verified", "सत्यापित"),
        APPROVED: tr("Approved", "स्वीकृत"),
        RESULTS_PUBLISHED: tr("Published", "प्रकाशित"),
        FINALIZED: tr("Finalized", "अंतिम रूप"),
        SCHEDULED: tr("Scheduled", "निर्धारित"),
        ACTIVE: tr("Active", "सक्रिय"),
        IN_PROGRESS: tr("Ongoing", "जारी"),
        PENDING: tr("Pending", "लंबित"),
        SUBMITTED: tr("Submitted", "जमा"),
        UNDER_REVIEW: tr("Under Review", "समीक्षाधीन"),
        RETURNED: tr("Returned", "वापस भेजा गया"),
        REJECTED: tr("Rejected", "अस्वीकृत"),
        OVERDUE: tr("Overdue", "विलंबित"),
        DRAFT: tr("Draft", "मसौदा"),
        LOCKED: tr("Locked", "लॉक"),
        VALID: tr("Valid", "मान्य"),
      },
      actions: {
        createExam: tr("Create Exam", "परीक्षा बनाएँ"),
        timetable: tr("Timetable", "समय सारणी"),
        registration: tr("Registration", "पंजीकरण"),
        questionPapers: tr("Question Papers", "प्रश्न पत्र"),
        questionBank: tr("Question Bank", "प्रश्न बैंक"),
        rooms: tr("Rooms & Seating", "कक्ष व बैठक व्यवस्था"),
        invigilators: tr("Invigilators", "कक्ष निरीक्षक"),
        attendance: tr("Exam Attendance", "परीक्षा उपस्थिति"),
        admitCards: tr("Admit Cards", "प्रवेश पत्र"),
        answerSheets: tr("Answer Sheets", "उत्तर पुस्तिका"),
        marksEntry: tr("Marks Entry", "अंक प्रविष्टि"),
        marksImport: tr("Bulk Import", "बल्क आयात"),
        verification: tr("Verification & Lock", "सत्यापन व लॉक"),
        calculate: tr("Calculate Results", "परिणाम गणना"),
        grading: tr("Grading Scales", "ग्रेडिंग प्रणाली"),
        reportCards: tr("Report Cards", "प्रगति पत्र"),
        analytics: tr("Analytics", "विश्लेषण"),
        supplementary: tr("Supplementary", "पूरक परीक्षा"),
        promotions: tr("Promotions", "कक्षा पदोन्नति"),
        notices: tr("Notices & Tasks", "सूचनाएँ व कार्य"),
        reports: tr("Exports & Reports", "रिपोर्ट निर्यात"),
        workspace: tr("My Workspace", "मेरा कार्यस्थल"),
        settings: tr("Settings", "सेटिंग्स"),
      },
      unauthorized: tr(
        "Examination Controller permission is required to view this workspace.",
        "इस कार्यस्थल को देखने के लिए परीक्षा नियंत्रक अनुमति आवश्यक है।",
      ),
    }),
    [isHi, language, setLanguage],
  );
}
