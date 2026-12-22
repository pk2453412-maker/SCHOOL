import { useCallback } from "react";
import { useAppLocale } from "@/localization/i18n";

export const VP_HINDI: Record<string, string> = {
  // Bottom tabs
  Home: "होम",
  Operations: "संचालन",
  Academics: "शिक्षण",
  Approvals: "स्वीकृतियाँ",
  More: "अधिक",

  // Identity & headers
  "Vice Principal": "उप-प्रधानाचार्य",
  "Needs Attention": "त्वरित ध्यान आवश्यक",
  "Daily Operations": "दैनिक संचालन",
  "Quick Actions": "त्वरित कार्य",
  "Academic Snapshot": "शैक्षणिक सारांश",

  // Dashboard metrics
  "Current School Status": "वर्तमान विद्यालय स्थिति",
  "Working Day": "कार्य दिवस",
  "Non-Working Day": "अवकाश दिवस",
  "Next Period": "अगला कालांश",
  "Total Students": "कुल विद्यार्थी",
  "Present Teachers": "उपस्थित शिक्षक",
  "Active Substitutions": "सक्रिय स्थानापन्न व्यवस्था",
  "Homework Grading": "गृहकार्य मूल्यांकन",
  "Today's attendance": "आज की उपस्थिति",
  "Absent teachers": "अनुपस्थित शिक्षक",
  "Uncovered periods": "अनावंटित कालांश",
  "Scheduled classes": "निर्धारित कक्षाएँ",
  "Pending approvals": "लंबित स्वीकृतियाँ",
  "Pending lesson plans": "लंबित पाठ योजनाएँ",
  "Homework assigned": "दिया गया गृहकार्य",
  "Overloaded teachers": "अधिक कार्यभार वाले शिक्षक",
  "Upcoming events": "आगामी कार्यक्रम",
  "Upcoming exams": "आगामी परीक्षाएँ",
  Announcements: "घोषणाएँ",
  "Coverage stable": "व्यवस्था सामान्य",
  "Confirm Substitution": "स्थानापन्न की पुष्टि करें",
  "Operational Reports": "संचालन रिपोर्ट",
  "Class & Section Strength": "कक्षा एवं अनुभाग संख्या",
  "LMS & Homework Analytics": "एलएमएस व गृहकार्य विश्लेषण",
  "Attendance & Leave Summary": "उपस्थिति व अवकाश सारांश",
  "Export CSV": "CSV डाउनलोड करें",
  "Export Excel": "Excel डाउनलोड करें",
  "Export PDF": "PDF डाउनलोड करें",
  "Request Revision": "संशोधन अनुरोध",

  // Operations & tabs
  Today: "आज",
  Tomorrow: "कल",
  Attendance: "उपस्थिति",
  Coordination: "समन्वय",
  "Current Period": "वर्तमान कालांश",
  "Today's Timetable": "आज की समय-सारणी",
  "All Periods": "सभी कालांश",
  Uncovered: "अनावंटित",
  Covered: "स्थानापन्न नियुक्त",
  Substitutions: "स्थानापन्न शिक्षक",
  "Assign Substitute": "स्थानापन्न नियुक्त करें",
  "Full Day Cover": "पूर्ण दिवस व्यवस्था",
  "Available Faculty": "उपलब्ध शिक्षक",
  "Unavailable / Conflict": "अनुपलब्ध / टकराव",
  "Select periods": "कालांश चुनें",
  Reason: "कारण",

  // People & academics
  Teachers: "शिक्षक",
  "Teacher Coordination": "शिक्षक समन्वय",
  "Teacher Profile": "शिक्षक प्रोफ़ाइल",
  "Teacher Workload": "शिक्षक कार्यभार",
  Students: "छात्र",
  "Student Monitoring": "छात्र निगरानी",
  "Classes & Sections": "कक्षाएँ एवं अनुभाग",
  Subjects: "विषय",
  Timetable: "समय-सारणी",
  "Teacher Allocation": "शिक्षक आवंटन",
  "Syllabus Progress": "पाठ्यक्रम प्रगति",
  "Lesson Plans": "पाठ योजनाएँ",
  Homework: "गृहकार्य",
  Examinations: "परीक्षाएँ",
  "Exam Coordination": "परीक्षा समन्वय",
  "Invigilation Duties": "कक्ष निरीक्षक ड्यूटी",
  Departments: "विभाग",
  "Department Coordination": "विभाग समन्वय",
  "Campus Operations": "परिसर संचालन",

  // More & account
  "Academic Calendar": "शैक्षणिक कैलेंडर",
  Calendar: "कैलेंडर",
  Notices: "सूचनाएँ",
  Tasks: "कार्य",
  Reports: "रिपोर्ट",
  Notifications: "सूचनाएँ",
  "My Workspace": "मेरा कार्यस्थल",
  "My Profile": "मेरी प्रोफ़ाइल",
  "My Attendance": "मेरी उपस्थिति",
  "My Leave": "मेरे अवकाश",
  "My Payslips": "मेरी वेतन पर्चियाँ",
  "My Documents": "मेरे दस्तावेज़",
  "My Tasks": "मेरे कार्य",
  "Workspaces & Context": "कार्यस्थल और संदर्भ",
  Support: "सहायता",
  Security: "सुरक्षा",
  Settings: "सेटिंग्स",
  "Sign out": "साइन आउट",
  All: "सभी",
  "View all": "सभी देखें",
  Previous: "पिछला",
  Next: "अगला",
  Page: "पृष्ठ",
  Assign: "नियुक्त करें",
};

export function useVpLocale() {
  const base = useAppLocale();
  const t = useCallback(
    (label: string) => {
      if (base.language === "hi") {
        return VP_HINDI[label] ?? base.t(label);
      }
      return label;
    },
    [base],
  );
  return { ...base, t };
}
