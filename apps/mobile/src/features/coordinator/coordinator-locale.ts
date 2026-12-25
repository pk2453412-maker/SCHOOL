import { useCallback } from "react";
import { useAppLocale } from "@/localization/i18n";

export const COORDINATOR_HINDI: Record<string, string> = {
  // Bottom tabs
  Home: "होम",
  Academics: "शिक्षण",
  Schedule: "समय-सारणी",
  Progress: "प्रगति",
  More: "अधिक",

  // Identity & headers
  "Academic Coordinator": "शैक्षणिक समन्वयक",
  "Academic Overview": "शैक्षणिक अवलोकन",
  "Today's Schedule": "आज की समय-सारणी",
  "Needs Review": "समीक्षा आवश्यक",
  "Academic Summary": "शैक्षणिक सारांश",
  "Quick Actions": "त्वरित कार्य",

  // Dashboard metrics
  "Current Period": "वर्तमान कालांश",
  "Next Period": "अगला कालांश",
  Classes: "कक्षाएँ",
  Sections: "अनुभाग",
  Subjects: "विषय",
  Teachers: "शिक्षक",
  "Syllabus Completion": "पाठ्यक्रम पूर्णता",
  "Pending Lesson Plans": "लंबित पाठ योजनाएँ",
  "Pending Grading": "लंबित मूल्यांकन",
  "Upcoming Exams": "आगामी परीक्षाएँ",
  "Draft Timetables": "ड्राफ़्ट समय-सारणियाँ",
  "Published Timetables": "प्रकाशित समय-सारणियाँ",
  "Active Substitutions": "सक्रिय स्थानापन्न व्यवस्था",
  "Academic Planning": "शैक्षणिक योजना",
  "Academic Sessions": "शैक्षणिक सत्र",
  "Classes & Sections": "कक्षाएँ एवं अनुभाग",
  Curriculum: "पाठ्यक्रम संरचना",
  "Teacher Allocation": "शिक्षक आवंटन",
  "Teacher Workload": "शिक्षक कार्यभार",
  "Timetable Master": "मास्टर समय-सारणी",
  "Weekly & Draft Versions": "साप्ताहिक एवं ड्राफ़्ट संस्करण",
  Substitutions: "स्थानापन्न शिक्षक",
  "Lesson Plans": "पाठ योजनाएँ",
  "Lesson Plan Review": "पाठ योजना समीक्षा",
  Syllabus: "पाठ्यक्रम",
  "Syllabus Progress": "पाठ्यक्रम प्रगति",
  "LMS & Resources": "एलएमएस एवं संसाधन",
  "Question Bank & Quizzes": "प्रश्न बैंक व क्विज़",
  "Question Bank": "प्रश्न बैंक",
  Quizzes: "क्विज़",
  Submissions: "जमा कार्य",
  Homework: "गृहकार्य",
  Courses: "पाठ्यक्रम",
  "Study Materials": "अध्ययन सामग्री",
  Examinations: "परीक्षाएँ",
  "Academic Calendar": "शैक्षणिक कैलेंडर",
  Calendar: "कैलेंडर",
  "Academic Analytics": "शैक्षणिक विश्लेषण",
  Reports: "रिपोर्ट",
  "Operational Reports": "संचालन रिपोर्ट",
  Attendance: "उपस्थिति",
  Approvals: "स्वीकृतियाँ",
  Tasks: "कार्य",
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
  Pending: "लंबित",
  Approved: "स्वीकृत",
  Revised: "संशोधन हेतु",
  Approve: "स्वीकृत करें",
  "Request Revision": "संशोधन माँगें",
  Publish: "प्रकाशित करें",
  Generate: "स्वतः बनाएँ",
  Submit: "जमा करें",
  Grade: "अंक दें",
  "Return for Correction": "सुधार हेतु लौटाएँ",
  "Export CSV": "CSV डाउनलोड करें",
  "Export Excel": "Excel डाउनलोड करें",
  Today: "आज",
  Tomorrow: "कल",
};

export function useCoordinatorLocale() {
  const base = useAppLocale();
  const t = useCallback(
    (label: string) => {
      if (base.language === "hi") {
        return COORDINATOR_HINDI[label] ?? base.t(label);
      }
      return label;
    },
    [base],
  );
  return { ...base, t };
}
