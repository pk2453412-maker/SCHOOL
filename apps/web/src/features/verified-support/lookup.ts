import type {
  GuideLanguage,
  GuideText,
} from "@/features/marketing/product-assistant/support-topics";
import { supportClauses } from "@/features/marketing/product-assistant/support-flows";
import type { SchoolSelection } from "@/features/marketing/product-assistant/school-guide";

export const lookupTopics = ["balance", "receipt", "results", "attendance", "class"] as const;
export type LookupTopic = (typeof lookupTopics)[number];
export type LookupContext = {
  site: string;
  ref: string;
  branch?: string;
  topic: LookupTopic;
  language: GuideLanguage;
};
export type LookupChoice = { key: string; label: string };
export type Summary =
  | { kind: "balance"; amount: string }
  | { kind: "receipt"; number: string; date: string; amount: string }
  | { kind: "results"; exam: string; marks: string; grade: string | null }
  | { kind: "attendance"; recorded: number; present: number; absent: number }
  | { kind: "class"; date: string; marked: number; eligible: number };
export type LookupReply = { expires: number } & (
  | { choices: LookupChoice[] }
  | { label: string; summary: Summary | null; checked: string; href: string }
);
const t = (en: string, hi: string, hinglish: string): GuideText => ({ en, hi, hinglish });
export const titles: Record<LookupTopic, GuideText> = {
  balance: t("Outstanding fees", "बकाया फीस", "Pending fees"),
  receipt: t("Latest fee receipt", "ताज़ा फीस रसीद", "Latest fees receipt"),
  results: t("Latest published result", "नवीनतम प्रकाशित परिणाम", "Latest published result"),
  attendance: t("Student attendance", "विद्यार्थी की उपस्थिति", "Student attendance"),
  class: t("Assigned class attendance", "सौंपी गई कक्षा की उपस्थिति", "Assigned class attendance"),
};
export const privateCopy = {
  intro: t(
    "Open the school portal to check this privately. Sign in there with your own school account. Never enter passwords or codes in chat.",
    "निजी जानकारी के लिए स्कूल पोर्टल में अपने खाते से साइन इन करें। चैट में पासवर्ड या कोड न लिखें।",
    "Private details ke liye school portal par apne account se sign in karein. Chat mein password ya OTP na likhein.",
  ),
  open: t("Open secure view", "सुरक्षित पेज खोलें", "Secure page kholein"),
  heading: t("Private school lookup", "निजी स्कूल जानकारी", "Private school details"),
  choose: t("Select a record to check", "जानकारी के लिए चुनें", "Record chunein"),
  start: t("Check my access", "मेरा एक्सेस जाँचें", "Access check karein"),
  wait: t("Checking access…", "अनुमति जाँच रहे हैं…", "Access check ho raha hai…"),
  hide: t("Hide details", "जानकारी छिपाएँ", "Details hatayein"),
  retry: t("Check again", "फिर से जाँचें", "Dobara check karein"),
  denied: t(
    "This lookup is unavailable. Check the school and account, or contact the school office.",
    "यह जानकारी उपलब्ध नहीं है। स्कूल और खाता जाँचें या स्कूल कार्यालय से संपर्क करें।",
    "Details available nahi hain. School aur account check karein ya school office se baat karein.",
  ),
  unavailable: t(
    "No eligible entry is available for this selection.",
    "इस चयन के लिए कोई जानकारी उपलब्ध नहीं है।",
    "Is selection ke liye details available nahi hain.",
  ),
  hidden: t(
    "Details cleared. Check your access again to continue.",
    "जानकारी हटा दी गई है। आगे बढ़ने के लिए दोबारा जाँचें।",
    "Details hata di gayi hain. Aage badhne ke liye access dobara check karein.",
  ),
  notice: t(
    "Only use this view on a trusted device. Details clear when you leave the tab or after one minute. Sign out when finished.",
    "विश्वसनीय डिवाइस पर ही खोलें। टैब छोड़ते ही या एक मिनट में जानकारी हट जाएगी। काम पूरा होने पर साइन आउट करें।",
    "Trusted device par hi kholein. Tab chhodte hi ya ek minute mein details hat jayengi. Kaam ke baad sign out karein.",
  ),
  checked: t("Checked", "जाँच का समय", "Check kiya"),
  portal: t("Open in portal", "पोर्टल खोलें", "Portal kholein"),
  login: t("Sign in again", "दोबारा साइन इन करें", "Phir sign in karein"),
};
export function lookupIntent(text: string): LookupTopic | undefined {
  const { query: q } = supportClauses(text);
  if (
    !q ||
    /\b(?:how(?! much| many)|where|steps?|guide|kaise|kahan|kaha|kese|publish|change|edit|collect|approve|mark attendance|reset|subscription|arclivo|ticket|otp|password|other student|someone else|another child)\b|कैसे|कहाँ|पासवर्ड|बदल|दूसरे छात्र/i.test(
      q,
    )
  )
    return;
  const attendance =
    /\b(?:attendance|attendence|attandance|hazri|haazri)\b|उपस्थिति|हाज़िरी|अटेंडेंस/i.test(q);
  const show =
    /\b(?:show|check|view|get|see|dikha\w*|bata\w*|dekh\w*|kitn\w*)\b|दिखा|बता|देख|कितन/i.test(q);
  if (
    attendance &&
    /\b(?:class|section)\b|कक्षा/i.test(q) &&
    (show || /\bmy class\b|मेरी कक्षा/i.test(q))
  )
    return "class";
  const personal =
    /\b(?:my|mine|mera|meri|mere|apna|apni|child|son|daughter|bachch\w*|bach[ae]\w*|bete|beti)\b|मेरा|मेरी|मेरे|अपन[ाीे]|बच्च|बेट[ेी]/i.test(
      q,
    );
  if (!personal && !show) return;
  if (attendance) return "attendance";
  if (
    /\b(?:results?|marks?|marksheet|report card|grades?)\b|रिजल्ट|रिज़ल्ट|परिणाम|अंक|मार्कशीट/i.test(q)
  )
    return "results";
  if (/\b(?:receipt|reciept|rasid|raseed)\b|रसीद/i.test(q)) return "receipt";
  if (
    (personal || /pending|due|balance|बकाया/i.test(q)) &&
    /\bfees?\b|फीस|फ़ीस|शुल्क/i.test(q) &&
    !/\b(?:structure|published|schedule|admission|payment failed|deducted)\b|कट गए/i.test(q)
  )
    return "balance";
}
export function lookupLink(
  origin: string,
  { school, branch }: SchoolSelection,
  topic: LookupTopic,
  language: GuideLanguage,
) {
  const params = new URLSearchParams({ site: school.hostname, ref: school.ref, topic, language });
  if (branch) params.set("branch", branch);
  const port =
    process.env.NODE_ENV === "development" &&
    origin === "http://localhost" &&
    typeof window !== "undefined" &&
    window.location.port
      ? ":" + window.location.port
      : "";
  return origin + port + "/verified-support?" + params;
}
export function summaryLines(summary: Summary, l: GuideLanguage) {
  switch (summary.kind) {
    case "balance":
      return [summary.amount];
    case "receipt":
      return [summary.number, summary.amount, summary.date];
    case "results":
      return [summary.exam, summary.marks, summary.grade].filter(Boolean);
    case "attendance":
      return [
        t("Finalized days", "अंतिम दर्ज दिन", "Finalized din")[l] + " · " + summary.recorded,
        t("Present", "उपस्थित", "Present")[l] + " · " + summary.present,
        t("Absent", "अनुपस्थित", "Absent")[l] + " · " + summary.absent,
      ];
    case "class":
      return [
        summary.date,
        t("Attendance marked", "उपस्थिति दर्ज", "Attendance mark hui")[l] +
          " · " +
          summary.marked +
          " / " +
          summary.eligible,
      ];
  }
}
