"use client";
import { activityHeaders } from "./activity-client";
import { usePanelReaction } from "./character/panel-reaction";
import { useEffect, useRef, useState } from "react";
import { diagnosticLabels } from "./diagnostics";
import Link from "next/link";
import {
  ownerTopics,
  ownerLabels,
  ownerCopy as copy,
  metrics,
  type OwnerTopic,
  type OwnerView,
  type OwnerDraft,
  type OwnerReview,
} from "./owner-guide";
import { schoolCopy, schoolTopics, labels } from "./school-guide";
import type { GuideLanguage } from "./support-topics";

const action =
  "rounded-lg bg-(--marketing-cobalt) px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
const button =
  "rounded-lg border border-(--marketing-border) bg-white px-3 py-2 text-sm font-semibold hover:bg-(--marketing-soft-blue)";
const control = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm";
const paths = {
  attendance: "/portal/attendance",
  fees: "/portal/finance/fees/receipts",
  staff: "/portal/employees",
  subscription: "/portal/billing",
  storage: "/portal/billing",
  tickets: "/portal/support",
  content: "/portal/website/cms",
};
type Props = {
  scope: string;
  language: GuideLanguage;
  summary?: { subject: string; body: string };
  start: OwnerTopic | "menu";
  onBack: () => void;
};

