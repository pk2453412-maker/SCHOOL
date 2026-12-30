import type { GuideText } from "./support-topics";
import type { SchoolTopic } from "./school-guide";
import { supportClauses } from "./support-flows";

const t = (en: string, hi: string, hinglish: string): GuideText => ({ en, hi, hinglish });
export const ownerTopics = [
  "attendance",
  "fees",
  "staff",
  "subscription",
  "storage",
  "tickets",
  "content",
] as const;
export type OwnerTopic = (typeof ownerTopics)[number];
export const ownerLabels = {
  menu: t("Owner tools", "मालिक के विकल्प", "Owner tools"),
  attendance: t("Today’s attendance", "आज की उपस्थिति", "Aaj ki attendance"),
  fees: t("Fees verified today", "आज सत्यापित फीस", "Aaj verify hui fees"),
  staff: t("Active staff", "सक्रिय कर्मचारी", "Active staff"),
  subscription: t("School subscription", "स्कूल की सदस्यता", "School subscription"),
  storage: t("Storage usage", "स्टोरेज का उपयोग", "Storage ka use"),
  tickets: t("My support tickets", "मेरे सपोर्ट टिकट", "Mere support tickets"),
  content: t("Public bot settings", "सार्वजनिक बॉट की सेटिंग", "Public bot settings"),
};
export const ownerCopy = {
  noPlan: t(
    "No current subscription found.",
    "वर्तमान सदस्यता नहीं मिली।",
    "Koi current subscription nahi mili.",
  ),
  school: t("Whole school", "पूरा स्कूल", "Poora school"),
  branches: t("All authorized branches", "सभी अधिकृत शाखाएँ", "Sabhi allowed branches"),
  checked: t("Checked", "जाँच का समय", "Check kiya"),
  open: t("Open in portal", "पोर्टल में खोलें", "Portal mein kholein"),
  loading: t("Checking your workspace…", "अनुमति जाँच रहे हैं…", "Workspace check ho raha hai…"),
  denied: t(
    "Unavailable here. Check your access and refresh the portal.",
    "उपलब्ध नहीं। अनुमति जाँचें और पोर्टल फिर खोलें।",
    "Access check karein aur portal refresh karein.",
  ),
  expired: t(
    "View expired. Open the tool again.",
    "समय पूरा हुआ। दोबारा खोलें।",
    "Time khatam hua. Dobara kholein.",
  ),
  error: t(
    "Could not verify this change. Reopen the tool and check the latest status.",
    "बदलाव की पुष्टि नहीं हुई। दोबारा खोलकर स्थिति जाँचें।",
    "Change verify nahi hua. Dobara kholkar status check karein.",
  ),
  review: t("Review changes", "बदलाव देखें", "Changes check karein"),
  edit: t("Edit", "संपादित करें", "Edit karein"),
  send: t("Confirm and send", "पुष्टि करके भेजें", "Confirm karke bhejein"),
  save: t("Confirm and save", "पुष्टि करके सहेजें", "Confirm karke save karein"),
  saved: t("Public bot settings saved.", "सेटिंग सहेजी गई।", "Settings save ho gayi."),
  sent: t("Ticket created", "टिकट बन गया", "Ticket ban gaya"),
  enabled: t(
    "Checked topics can appear in the public bot across all branches. Only approved public information is used. The website stays unchanged.",
    "चुने विषय सभी शाखाओं के सार्वजनिक बॉट में दिख सकते हैं। केवल स्वीकृत सार्वजनिक जानकारी दिखेगी। वेबसाइट नहीं बदलेगी।",
    "Checked topics sabhi branches ke public bot mein dikh sakte hain. Sirf approved public info dikhegi. Website same rahegi.",
  ),
  shown: t("On", "चालू", "On"),
  hidden: t("Off", "बंद", "Off"),
  category: t("Choose a category", "श्रेणी चुनें", "Category chunein"),
  subject: t("Subject", "विषय", "Subject"),
  description: t(
    "Describe the problem without personal details, passwords or OTPs.",
    "समस्या लिखें। निजी जानकारी, पासवर्ड या ओटीपी न डालें।",
    "Problem likhein. Personal details, password ya OTP mat daalein.",
  ),
  create: t("Draft a ticket", "टिकट का मसौदा बनाएँ", "Ticket draft karein"),
  noTickets: t("No recent tickets.", "कोई हाल का टिकट नहीं।", "Koi recent ticket nahi hai."),
};
export const metrics = {
  recorded: t("Final daily marks", "अंतिम दैनिक रिकॉर्ड", "Final daily records"),
  present: t("Present", "उपस्थित", "Present"),
  absent: t("Absent", "अनुपस्थित", "Absent"),
  count: t("Verified payments", "सत्यापित भुगतान", "Verified payments"),
  collected: t("Gross receipts", "कुल प्राप्ति", "Total collection"),
  staff: ownerLabels.staff,
  teachers: t("Teachers", "शिक्षक", "Teachers"),
  plan: t("Plan", "प्लान", "Plan"),
  status: t("Status", "स्थिति", "Status"),
  end: t("Period ends", "अवधि समाप्ति", "Period end"),
  used: t("Used", "इस्तेमाल हुआ", "Used"),
  reserved: t("Reserved", "आरक्षित", "Reserved"),
  limit: t("Limit", "सीमा", "Limit"),
  remaining: t("Available", "उपलब्ध", "Available"),
};
export type OwnerDraft =
  | { kind: "ticket"; categoryId: string; subject: string; description: string }
  | { kind: "content"; revision: string; hidden: SchoolTopic[] };
