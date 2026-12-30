import type { GuideLanguage, GuideText } from "./support-topics";
import type { ProductAssistantAnswer } from "./assistant-engine";
import { supportClauses } from "./support-flows";

export type PublishedSchool = {
  hidden?: SchoolTopic[];
  name: string;
  hostname: string;
  address?: string;
  ref: string;
  branches: { name: string; key: string; address?: string }[];
};
export const schoolTopics = ["admissions", "fees", "contact", "hours", "notices"] as const;
export type SchoolTopic = (typeof schoolTopics)[number];
export type SchoolSelection = { school: PublishedSchool; branch?: string };
export type SchoolInfo = {
  school: PublishedSchool;
  path: string;
  contact?: { address?: string; phone?: string; email?: string; hours?: string };
  admission?: { session: string; open: boolean; deadline?: string; eligibility?: string };
  fees?: { session: string; grade: string; category: string; amount: string; frequency: string }[];
  notices?: { title: string; summary: string; path: string }[];
};
export const labels: Record<SchoolTopic, GuideText> = {
  admissions: { en: "Admission dates", hi: "प्रवेश की तारीख", hinglish: "Admission ki date" },
  fees: { en: "Published fees", hi: "प्रकाशित फीस", hinglish: "School ki fees" },
  contact: { en: "School contact", hi: "स्कूल का संपर्क", hinglish: "School ka contact" },
  hours: { en: "Office hours", hi: "कार्यालय का समय", hinglish: "Office timing" },
  notices: { en: "Latest notices", hi: "नई सूचनाएँ", hinglish: "Latest notices" },
};
const text = (en: string, hi: string, hinglish: string): GuideText => ({ en, hi, hinglish });
export const schoolCopy = {
  choose: text("Find school", "स्कूल खोजें", "School dhundhein"),
  search: text("Search", "खोजें", "Search"),
  prompt: text(
    "School name and city or website",
    "स्कूल का नाम और शहर या वेबसाइट",
    "School ka naam aur city ya website",
  ),
  back: text("Back to chat", "चैट पर लौटें", "Chat par lautein"),
  clear: text("Remove school", "स्कूल हटाएँ", "School hatayein"),
  branch: text("Choose campus", "शाखा चुनें", "Branch chunein"),
  main: text("School-wide information", "पूरे स्कूल की जानकारी", "Poore school ki jaankari"),
  noResults: text(
    "No published match. Try the school name or its exact domain.",
    "प्रकाशित स्कूल नहीं मिला। नाम या वेबसाइट का सही डोमेन खोजें।",
    "Published school nahi mila. Naam ya exact domain try karein.",
  ),
  hint: text(
    "Only public school websites are listed. Check the city and domain before selecting. Switching schools clears this chat.",
    "केवल सार्वजनिक वेबसाइटें दिखती हैं। शहर और डोमेन जाँचें। स्कूल बदलने पर चैट मिट जाएगी।",
    "Sirf public websites dikhengi. City aur domain check karein. School badalne par chat clear hogi.",
  ),
  waiting: text(
    "Checking published information…",
    "प्रकाशित जानकारी देख रहे हैं…",
    "Published details check ho rahi hain…",
  ),
  chooseFirst: text(
    "Choose Find school and confirm the school and campus to check published information.",
    "स्कूल खोजें और सही स्कूल व शाखा चुनें।",
    "School dhundhein aur sahi school aur branch chunein.",
  ),
  error: text(
    "I couldn't verify the published information. Please try again.",
    "प्रकाशित जानकारी की पुष्टि नहीं हो सकी। फिर प्रयास करें।",
    "Published details verify nahi ho payin. Dobara try karein.",
  ),
  unavailable: text(
    "This information is not listed for this selection. Check with the school office.",
    "इस चयन के लिए जानकारी प्रकाशित नहीं है। स्कूल कार्यालय से पूछें।",
    "Is selection ke liye details published nahi hain. School office se poochhein.",
  ),
  changed: text(
    "This selection is no longer available. Check the school website or choose again.",
    "यह चयन उपलब्ध नहीं है। स्कूल की वेबसाइट देखें या दोबारा चुनें।",
    "Ye selection ab available nahi hai. School website dekhein ya phir se chunein.",
  ),
  limited: text(
    "Too many lookups. Please wait a minute.",
    "एक मिनट बाद फिर कोशिश करें।",
    "Ek minute baad try karein.",
  ),
  promptSelected: text(
    "Ask about this school’s published details or choose a role for Arclivo help.",
    "स्कूल की प्रकाशित जानकारी पूछें या आर्कलिवो की मदद के लिए भूमिका चुनें।",
    "School ki published details poochhein ya Arclivo help ke liye role chunein.",
  ),
  placeholder: text(
    "Ask about this school or Arclivo…",
    "स्कूल या आर्कलिवो के बारे में पूछें…",
    "School ya Arclivo ke baare mein poochhein…",
  ),
};
export const schoolPrompts = (school: PublishedSchool) =>
  schoolTopics.filter((t) => !school.hidden?.includes(t)).map((t) => labels[t]);