export function OwnerPanel({ scope, language: l, start, summary, onBack }: Props) {
  const [page, setPage] = useState(start);
  const [source, setSource] = useState<OwnerTopic>();
  useEffect(() => {
    const hide = () => {
      if (document.hidden) onBack();
    };
    window.addEventListener("pagehide", onBack);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", onBack);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [onBack]);
  return (
    <div
      className="max-h-[min(32rem,65dvh)] min-h-0 overflow-y-auto overscroll-contain bg-(--marketing-ivory) p-3"
      key={page}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="py-1 text-xs font-semibold text-(--marketing-cobalt)"
          onClick={onBack}
        >
          ← {schoolCopy.back[l]}
        </button>
        {page !== "menu" && (
          <button
            type="button"
            className="text-xs font-semibold"
            onClick={() => {
              setSource(undefined);
              setPage("menu");
            }}
          >
            {ownerLabels.menu[l]}
          </button>
        )}
      </div>
      <h3 className="mb-3 text-base font-bold">{ownerLabels[page][l]}</h3>
      {page === "menu" ? (
        <div className="grid gap-2">
          {ownerTopics.map((t) => (
            <button
              key={t}
              type="button"
              className={button + " flex items-center justify-between text-left"}
              onClick={() => setPage(t)}
            >
              {ownerLabels[t][l]} <span aria-hidden>→</span>
            </button>
          ))}
        </div>
      ) : (
        <Tool
          key={page}
          scope={scope}
          l={l}
          topic={page}
          source={source}
          summary={summary}
          draftTicket={() => {
            setSource(page);
            setPage("tickets");
          }}
        />
      )}
    </div>
  );
}
async function request<T>(scope: string, body: object, signal: AbortSignal): Promise<T> {
  const res = await fetch("/api/v1/school/owner-assistant", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...activityHeaders() },
    body: JSON.stringify({ scope, ...body }),
    signal,
  });
  if (!res.ok) throw new Error("Unavailable");
  return res.json();
}
function Tool({
  scope,
  l,
  topic,
  source,
  summary,
  draftTicket,
}: {
  scope: string;
  l: GuideLanguage;
  topic: OwnerTopic;
  source?: OwnerTopic;
  summary?: Props["summary"];
  draftTicket: () => void;
}) {
  const [view, setView] = useState<OwnerView>();
  const [draft, setDraft] = useState<OwnerDraft>();
  const [review, setReview] = useState<OwnerReview>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  usePanelReaction(
    message
      ? message === copy.error[l] || message === copy.denied[l] || message === copy.expired[l]
        ? "denied"
        : "ticket"
      : busy || !view
        ? "searching"
        : draft?.kind === "ticket" && !review
          ? "writing"
          : "reading",
  );
  const controller = useRef<AbortController | null>(null);
  const ticket = topic === "tickets";
  const content = topic === "content";
  useEffect(() => {
    const abort = new AbortController();
    controller.current = abort;
    const timer = setTimeout(
      () => {
        abort.abort();
        setView(undefined);
        setReview(undefined);
        setDraft(undefined);
        setMessage(copy.expired[l]);
      },
      ticket || content ? 300000 : 60000,
    );
    request<OwnerView>(scope, { action: "read", topic }, abort.signal)
      .then((data) => {
        if (abort.signal.aborted) return;
        setView(data);
        if (data.visibility) setDraft(data.visibility);
        if (data.categories?.length) {
          const label = source ? ownerLabels[source][l] : "";
          const template = {
            en: "Please help me check " + label + ". ",
            hi: label + " की जाँच में सहायता करें। ",
            hinglish: label + " check karne mein madad karein. ",
          };
          setDraft({
            kind: "ticket",
            categoryId: "",
            subject: label,
            description: source ? template[l] : "",
          });
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setMessage(copy.denied[l]);
      });
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [scope, topic, l, source, ticket, content]);
  async function submit() {
    const signal = controller.current?.signal;
    if (!signal || signal.aborted || busy || !draft) return;
    setBusy(true);
    try {
      if (!review) {
        const result = await request<OwnerReview>(scope, { action: "review", draft }, signal);
        if (!signal.aborted) {
          setReview(result);
          setDraft(result.draft);
        }
      } else {
        const result = await request<{ ticketNumber?: string; saved?: true }>(
          scope,
          { action: "confirm", confirmed: true, ...review },
          signal,
        );
        if (!signal.aborted)
          setMessage(
            result.ticketNumber ? copy.sent[l] + " · " + result.ticketNumber : copy.saved[l],
          );
      }
    } catch {
      if (!signal.aborted) setMessage(copy.error[l]);
    } finally {
      setBusy(false);
    }
  }
  if (message)
    return (
      <p role="status" className="rounded-lg bg-white p-3">
        {message}
      </p>
    );
  if (!view) return <p role="status">{copy.loading[l]}</p>;
  const whole = content || topic === "subscription" || topic === "storage";
  const category =
    draft?.kind === "ticket" ? view.categories?.find((c) => c.id === draft.categoryId) : undefined;
  return (
    <div className="space-y-3 text-sm">
      <div className="rounded-xl border border-(--marketing-border) bg-white p-3">
        <p className="font-semibold">{view.school}</p>
        <p>
          {whole ? copy.school[l] : (view.branch ?? copy.branches[l])}
          {view.date && " · " + view.date}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          {copy.checked[l]} ·{" "}
          {new Date(view.checked).toLocaleString(l === "hi" ? "hi-IN" : "en-IN", {
            timeZone: view.timezone,
          })}{" "}
          · {view.timezone}
        </p>
        {topic === "subscription" && !view.rows?.length && <p className="mt-3">{copy.noPlan[l]}</p>}
        {!!view.rows?.length && (
          <dl className="mt-3 divide-y divide-slate-100">
            {view.rows.map((row, i) => (
              <div key={i} className="flex justify-between gap-3 py-2">
                <dt>{metrics[row.key][l]}</dt>
                <dd className="text-right font-bold tabular-nums">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {view.tickets && !review && (
          <ul className="mt-2 text-xs">
            {view.tickets.length ? (
              view.tickets.map((t) => (
                <li key={t.ticketNumber} className="flex justify-between py-1">
                  <b>{t.ticketNumber}</b>
                  {t.status}
                </li>
              ))
            ) : (
              <li>{copy.noTickets[l]}</li>
            )}
          </ul>
        )}
      </div>
      {draft && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-3"
        >
          <fieldset disabled={busy} className="min-w-0 space-y-3">
            {draft.kind === "content" ? (
              <>
                <p className="text-xs">{copy.enabled[l]}</p>
                {schoolTopics.map((t) => {
                  const visible = !draft.hidden.includes(t);
                  return (
                    <label
                      key={t}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white p-2"
                    >
                      {labels[t][l]}
                      {review ? (
                        <b>{visible ? copy.shown[l] : copy.hidden[l]}</b>
                      ) : (
                        <input
                          className="size-4"
                          type="checkbox"
                          checked={visible}
                          onChange={() =>
                            setDraft({
                              ...draft,
                              hidden: visible
                                ? [...draft.hidden, t]
                                : draft.hidden.filter((v) => v !== t),
                            })
                          }
                        />
                      )}
                    </label>
                  );
                })}
              </>
            ) : review ? (
              <div className="space-y-2 rounded-lg bg-white p-3 wrap-anywhere" role="status">
                <p className="text-xs">{category?.name}</p>
                <b>{draft.subject}</b>
                <p>{draft.description}</p>
              </div>
            ) : (
              <>
                <legend className="font-semibold">{copy.create[l]}</legend>
                <select
                  aria-label={copy.category[l]}
                  className={control}
                  required
                  value={draft.categoryId}
                  onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}
                >
                  <option value="">{copy.category[l]}</option>
                  {view.categories?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {summary && !draft.subject && !draft.description && (
                  <button
                    className={button}
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, subject: summary.subject, description: summary.body })
                    }
                  >
                    {diagnosticLabels.use[l]}
                  </button>
                )}
                <label className="block text-xs">
                  {copy.subject[l]}
                  <input
                    className={control}
                    required
                    minLength={3}
                    maxLength={200}
                    value={draft.subject}
                    onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                  />
                </label>
                <label className="block text-xs">
                  {copy.description[l]}
                  <textarea
                    className={control}
                    required
                    rows={3}
                    minLength={10}
                    maxLength={3000}
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  />
                </label>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              {review && (
                <button className={button} type="button" onClick={() => setReview(undefined)}>
                  {copy.edit[l]}
                </button>
              )}
              <button
                type="submit"
                className={action}
                disabled={
                  busy ||
                  (!review &&
                    draft.kind === "content" &&
                    schoolTopics.every(
                      (t) => draft.hidden.includes(t) === view.visibility?.hidden.includes(t),
                    ))
                }
              >
                {busy
                  ? copy.loading[l]
                  : review
                    ? ticket
                      ? copy.send[l]
                      : copy.save[l]
                    : copy.review[l]}
              </button>
            </div>
          </fieldset>
        </form>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          className="py-2 text-xs font-semibold text-(--marketing-cobalt) underline"
          href={paths[topic]}
        >
          {copy.open[l]} ↗
        </Link>
        {!ticket && !content && (
          <button type="button" className={button} onClick={draftTicket}>
            {copy.create[l]}
          </button>
        )}
      </div>
    </div>
  );
}
