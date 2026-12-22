import { useCallback } from "react";
import { useAppLocale } from "@/localization/i18n";

export const PRINCIPAL_HINDI: Record<string, string> = {
  // Bottom tabs
  Home: "होम",
  Academics: "शिक्षण",
  People: "लोग",
  Approvals: "स्वीकृतियाँ",
  More: "अधिक",

  // Dashboard
  Principal: "प्रधानाचार्य",
  "Today at School": "आज विद्यालय में",
  "Needs My Attention": "त्वरित ध्यान आवश्यक",
  "Academic Progress": "शैक्षणिक प्रगति",
  "Quick Actions": "त्वरित कार्य",
  "Today's attendance": "आज की उपस्थिति",
  "Absent teachers": "अनुपस्थित शिक्षक",
  "Scheduled classes": "निर्धारित कक्षाएँ",
  "Pending approvals": "लंबित स्वीकृतियाँ",
  "Pending lesson plans": "लंबित पाठ योजनाएँ",
  "Homework assigned": "दिया गया गृहकार्य",
  "Overloaded teachers": "अधिक कार्यभार वाले शिक्षक",
  "Upcoming events": "आगामी कार्यक्रम",
  "Upcoming exams": "आगामी परीक्षाएँ",
  Announcements: "घोषणाएँ",
  "Uncovered periods": "अनावंटित कालांश",

  // Navigation & modules
  Students: "छात्र",
  Teachers: "शिक्षक",
  Employees: "कर्मचारी",
  "Teachers Only": "केवल शिक्षक",
  "All Staff": "सभी कर्मचारी",
  Attendance: "उपस्थिति",
  Timetable: "समय-सारणी",
  Substitutes: "स्थानापन्न शिक्षक",
  "Teacher Workload": "शिक्षक कार्यभार",
  Examinations: "परीक्षाएँ",
  "Lesson Plans": "पाठ योजनाएँ",
  "Syllabus Progress": "पाठ्यक्रम प्रगति",
  Homework: "गृहकार्य",
  Notices: "सूचनाएँ",
  "Academic Calendar": "शैक्षणिक कैलेंडर",
  Reports: "रिपोर्ट",
  "Report Cards": "प्रगति पत्र",
  "ID Cards & Certificates": "पहचान पत्र एवं प्रमाण पत्र",
  "Campus Operations": "परिसर संचालन",
  "My Workspace": "मेरा कार्यस्थल",
  "My Attendance": "मेरी उपस्थिति",
  "My Leave": "मेरे अवकाश",
  "My Payslips": "मेरी वेतन पर्चियाँ",
  "My Documents": "मेरे दस्तावेज़",
  "Request Revision": "संशोधन अनुरोध",
  Approve: "स्वीकृत करें",
  Submit: "जमा करें",
  Notifications: "सूचनाएँ",
  Support: "सहायता",
  Security: "सुरक्षा",
  Settings: "सेटिंग्स",
  "Sign out": "साइन आउट",
};

export function usePrincipalLocale() {
  const base = useAppLocale();
  const t = useCallback(
    (label: string) => {
      if (base.language === "hi") {
        return PRINCIPAL_HINDI[label] ?? base.t(label);
      }
      return label;
    },
    [base],
  );
  return { ...base, t };
}
