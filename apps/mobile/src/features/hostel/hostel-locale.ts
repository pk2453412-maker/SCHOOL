import { useMemo } from "react";
import { hostelLabel } from "@arclivo/operations/hostel";
import { useAppLocale } from "@/localization/i18n";

export function useHostelStrings() {
  const { language } = useAppLocale();
  return useMemo(() => {
    const hi = language === "hi";
    const tr = (enText: string, hiText: string) => (hi ? hiText : enText);
    return {
      language,
      isHindi: hi,
      tr,
      label: (key: string) => hostelLabel(key, language),
      tabs: {
        home: tr("Home", "होम"),
        hostel: tr("Hostel", "छात्रावास"),
        attendance: tr("Attendance", "उपस्थिति"),
        requests: tr("Requests", "अनुरोध"),
        more: tr("More", "अधिक"),
      },
      bedStatus: {
        AVAILABLE: tr("Available", "उपलब्ध"),
        OCCUPIED: tr("Occupied", "आवंटित"),
        RESERVED: tr("Reserved", "आरक्षित"),
        MAINTENANCE: tr("Under maintenance", "रखरखाव में"),
        UNDER_MAINTENANCE: tr("Under maintenance", "रखरखाव में"),
        BLOCKED: tr("Blocked", "अवरुद्ध"),
        INACTIVE: tr("Inactive", "निष्क्रिय"),
        OUT_OF_SERVICE: tr("Out of service", "सेवा से बाहर"),
      },
      presenceStatus: {
        PRESENT: tr("Confirmed present", "उपस्थित पुष्ट"),
        ON_LEAVE: tr("Authorized leave", "स्वीकृत छुट्टी"),
        OUTPASS_ACTIVE: tr("Outpass active", "आउटपास सक्रिय"),
        EXCEPTION: tr("Attendance exception", "अनसुलझा अपवाद"),
        PENDING: tr("Attendance pending", "उपस्थिति बाकी"),
      },
      offlineStatus: {
        SAVED_LOCALLY: tr("Saved locally", "स्थानीय रूप से सहेजा गया"),
        PENDING_SYNC: tr("Pending sync", "सिंक लंबित"),
        SYNCHRONIZED: tr("Synchronized", "सिंक हो गया"),
        SYNC_FAILED: tr("Sync failed", "सिंक विफल"),
        REQUIRES_REVIEW: tr("Requires review", "समीक्षा आवश्यक"),
      },
      actions: {
        retry: tr("Retry", "फिर प्रयास करें"),
        refresh: tr("Refresh", "रिफ्रेश"),
        save: tr("Save", "सहेजें"),
        submit: tr("Submit", "जमा करें"),
        cancel: tr("Cancel", "रद्द करें"),
        confirm: tr("Confirm", "पुष्टि करें"),
        close: tr("Close", "बंद करें"),
        filter: tr("Filter", "फ़िल्टर"),
        search: tr("Search", "खोजें"),
        exportCsv: tr("Export CSV", "CSV निर्यात करें"),
        printSummary: tr("Printable summary", "प्रिंट सारांश"),
      },
      modules: {
        dashboard: tr("Hostel Operations", "छात्रावास संचालन"),
        buildings: tr("Buildings", "भवन"),
        floors: tr("Floors", "मंजिलें"),
        rooms: tr("Rooms & Beds", "कमरे और बिस्तर"),
        students: tr("Student Directory", "विद्यार्थी सूची"),
        allocate: tr("Student Allocation", "विद्यार्थी आवंटन"),
        transfers: tr("Room Transfers", "कमरा स्थानांतरण"),
        checkin: tr("Join & Check-In", "प्रवेश व चेक-इन"),
        checkout: tr("Final Checkout", "अंतिम निकासी"),
        nightRollCall: tr("Night Roll Call", "रात्रि हाजिरी"),
        qrScan: tr("QR Scanner", "QR स्कैनर"),
        exceptions: tr("Absence & Exceptions", "अनुपस्थिति अपवाद"),
        visitors: tr("Visitors", "आगंतुक"),
        mess: tr("Mess & Food Menu", "मेस व भोजन सूची"),
        fees: tr("Hostel Fees", "छात्रावास शुल्क"),
        inspections: tr("Room Inspections", "कमरा निरीक्षण"),
        housekeeping: tr("Housekeeping", "सफाई व्यवस्था"),
        maintenance: tr("Maintenance", "रखरखाव"),
        inventory: tr("Hostel Inventory", "छात्रावास सामग्री"),
        complaints: tr("Complaints", "शिकायतें"),
        discipline: tr("Discipline", "अनुशासन"),
        welfare: tr("Student Welfare", "विद्यार्थी कल्याण"),
        emergency: tr("Emergency Center", "आपातकाल केंद्र"),
        staff: tr("Staff & Handover", "स्टाफ व शिफ्ट हैंडओवर"),
        activities: tr("Study & Activities", "अध्ययन व गतिविधियाँ"),
        notices: tr("Notice Board", "सूचना पट्ट"),
        reports: tr("Reports & Analytics", "रिपोर्ट व विश्लेषण"),
        notifications: tr("Notification Center", "सूचना केंद्र"),
        myWorkspace: tr("My Workspace", "मेरा कार्यक्षेत्र"),
        settings: tr("Profile & Settings", "प्रोफ़ाइल व सेटिंग्स"),
      },
    };
  }, [language]);
}
