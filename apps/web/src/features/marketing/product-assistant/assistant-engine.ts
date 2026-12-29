import type { LocalizedText } from "@/features/marketing/localization";
import { findKnowledge, relatedQuestions } from "./knowledge-base";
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
    /\b(kya|kaise|kaisa|kab|kahan|kaha|kitn[aei]|hai[n]?|hoga|hogi|chahiye|nahi|nhi|mujhe|batao|karo|karna|karein|milegi|milega|karu|mera|meri|apna|apni|bataiye|bhool|galat|dikhega|dikh|kharcha|paisa|paise|madad)\b/i.test(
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
    .flatItems.filter(({ href }) => isAllowedPublicSearchHref(href) && !href.startsWith("//"))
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
): ProductAssistantAnswer {
  const query = rawQuery
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, 300);

  if (INJECTION_PATTERNS.some((rx) => rx.test(query))) {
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

  const { entry, choices } = findKnowledge(query, previousTopic);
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
      answer: entry.answer,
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
      : {
          en: "I couldn’t find that in the public guides. Try the FAQs or contact support.",
          hi: "इस सवाल का जवाब नहीं मिला। अक्सर पूछे गए प्रश्न देखें या सहायता लें।",
          hinglish: "Is sawaal ka jawab nahi mila. FAQs dekhein ya support team se baat karein.",
        },
    citations: [
      ...hits,
      { label: "FAQs", href: "/faq" },
      { label: "Support", href: "/customer-support" },
    ].filter((link, i, links) => links.findIndex((item) => item.href === link.href) === i),
  };
}
