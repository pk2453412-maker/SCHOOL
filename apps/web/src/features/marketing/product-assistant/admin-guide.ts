import type { GuideLanguage, GuideText } from "./support-topics";
import { supportClauses } from "./support-flows";

const t = (en: string, hi: string, hinglish: string): GuideText => ({ en, hi, hinglish });
export const adminTopics = [
  "queue",
  "school",
  "visitor",
  "grants",
  "knowledge",
  "budget",
  "report",
] as const;
export type AdminTopic = (typeof adminTopics)[number];
export const adminLabels = {
  menu: t("Admin tools", "एडमिन विकल्प", "Admin tools"),
  queue: t("Support overview", "सपोर्ट सारांश", "Support overview"),
  school: t("School questions", "स्कूल के सवाल", "School ke sawaal"),
  visitor: t("Visitor questions", "विज़िटर के सवाल", "Visitor ke sawaal"),
  grants: t("Investigation access", "जाँच की अनुमति", "Investigation access"),
  knowledge: t("Review articles", "लेख समीक्षा", "Articles review karein"),
  budget: t("Daily limits", "दैनिक सीमाएँ", "Daily limits"),
  report: t("Quality report", "गुणवत्ता रिपोर्ट", "Quality report"),
};
export const adminCopy = {
  error: t(
    "Unavailable or changed. Check access, refresh or verify your sign-in again.",
    "जानकारी बदली है या उपलब्ध नहीं है। अनुमति जाँचें और दोबारा साइन इन करें।",
    "Data badal gaya ya access nahi hai. Refresh ya sign-in check karein.",
  ),
  empty: t("No matching items.", "कोई रिकॉर्ड नहीं मिला।", "Koi record nahi mila."),
  review: t("Review", "समीक्षा करें", "Review karein"),
  confirm: t("Confirm change", "पुष्टि करें", "Confirm karein"),
  send: t("Confirm and send reply", "पुष्टि करके जवाब भेजें", "Confirm karke reply bhejein"),
  sent: t("Reply sent in the ticket.", "टिकट में जवाब भेजा गया।", "Ticket mein reply bhej diya."),
  done: t("Change saved.", "बदलाव सहेजा गया।", "Change save ho gaya."),
  requested: t(
    "Request submitted for independent approval.",
    "अन्य अधिकारी से अनुमति माँगी गई।",
    "Doosre admin se approval maanga gaya.",
  ),
  draft: t("Editable reply", "जवाब का मसौदा", "Reply edit karein"),
  request: t("Request branch check", "शाखा की जाँच माँगें", "Branch check maangein"),
  purpose: t(
    "Reason for the request (20+ characters)",
    "कारण लिखें (कम से कम 20 अक्षर)",
    "Reason likhein (kam se kam 20 characters)",
  ),
  grant: t(
    "Read branch counts for this ticket for 30 minutes after independent approval. The timer starts when requested.",
    "अनुमोदन के बाद केवल शाखाओं की संख्या दिखेगी। समय अनुरोध से 30 मिनट है।",
    "Approval ke baad sirf branch counts. Request se 30 minute ka time hai.",
  ),
  publish: t(
    "Publish to Help Center",
    "सहायता केंद्र में प्रकाशित करें",
    "Help Center mein publish karein",
  ),
  withdraw: t("Withdraw article", "लेख हटाएँ", "Article hatayein"),
  restore: t("Load previous limits", "पिछली सीमाएँ भरें", "Pichhli limits load karein"),
  caps: t(
    "Daily usage resets at midnight UTC. Zero disables new requests. Server limits still apply.",
    "दैनिक गिनती रात 12 बजे UTC पर बदलती है। शून्य से नया उपयोग बंद होगा। सर्वर सीमा लागू रहेगी।",
    "Usage midnight UTC par reset hota hai. Zero se nayi requests band. Server limits bhi lagu hain.",
  ),
  tickets: t("Visitor tickets", "विज़िटर टिकट", "Visitor tickets"),
  notices: t("Email notices", "ईमेल सूचनाएँ", "Email notices"),
  preview: t("Gemini replies and previews", "Gemini जवाब और प्रीव्यू", "Gemini replies aur previews"),
  used: t("Used / maximum", "उपयोग / अधिकतम", "Used / maximum"),
  newest: t("Latest customer message", "ग्राहक का अंतिम संदेश", "Customer ka latest message"),
  public: t(
    "Visible to the customer in this ticket. No email will be sent.",
    "ग्राहक को इस टिकट में दिखेगा। ईमेल नहीं भेजा जाएगा।",
    "Customer ko isi ticket mein dikhega. Email nahi jayega.",
  ),
  eligible: t(
    "Awaiting a reply, oldest first",
    "उत्तर की प्रतीक्षा में, पुराने पहले",
    "Reply pending, purane pehle",
  ),
  next: t("Next", "आगे", "Aage"),
  previous: t("Previous", "पीछे", "Peechhe"),
};
export const channelNames = {
  school: t("School", "स्कूल", "School"),
  visitor: t("Visitor", "विज़िटर", "Visitor"),
};
export const adminMetrics = {
  school: t("Open school tickets", "खुले स्कूल टिकट", "Open school tickets"),
  visitor: t("Open visitor tickets", "खुले विज़िटर टिकट", "Open visitor tickets"),
  platform: t("Open platform tickets", "खुले प्लेटफ़ॉर्म टिकट", "Open platform tickets"),
  escalated: t("Schools escalated", "एस्केलेट स्कूल टिकट", "Escalated school tickets"),
  schoolPending: t("Schools awaiting reply", "स्कूल के अनुत्तरित सवाल", "School reply pending"),
  visitorPending: t("Visitors awaiting reply", "विज़िटर के अनुत्तरित सवाल", "Visitor reply pending"),
  expired: t(
    "Expired visitor receipts still open",
    "समाप्त रसीद वाले खुले टिकट",
    "Expired receipt wale open tickets",
  ),
  received: t("Visitors received · 7 days", "विज़िटर टिकट · 7 दिन", "Visitor tickets · 7 din"),
  answered: t("Visitors answered · 7 days", "विज़िटर जवाब · 7 दिन", "Visitor replies · 7 din"),
  closed: t("Visitors resolved · 7 days", "विज़िटर समाधान · 7 दिन", "Visitor resolved · 7 din"),
  failed: t("Notice failures · 7 days", "असफल सूचनाएँ · 7 दिन", "Notice failures · 7 din"),
  rating: t("Average ticket rating", "औसत टिकट रेटिंग", "Average ticket rating"),
  votes: t("Ticket ratings", "टिकट रेटिंग", "Ticket ratings"),
  active: t("Active branches", "सक्रिय शाखाएँ", "Active branches"),
  inactive: t("Inactive branches", "निष्क्रिय शाखाएँ", "Inactive branches"),
};
export const feedbackLabels = {
  abandoned: t("Stopped trying", "कोशिश छोड़ दी", "Try karna chhod diya"),
  helpful: t("Helpful", "उपयोगी", "Helpful"),
  unresolved: t("Still need help", "और मदद चाहिए", "Aur help chahiye"),
  unmatched: t("No match", "उत्तर नहीं मिला", "Match nahi mila"),
  title: t("Guide feedback · 7 UTC days", "गाइड फ़ीडबैक · 7 दिन UTC", "Guide feedback · 7 din UTC"),
  thanks: t("Feedback recorded", "प्रतिक्रिया मिली", "Feedback mil gaya"),
  error: t("Try again later", "बाद में प्रयास करें", "Baad mein try karein"),
};
export function adminIntent(question: string): AdminTopic | undefined {
  const { query, mixed } = supportClauses(question);
  if (mixed || /password|otp/i.test(query)) return;
  if (/support access|support grant|जाँच की अनुमति/i.test(query)) return "grants";
  if (/how (can|to|do)|kaise|कैसे/i.test(query)) return;
  if (/(?:reply|tickets?|question|सवाल|टिकट)/i.test(query) && /visitor|विज़िटर/i.test(query))
    return "visitor";
  if (/(?:reply|tickets?|question|सवाल|टिकट)/i.test(query) && /school|स्कूल/i.test(query))
    return "school";
  if (/investigat/i.test(query)) return "grants";
  if (/knowledge base|review articles?|approve article|लेख समीक्षा/i.test(query)) return "knowledge";
  if (/daily limit|support budget|preview budget|दैनिक सीमा/i.test(query)) return "budget";
  if (/support report|quality report|feedback|फीडबैक|रिपोर्ट दिखा/i.test(query)) return "report";
  if (
    /support queue|support overview|pending tickets?|unanswered|open tickets?|कितने टिकट|लंबित टिकट/i.test(
      query,
    )
  )
    return "queue";
}

