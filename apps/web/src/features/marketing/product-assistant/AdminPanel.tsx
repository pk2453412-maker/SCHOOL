"use client";
import { activityHeaders } from "./activity-client";
import { usePanelReaction } from "./character/panel-reaction";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  adminTopics,
  adminLabels as labels,
  adminCopy as copy,
  adminMetrics,
  feedbackLabels,
  channelNames,
  type AdminTopic,
  type AdminView,
  type AdminDraft,
  type AdminReview,
  type Caps,
} from "./admin-guide";
import { schoolCopy } from "./school-guide";
import { ownerCopy } from "./owner-guide";
import type { GuideLanguage } from "./support-topics";

const primary =
  "rounded-lg bg-(--marketing-cobalt) px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
const secondary =
  "rounded-lg border border-(--marketing-border) bg-white px-3 py-2 text-left text-sm font-semibold hover:bg-(--marketing-soft-blue) disabled:opacity-60";
const field =
  "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal";
const nav = "py-1 text-xs font-semibold text-(--marketing-cobalt) hover:underline";
const paths = {
  queue: "/admin/support/inbox",
  school: "/admin/support/schools",
  visitor: "/admin/support/visitors",
  grants: "/platform/support-access",
  knowledge: "/admin/support/knowledge-base",
  budget: "/admin/support/visitors",
  report: "/admin/support",
};
type Page = { topic: AdminTopic | "menu"; page: number; id?: string };
type Props = { scope: string; language: GuideLanguage; start: Page["topic"]; onBack: () => void };
type Result = AdminView & { expires: number; checked: string };
const keys = ["tickets", "notices", "preview"] as const;

async function request<T>(scope: string, body: object, signal: AbortSignal): Promise<T> {
  const res = await fetch("/api/v1/platform/support/assistant", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...activityHeaders() },
    body: JSON.stringify({ scope, ...body }),
    signal,
  });
  if (!res.ok) throw new Error("Unavailable");
  return res.json();
}

