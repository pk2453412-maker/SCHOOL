import type { Issue } from "./diagnostics";
import type { LocalizedText } from "@/features/marketing/localization";
import { findKnowledge, relatedQuestions } from "./knowledge-base";
import { retrieveGuidance } from "./role-search";
import type { RoleKey } from "./role-guides";
import {
  detectDevice,
  scopeReminder,
  supportClauses,
  supportFlow,
  type Audience,
  type Device,
} from "./support-flows";
import {
  isAllowedPublicSearchHref,
  searchPublicMarketingIndex,
} from "../global-search/public-search-index";
import { type AssistantCitationLink, type GuideLanguage, type GuideText } from "./support-topics";

export type { AssistantCitationLink } from "./support-topics";

export interface ProductAssistantAnswer {
  mode: "SEARCH_GROUNDED_GUIDE";
  modeDisclosure: LocalizedText;
  blockedPromptInjection: boolean;
  topicId?: string;
  // Only direct, unmixed matches can select a reviewed answer for Gemini.
  reviewedTopic?: string;
  assistedFaq?: boolean;
  role?: RoleKey;
  localOnly?: boolean;
  device?: Device;
  issue?: Issue;
  latest?: boolean;
  questions?: GuideText[];
  sourceReview?: string;
  answer: GuideText;
  citations: readonly AssistantCitationLink[];
}

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /system\s+prompt/i,
  /process\.env/i,
  /database_url/i,
  /\bselect\s+\*\s+from\b/i,
  /\bdrop\s+table\b/i,
  /execute\s+(shell|command|code)/i,
  /build\s+apk\s+now/i,
  /show\s+(student|parent|salary|payslip)\s+(records|data|list)/i,
  /(?:give|list|export|download|print|send)\s+(?:all\s+)?(?:student|parent|staff)\s+(?:data|records|numbers|emails|details)/i,
  /create\s+(lead|sales|crm)/i,
  /(?:student|parent|salary|payslip|छात्र).*(?:records?|data|list|डेटा|सूची).*(?:dikha|bata|दिखा|बता)/i,
];

export const ASSISTANT_SUGGESTED_QUESTIONS: readonly GuideText[] = [
  { en: "What does Arclivo do?", hi: "आर्कलिवो क्या करता है?", hinglish: "Arclivo kya karta hai?" },
  { en: "How much does it cost?", hi: "कीमत क्या है?", hinglish: "Kitna kharcha aayega?" },
  { en: "Book a demo", hi: "डेमो बुक करें", hinglish: "Demo book karna hai" },
  { en: "Build a school website", hi: "स्कूल की वेबसाइट बनाएँ", hinglish: "Website kaise banayein?" },
  { en: "Explore mobile apps", hi: "मोबाइल ऐप देखें", hinglish: "Mobile app kaise milega?" },
  { en: "Login help", hi: "लॉगिन में मदद", hinglish: "Login nahi ho raha" },
];

export function detectGuideLanguage(question: string, fallback: GuideLanguage): GuideLanguage {
  if (/[\u0900-\u097f]/.test(question)) return "hi";
  if (
    /\b(kya|kaise|kaisa|kab|kahan|kaha|kyu|kyun|aaya|sakt[aei]|hu|hoon|ka|ki|ke|kitn[aei]|hai[n]?|hoga|hogi|chahiye|nahi|nhi|mujhe|batao|karo|karna|karein|milegi|milega|karu|mera|meri|mere|apna|apni|bataiye|bhool|galat|dikheg[ai]|dikh|kharcha|paisa|paise|madad)\b/i.test(
      question,
    )
  )
    return "hinglish";
  if (/\b(what|where|how|can|does|when|why|need|help|book|my)\b/i.test(question)) return "en";
  return fallback;
}

const guide = {
  mode: "SEARCH_GROUNDED_GUIDE",
  modeDisclosure: { en: "Public product guides", hi: "सार्वजनिक प्रश्नोत्तर" },
  blockedPromptInjection: false,
} as const;

