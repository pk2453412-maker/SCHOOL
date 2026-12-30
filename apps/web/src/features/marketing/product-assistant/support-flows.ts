import type { GuideText } from "./support-topics";

export type Audience = "visitor" | "owner" | "admin";
export type Device = "Android" | "iPhone" | "Web";

export const supportLinks = {
  owner: {
    href: "/portal/support",
    label: { en: "School tickets", hi: "स्कूल के टिकट", hinglish: "School ke tickets" },
  },
  admin: {
    href: "/admin/support/inbox",
    label: { en: "Support inbox", hi: "सहायता इनबॉक्स", hinglish: "Support inbox" },
  },
} as const;

export const scopeReminder: GuideText = {
  en: "I can help with Arclivo and school portal features, including login, fees, attendance and results.",
  hi: "मैं आर्कलिवो और स्कूल पोर्टल में लॉगिन, फीस, उपस्थिति और परिणाम जैसे विषयों पर मदद कर सकता हूँ।",
  hinglish:
    "Main Arclivo aur school portal se judi madad kar sakta hoon. Login, fees, attendance ya results mein kya help chahiye?",
};

// Only reviewed help is available. Filter unrelated clauses before matching broad
// words such as “price”, “mobile” or “homework” to a product topic.
const unrelated =
  /\b(cricket|football score|movies?|films?|weather|news|politics|recipe|photosynthesis|jokes?|poem|bitcoin|stock price|maths?|calculate|solve|general knowledge)\b|क्रिकेट|फिल्म|मौसम|कविता|गणित|सवाल हल|होमवर्क हल|समाचार|\d\s*[+*/÷×%]\s*\d/i;
export function supportClauses(text: string) {
  const parts = text.split(/(?:[?;।!]+|\s+(?:and|aur|और|also)\s+)/i).filter((part) => part.trim());
  const relevant = parts.filter((part) => !unrelated.test(part));
  return {
    mixed: relevant.length !== parts.length,
    query: relevant.length === parts.length ? text : relevant.join(" ").trim(),
  };
}

export function detectDevice(text: string): Device | undefined {
  if (/\bandroid\b|एंड्रॉइड|एंड्रॉयड/i.test(text)) return "Android";
  if (/\b(ios|iphone)\b|आईफोन|आईफ़ोन/i.test(text)) return "iPhone";
  if (/\b(web|browser|desktop)\b|ब्राउज़र/i.test(text)) return "Web";
}

type Flow = {
  topicId: string;
  answer: GuideText;
  questions?: GuideText[];
  latest?: boolean;
  device?: Device;
};

const schoolFees = { en: "School fees", hi: "स्कूल फीस", hinglish: "School fees" };
const subscription = {
  en: "Arclivo subscription",
  hi: "आर्कलिवो सब्सक्रिप्शन",
  hinglish: "Arclivo subscription",
};
const stillStuck = { en: "Still not working", hi: "अभी भी नहीं हुआ", hinglish: "Ab bhi nahi hua" };
const failed =
  /^(?:still (?:not working|stuck|nothing|no luck)|didn.?t work|no luck|(?:ab|abhi|fir|phir) bhi (?:nahi|nhi|ni) .+|अभी भी नहीं.*|फिर भी नहीं.*)[.!?]*$/i;

