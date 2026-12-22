import { useAppLocale } from "@/localization/i18n";

export const TRANSPORT_HINDI: Record<string, string> = {
  // Tabs & Navigation
  Home: "होम",
  Vehicles: "वाहन",
  "Live Map": "लाइव मैप",
  Trips: "यात्राएँ",
  More: "अधिक",
  Routes: "रूट व स्टॉप",
  "Student Allocation": "छात्र आवंटन",
  "Drivers & Attendants": "ड्राइवर व परिचालक",
  "Maintenance & Fuel": "मरम्मत और ईंधन",
  "Complaints & Alerts": "शिकायतें और अलर्ट",
  "Reports & Export": "रिपोर्ट और निर्यात",

  // Dashboard & KPIs
  "Transport Command": "परिवहन नियंत्रण केंद्र",
  "Fleet & Daily Dispatch": "बेड़ा और दैनिक संचालन",
  "Total Vehicles": "कुल वाहन",
  "Active Routes": "सक्रिय रूट",
  "Running Trips": "चलती यात्राएँ",
  "Delayed Trips": "विलंबित यात्राएँ",
  "Assigned Students": "आवंटित छात्र",
  "Students Onboard": "वर्तमान में बस में छात्र",
  "Available Drivers": "उपलब्ध ड्राइवर",
  "Under Maintenance": "मरम्मत में वाहन",
  "Expiring Documents": "समाप्त होने वाले दस्तावेज़",
  "Open Complaints": "लंबित शिकायतें",
  "Needs Attention": "तत्काल ध्यान आवश्यक",
  "Upcoming Departures": "आगामी प्रस्थान",
  "Quick Actions": "त्वरित कार्य",
  "Retry": "पुनः प्रयास करें",

  // Vehicles & Docs
  "Add Vehicle": "नया वाहन जोड़ें",
  "Edit Vehicle": "वाहन संपादित करें",
  "All": "सभी",
  "Available": "उपलब्ध",
  "Assigned": "आवंटित",
  "Out of Service": "सेवा से बाहर",
  "Retired": "सेवानिवृत्त",
  "Vehicle Documents": "वाहन दस्तावेज़",
  "Add Document": "दस्तावेज़ जोड़ें",
  "Verify Details": "विवरण सत्यापित करें",
  "Reject": "अस्वीकार करें",
  "Schedule Maintenance": "मरम्मत शेड्यूल करें",
  "Return to Service": "सेवा में वापस लाएं",
  "Retire Vehicle": "वाहन सेवानिवृत्त करें",
  "Capacity": "सीट क्षमता",
  "Odometer": "ओडोमीटर",

  // Live Map & GPS
  "Map View": "मैप दृश्य",
  "List View": "सूची दृश्य",
  "Refresh GPS": "GPS रीफ़्रेश करें",
  "LIVE": "लाइव",
  "STALE": "पुराना डेटा",
  "OFFLINE": "ऑफ़लाइन",
  "UNAVAILABLE": "अनुपलब्ध",
  "NOT_CONFIGURED": "कॉन्फ़िगर नहीं है",
  "GPS Telemetry Notice": "GPS टेलीमेट्री स्थिति",
  "Stop Coordinates": "स्टॉप निर्देशांक",

  // Trips & Bus Attendance
  "Schedule Trip": "नई यात्रा शेड्यूल करें",
  "Ready": "तैयार करें",
  "Start Trip": "यात्रा शुरू करें",
  "Mark Delayed": "विलंब चिह्नित करें",
  "Complete Trip": "यात्रा पूर्ण करें",
  "Cancel Trip": "यात्रा रद्द करें",
  "Passenger Manifest": "यात्री सूची",
  "Boarded": "बस में चढ़ा",
  "Dropped": "उतारा गया",
  "Pickup Absent": "अनुपस्थित",
  "Exception": "अपवाद",
  "Early Departure Released": "स्वागत कक्ष से शीघ्र प्रस्थान स्वीकृत",

  // Routes, Stops & Allocations
  "Create Route Version": "नया रूट संस्करण बनाएं",
  "Replace Vehicle": "वाहन बदलें",
  "Allocate Student": "छात्र को रूट आवंटित करें",
  "Cancel Allocation": "आवंटन रद्द करें",
  "Pickup Only": "केवल पिकअप",
  "Drop Only": "केवल ड्रॉप",
  "Both Pickup & Drop": "पिकअप और ड्रॉप दोनों",
  "Export CSV": "CSV निर्यात करें",

  // Maintenance, Fuel & Fees
  "Log Fuel Entry": "ईंधन प्रविष्टि जोड़ें",
  "Log Maintenance": "मरम्मत खर्च जोड़ें",
  "Transport Fees (Read Only)": "परिवहन शुल्क सारांश",
  "Notifications": "सूचनाएं",
  "School Calendar": "विद्यालय कैलेंडर",
  "My Workspace": "मेरा कार्यस्थल",
  "Settings": "सेटिंग्स",
  "Sign Out": "लॉग आउट",
};

export function useTransportLocale() {
  const { language } = useAppLocale();
  const t = (key: string) =>
    language === "hi" ? TRANSPORT_HINDI[key] ?? key : key;
  return { t, language };
}
