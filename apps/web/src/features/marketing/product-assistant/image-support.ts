import { answerPublicProductQuestion, type ProductAssistantAnswer } from "./assistant-engine";
import { detectIssues, issueLabels, issueQuery, type Issue } from "./diagnostics";
import type { Audience } from "./support-flows";
import type { GuideText } from "./support-topics";

const t = (en: string, hi: string, hinglish: string): GuideText => ({ en, hi, hinglish });
export const imageCopy = {
  open: t("Attach image", "चित्र जोड़ें", "Image jodein"),
  remove: t("Remove image", "चित्र हटाएँ", "Image hatayein"),
  cancel: t("Cancel analysis", "जाँच रोकें", "Check rokein"),
  placeholder: t("Ask about this image…", "चित्र के बारे में पूछें…", "Image ke baare mein poochhein…"),
  ready: t("Image attached", "चित्र जुड़ गया", "Image jud gayi"),
  hint: t(
    "Checked on this device when you send.",
    "भेजने पर यहीं जाँच होगी।",
    "Send karne par yahin check hoga.",
  ),
  reading: t("Reading image…", "चित्र पढ़ रहे हैं…", "Image padh rahe hain…"),
  loading: t("Preparing image…", "चित्र लोड हो रहा है…", "Image load ho rahi hai…"),
  failed: t(
    "Could not read the image. Try again or type the error.",
    "चित्र नहीं पढ़ सके। फिर कोशिश करें या त्रुटि लिखें।",
    "Image nahi padh paaye. Dobara try karein ya error likhein.",
  ),
  invalid: t(
    "Choose one PNG or JPEG up to 5 MB.",
    "5 MB तक का एक PNG या JPEG चुनें।",
    "Ek PNG ya JPEG chunein, 5 MB tak.",
  ),
  sent: t("Attached image", "संलग्न चित्र", "Attached image"),
  unknown: t(
    "I couldn’t identify an Arclivo issue in this image. Send a clearer screenshot or describe what you need help with.",
    "चित्र में आर्कलिवो की समस्या पहचान नहीं पाया। साफ़ स्क्रीनशॉट भेजें या अपनी समस्या लिखें।",
    "Image mein Arclivo ki problem samajh nahi aayi. Clear screenshot bhejein ya problem likhein.",
  ),
  qr: t(
    "I found a QR code. I can’t verify its destination or confirm a payment from the image. If this is for school fees, check the payment status in your school portal.",
    "चित्र में QR कोड है। इससे लिंक या भुगतान की पुष्टि नहीं हो सकती। स्कूल फीस के लिए पोर्टल में भुगतान की स्थिति देखें।",
    "Image mein QR code hai. Isse link ya payment confirm nahi kar sakta. School fees ke liye portal mein payment status dekhein.",
  ),
  upi: t(
    "This looks like a UPI payment QR. It is not a payment receipt. For school fees, check the transaction status in the school portal. I can’t verify the recipient from this image.",
    "यह UPI भुगतान का QR कोड लगता है। यह रसीद नहीं है। स्कूल पोर्टल में फीस के भुगतान की स्थिति देखें। चित्र से प्राप्तकर्ता की पुष्टि नहीं हो सकती।",
    "Yeh UPI payment QR lag raha hai. Yeh receipt nahi hai. Fees ka status school portal mein check karein. Image se receiver verify nahi kar sakta.",
  ),
  textOnly: t(
    "I couldn’t identify the screen. Based on your question",
    "स्क्रीन पहचान नहीं पाया। आपके सवाल के आधार पर",
    "Screen pehchan nahi paaya. Aapke sawaal ke hisaab se",
  ),
};