export function AdminPanel({ scope, language: l, start, onBack }: Props) {
  const [where, go] = useState<Page>({ topic: start, page: 0 });
  const { topic, page, id } = where;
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
    <section
      key={[topic, page, id].join("-")}
      className="max-h-[min(34rem,68dvh)] min-h-0 overflow-y-auto overscroll-contain bg-(--marketing-ivory) p-3 wrap-anywhere"
    >
      <div className="mb-3 flex flex-wrap justify-between gap-2">
        <button type="button" className={nav} onClick={onBack}>
          ← {schoolCopy.back[l]}
        </button>
        {topic !== "menu" && (
          <button type="button" className={nav} onClick={() => go({ topic: "menu", page: 0 })}>
            {labels.menu[l]}
          </button>
        )}
      </div>
      <h3 className="mb-2 text-base font-bold">{labels[topic][l]}</h3>
      {topic === "menu" ? (
        <div className="grid gap-2">
          {adminTopics.map((t) => (
            <button
              key={t}
              type="button"
              className={secondary + " flex justify-between"}
              onClick={() => go({ topic: t, page: 0 })}
            >
              {labels[t][l]}
              <span aria-hidden>→</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          {id && (
            <button type="button" className={nav} onClick={() => go({ topic, page })}>
              ← {labels[topic][l]}
            </button>
          )}
          <AdminPage topic={topic} page={page} id={id} l={l} scope={scope} go={go} />
          <Link
            prefetch={false}
            href={paths[topic]}
            onClick={onBack}
            className={nav + " mt-3 inline-block"}
          >
            {topic === "grants" ? labels.grants[l] : ownerCopy.open[l]} ↗
          </Link>
        </>
      )}
    </section>
  );
}
function AdminPage({
  scope,
  l,
  topic,
  page,
  id,
  go,
}: {
  scope: string;
  l: GuideLanguage;
  topic: AdminTopic;
  page: number;
  id?: string;
  go: (where: Page) => void;
}) {
  const [view, setView] = useState<Result>();
  const [draft, setDraft] = useState<AdminDraft>();
  const [review, setReview] = useState<AdminReview>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  usePanelReaction(
    message
      ? message === copy.error[l] || message === ownerCopy.expired[l]
        ? "denied"
        : "ticket"
      : busy || !view
        ? "searching"
        : draft && !review
          ? "writing"
          : "reading",
  );
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    controller.current = abort;
    let timer: ReturnType<typeof setTimeout>;
    const expire = () => {
      abort.abort();
      setView(undefined);
      setDraft(undefined);
      setReview(undefined);
      setMessage(ownerCopy.expired[l]);
    };
    request<Result>(scope, { action: "read", topic, page, id, language: l }, abort.signal)
      .then((result) => {
        if (abort.signal.aborted) return;
        if (result.expires <= Date.now()) return expire();
        setView(result);
        setDraft(result.draft);
        timer = setTimeout(expire, result.expires - Date.now());
      })
      .catch(() => {
        if (!abort.signal.aborted) setMessage(copy.error[l]);
      });
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [scope, l, topic, page, id]);
  async function submit() {
    const signal = controller.current?.signal;
    if (!draft || !signal || signal.aborted || busy) return;
    setBusy(true);
    try {
      if (review) {
        const { draft: confirmedDraft, signature, expires } = review;
        const saved = await request<{ saved: boolean }>(
          scope,
          { action: "confirm", confirmed: true, draft: confirmedDraft, signature, expires },
          signal,
        );
        if (!signal.aborted && saved.saved)
          setMessage(
            (draft.kind === "reply"
              ? copy.sent
              : draft.kind === "grant"
                ? copy.requested
                : copy.done)[l],
          );
      } else {
        const result = await request<AdminReview>(scope, { action: "review", draft }, signal);
        if (!signal.aborted) {
          setReview(result);
          setDraft(result.draft);
        }
      }
    } catch {
      if (!signal.aborted) setMessage(copy.error[l]);
    } finally {
      setBusy(false);
    }
  }
  if (message || !view)
    return (
      <p role="status" className="rounded-xl bg-white p-3">
        {message || ownerCopy.loading[l]}
      </p>
    );
  const ticket = topic === "school" || topic === "visitor";
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-600">
        {ownerCopy.checked[l]} ·{" "}
        {new Date(view.checked).toLocaleString(l === "hi" ? "hi-IN" : "en-IN")}
      </p>
      {view.title && <p className="font-semibold">{view.title}</p>}
      {view.rows && (
        <dl className="divide-y divide-slate-100 rounded-xl bg-white px-3">
          {view.rows.map((row) => (
            <div key={row.key} className="flex justify-between gap-3 py-2">
              <dt>{adminMetrics[row.key][l]}</dt>
              <dd className="font-bold tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {topic === "queue" && (
        <div className="flex flex-wrap gap-2">
          {(["school", "visitor"] as const).map((t) => (
            <button
              type="button"
              key={t}
              className={secondary}
              onClick={() => go({ topic: t, page: 0 })}
            >
              {labels[t][l]}
            </button>
          ))}
        </div>
      )}
      {view.votes && (
        <div>
          <h4 className="mb-2 font-semibold">{feedbackLabels.title[l]}</h4>
          {!view.votes.length && <p>{copy.empty[l]}</p>}
          {view.votes.map((v) => (
            <div
              key={[v.department, v.language, v.outcome].join("-")}
              className="flex justify-between border-b border-slate-200 py-1 text-xs"
            >
              <span>
                {v.department} · {v.language} · {feedbackLabels[v.outcome][l]}
              </span>
              <b>{v.total}</b>
            </div>
          ))}
        </div>
      )}
      {view.items && (
        <div className="grid gap-2">
          {ticket && <p className="text-xs">{copy.eligible[l]}</p>}
          {!view.items.length && <p>{copy.empty[l]}</p>}
          {view.items.map((item) => (
            <button
              type="button"
              key={item.id}
              disabled={item.disabled}
              className={secondary}
              onClick={() => go({ topic, page, id: item.id })}
            >
              {item.title}
              <span className="mt-1 block text-xs font-normal text-slate-600">{item.caption}</span>
            </button>
          ))}
          <div className="flex justify-between gap-2">
            {page > 0 && (
              <button type="button" className={nav} onClick={() => go({ topic, page: page - 1 })}>
                ← {copy.previous[l]}
              </button>
            )}
            {view.more && (
              <button type="button" className={nav} onClick={() => go({ topic, page: page + 1 })}>
                {copy.next[l]} →
              </button>
            )}
          </div>
        </div>
      )}
      {view.detail && (
        <div className="rounded-xl bg-white p-3">
          {ticket && <h4 className="mb-1 text-xs font-bold">{copy.newest[l]}</h4>}
          <p className="max-h-48 overflow-y-auto whitespace-pre-wrap">{view.detail}</p>
        </div>
      )}
      {view.source && (
        <Link
          className={nav}
          href={view.source.href}
          target="_blank"
          rel="noopener noreferrer"
          prefetch={false}
        >
          {view.source.label} ↗
        </Link>
      )}
      {draft && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <fieldset className="min-w-0 space-y-3" disabled={busy}>
            {review && (
              <p className="font-bold" role="status">
                {review.label}
              </p>
            )}
            {draft.kind === "reply" && (
              <>
                <p className="text-xs">
                  {channelNames[draft.channel][l]} · {copy.public[l]}
                </p>
                {review ? (
                  <p className="rounded-xl bg-white p-3">{draft.body}</p>
                ) : (
                  <>
                    <label className="block text-xs font-semibold">
                      {copy.draft[l]}
                      <textarea
                        className={field}
                        required
                        minLength={2}
                        maxLength={1500}
                        rows={5}
                        value={draft.body}
                        onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                      />
                    </label>
                  </>
                )}
              </>
            )}
            {draft.kind === "grant" && (
              <>
                <p className="text-xs">{copy.grant[l]}</p>
                {review ? (
                  <p>{draft.reason}</p>
                ) : (
                  <label className="block text-xs font-semibold">
                    {copy.purpose[l]}
                    <textarea
                      required
                      minLength={20}
                      maxLength={500}
                      rows={4}
                      className={field}
                      value={draft.reason}
                      onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
                    />
                  </label>
                )}
              </>
            )}
            {draft.kind === "article" && (
              <p className="font-semibold">{(draft.publish ? copy.publish : copy.withdraw)[l]}</p>
            )}
            {draft.kind === "limits" && view.limits && (
              <>
                <p className="text-xs">{copy.caps[l]}</p>
                {keys.map((k) => (
                  <label key={k} className="block text-xs font-semibold">
                    {copy[k][l]}
                    <span className="block font-normal">
                      {copy.used[l]} · {view.limits!.used[k]} / {view.limits!.max[k]}
                    </span>
                    {review ? (
                      <strong className="block text-base">{draft.caps[k]}</strong>
                    ) : (
                      <input
                        required
                        type="number"
                        min={0}
                        max={view.limits!.max[k]}
                        className={field}
                        value={Number.isNaN(draft.caps[k]) ? "" : draft.caps[k]}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            caps: { ...draft.caps, [k]: e.target.valueAsNumber },
                          })
                        }
                      />
                    )}
                  </label>
                ))}
                {!review && view.limits.previous && (
                  <button
                    type="button"
                    className={nav}
                    onClick={() => setDraft({ ...draft, caps: view.limits!.previous as Caps })}
                  >
                    {copy.restore[l]}
                  </button>
                )}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              {review && (
                <button className={secondary} type="button" onClick={() => setReview(undefined)}>
                  {ownerCopy.edit[l]}
                </button>
              )}
              <button type="submit" className={primary} disabled={busy}>
                {busy
                  ? ownerCopy.loading[l]
                  : review
                    ? (draft.kind === "reply" ? copy.send : copy.confirm)[l]
                    : copy.review[l]}
              </button>
            </div>
            {!review && draft.kind === "reply" && draft.channel === "school" && (
              <button
                type="button"
                className={nav}
                onClick={() =>
                  setDraft({ kind: "grant", id: draft.id, version: draft.version, reason: "" })
                }
              >
                {copy.request[l]}
              </button>
            )}
            {!review && draft.kind === "grant" && (
              <button type="button" className={nav} onClick={() => setDraft(view.draft)}>
                ← {copy.draft[l]}
              </button>
            )}
          </fieldset>
        </form>
      )}
    </div>
  );
}