export function supportFlow(
  query: string,
  previous: string | undefined,
  audience: Audience,
  priorDevice?: Device,
): Flow | undefined {
  const ticket = /\btickets?\b|टिकट/i.test(query);
  const status =
    /\b(status|track|latest|recent|update|resolve[d]?|repl(?:y|ies)|check|mera|my)\b|स्थिति|स्टेटस|पिछला|जवाब|मेरा/i.test(
      query,
    );
  if (
    audience !== "visitor" &&
    (ticket || /^(support|help desk|support inbox|सहायता)$/i.test(query))
  ) {
    return {
      topicId: "workspace-tickets",
      answer:
        audience === "owner"
          ? {
              en: "Open School tickets to review requests for this school. Choose a ticket to read its replies.",
              hi: "इस स्कूल के अनुरोध देखने के लिए स्कूल के टिकट खोलें। जवाब पढ़ने के लिए टिकट चुनें।",
              hinglish:
                "Is school ke requests dekhne ke liye School ke tickets kholein. Replies ke liye ticket chunein.",
            }
          : {
              en: "Open the support inbox, select the correct channel and choose a ticket to review its status and replies.",
              hi: "सहायता इनबॉक्स खोलें और सही चैनल में टिकट चुनकर स्थिति और जवाब देखें।",
              hinglish:
                "Support inbox mein sahi channel aur ticket chunein. Wahan status aur replies dekhein.",
            },
    };
  }
  if (ticket && status)
    return {
      topicId: "visitor-status",
      latest: true,
      answer: {
        en: "For a website ticket, check Latest ticket in the original browser within 24 hours. For a school ticket, sign in and open Support if available.",
        hi: "वेबसाइट का पिछला टिकट 24 घंटे के अंदर उसी ब्राउज़र में देखें। स्कूल टिकट के लिए लॉगिन करके उपलब्ध हो तो Support खोलें।",
        hinglish:
          "Website ka latest ticket 24 ghante ke andar isi browser mein dekhein. School ticket ke liye login karke Support kholein agar access hai.",
      },
    };

  if (
    previous === "payment-pending" &&
    /^(?:school (?:fees?|ki fees?)|स्कूल (?:की )?फीस|school|fees?)(?: thi| hai| थी| है)?[.!]?$/i.test(
      query,
    )
  )
    return {
      topicId: "school-payment",
      answer: {
        en: "In the parent portal, open Fees and select the student. A receipt is available after settlement. If it still shows pending, contact the school accounts office. Keep payment details out of this chat.",
        hi: "पैरेंट पोर्टल में Fees खोलकर छात्र चुनें। भुगतान पूरा होने पर रसीद मिलेगी। लंबित दिखने पर स्कूल के लेखा विभाग से संपर्क करें। यहाँ भुगतान विवरण न भेजें।",
        hinglish:
          "Parent portal mein Fees kholkar student chunein. Payment settle hone par receipt milegi. Pending dikhe toh school accounts office se baat karein. Yahan payment details na bhejein.",
      },
    };
  if (
    previous === "payment-pending" &&
    /^(?:arclivo )?(?:subscription|billing|plan)$|^(?:आर्कलिवो )?सब्सक्रिप्शन$/i.test(query)
  )
    return {
      topicId: "subscription-payment",
      answer: {
        en: "Check the subscription in Portal → Billing. If the payment is still pending, contact Arclivo billing support without sharing card or bank details.",
        hi: "Portal → Billing में सब्सक्रिप्शन जाँचें। भुगतान लंबित हो तो बैंक या कार्ड की जानकारी भेजे बिना बिलिंग सहायता से संपर्क करें।",
        hinglish:
          "Portal → Billing mein subscription check karein. Pending dikhe toh Arclivo billing support se baat karein. Bank ya card details share na karein.",
      },
    };
  if (
    /\b(pais[ae]|payment|fees?|money|amount|subscription|charged|debited)\b|पैसे|फीस|भुगतान|राशि/i.test(
      query,
    ) &&
    /\b(kat|kt|katt|deducted|debited|charged|pending|failed|not updated|not reflected)\b|कट|लंबित|पेंडिंग/i.test(
      query,
    )
  )
    return {
      topicId: "payment-pending",
      questions: [schoolFees, subscription],
      answer: {
        en: "Was this payment for school fees or an Arclivo subscription? I can guide you to the right place to check it.",
        hi: "यह भुगतान स्कूल की फीस का था या आर्कलिवो सब्सक्रिप्शन का?",
        hinglish: "Ye school ki fees thi ya Arclivo subscription ka payment?",
      },
    };

  if (
    /(?:subscription|arclivo|सब्सक्रिप्शन|आर्कलिवो)/i.test(query) &&
    /invoice|इनवॉइस|इनवॉइज़|चालान|बिल(?:\s|$)/i.test(query)
  )
    return {
      topicId: "invoice",
      answer: {
        en: "For an Arclivo subscription invoice, ask the School Owner to check Portal → Billing. If the invoice is missing, contact Billing without sharing bank or card details.",
        hi: "आर्कलिवो सब्सक्रिप्शन के इनवॉइस के लिए स्कूल मालिक को Portal → Billing में जाँचने को कहें। बिल न मिले तो बैंक या कार्ड की जानकारी दिए बिना बिलिंग टीम से संपर्क करें।",
        hinglish:
          "Arclivo subscription invoice ke liye School Owner se Portal → Billing check karwayein. Invoice na mile toh Billing team se baat karein. Bank ya card details share na karein.",
      },
    };

  if (previous === "otp" && failed.test(query))
    return {
      topicId: "otp-help",
      answer: {
        en: "Ask your school office to verify the registered contact. If the code still does not arrive, contact technical support. Never share the code.",
        hi: "स्कूल कार्यालय से पंजीकृत संपर्क की जाँच करवाएँ। कोड न मिले तो तकनीकी सहायता लें। कोड साझा न करें।",
        hinglish:
          "School office se registered contact check karwayein. Code na aaye toh technical support se baat karein. OTP share na karein.",
      },
    };
  if (/\botp\b|ओटीपी|verification code/i.test(query))
    return {
      topicId: "otp",
      questions: [stillStuck],
      answer: {
        en: "Check the masked phone or email on the sign-in screen. If it is correct, wait for the timer and choose Resend if available. Never share your OTP.",
        hi: "लॉगिन स्क्रीन पर दिख रहे नंबर या ईमेल के अंश जाँचें। सही हों तो टाइमर पूरा होने पर उपलब्ध Resend विकल्प चुनें। OTP साझा न करें।",
        hinglish:
          "Login screen par dikh rahe number ya email ke last characters check karein. Sahi hain toh timer ke baad Resend option mile toh use karein. OTP share na karein.",
      },
    };

  const device = detectDevice(query);
  const receipt = /\b(receipts?|reciept|raseed|rasid)\b|रसीद/i.test(query);
  if (previous === "receipts" && /^pdf (?:won't open|nahi khuli|नहीं खुली)/i.test(query)) {
    const location = priorDevice === "iPhone" ? "Files → Downloads" : "Downloads";
    return {
      topicId: "receipt-file",
      device: priorDevice,
      answer: {
        en:
          "Check " +
          location +
          " for the saved PDF. If it is missing, retry Receipt PDF in your browser. If the problem persists, contact technical support.",
        hi:
          location +
          " में PDF देखें। फ़ाइल न मिले तो ब्राउज़र में Receipt PDF फिर चुनें। दिक्कत रहे तो तकनीकी सहायता लें।",
        hinglish:
          location +
          " mein PDF dekhein. File na mile toh browser mein Receipt PDF dobara chunein. Phir bhi dikkat ho toh technical support se baat karein.",
      },
    };
  }
  if (
    previous === "receipts" &&
    device &&
    /^(?:android|iphone|ios|web|browser|desktop|एंड्रॉयड|एंड्रॉइड|आईफोन|ब्राउज़र)(?: pe| par| पर| में)?[?!.]*$/i.test(
      query,
    )
  ) {
    return {
      topicId: "receipts",
      device,
      answer: {
        en:
          device +
          " · In the parent portal, open Fees, select the student and tap Receipt PDF next to the settled payment.",
        hi: device + " · पैरेंट पोर्टल में Fees खोलें और छात्र चुनें। सफल भुगतान के पास Receipt PDF चुनें।",
        hinglish:
          device +
          " · Parent portal mein Fees kholein, student chunein aur settled payment ke paas Receipt PDF dabayein.",
      },
      questions: [{ en: "Download failed", hi: "डाउनलोड नहीं हुआ", hinglish: "Download nahi hua" }],
    };
  }
  const followUp =
    previous === "receipts" &&
    (/^(?:pdf|download|डाउनलोड|पीडीएफ)(?:\s|[?.!]|$)/i.test(query) || failed.test(query));
  if (
    (receipt && /download.*(?:fail|nahi|nhi|not|rha)|can't download|डाउनलोड नहीं/i.test(query)) ||
    followUp
  ) {
    const current = device ?? priorDevice;
    const prefix = current ? current + " · " : "";
    return {
      topicId: "receipts",
      device: current,
      questions: [
        { en: "Receipt missing", hi: "रसीद नहीं दिख रही", hinglish: "Receipt nahi dikh rahi" },
        { en: "PDF won't open", hi: "PDF नहीं खुली", hinglish: "PDF nahi khuli" },
      ],
      answer: {
        en:
          prefix +
          "Open Fees in the parent portal and select the student. Is Receipt PDF missing, or does the file fail to open?",
        hi: prefix + "पैरेंट पोर्टल में Fees खोलकर छात्र चुनें। Receipt PDF नहीं दिख रही या फ़ाइल नहीं खुल रही?",
        hinglish:
          prefix +
          "Parent portal mein Fees kholkar student chunein. Receipt PDF nahi dikh rahi ya file nahi khul rahi?",
      },
    };
  }
}
