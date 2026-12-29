import { helpDocumentationCatalog, type HelpArticleEntry } from "../help-center/help-catalog";
import { guideArticles, type GuideArticle } from "./guide-articles";
import { supportTopics, type GuideText, type Topic } from "./support-topics";

export type KnowledgeEntry = Pick<Topic, "id" | "answer" | "citations" | "revision" | "owner"> & {
  article?: GuideArticle;
};

export function resolveArticle(
  article: GuideArticle,
  sources: readonly HelpArticleEntry[],
): KnowledgeEntry | undefined {
  const source = sources.find((item) => item.slug === article.source);
  // If the public workflow changes, keep the article out of both the widget
  // and the Gemini preview until all three translations have been checked.
  if (!source || source.previewNotice || source.lastReviewed !== article.sourceReview) return;
  const citations = [{ label: source.title, href: "/help/" + source.slug }];
  if (article.id === "portal-ticket")
    citations.push({ label: "Contact Arclivo", href: "/contact" });
  return {
    id: article.id,
    answer: article.answer,
    owner: article.owner,
    revision: article.revision,
    citations,
    article,
  };
}

export const knowledgeBase: readonly KnowledgeEntry[] = [
  ...supportTopics,
  ...guideArticles.flatMap((article) => resolveArticle(article, helpDocumentationCatalog) ?? []),
];
const byId = new Map(knowledgeBase.map((item) => [item.id, item]));

function tokens(text: string) {
  return (
    text
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
  );
}

// A phrase must match in full. Word order can vary in Hindi and Hinglish.
// Prefer a specific workflow ("publish homework") over its general topic.
const index = knowledgeBase.flatMap(({ article }) =>
  article
    ? [
        {
          article,
          terms: [...Object.values(article.label), ...article.aliases].map(tokens),
        },
      ]
    : [],
);

const related: Record<string, string[]> = {
  login: ["recover", "school-code"],
  contact: ["portal-ticket"],
  pricing: ["billing"],
  "finance-fees": ["receipts", "invoice"],
  attendance: ["correct-attendance"],
  "school-website": ["domain", "publish"],
  "what-is-arclivo": ["admissions", "timetable"],
  "security-and-status": ["recover"],
  family: ["homework", "report-card", "receipts"],
  homework: ["set-homework"],
  "set-homework": ["homework"],
  "report-card": ["exam-setup"],
  "exam-setup": ["report-card"],
  receipts: ["invoice"],
  invoice: ["receipts"],
  recover: ["school-code"],
  "school-code": ["recover"],
  domain: ["publish"],
  publish: ["domain"],
  admissions: ["documents"],
  timetable: ["homework"],
};

export function relatedQuestions(id: string): GuideText[] {
  return (related[id] ?? []).flatMap((key) => byId.get(key)?.article?.label ?? []);
}

// Interpret short follow-ups only for an immediately preceding relevant topic.
const followUps: [string, RegExp, string][] = [
  [
    "attendance",
    /^(?:how .*correct it|how .*fix it|galat.*|sahi kaise.*|सुधार.*|गलत.*)$/i,
    "correct-attendance",
  ],
  ["login", /^(?:forgot it|reset.*|bhool gaya|भूल गया|रीसेट.*)$/i, "recover"],
  ["school-website", /^(?:publish.*|live kaise.*|पब्लिश.*)$/i, "publish"],
  ["finance-fees", /^(?:download.*|pdf.*|डाउनलोड.*)$/i, "receipts"],
];

export function findKnowledge(
  query: string,
  previous?: string,
): {
  entry?: KnowledgeEntry;
  choices?: GuideText[];
} {
  const words = new Set(tokens(query));
  if (/\b(human|agent|callback|call back|talk to sales)\b|इंसान|प्रतिनिधि/i.test(query))
    return { entry: byId.get("contact") };
  const matches = index
    .map(({ article, terms }) => ({
      article,
      score: Math.max(
        0,
        ...terms.map((phrase) => (phrase.every((word) => words.has(word)) ? phrase.length : 0)),
      ),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);

  const best = matches[0];
  if (best) {
    const tied = matches.filter((match) => match.score === best.score);
    if (tied.length > 1) return { choices: tied.slice(0, 3).map(({ article }) => article.label) };
    return { entry: byId.get(best.article.id) };
  }

  const normalized = tokens(query).join(" ");
  const topic =
    supportTopics.find(({ pattern, id }) => id !== "contact" && pattern.test(query)) ??
    supportTopics.find(({ pattern, id }) => id === "contact" && pattern.test(query));
  if (topic) return { entry: topic };
  if (/^(?:kitna lagega|kitne ka hai|कितना लगेगा|कितने का है|how much)$/i.test(normalized)) {
    return { entry: byId.get("pricing") };
  }
  const followUp = followUps.find(([id, pattern]) => previous === id && pattern.test(normalized));
  return followUp ? { entry: byId.get(followUp[2]) } : {};
}
