"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, MessageCircleQuestion, Send, ShieldCheck, X } from "lucide-react";
import { useMarketingLocale } from "@/features/marketing/localization";
import {
  answerPublicProductQuestion,
  ASSISTANT_SUGGESTED_QUESTIONS,
  type ProductAssistantAnswer,
} from "./assistant-engine";

interface ChatTurn {
  id: string;
  question: string;
  response: ProductAssistantAnswer;
}

function nextAssistantTurnTimestamp(): number {
  return Date.now();
}

export function ProductAssistantWidget() {
  const { pick, t } = useMarketingLocale();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const queryTimestampsRef = useRef<number[]>([]);
  const [rateWarning, setRateWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function handleAsk(questionText: string) {
    const clean = questionText.trim();
    if (!clean) return;

    const now = nextAssistantTurnTimestamp();
    const recent = queryTimestampsRef.current.filter((ts) => now - ts < 60_000);
    if (recent.length >= 15) {
      setRateWarning("Too many assistant lookups in one minute. Pause briefly before continuing.");
      return;
    }

    setRateWarning(null);
    queryTimestampsRef.current = [...recent, now];
    const response = answerPublicProductQuestion(clean);
    setTurns((prev) => [
      ...prev,
      { id: `turn-${now}-${prev.length}`, question: clean, response },
    ]);
    setInput("");
  }

  return (
    <div className="fixed right-3 bottom-3 sm:right-4 sm:bottom-4 z-30">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded="false"
          aria-controls="public-product-assistant-panel"
          title={t("assistantButtonLabel")}
          className="marketing-guide"
        >
          <MessageCircleQuestion size={22} strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">{t("assistantButtonLabel")}</span>
        </button>
      ) : (
        <div
          id="public-product-assistant-panel"
          role="dialog"
          aria-modal="false"
          aria-label={t("assistantTitle")}
          className="flex w-[min(25rem,calc(100vw-2rem))] max-h-[78vh] flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[#1C3764] bg-[#081B38] px-4 py-3 text-white">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                {t("assistantModeBadge")}
              </p>
              <h2 className="mt-0.5 marketing-font-display text-sm font-semibold">
                {t("assistantTitle")}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close product assistant"
              className="cursor-pointer rounded-md p-1 text-[#B6C5DC] hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          {/* Conversation Scroll Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAFC] text-xs">
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-3 space-y-2">
              <p className="text-[#081B38] leading-relaxed">
                {pick({
                  en: "Ask public questions about Arclivo School Cloud websites, Android/iPhone apps, attendance, fees, or explore via guided tools. No lead details collected.",
                  hi: "वेबसाइट, एंड्रॉइड/आईफोन ऐप, उपस्थिति, शुल्क या लाइव डेमो से जुड़े सार्वजनिक प्रश्न पूछें। कोई संपर्क जानकारी नहीं मांगी जाती।",
                })}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ASSISTANT_SUGGESTED_QUESTIONS.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAsk(pick(q))}
                    className="cursor-pointer rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-1 text-left text-[11px] font-medium text-[#081B38] hover:border-[#1746D1]"
                  >
                    {pick(q)}
                  </button>
                ))}
              </div>
            </div>

            {turns.map((turn) => (
              <div key={turn.id} className="space-y-2">
                <div className="ml-6 rounded-xl bg-[#1746D1] px-3 py-2 text-white">
                  {turn.question}
                </div>
                <div className="mr-4 rounded-xl border border-[#E4E7EC] bg-white p-3 space-y-2">
                  <p className="leading-relaxed text-[#081B38]">
                    {pick(turn.response.answer)}
                  </p>
                  {turn.response.citations.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 border-t border-[#E4E7EC] pt-2">
                      {turn.response.citations.map((cite) => (
                        <Link
                          key={cite.href + cite.label}
                          href={cite.href}
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-[#EFF5FF] px-2 py-0.5 text-[11px] font-semibold text-[#1746D1] hover:border-[#1746D1]"
                        >
                          <span>{cite.label}</span>
                          <ArrowUpRight className="size-3" aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {rateWarning ? (
              <p role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2 text-[#991B1B]">
                {rateWarning}
              </p>
            ) : null}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(input);
            }}
            className="border-t border-[#E4E7EC] bg-white p-3 space-y-2"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="Ask public product assistant"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t("assistantInputPlaceholder")}
                className="flex-1 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#081B38] focus:border-[#1746D1] focus:bg-white outline-none"
              />
              <button
                type="submit"
                aria-label="Send assistant question"
                className="cursor-pointer inline-flex size-8 items-center justify-center rounded-lg bg-[#081B38] text-white hover:bg-[#1746D1]"
              >
                <Send className="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="flex items-center gap-1 text-[10px] text-[#475467]">
              <ShieldCheck className="size-3 text-[#065F46]" aria-hidden="true" />
              Public knowledge base only · Read-only
            </p>
          </form>
        </div>
      )}
    </div>
  );
}