const screens = {
  receipt: [t("Fee receipt", "फ़ीस की रसीद", "Fee receipt"), "fee receipt"],
  login: [t("Sign-in screen", "लॉगिन स्क्रीन", "Login screen"), "login help"],
  payment: [t("Payment screen", "भुगतान स्क्रीन", "Payment screen"), "payment pending"],
  attendance: [t("Attendance", "उपस्थिति", "Attendance"), "attendance"],
  invoice: [
    t("Subscription invoice", "सब्सक्रिप्शन इनवॉइस", "Subscription invoice"),
    "Download subscription invoice",
  ],
} as const;
export type ImageFacts = { issues: Issue[]; qr?: "upi" | "qr"; screen?: keyof typeof screens };

// Only retain fixed labels. Recognized text and QR contents must never become a prompt or URL.
export function classifyImage(text: string, qr?: ImageFacts["qr"]): ImageFacts {
  const plain = text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
  const screen = /fee[s ]*receipt|receipt (?:no|number|pdf)|फीस.*रसीद/.test(plain)
    ? "receipt"
    : /subscription invoice|billing invoice|सब्सक्रिप्शन इनवॉइस/.test(plain)
      ? "invoice"
      : /\b(sign in|log ?in|forgot password)\b|लॉगिन|पासवर्ड भूल/.test(plain)
        ? "login"
        : /attendance|उपस्थिति|हाज़िरी/.test(plain)
          ? "attendance"
          : /payment|भुगतान|scan (?:&|and|to) pay/.test(plain)
            ? "payment"
            : undefined;
  return {
    issues: detectIssues(text),
    screen,
    qr:
      qr === "upi" || /\bupi\b.{0,30}\bqr\b/.test(plain)
        ? "upi"
        : /\bscan (?:&|and|to) pay\b/.test(plain)
          ? "qr"
          : qr,
  };
}

function prefix(label: GuideText, answer: GuideText) {
  return t(
    label.en + "\n" + answer.en,
    label.hi + "\n" + answer.hi,
    label.hinglish + "\n" + answer.hinglish,
  );
}
const local = (answer: GuideText): ProductAssistantAnswer => ({
  mode: "SEARCH_GROUNDED_GUIDE",
  modeDisclosure: { en: "On-device image check", hi: "डिवाइस पर चित्र जाँच" },
  blockedPromptInjection: false,
  localOnly: true,
  answer,
  citations: [],
});
export function imageReply(
  facts: ImageFacts,
  caption: string,
  audience: Audience,
): ProductAssistantAnswer {
  const ask = (q: string, previous?: string) => answerPublicProductQuestion(q, previous, audience);
  const typed = caption ? ask(caption) : undefined;
  if (typed?.blockedPromptInjection) return typed;
  const preferred = detectIssues(caption);
  const issue =
    facts.issues.find((id) => preferred.includes(id) || caption.includes(id)) ?? facts.issues[0];
  const screen = facts.screen && screens[facts.screen];
  const match = issue ? ask(issueQuery[issue]) : screen ? ask(screen[1]) : undefined;
  const label = issue ? issueLabels[issue] : screen?.[0];
  const follow = caption && match ? ask(caption, match.topicId) : typed;
  const specific =
    follow?.topicId && !follow.latest && !follow.blockedPromptInjection ? follow : undefined;
  if (facts.qr && !issue) {
    const note = imageCopy[facts.qr];
    if (
      !specific ||
      !["receipts", "receipt-file", "school-payment", "payment-pending"].includes(specific.topicId!)
    )
      return local(note);
    return {
      ...specific,
      answer: prefix(note, specific.answer),
      localOnly: true,
      assistedFaq: false,
    };
  }
  if (!match && !specific) return local(imageCopy.unknown);
  const reply = specific ?? match!;
  const list = (language: keyof GuideText) =>
    facts.issues.map((id) => issueLabels[id][language]).join(" · ");
  const detected =
    facts.issues.length > 1
      ? t(list("en"), list("hi"), list("hinglish"))
      : (label ?? imageCopy.textOnly);
  return {
    ...reply,
    answer: prefix(detected, reply.answer),
    issue: reply.topicId === match?.topicId ? issue : reply.issue,
    localOnly: true,
    assistedFaq: false,
  };
}