// Resolve intent locally. Never include the chat text in a directory or facts request.
export function schoolIntent(
  input: string,
  selected: boolean,
  previous?: string,
): SchoolTopic | undefined {
  const { query } = supportClauses(input.replace(/\b(20\d\d)\/(20\d\d|\d\d)\b/g, "$1-$2"));
  if (
    (previous === "payment-pending" &&
      /^(?:(?:school|स्कूल)\s+)?(?:fees?|फीस)[?.!]*$/i.test(query)) ||
    /\b(?:my|personal|student id|roll no|mera|meri|mere|marks|attendance|application status|settings|permission|manage|edit|add|update|delete|export|issue|troubleshoot|failed|not working|teacher|accountant|admin)\b|मेरे|मेरी|मेरा|उपस्थिति|अंक|आवेदन की स्थिति/i.test(
      query,
    )
  )
    return;
  if (
    !query ||
    /(?:\b(?:arclivo|pending|due|payment|paid|invoice|receipt|reciept|refund|balance|salary|otp|password|ticket|login|portal|subscription|collect|publish|create|upload|assign|send|error|records?)\b|भुगतान|रसीद|बकाया|लॉगिन|पासवर्ड|कैसे भेजें|प्रकाशित करें)/i.test(
      query,
    )
  )
    return;
  const specific =
    selected ||
    /\b(?:school|campus|branch|admissions? (?:ki )?(?:dates?|open|kab)|last date|deadline|fee structure|office hours|published fees|latest notices?|(?:class|grade)\s*\d+)\b|स्कूल|कार्यालय|प्रवेश की (?:आखिरी |अंतिम )?तारीख|प्रकाशित फीस|नई सूचनाएँ|कक्षा\s*\d+/i.test(
      query,
    );
  if (!specific) return;
  if (
    /\b(?:office hours|opening hours|timings?|open time|closing time|kitne baje|kab khulta|when does .*open)\b|समय|कितने बजे|कब खुल/i.test(
      query,
    ) &&
    !/admission|प्रवेश/i.test(query)
  )
    return "hours";
  if (
    /\b(?:contact|address|phone|telephone|email|e-mail|helpline|location|pata)\b|संपर्क|पता|फ़ोन|फोन|ईमेल|नंबर/i.test(
      query,
    )
  )
    return "contact";
  if (
    /\b(?:notices?|circulars?|announcements?|holiday|holidays?|chh?utti)\b|सूचना|नोटिस|अवकाश|छुट्टी/i.test(
      query,
    )
  )
    return "notices";
  if (
    /\b(?:fees?|tuition|charges|shulk)\b|फीस|फ़ीस|शुल्क/i.test(query) &&
    !/\b(?:how to|kaise|setup|set up|configure)\b|कैसे/i.test(query)
  )
    return "fees";
  if (
    /\b(?:admissions?|enrolment|enrollment|dakhila)\b|प्रवेश|दाखिला|एडमिशन/i.test(query) &&
    !/\b(?:how to|kaise|setup)\b|कैसे/i.test(query)
  )
    return "admissions";
  if (selected && previous === "school-fees" && /^(class|grade|कक्षा)\s*\d+/i.test(query))
    return "fees";
  if (
    selected &&
    previous === "school-admissions" &&
    /deadline|last date|kab tak|अंतिम तारीख/i.test(query)
  )
    return "admissions";
}

