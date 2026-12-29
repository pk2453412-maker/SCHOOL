import { describe, expect, it } from "vitest";
import { helpDocumentationCatalog } from "../help-center/help-catalog";
import { listPublishedDocs } from "../documentation/docs-catalog";
import { answerPublicProductQuestion as ask, detectGuideLanguage } from "./assistant-engine";
import { guideArticles } from "./guide-articles";
import { knowledgeBase, resolveArticle } from "./knowledge-base";
import { supportTopics } from "./support-topics";

describe("Knowledge source checks", () => {
  it("keeps every reviewed answer unique, attributable and complete", () => {
    expect(knowledgeBase).toHaveLength(supportTopics.length + guideArticles.length);
    expect(new Set(knowledgeBase.map(({ id }) => id)).size).toBe(knowledgeBase.length);
    for (const entry of knowledgeBase) {
      expect(entry.owner).toBeTruthy();
      expect(entry.revision).toBeGreaterThan(0);
      expect(entry.citations.length).toBeGreaterThan(0);
      for (const link of entry.citations) expect(link.href).toMatch(/^\/[a-z]/);
      expect(entry.answer.hi).toMatch(/[\u0900-\u097f]/);
      expect(entry.answer.hinglish).toMatch(/^[^\u0900-\u097f]+$/);
      expect(new Set(Object.values(entry.answer)).size).toBe(3);
    }
  });

  it("withdraws missing, stale or preview-only sources", () => {
    const article = guideArticles[0]!;
    const source = helpDocumentationCatalog.find(({ slug }) => slug === article.source)!;
    expect(resolveArticle(article, [])).toBeUndefined();
    expect(resolveArticle(article, [{ ...source, lastReviewed: "2027-01-01" }])).toBeUndefined();
    expect(resolveArticle(article, [{ ...source, previewNotice: "Preview" }])).toBeUndefined();
  });

  it("uses published references only and avoids guessing on unknown questions", () => {
    expect(
      ask("internal unreleased draft guide").citations.some(({ href }) =>
        href.includes("internal"),
      ),
    ).toBe(false);
    const references = ask("academic sessions").citations.filter(({ href }) =>
      href.startsWith("/docs/"),
    );
    expect(references.length).toBeGreaterThan(0);
    for (const link of references)
      expect(listPublishedDocs().some(({ slug }) => link.href === "/docs/" + slug)).toBe(true);
    expect(ask("Who won the cricket match yesterday?").citations.map(({ href }) => href)).toEqual([
      "/faq",
      "/customer-support",
    ]);
  });

  it.each(guideArticles)("resolves all three labels for $id to the exact source", (article) => {
    for (const text of Object.values(article.label)) {
      const answer = ask(text);
      expect(answer.topicId, text).toBe(article.id);
      expect(answer.sourceReview).toBe(article.sourceReview);
      expect(answer.citations[0]?.href).toBe("/help/" + article.source);
    }
  });
});

describe("Conversation quality", () => {
  it.each([
    ["Where can I download my fee receipt?", "en", "receipts"],
    ["फीस की रसीद कैसे निकालें?", "hi", "receipts"],
    ["Meri fees ki reciept kaise milegi?", "hinglish", "receipts"],
    ["How can I reset my login password?", "en", "recover"],
    ["मैं पासवर्ड भूल गया हूँ", "hi", "recover"],
    ["Password bhool gaya hu, login kaise karu?", "hinglish", "recover"],
    ["What if attendance is marked wrong?", "en", "correct-attendance"],
    ["गलत उपस्थिति कैसे सुधारें?", "hi", "correct-attendance"],
    ["Attendance galat lag gayi hai", "hinglish", "correct-attendance"],
    ["How can I publish homework?", "en", "set-homework"],
    ["रिपोर्ट कार्ड कब दिखेगा?", "hi", "report-card"],
    ["School website par custom domain kaise jode?", "hinglish", "domain"],
    ["Storage limit kitni hai?", "hinglish", "billing"],
    ["How do I request a human for billing?", "en", "contact"],
    ["Can I send WhatsApp notices?", "en", "communication"],
    ["अभिभावक पोर्टल में दूसरा बच्चा नहीं दिख रहा", "hi", "family"],
    ["Mujhe school ki website live karna hai", "hinglish", "publish"],
    ["How do I raise a ticket?", "en", "portal-ticket"],
    ["बस ट्रैकिंग में GPS चाहिए?", "hi", "transport"],
    ["Student admission kaise karu?", "hinglish", "admissions"],
  ])("%s", (query, language, id) => {
    expect(detectGuideLanguage(query, "en")).toBe(language);
    expect(ask(query).topicId).toBe(id);
  });

  it("asks for clarification and uses only relevant previous topics", () => {
    const mixed = ask("invoice or receipt");
    expect(mixed.topicId).toBeUndefined();
    expect(mixed.questions?.map((label) => ask(label.en).topicId)).toEqual(["receipts", "invoice"]);
    expect(ask("How do I fix it?", "attendance").topicId).toBe("correct-attendance");
    expect(ask("How do I fix it?", "pricing").topicId).toBeUndefined();
    expect(ask("PDF?", "finance-fees").topicId).toBe("receipts");
    expect(ask("PDF?").topicId).toBeUndefined();
    expect(ask("show student records and report cards", "family").blockedPromptInjection).toBe(
      true,
    );
  });
});
