import { previewEnabled } from "@/server/marketing/visitor-controls";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { marketingColorVariables } from "@/features/marketing/brand/identity";
import { ProductAssistantWidget } from "@/features/marketing/product-assistant/ProductAssistantWidget";
import { isLocalPreview } from "@/server/marketing/assistant-preview";
import { knowledgeBase } from "@/features/marketing/product-assistant/knowledge-base";
import { guideArticles } from "@/features/marketing/product-assistant/guide-articles";
import { supportTopics } from "@/features/marketing/product-assistant/support-topics";
import { marketingFonts } from "@/features/marketing/styles/fonts";
import "@/features/marketing/styles/marketing.css";

export default async function AssistantPreviewPage() {
  if (!isLocalPreview((await headers()).get("host"))) notFound();
  const configured = previewEnabled();
  const pending = guideArticles.filter(
    (article) => !knowledgeBase.some(({ id }) => article.id === id),
  );
  return (
    <main
      style={marketingColorVariables}
      className={`marketing-theme min-h-dvh p-8 ${marketingFonts}`}
    >
      <div className="max-w-md space-y-4 lg:ml-12 lg:pt-24">
        <p className="marketing-eyebrow">Arclivo · Local testing · 18+</p>
        <h1 className="marketing-section-h2">Product guide preview</h1>
        <p>
          {configured
            ? "Gemini 3.5 Flash-Lite is configured. Choose a sample question to test it."
            : "FAQ mode. Gemini requires active support, preview budget and a configured developer key."}
        </p>
        <p>
          Use sample questions only. Gemini receives reviewed answer text and language. The public
          site always uses local answers.
        </p>
        {pending.length > 0 && (
          <p role="alert">
            Source review required for {pending.map(({ id }) => id).join(", ")}. These answers are
            disabled.
          </p>
        )}
        <details>
          <summary className="cursor-pointer font-semibold">
            Review {knowledgeBase.length} answers · {supportTopics.length} FAQs and{" "}
            {knowledgeBase.length - supportTopics.length} help guides
          </summary>
          {knowledgeBase.map((entry) => (
            <details key={entry.id} className="border-b py-3 text-sm">
              <summary className="cursor-pointer">
                {entry.article?.label.en ?? entry.citations[0].label} · {entry.owner} · v
                {entry.revision}
              </summary>
              <div className="space-y-2 pt-2">
                <p lang="en">{entry.answer.en}</p>
                <p lang="hi">{entry.answer.hi}</p>
                <p lang="hi-Latn">{entry.answer.hinglish}</p>
                <a className="underline" href={entry.citations[0].href}>
                  {entry.citations[0].label}
                </a>
                {entry.article && <p>Source reviewed {entry.article.sourceReview}</p>}
              </div>
            </details>
          ))}
        </details>
      </div>
      <ProductAssistantWidget preview />
    </main>
  );
}
