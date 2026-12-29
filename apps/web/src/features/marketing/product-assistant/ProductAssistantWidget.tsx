"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, MessageCircleQuestion, RotateCcw, Send, ShieldCheck, X } from "lucide-react";
import { useMarketingLocale } from "@/features/marketing/localization";
import {
  answerPublicProductQuestion,
  ASSISTANT_SUGGESTED_QUESTIONS,
  detectGuideLanguage,
  type ProductAssistantAnswer,
} from "./assistant-engine";
import { VisitorTicketForm, ticketCopy } from "./VisitorTicketForm";
import { suggestDepartment } from "./visitor-departments";
import type { GuideLanguage } from "./support-topics";

interface ChatTurn {
  id: number;
  question: string;
  response: ProductAssistantAnswer;
  language: GuideLanguage;
  preview?: "pending" | "fallback" | "generated";
  generated?: string;
}

const languages = { en: "English", hi: "हिन्दी", hinglish: "Hinglish" } as const;
const copy = {
  en: {
    welcome: "How can I help?",
    prompt: "Pick a topic or ask about Arclivo in English, Hindi or Hinglish.",
    privacy: "Keep passwords and personal details private.",
    placeholder: "Ask about Arclivo…",
    send: "Send question",
    reset: "Clear chat",
    close: "Close guide",
    limit: "Please wait a minute before asking more questions.",
  },
  hi: {
    welcome: "आपको क्या जानना है?",
    prompt: "कोई विषय चुनें या हिन्दी, अंग्रेज़ी या हिंग्लिश में सवाल पूछें।",
    privacy: "पासवर्ड और निजी जानकारी साझा न करें।",
    placeholder: "आर्कलिवो के बारे में पूछें…",
    send: "सवाल भेजें",
    reset: "चैट साफ़ करें",
    close: "गाइड बंद करें",
    limit: "अगला सवाल पूछने से पहले एक मिनट रुकें।",
  },
  hinglish: {
    welcome: "Kya jaanna chahte hain?",
    prompt: "Topic chunein ya Hindi, English ya Hinglish mein poochhein.",
    privacy: "Password aur personal details share na karein.",
    placeholder: "Arclivo ke baare mein poochhein…",
    send: "Sawaal bhejein",
    reset: "Chat saaf karein",
    close: "Guide band karein",
    limit: "Agla sawaal poochhne se pehle ek minute rukein.",
  },
};

function recordQuestion(times: number[]) {
  const now = Date.now();
  while (times.length && now - times[0] >= 60_000) times.shift();
  if (times.length >= 15) return false;
  times.push(now);
  return true;
}

