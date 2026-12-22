import { useCallback } from "react";
import { useAppLocale } from "@/localization/i18n";

export const RECEPTION_HINDI: Record<string, string> = {
  // Primary 5 Bottom Tabs
  Home: "होम",
  Visitors: "आगंतुक",
  Enquiries: "पूछताछ",
  Appointments: "मुलाकातें",
  More: "अधिक",

  // Role & Titles
  Receptionist: "रिसेप्शन / फ्रंट डेस्क",
  "Front Desk": "रिसेप्शन डेस्क",
  "Reception Overview": "रिसेप्शन अवलोकन",
  "Needs Attention": "ध्यान आवश्यक",
  "Quick Actions": "त्वरित कार्य",

  // Metrics & Summary
  "Today's Visitors": "आज के आगंतुक",
  "Active Visitors": "सक्रिय आगंतुक",
  "Expired Passes": "समाप्त पास",
  "Scheduled Appointments": "निर्धारित मुलाकातें",
  "Admission Enquiries": "प्रवेश पूछताछ",
  "General & Call Logs": "सामान्य व कॉल लॉग",
  "Pending Pickups": "लंबित छात्र विदाई",
  "Lost & Found": "खोया-पाया",
  "Communication Inbox": "संदेश इनबॉक्स",

  // Quick actions & workflows
  "Register Visitor": "आगंतुक दर्ज करें",
  "Scan Visitor Pass": "पास स्कैन करें",
  "New Enquiry": "नई पूछताछ",
  "Book Appointment": "मुलाकात बुक करें",
  "Student Early Departure": "छात्र शीघ्र प्रस्थान",
  "Reception Directory": "रिसेप्शन निर्देशिका",
  "Daily Operations": "दैनिक रिपोर्ट",

  // Visitors & QR Pass
  Active: "सक्रिय",
  "Check In": "चेक-इन",
  History: "इतिहास",
  "Scan Pass": "पास स्कैन",
  "Visitor Name": "आगंतुक का नाम",
  Organization: "संस्था",
  "Contact Phone": "संपर्क फ़ोन",
  "Person to Meet": "जिनसे मिलना है",
  Purpose: "उद्देश्य",
  "Party Size": "आगंतुक संख्या",
  "Visitor Pass": "आगंतुक पास",
  "Pass Valid": "पास मान्य",
  "Pass Expired": "पास समाप्त",
  "Check Out": "चेक-आउट",
  "Confirm Checkout": "चेक-आउट की पुष्टि",
  "Share Pass": "पास साझा करें",
  "Verify Pass": "पास सत्यापित करें",

  // Enquiries
  "Walk-in / Phone Enquiry": "वॉक-इन / फ़ोन पूछताछ",
  "Guardian Name": "अभिभावक का नाम",
  "Interested Class": "इच्छित कक्षा",
  "Follow-up Notes": "फ़ॉलो-अप नोट्स",
  Call: "कॉल करें",
  "Mark Contacted": "संपर्क किया गया",
  "Schedule Follow-up": "फ़ॉलो-अप तय करें",
  "Mark Interested": "इच्छुक चिह्नित करें",
  "Mark Converted": "आवेदन में परिवर्तित",
  "Close Enquiry": "पूछताछ बंद करें",
  "Log Contact / Call": "संपर्क / कॉल दर्ज करें",

  // Appointments
  Today: "आज",
  All: "सभी",
  Requested: "अनुरोधित",
  Confirmed: "पुष्ट",
  Completed: "पूर्ण",
  Cancelled: "रद्द",
  "No Show": "अनुपस्थित",
  Confirm: "पुष्टि करें",
  Complete: "पूर्ण करें",
  Cancel: "रद्द करें",
  "Host Slot Conflict": "मेज़बान समय टकराव",

  // Student Pickup / Early Departure
  "Student Early Pickup": "छात्र शीघ्र प्रस्थान",
  "Verified Guardian": "सत्यापित अभिभावक",
  "Pickup Person": "ले जाने वाला व्यक्ति",
  "Authorization Valid": "अधिकार मान्य",
  "Authorization Revoked": "अधिकार निरस्त",
  "Verify ID & Release": "पहचान जांचें और छोड़ें",
  "Reject Request": "अनुरोध अस्वीकार करें",
  Released: "छोड़ा गया",
  Rejected: "अस्वीकृत",
  Pending: "लंबित",

  // Lost & Found
  "Record Found Item": "मिली वस्तु दर्ज करें",
  "Claim Item": "दावा दर्ज करें",
  "Verify & Return": "सत्यापित कर लौटाएँ",
  "Reject Claim": "दावा अस्वीकार करें",
  "Storage Location": "भंडारण स्थान",

  // Account & Workspace
  "Academic Calendar": "शैक्षणिक कैलेंडर",
  Tasks: "कार्य",
  Notifications: "सूचनाएँ",
  "My Workspace": "मेरा कार्यस्थल",
  "My Profile": "मेरी प्रोफ़ाइल",
  "My Attendance": "मेरी उपस्थिति",
  "My Leave": "मेरे अवकाश",
  "My Payslips": "मेरी वेतन पर्चियाँ",
  "Workspaces & Context": "कार्यस्थल और संदर्भ",
  Settings: "सेटिंग्स",
  Security: "सुरक्षा",
  Support: "सहायता",
  "Sign out": "साइन आउट",
};

export function useReceptionistLocale() {
  const base = useAppLocale();
  const t = useCallback(
    (label: string) => {
      if (base.language === "hi") {
        return RECEPTION_HINDI[label] ?? base.t(label);
      }
      return label;
    },
    [base],
  );
  return { ...base, t };
}