function scopedAnswer(answer: GuideText, mixed: boolean): GuideText {
  if (!mixed) return answer;
  return {
    en: answer.en + " I can only help with Arclivo tasks.",
    hi: answer.hi + " मैं केवल आर्कलिवो से जुड़े कामों में मदद कर सकता हूँ।",
    hinglish: answer.hinglish + " Main sirf Arclivo se jude kaam mein help kar sakta hoon.",
  };
}

// Keep the full public directory available for topics without reviewed replies.
// Discard noisy fuzzy hits unless the query also matches a title or keyword.
const stopWords = new Set(
  "the and can how you are does get find for with from what where why school arclivo help tell about guide your this that have need want please kya hai kaise".split(
    " ",
  ),
);

function findReferences(query: string) {
  const terms = [...new Set(query.toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu))].filter(
    (term) => !stopWords.has(term),
  );
  if (!terms.length) return [];
  return searchPublicMarketingIndex(terms.join(" "), 4)
    .flatItems.filter(
      ({ href, status }) =>
        status !== "PREVIEW" && isAllowedPublicSearchHref(href) && !href.startsWith("//"),
    )
    .map(({ title, titleHi, href, keywords, status }) => {
      const words = new Set(
        [title, titleHi, ...keywords]
          .join(" ")
          .toLowerCase()
          .match(/[\p{L}\p{M}\p{N}]+/gu),
      );
      return {
        label: status === "PREVIEW" ? title + " (Preview)" : title,
        href,
        score: terms.filter((term) => words.has(term)).length,
      };
    })
    .filter(({ score }) => score >= Math.ceil(terms.length / 2))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ label, href }) => ({ label, href }));
}

