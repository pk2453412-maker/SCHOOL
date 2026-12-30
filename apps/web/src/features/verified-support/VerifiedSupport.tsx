"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import {
  privateCopy as copy,
  summaryLines,
  titles,
  type LookupContext,
  type LookupReply,
} from "./lookup";

const button =
  "w-full cursor-pointer rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-60";
type State = "initial" | "loading" | "hidden" | "denied" | "login" | LookupReply;
const subscribeHydration = () => () => {};

export function VerifiedSupport({ context, name }: { context: LookupContext; name: string }) {
  const { language: l, topic } = context;
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );
  const [state, setState] = useState<State>("initial");
  const request = useRef<AbortController | null>(null);
  const hide = useCallback(() => {
    request.current?.abort();
    request.current = null;
    setState("hidden");
  }, []);
  useEffect(() => {
    const visibility = () => {
      if (document.visibilityState !== "visible") hide();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      request.current?.abort();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [hide]);
  useEffect(() => {
    if (typeof state === "string") return;
    const timer = window.setTimeout(hide, Math.min(60000, Math.max(0, state.expires - Date.now())));
    return () => window.clearTimeout(timer);
  }, [state, hide]);

  async function check(selection?: { key: string; expires: number }) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState("loading");
    const timer = window.setTimeout(() => {
      if (request.current === controller) hide();
    }, 15000);
    try {
      const r = await fetch("/api/v1/school/verified-support", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context, selection }),
      });
      const data: LookupReply | null = r.ok ? await r.json() : null;
      if (controller.signal.aborted) return;
      if (!data) setState(r.status === 401 ? "login" : "denied");
      else if (document.visibilityState === "hidden") hide();
      else setState(data);
    } catch {
      if (!controller.signal.aborted) setState("denied");
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function logout() {
    hide();
    try {
      const r = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      if (r.ok) {
        window.location.reload();
        return;
      }
    } catch {}
    setState("denied");
  }

  const content = typeof state === "object";
  return (
    <main
      className="grid min-h-dvh place-items-center bg-slate-100 p-4 text-slate-950 print:hidden"
      lang={l === "hinglish" ? "hi-Latn" : l}
    >
      <section className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <header className="space-y-2 bg-slate-950 p-6 text-white">
          <div className="flex items-center gap-2 text-sm text-emerald-200">
            <LockKeyhole size={16} aria-hidden />
            {copy.heading[l]}
          </div>
          <h1 className="text-2xl font-semibold">{titles[topic][l]}</h1>
          <p className="text-sm break-words text-slate-200">
            {name}
            <br />
            {context.site}
          </p>
        </header>
        <div className="space-y-4 p-6" aria-live="polite">
          {content ? (
            <>
              {"choices" in state ? (
                <>
                  <h2 className="font-medium">{copy.choose[l]}</h2>
                  {state.choices.map((item) => (
                    <button
                      key={item.key}
                      className={button}
                      onClick={() => void check({ key: item.key, expires: state.expires })}
                    >
                      {item.label}
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <h2 className="font-semibold">{state.label}</h2>
                  <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-lg font-medium [overflow-wrap:anywhere]">
                    {state.summary
                      ? summaryLines(state.summary, l).map((line, i) => <p key={i}>{line}</p>)
                      : copy.unavailable[l]}
                  </div>
                  <p className="text-xs text-slate-600">
                    {copy.checked[l]} ·{" "}
                    <time dateTime={state.checked}>
                      {new Date(state.checked).toLocaleString(l === "hi" ? "hi-IN" : "en-IN", {
                        dateStyle: "medium",
                        timeStyle: "medium",
                      })}
                    </time>
                  </p>
                  <a
                    className="block font-semibold text-blue-800 underline"
                    href={state.href}
                    referrerPolicy="no-referrer"
                    onClick={hide}
                  >
                    {copy.portal[l]} ↗
                  </a>
                </>
              )}
              <button className={button} onClick={hide}>
                {copy.hide[l]}
              </button>
            </>
          ) : (
            <>
              {state !== "initial" && state !== "loading" && (
                <p role="status" className="text-sm">
                  {copy[state][l]}
                </p>
              )}
              <button
                disabled={!hydrated || state === "loading"}
                className={button}
                onClick={() => (state === "login" ? window.location.reload() : void check())}
              >
                {state === "initial"
                  ? copy.start[l]
                  : state === "loading"
                    ? copy.wait[l]
                    : state === "login"
                      ? copy.login[l]
                      : copy.retry[l]}
              </button>
            </>
          )}
          <div className="flex gap-2 text-xs leading-relaxed text-slate-600">
            <ShieldCheck size={18} className="shrink-0" aria-hidden />
            {copy.notice[l]}
          </div>
          <button
            className="cursor-pointer text-sm font-semibold text-blue-800 hover:underline"
            onClick={() => void logout()}
          >
            {l === "hi" ? "साइन आउट करें" : l === "hinglish" ? "Sign out karein" : "Sign out"}
          </button>
        </div>
      </section>
    </main>
  );
}