export function ProductAssistantWidget({
  preview = false,
  supportMode = "active",
}: {
  preview?: boolean;
  supportMode?: "active" | "paused" | "faq";
}) {
  const { locale, t } = useMarketingLocale();
  const [open, setOpen] = useState(preview);
  const [selected, setSelected] = useState<GuideLanguage>();
  const language = selected ?? locale;
  const ui = copy[language];
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [handoff, setHandoff] = useState(false);
  const last = turns.at(-1);
  const ticketLanguage = selected ?? last?.language ?? locale;
  const [limited, setLimited] = useState(false);
  const recent = useRef<number[]>([]);
  const counter = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const pending = turns.at(-1)?.preview === "pending";

  useEffect(() => {
    if (!open) {
      if (wasOpen.current) launcher.current?.focus({ preventScroll: true });
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    field.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open, handoff]);

  useEffect(() => {
    if (log.current) log.current.scrollTop = turns.length || limited ? log.current.scrollHeight : 0;
  }, [open, turns, limited, language, handoff]);

  async function handleAsk(value: string, suggestedLanguage?: GuideLanguage) {
    const question = value.trim().slice(0, 300);
    if (!question || pending) return;
    if (!recordQuestion(recent.current)) {
      setLimited(true);
      return;
    }
    setLimited(false);
    const previous = turns.at(-1);
    const response = answerPublicProductQuestion(question, previous?.response.topicId);
    const replyIn =
      selected ?? suggestedLanguage ?? detectGuideLanguage(question, previous?.language ?? locale);
    const id = ++counter.current;
    const topic = preview && response.topicId;
    const turn: ChatTurn = { id, question, response, language: replyIn };
    if (topic) turn.preview = "pending";
    setTurns((previous) => [...previous.slice(-29), turn]);
    setInput("");
    field.current?.focus({ preventScroll: true });
    if (!topic) return;

    let generated: string | undefined;
    try {
      const params = new URLSearchParams({ topic, language: replyIn });
      const result = await fetch("/dev/product-assistant/preview?" + params, {
        method: "POST",
        signal: AbortSignal.timeout(12_000),
      });
      if (result.ok) generated = (await result.json()).answer;
    } catch {
      // Keep the reviewed answer and its links available if the preview fails.
    }
    setTurns((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, generated, preview: generated ? "generated" : "fallback" }
          : item,
      ),
    );
  }

  return (
    <div className="fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 sm:right-5 sm:bottom-5 print:hidden">
      {!open ? (
        <button
          ref={launcher}
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          title={t("assistantButtonLabel")}
          className="marketing-guide"
        >
          <MessageCircleQuestion size={23} strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">{t("assistantButtonLabel")}</span>
        </button>
      ) : null}
      {(open || handoff) && (
        <div
          role="dialog"
          style={open ? undefined : { display: "none" }}
          aria-modal="false"
          aria-label={t("assistantTitle")}
          className="flex max-h-[calc(100dvh-3rem)] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-(--marketing-border) bg-white text-sm text-(--marketing-navy) shadow-2xl"
        >
          <div className="flex shrink-0 items-center gap-3 bg-(--marketing-navy) px-4 py-3 text-white">
            <MessageCircleQuestion className="size-6 text-(--marketing-gold)" aria-hidden="true" />
            <div className="flex-1">
              <h2 className="font-semibold">{t("assistantTitle")}</h2>
              <p className="text-xs text-(--marketing-navy-muted)">
                {preview ? "Gemini · Internal preview" : t("assistantModeBadge")}
              </p>
            </div>
            {turns.length > 0 && !handoff && (
              <button
                type="button"
                onClick={() => {
                  setTurns([]);
                  setInput("");
                  setLimited(false);
                  field.current?.focus();
                }}
                aria-label={ui.reset}
                title={ui.reset}
                className="cursor-pointer rounded-lg p-2 hover:bg-white/10"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={ui.close}
              className="cursor-pointer rounded-lg p-2 hover:bg-white/10"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          {handoff ? (
            <VisitorTicketForm
              paused={supportMode === "paused"}
              language={ticketLanguage}
              initialTeam={suggestDepartment(last?.question ?? "", last?.response.topicId)}
              onBack={() => setHandoff(false)}
            />
          ) : (
            <>
              <div
                role="group"
                aria-label="Language"
                className="flex shrink-0 gap-1 border-b border-(--marketing-border) p-2"
              >
                {Object.entries(languages).map(([key, name]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={language === key}
                    onClick={() => setSelected(key as GuideLanguage)}
                    className="flex-1 cursor-pointer rounded-lg py-2 text-xs font-semibold hover:bg-slate-50 aria-pressed:bg-(--marketing-soft-blue) aria-pressed:text-(--marketing-cobalt)"
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div
                ref={log}
                className="max-h-[min(24rem,52dvh)] min-h-0 space-y-4 overflow-y-auto overscroll-contain bg-(--marketing-ivory) p-4"
              >
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold">{ui.welcome}</h3>
                  <p className="text-(--marketing-slate)">{ui.prompt}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {ASSISTANT_SUGGESTED_QUESTIONS.map((q) => (
                      <button
                        key={q.en}
                        type="button"
                        disabled={pending}
                        onClick={() => void handleAsk(q[language], language)}
                        className="cursor-pointer rounded-xl border border-(--marketing-border) bg-white px-3 py-2 text-left text-xs font-medium hover:border-(--marketing-cobalt)"
                      >
                        {q[language]}
                      </button>
                    ))}
                  </div>
                </div>
                <div role="log" aria-live="polite" className="space-y-4 [overflow-wrap:anywhere]">
                  {turns.map((turn) => (
                    <div key={turn.id} className="space-y-2">
                      <p className="ml-auto w-fit max-w-[90%] rounded-xl rounded-br-sm bg-(--marketing-cobalt) px-3 py-2 text-white">
                        {turn.question}
                      </p>
                      <div className="mr-3 space-y-2 rounded-xl rounded-bl-sm border border-(--marketing-border) bg-white p-3">
                        {turn.preview && (
                          <p className="text-xs font-semibold text-(--marketing-slate)">
                            {turn.preview === "pending"
                              ? "Asking Gemini…"
                              : turn.preview === "generated"
                                ? "Gemini preview"
                                : "Gemini unavailable · FAQ"}
                          </p>
                        )}
                        <p
                          lang={turn.language === "hinglish" ? "hi-Latn" : turn.language}
                          className="leading-relaxed"
                        >
                          {turn.generated ?? turn.response.answer[turn.language]}
                        </p>
                        {turn.generated && (
                          <details className="text-xs leading-relaxed">
                            <summary className="cursor-pointer font-semibold">
                              Compare with approved answer
                            </summary>
                            {turn.response.answer[turn.language]}
                          </details>
                        )}
                        {turn.response.sourceReview && (
                          <p className="text-xs text-(--marketing-slate)">
                            {
                              {
                                en: "Guide reviewed",
                                hi: "गाइड की समीक्षा",
                                hinglish: "Guide review",
                              }[turn.language]
                            }{" "}
                            <time dateTime={turn.response.sourceReview}>
                              {turn.response.sourceReview}
                            </time>
                          </p>
                        )}
                        {turn.response.citations.length > 0 && (
                          <div className="flex flex-wrap gap-x-3 gap-y-2 border-t border-(--marketing-border) pt-2">
                            {turn.response.citations.map((cite) => (
                              <Link
                                key={cite.href}
                                href={cite.href}
                                prefetch={false}
                                onClick={() => setOpen(false)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-(--marketing-cobalt) hover:underline"
                              >
                                {cite.label}
                                <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
                              </Link>
                            ))}
                          </div>
                        )}
                        {turn.id === turns.at(-1)?.id && !!turn.response.questions?.length && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {turn.response.questions.map((question) => {
                              const lang = selected ?? turn.language;
                              return (
                                <button
                                  key={question.en}
                                  type="button"
                                  disabled={pending}
                                  className="cursor-pointer rounded-lg bg-(--marketing-soft-blue) px-2.5 py-2 text-left text-xs font-medium text-(--marketing-navy) hover:underline"
                                  onClick={() => void handleAsk(question[lang], lang)}
                                >
                                  {question[lang]}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {limited && (
                  <p role="alert" className="text-red-800">
                    {ui.limit}
                  </p>
                )}
              </div>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleAsk(input);
                }}
                className="shrink-0 space-y-2 border-t border-(--marketing-border) p-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    ref={field}
                    type="text"
                    maxLength={300}
                    autoComplete="off"
                    aria-label={ui.placeholder}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder={ui.placeholder}
                    className="min-w-0 flex-1 rounded-xl border border-(--marketing-border-strong) px-3 py-2 text-base sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || pending}
                    aria-label={ui.send}
                    className="inline-flex size-10 cursor-pointer items-center justify-center rounded-xl bg-(--marketing-navy) text-white hover:bg-(--marketing-cobalt) disabled:cursor-default disabled:opacity-50"
                  >
                    <Send className="size-4" aria-hidden="true" />
                  </button>
                </div>
                {!preview && supportMode !== "faq" && (
                  <button
                    type="button"
                    className="w-full cursor-pointer rounded-lg bg-(--marketing-soft-blue) py-2 text-xs font-semibold text-(--marketing-cobalt) hover:underline"
                    onClick={() => setHandoff(true)}
                  >
                    {supportMode === "paused"
                      ? ticketCopy[ticketLanguage].recent
                      : ticketCopy[ticketLanguage].open}
                  </button>
                )}
                <p className="flex items-center gap-1.5 text-[11px] text-(--marketing-slate)">
                  <ShieldCheck
                    className="size-3.5 shrink-0 text-(--marketing-mint-ink)"
                    aria-hidden="true"
                  />
                  {ui.privacy}
                </p>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
