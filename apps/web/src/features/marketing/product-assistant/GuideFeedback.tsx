"use client";
import { useState } from "react";
import type { GuideLanguage } from "./support-topics";
import type { Department } from "./visitor-departments";
import { feedbackLabels as labels } from "./admin-guide";

export function GuideFeedback({
  language,
  department,
  matched,
  onHelpful,
  onOutcome,
}: {
  language: GuideLanguage;
  department: Department;
  matched: boolean;
  onHelpful?: () => void;
  onOutcome?: (outcome: "helpful" | "unmatched" | "unresolved" | "abandoned") => void;
}) {
  const [state, setState] = useState<"idle" | "saving" | "thanks" | "error">("idle");
  async function vote(outcome: "helpful" | "unmatched" | "unresolved" | "abandoned") {
    if (state !== "idle") return;
    setState("saving");
    try {
      const response = await fetch("/api/v1/public/guide-feedback", {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          department,
          outcome,
        }),
      });
      if (response.ok && outcome === "helpful") onHelpful?.();
      if (response.ok) onOutcome?.(outcome);
      setState(response.ok ? "thanks" : "error");
    } catch {
      setState("error");
    }
  }
  return (
    <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-600">
      {state === "thanks" || state === "error" ? (
        <span role="status">{labels[state][language]}</span>
      ) : (
        <>
          <button
            type="button"
            className="hover:underline"
            disabled={state !== "idle"}
            onClick={() => void vote("helpful")}
          >
            {labels.helpful[language]}
          </button>
          <button
            type="button"
            className="hover:underline"
            disabled={state !== "idle"}
            onClick={() => void vote(matched ? "unresolved" : "unmatched")}
          >
            {labels.unresolved[language]}
          </button>
          <button
            type="button"
            className="hover:underline"
            disabled={state !== "idle"}
            onClick={() => void vote("abandoned")}
          >
            {labels.abandoned[language]}
          </button>
        </>
      )}
    </div>
  );
}