export type OwnerReview = { draft: OwnerDraft; expires: number; nonce: string; signature: string };
export type OwnerView = {
  school: string;
  branch: string | null;
  checked: string;
  timezone: string;
  date?: string;
  rows?: { key: keyof typeof metrics; value: string | number }[];
  tickets?: { ticketNumber: string; status: string }[];
  categories?: { id: string; name: string }[];
  visibility?: Extract<OwnerDraft, { kind: "content" }>;
};
export function ownerIntent(question: string): OwnerTopic | undefined {
  const { query, mixed } = supportClauses(question);
  if (
    mixed ||
    /how (do|can|to)|kaise|कैसे|yesterday|tomorrow|last (week|month)|कल|पिछले|password|otp|\d{4,}/i.test(
      query,
    )
  )
    return;
  if (
    /ticket|टिकट/i.test(query) &&
    /create|draft|raise|new|status|my|bana|banwa|mere|बना|मेरे|स्थिति/i.test(query)
  )
    return "tickets";
  if (
    /(?:public|visitor|पब्लिक).*(?:bot|assistant|बॉट).*(?:settings?|hide|show|topics?|सेटिंग)/i.test(
      query,
    )
  )
    return "content";
  if (
    /storage|स्टोरेज/i.test(query) &&
    /used|left|remaining|usage|space|limit|kitn|कितन|खाली|बचा/i.test(query)
  )
    return "storage";
  if (
    /subscription|सदस्यता|\bplan\b|प्लान/i.test(query) &&
    /expir|renew|current|status|end|valid|kab|kya|कब|समाप्त|स्थिति/i.test(query)
  )
    return "subscription";
  if (/attendance|उपस्थिति|हाजिरी/i.test(query) && /today|aaj|आज/i.test(query)) return "attendance";
  if (
    /fees?|फीस/i.test(query) &&
    /today|aaj|आज/i.test(query) &&
    /collect|received|verified|total|jam[aā]|जमा|कलेक्शन/i.test(query)
  )
    return "fees";
  if (
    /staff|teachers?|employees?|शिक्षक|कर्मचारी|स्टाफ/i.test(query) &&
    /total|how many|count|kitn|active|कितन|कुल/i.test(query)
  )
    return "staff";
}