export type Caps = Record<"tickets" | "notices" | "preview", number>;
export type Channel = "visitor" | "school";
export type AdminDraft =
  | { kind: "reply"; channel: Channel; id: string; version: string; body: string }
  | { kind: "grant"; id: string; version: string; reason: string }
  | { kind: "article"; id: string; version: string; publish: boolean }
  | { kind: "limits"; version: string; caps: Caps };
export type AdminReview = { draft: AdminDraft; expires: number; signature: string; label: string };
export type AdminView = {
  source?: { label: string; href: string };
  rows?: { key: keyof typeof adminMetrics; value: number | string }[];
  items?: { id: string; title: string; caption: string; disabled?: boolean }[];
  more?: boolean;
  votes?: {
    language: GuideLanguage;
    department: string;
    outcome: "helpful" | "unmatched" | "unresolved" | "abandoned";
    total: number;
  }[];
  limits?: { max: Caps; used: Caps; previous?: Caps };
  title?: string;
  detail?: string;
  draft?: AdminDraft;
  expires?: number;
};
export function replySuggestion(message: string, lang: GuideLanguage) {
  const login = /sign.?in|log.?in|otp|पासवर्ड|लॉगिन/i;
  const payment = /bill|payment|fees?|receipt|फीस|भुगतान/i;
  const text = login.test(message)
    ? t(
        "Please confirm whether the sign-in page opens and which step fails. Never share your password or OTP.",
        "कृपया बताएं कि लॉगिन पेज खुलता है या नहीं और समस्या किस चरण में आती है। पासवर्ड या ओटीपी न भेजें।",
        "Login page khulta hai? Kis step par issue aata hai? Password ya OTP share na karein.",
      )
    : payment.test(message)
      ? t(
          "Please check the payment status in the portal and tell us what it shows. Do not send bank details or make a duplicate payment.",
          "पोर्टल पर भुगतान की स्थिति देखकर बताएं। बैंक विवरण न भेजें और दोबारा भुगतान न करें।",
          "Portal mein payment status check karke batayein. Bank details share ya repeat payment na karein.",
        )
      : t(
          "Which screen were you using and what happened just before the issue? Please leave out personal details.",
          "किस स्क्रीन पर समस्या आई और उससे पहले क्या हुआ? निजी जानकारी न भेजें।",
          "Kis screen par dikkat aayi aur usse pehle kya hua? Personal details na bhejein.",
        );
  return text[lang];
}
