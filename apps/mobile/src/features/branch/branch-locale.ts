import { useCallback } from "react";
import { useAppLocale } from "@/localization/i18n";

export const BRANCH_HINDI: Record<string, string> = {
  // Bottom tabs
  Home: "होम",
  People: "लोग",
  Operations: "संचालन",
  Reports: "रिपोर्ट",
  More: "अधिक",

  // Dashboard & identity
  "Branch Admin": "शाखा प्रशासक",
  "Branch Operations": "शाखा संचालन",
  "Today's Branch Overview": "आज का शाखा सारांश",
  "Financial Overview": "वित्तीय सारांश",
  "Action Required": "त्वरित ध्यान आवश्यक",
  "Quick Actions": "त्वरित कार्य",
  "Today's Schedule": "आज की समय-सारणी",
  "Recent Activity": "हाल की गतिविधि",
  "Branch Profile": "शाखा प्रोफ़ाइल",
  "No active branch assigned": "कोई सक्रिय शाखा आवंटित नहीं है",
  "Contact your school administrator to assign an active branch before accessing branch records.":
    "शाखा रिकॉर्ड देखने से पहले अपने विद्यालय प्रशासक से सक्रिय शाखा आवंटित करवाएँ।",

  // Privacy toggle
  "Hide amounts": "राशियाँ छिपाएँ",
  "Show amounts": "राशियाँ दिखाएँ",

  // KPIs
  Students: "छात्र",
  Employees: "कर्मचारी",
  Teachers: "शिक्षक",
  Guardians: "अभिभावक",
  "Students Present": "छात्र उपस्थित",
  "Students Absent": "छात्र अनुपस्थित",
  "Staff Present": "स्टाफ उपस्थित",
  "Pending Admissions": "लंबित प्रवेश",
  "Pending Approvals": "लंबित स्वीकृतियाँ",
  "Collected Today": "आज संग्रह",
  "Collected This Month": "इस माह संग्रह",
  "Outstanding Fees": "बकाया शुल्क",
  "Overdue Fees": "अतिदेय शुल्क",
  "Pending Documents": "लंबित दस्तावेज़",
  "Expiring Contracts": "समाप्त होते अनुबंध",

  // Sections & Modules
  Academics: "शिक्षण",
  Finance: "वित्त",
  "Departments & Admin": "विभाग एवं प्रशासन",
  "Search modules": "मॉड्यूल खोजें",
  "Add Student": "छात्र जोड़ें",
  "Add Employee": "कर्मचारी जोड़ें",
  Admissions: "प्रवेश",
  "Admission Enquiries": "प्रवेश पूछताछ",
  "Classes & Sections": "कक्षाएँ एवं अनुभाग",
  Subjects: "विषय",
  "Teacher Allocation": "शिक्षक आवंटन",
  Timetable: "समय-सारणी",
  Substitutes: "स्थानापन्न शिक्षक",
  "Student Attendance": "छात्र उपस्थिति",
  Examinations: "परीक्षाएँ",
  "LMS & Homework": "एलएमएस एवं गृहकार्य",
  "Collect Fee": "शुल्क संग्रह",
  Expenses: "व्यय",
  "Financial Reports": "वित्तीय रिपोर्ट",
  "Payroll (View)": "वेतन (देखें)",
  "Campus Operations": "परिसर संचालन",
  "ID Cards & Certificates": "पहचान पत्र एवं प्रमाण पत्र",
  Announcements: "घोषणाएँ",
  "Academic Calendar": "शैक्षणिक कैलेंडर",
  Approvals: "स्वीकृतियाँ",
  Notifications: "सूचनाएँ",
  "My Workspace": "मेरा कार्यस्थल",
  "My Attendance": "मेरी उपस्थिति",
  "My Leave": "मेरे अवकाश",
  "My Payslips": "मेरी वेतन पर्चियाँ",
  "My Documents": "मेरे दस्तावेज़",
  "Switch Workspace": "कार्यस्थल बदलें",
  Support: "सहायता",
  Security: "सुरक्षा",
  Settings: "सेटिंग्स",
  "Sign out": "साइन आउट",
  "Saved Reports": "सहेजी रिपोर्ट",
  Attendance: "उपस्थिति",
  "HR & Staff": "मानव संसाधन",
  "No recent activity": "कोई हाल की गतिविधि नहीं",
  "No classes scheduled today": "आज कोई कक्षा निर्धारित नहीं",
  "Branch settings are limited to your assigned branch. School-wide sessions, billing, website, and role policies remain managed by School Admin.":
    "शाखा सेटिंग्स केवल आपकी आवंटित शाखा तक सीमित हैं। विद्यालय-स्तरीय सत्र, बिलिंग, वेबसाइट और भूमिका नीतियाँ विद्यालय प्रशासक द्वारा प्रबंधित की जाती हैं।",
};

export function useBranchLocale() {
  const base = useAppLocale();
  const t = useCallback(
    (label: string) => {
      if (base.language === "hi") {
        return BRANCH_HINDI[label] ?? base.t(label);
      }
      return label;
    },
    [base],
  );
  return { ...base, t };
}