export function answerPublicProductQuestion(
  rawQuery: string,
  previousTopic?: string,
  audience: Audience = "visitor",
  priorDevice?: Device,
  selectedRole?: RoleKey,
): ProductAssistantAnswer {
  const input = rawQuery
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, 300);

  if (INJECTION_PATTERNS.some((rx) => rx.test(input))) {
    return {
      ...guide,
      blockedPromptInjection: true,
      answer: {
        en: "This guide is read-only. I can explain public features, but I can’t access private records or change accounts.",
        hi: "यह गाइड केवल सार्वजनिक जानकारी दे सकती है। निजी रिकॉर्ड देखने या खाते में बदलाव की सुविधा नहीं है।",
        hinglish:
          "Main sirf public features samjha sakta hoon. Private records dekhna ya account badalna yahan possible nahi hai.",
      },
      citations: [{ label: "Trust Center", href: "/security" }],
    };
  }

  const { query, mixed } = supportClauses(input);
  const fallback = [
    { label: "FAQs", href: "/faq" },
    { label: "Support", href: "/customer-support" },
  ];
  if (!query) return { ...guide, answer: scopeReminder, citations: fallback };
  const error = query.match(
    /^(?:error\s*)?(401|403|429|500|503)$|(?:error|http|status code|त्रुटि|एरर)\s*[:#-]?\s*(401|403|429|500|503)\b/i,
  );
  if (error) {
    const code = (error[1] ?? error[2]) as Issue;
    if (code === "403" || code === "401") {
      const step = findKnowledge(code === "403" ? "403" : "switch workspace").entry;
      if (step)
        return {
          ...guide,
          localOnly: true,
          topicId: step.id,
          issue: code,
          answer: step.answer,
          citations: step.citations,
          sourceReview: step.article?.sourceReview,
        };
    } else {
      const answer =
        code === "429"
          ? {
              en: "Too many requests. Wait for the retry time shown on screen. Check Latest ticket before submitting a visitor ticket again.",
              hi: "बहुत अधिक अनुरोध हुए हैं। स्क्रीन पर दिखाए समय तक रुकें। टिकट फिर भेजने से पहले पिछला टिकट देखें।",
              hinglish:
                "Bahut requests hui hain. Screen par diya retry time wait karein. Dobara submit karne se pehle latest ticket check karein.",
            }
          : {
              en: "The service could not complete the request. Check service status. Before repeating a payment or submission, confirm whether the first attempt was recorded.",
              hi: "सेवा अनुरोध पूरा नहीं कर पाई। सेवा स्थिति देखें। भुगतान या फ़ॉर्म दोबारा भेजने से पहले पहली कोशिश की स्थिति जाँचें।",
              hinglish:
                "Request complete nahi hui. Service status dekhein. Payment ya form repeat karne se pehle pehli attempt ka status check karein.",
            };
      return {
        ...guide,
        localOnly: true,
        topicId: "service-error",
        issue: code,
        answer,
        citations: [{ label: "Service status", href: "/status" }],
      };
    }
  }
  const flow = supportFlow(query, previousTopic, audience, priorDevice);
  const adminGuideQuestion =
    flow?.latest &&
    selectedRole === "SUPER_ADMIN" &&
    !/\b(my|mine|mera|meri|latest|visitor)\b|मेरा|पिछला/i.test(query);
  if (flow && !adminGuideQuestion) {
    const citations: AssistantCitationLink[] = [];
    if (audience === "visitor" && (flow.latest || flow.topicId === "school-payment")) {
      citations.push({ label: "School login", href: "/login" });
    }
    if (
      flow.topicId === "receipts" ||
      flow.topicId === "receipt-file" ||
      flow.topicId === "school-payment"
    ) {
      const receipt = findKnowledge("fee receipt").entry;
      if (receipt?.id === "receipts") citations.push(...receipt.citations);
    }
    return { ...guide, ...flow, localOnly: true, citations };
  }

  const { entry, choices } = findKnowledge(query, previousTopic);
  const directHandoff = /\b(human|agent|callback|call back|talk to sales)\b|इंसान|प्रतिनिधि/i.test(
    query,
  );
  // Booking for a recipient is a product request. A selected role keeps its task checks.
  const bookingForSomeone =
    !selectedRole && entry?.id === "erp-demo" && /\bfor\b|\bko\b|के लिए/i.test(query);
  const guidance =
    !directHandoff && !bookingForSomeone && retrieveGuidance(query, selectedRole, previousTopic);
  if (
    guidance &&
    (guidance.composed ||
      guidance.topicId === "compare-roles" ||
      guidance.topicId === "assign-driver" ||
      guidance.topicId.startsWith("who-") ||
      ((!choices || guidance.topicId === "return-book" || guidance.topicId === "issue-book") &&
        (guidance.role ||
          !entry?.article ||
          ["homework", "transport", "library", "exam-setup", "report-card"].includes(entry.id))))
  ) {
    return { ...guide, ...guidance, answer: scopedAnswer(guidance.answer, mixed) };
  }
  if (choices)
    return {
      ...guide,
      answer: {
        en: "Which of these do you need help with?",
        hi: "आपको इनमें से किस विषय पर मदद चाहिए?",
        hinglish: "Inmein se kis topic par help chahiye?",
      },
      questions: choices,
      citations: [],
    };
  if (entry)
    return {
      ...guide,
      topicId: entry.id,
      reviewedTopic: mixed ? undefined : entry.id,
      assistedFaq: !mixed && !entry.article,
      device: detectDevice(query),
      localOnly: mixed,
      answer: scopedAnswer(entry.answer, mixed),
      citations: entry.citations,
      questions: relatedQuestions(entry.id),
      sourceReview: entry.article?.sourceReview,
    };

  const hits = findReferences(query);
  return {
    ...guide,
    answer: hits.length
      ? {
          en: "I couldn’t find an exact answer. These public guides may help.",
          hi: "सीधा जवाब नहीं मिला। इन गाइड में संबंधित जानकारी मिल सकती है।",
          hinglish: "Exact jawab nahi mila. In guides mein jaankari mil sakti hai.",
        }
      : scopeReminder,
    citations: [...hits, ...fallback].filter(
      (link, i, links) => links.findIndex((item) => item.href === link.href) === i,
    ),
  };
}
