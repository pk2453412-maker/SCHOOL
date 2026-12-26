"use client";

import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";

export function HelpArticleFeedback({ slug }: { slug: string }) {
  const [choice, setChoice] = useState<"yes" | "no" | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);

  async function submitFeedback(helpful: boolean) {
    setChoice(helpful ? "yes" : "no");
    try {
      const res = await fetch("/api/v1/public/help/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, helpful }),
      });
      if (res.ok) {
        setStatusText("Thank you—anonymous helpfulness tally updated locally.");
      } else {
        setStatusText("Feedback noted for this reading session.");
      }
    } catch {
      setStatusText("Feedback noted for this reading session.");
    }
  }

  return (
    <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
      <div>
        <p className="font-semibold text-[#081B38]">Was this help article useful?</p>
        <p className="mt-0.5 text-[#475467]">
          Anonymous guide feedback only—never requests contact info or creates support tickets.
        </p>
        {statusText ? (
          <p className="mt-1 font-medium text-[#0F3B24]" role="status">
            {statusText}
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void submitFeedback(true)}
          aria-pressed={choice === "yes"}
          className={
            choice === "yes"
              ? "cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#081B38] px-3 py-1.5 font-semibold text-white"
              : "cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-1.5 font-semibold text-[#081B38] hover:border-[#1746D1]"
          }
        >
          <ThumbsUp className="size-3.5" aria-hidden="true" />
          Yes
        </button>
        <button
          type="button"
          onClick={() => void submitFeedback(false)}
          aria-pressed={choice === "no"}
          className={
            choice === "no"
              ? "cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#081B38] px-3 py-1.5 font-semibold text-white"
              : "cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-1.5 font-semibold text-[#081B38] hover:border-[#1746D1]"
          }
        >
          <ThumbsDown className="size-3.5" aria-hidden="true" />
          No
        </button>
      </div>
    </div>
  );
}