const display = (fn: (l: GuideLanguage) => string): GuideText => ({
  en: fn("en"),
  hi: fn("hi"),
  hinglish: fn("hinglish"),
});
export function schoolReply(
  topic: SchoolTopic,
  answer: GuideText,
  citations: ProductAssistantAnswer["citations"] = [],
): ProductAssistantAnswer {
  return {
    mode: "SEARCH_GROUNDED_GUIDE",
    modeDisclosure: { en: "Published school information", hi: "स्कूल की प्रकाशित जानकारी" },
    topicId: "school-" + topic,
    localOnly: true,
    blockedPromptInjection: false,
    answer,
    citations,
  };
}

export function formatSchoolAnswer(
  info: SchoolInfo,
  topic: SchoolTopic,
  question: string,
  branch?: string,
  local = false,
) {
  const campus = info.school.branches.find((item) => item.key === branch);
  const title = [info.school.name, campus?.name].filter(Boolean).join(" · ");
  if (info.school.hidden?.includes(topic)) {
    const disabled = text(
      "This school does not share this topic through the public bot.",
      "स्कूल ने सार्वजनिक बॉट में यह विषय उपलब्ध नहीं कराया है।",
      "School ne public bot mein ye topic share nahi kiya hai.",
    );
    return schoolReply(
      topic,
      display((lang) => title + "\n" + disabled[lang]),
    );
  }
  const origin = local ? "" : "https://" + info.school.hostname;
  const link = (path: string, label: string) => ({ href: origin + path, label });
  const citations = [link(info.path, info.school.hostname + " · " + labels[topic].en)];
  const lines: string[] = [];
  const normalized = question.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966));
  const session = normalized.match(/\b(20\d\d)[-/](20\d\d|\d\d)\b/);
  const matchesSession = (value: string) =>
    !session ||
    value
      .replace(/\s+/g, "")
      .replace("/", "-")
      .replace(/-20(\d\d)$/, "-$1") ===
      session[1] + "-" + session[2]!.slice(-2);
  if (topic === "contact" && info.contact) {
    const { phone, email, address } = info.contact;
    for (const entry of [phone, email, address]) if (entry) lines.push(entry);
  }
  if (topic === "hours" && info.contact?.hours) lines.push(info.contact.hours);
  if (topic === "fees" && info.fees) {
    const grade =
      normalized.match(
        /(?:class|grade|कक्षा)\s*[-:]?\s*(\d{1,2}|nursery|lkg|ukg|kg|[ivx]{1,5})(?:st|nd|rd|th|वीं)?(?![\p{L}\d])/iu,
      )?.[1] ?? normalized.match(/\b(\d{1,2})(?:st|nd|rd|th)\b/i)?.[1];
    const rows = info.fees.filter(
      (f) =>
        matchesSession(f.session) &&
        (!grade ||
          f.grade
            .replace(/^(?:class|grade|कक्षा)\s*[-:]?\s*/i, "")
            .trim()
            .replace(/(\d)(?:st|nd|rd|th|वीं)$/i, "$1")
            .toLowerCase() === grade.toLowerCase()),
    );
    for (const f of rows.slice(0, 5))
      lines.push([f.session, f.grade, f.category, f.amount, f.frequency].join(" · "));
  }
  if (topic === "notices" && info.notices) {
    for (const n of info.notices.slice(0, 3)) {
      lines.push(n.title + " — " + n.summary);
      citations.push(link(n.path, n.title));
    }
  }
  const admission = info.admission;
  const answer = display((lang) => {
    let body = lines.join("\n");
    if (topic === "admissions" && admission && matchesSession(admission.session)) {
      const status = admission.open
        ? text("Open", "प्रवेश खुले हैं", "Open hai")
        : text("Closed", "प्रवेश बंद हैं", "Band hai");
      const date = text("Deadline", "अंतिम तारीख", "Last date");
      body = [
        admission.session + " · " + status[lang],
        admission.deadline
          ? date[lang] + " — " + admission.deadline
          : date[lang] + " — " + schoolCopy.unavailable[lang],
        admission.eligibility,
      ]
        .filter(Boolean)
        .join("\n");
    }
    return title + "\n" + labels[topic][lang] + " · " + (body || schoolCopy.unavailable[lang]);
  });
  return schoolReply(topic, answer, citations);
}
