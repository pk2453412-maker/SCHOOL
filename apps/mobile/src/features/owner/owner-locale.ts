import { useCallback } from "react";
import { useAppLocale } from "@/localization/i18n";

export const OWNER_HINDI: Record<string, string> = {
  // Bottom tabs
  Home: "होम",
  Branches: "शाखाएँ",
  Finance: "वित्त",
  Reports: "रिपोर्ट",
  More: "अधिक",

  // Headers & identity
  "School Owner": "विद्यालय स्वामी",
  "Executive Overview": "कार्यकारी सारांश",
  "Financial Overview": "वित्तीय सारांश",
  "School at a Glance": "विद्यालय एक नज़र में",
  "Action Required": "त्वरित ध्यान आवश्यक",
  "Branch Performance": "शाखा प्रदर्शन",
  "Quick Actions": "त्वरित कार्य",
  "Recent Activity": "हाल की गतिविधि",
  "Activity History": "गतिविधि इतिहास",
  "Subscription & Plan": "सदस्यता एवं योजना",
  "School storage": "विद्यालय का स्टोरेज",
  "Total storage": "कुल स्टोरेज",
  "Bonus storage": "अतिरिक्त स्टोरेज",
  "Limit unavailable": "सीमा उपलब्ध नहीं है",
  "Valid through": "इस तारीख तक मान्य",
  Reserved: "आरक्षित",
  used: "इस्तेमाल हुआ",
  available: "उपलब्ध",
  files: "फ़ाइलें",
  "No space left. Free space or request more storage.": "जगह भर गई है। जगह खाली करें या अधिक स्टोरेज माँगें।",
  "Storage is at least 80% full. Review large files.": "कम से कम 80% जगह भर गई है। बड़ी फ़ाइलें जाँचें।",
  "Space is running low. Request more storage soon.": "जगह कम बची है। अधिक स्टोरेज माँगें।",
  "Almost full. Free space now to keep uploads working.": "जगह लगभग भर गई है। अपलोड जारी रखने के लिए जगह खाली करें।",
  "Uploads paused until the subscription is active.": "सदस्यता सक्रिय होने तक अपलोड रुके हैं।",
  "Smart Alerts": "स्मार्ट अलर्ट",
  "My Workspace": "मेरा कार्यस्थल",

  // Periods
  Today: "आज",
  "This Month": "इस माह",
  "Academic Session": "शैक्षणिक सत्र",

  // KPI metrics
  "Collected Today": "आज संग्रह",
  "Collected This Month": "इस माह संग्रह",
  "Total Outstanding": "कुल बकाया",
  "Overdue Fees": "अतिदेय शुल्क",
  "Collection Rate": "संग्रह दर",
  "Total Income": "कुल आय",
  "Total Expenses": "कुल व्यय",
  "Net Position": "शुद्ध स्थिति",
  "Cash Balance": "नकद शेष",
  "Bank Balance": "बैंक शेष",
  Students: "छात्र",
  Staff: "कर्मचारी",
  "Student Attendance": "छात्र उपस्थिति",
  "Staff Attendance": "स्टाफ उपस्थिति",
  Admissions: "प्रवेश",
  "Pending Approvals": "लंबित स्वीकृतियाँ",

  // Privacy toggle
  "Hide amounts": "राशियाँ छिपाएँ",
  "Show amounts": "राशियाँ दिखाएँ",

  // Tabs & filters
  All: "सभी",
  Active: "सक्रिय",
  Inactive: "निष्क्रिय",
  Overview: "सारांश",
  Overdue: "अतिदेय",
  Statements: "विवरण",
  "HR & Staff": "मानव संसाधन",
  Attendance: "उपस्थिति",
  "Saved Reports": "सहेजी रिपोर्ट",
  Compare: "तुलना करें",
  "Search branches": "शाखाएँ खोजें",
  "Clear comparison": "तुलना हटाएँ",

  // Modules
  "School Operations": "विद्यालय संचालन",
  Academics: "शिक्षण",
  "Students & Directory": "छात्र एवं निर्देशिका",
  "Employees & HR": "कर्मचारी एवं मानव संसाधन",
  Payroll: "वेतन प्रबंधन",
  Examinations: "परीक्षाएँ",
  "Campus Operations": "परिसर संचालन",
  Approvals: "स्वीकृतियाँ",
  Announcements: "घोषणाएँ",
  Calendar: "कैलेंडर",
  "School Website": "विद्यालय वेबसाइट",
  "Expense Approvals": "व्यय एवं बिल",
  "Financial Reports": "वित्तीय रिपोर्ट",
  "Collect Fee": "शुल्क संग्रह",
  "All Branches": "सभी शाखाएँ",
  "Enabled Modules": "सक्रिय मॉड्यूल",

  // Empty & states
  "No branches found": "कोई शाखा नहीं मिली",
  "No overdue invoices": "कोई अतिदेय चालान नहीं है",
  "No pending alerts": "कोई लंबित अलर्ट नहीं है",
  "No recent activity": "कोई हाल की गतिविधि नहीं है",
  "No insights available": "अभी कोई विश्लेषण अलर्ट उपलब्ध नहीं है",
  "You don't have access.": "आपको इसकी अनुमति नहीं है।",
  "Personal employee services stay separate from executive school controls.":
    "व्यक्तिगत कर्मचारी सेवाएँ विद्यालय के कार्यकारी नियंत्रण से अलग रखी गई हैं।",
  "Plan billing changes remain read-only on mobile.":
    "योजना बिलिंग परिवर्तन मोबाइल पर केवल पढ़ने योग्य हैं।",
  "Audit history is read-only and cannot be edited or deleted from mobile.":
    "ऑडिट इतिहास केवल पढ़ने योग्य है और मोबाइल से बदला या हटाया नहीं जा सकता।",

  // Personal & settings
  "My Attendance": "मेरी उपस्थिति",
  "My Leave": "मेरे अवकाश",
  "My Payslips": "मेरी वेतन पर्चियाँ",
  "My Documents": "मेरे दस्तावेज़",
  "My Assets": "मेरी संपत्ति",
  Notifications: "सूचनाएँ",
  Settings: "सेटिंग्स",
  Security: "सुरक्षा",
  "Help & Support": "सहायता एवं समर्थन",
  "Switch Workspace": "कार्यस्थल बदलें",
  "Sign out": "साइन आउट",
};

export function useOwnerLocale() {
  const base = useAppLocale();
  const t = useCallback(
    (label: string) => {
      if (base.language === "hi") {
        return OWNER_HINDI[label] ?? base.t(label);
      }
      return label;
    },
    [base],
  );
  return { ...base, t };
}
