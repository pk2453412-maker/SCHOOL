"use client";

import { diagnosticLabels } from "./diagnostics";
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, LoaderCircle } from "lucide-react";
import { departmentCodes, departments, type Department } from "./visitor-departments";
import type { GuideLanguage } from "./support-topics";

const api = "/api/v1/public/visitor-tickets";
export const ticketCopy = {
  en: {
    paused: "New tickets are paused. You can still use the guide.",
    daily: "Today’s ticket limit has been reached. Try again after 05:30 IST or use the guide.",
    opt: "Optional — let Sales save my contact and school details in the CRM and contact me about this request.",
    fields: ["Full name", "Phone", "Role", "School", "City", "State"],
    refresh: "Refresh replies",
    agent: "Support",
    you: "You",
    answer: "Send reply",
    hint: "Check this browser for replies within 24 hours of submission. Only your latest ticket is available.",
    retry: "Refresh to check the latest reply. Use 2–1,500 characters without HTML.",
    open: "Create a ticket",
    back: "Back to chat",
    email: "Reply email",
    team: "Send to",
    message: "How can we help?",
    note: "Only this form goes to the team. Leave out passwords, OTPs and student records.",
    consent: "I agree that Arclivo may store this request and email me about it.",
    privacy: "Privacy policy",
    send: "Submit ticket",
    invalid: "Check your email and enter 10–1,500 characters without HTML.",
    error: "We couldn’t confirm your ticket. Retry with the same details.",
    wait: "Too many requests. Please try again later.",
    done: "Ticket received",
    save: "Save this reference for follow-up.",
    recent: "Latest ticket",
    missing: "No recent ticket in this browser.",
    checkError: "Couldn’t check the latest ticket.",
    status: "Status",
    states: {
      NEW: "Received",
      IN_PROGRESS: "In progress",
      WAITING_FOR_VISITOR: "Waiting for your reply",
      RESOLVED: "Resolved",
      CLOSED: "Closed",
    },
    safety: "Leave out passwords, OTPs and student records.",
  },
  hi: {
    paused: "नए टिकट अभी बंद हैं। आप गाइड का उपयोग कर सकते हैं।",
    daily: "आज की टिकट सीमा पूरी हो गई है। सुबह 5:30 बजे (IST) के बाद फिर कोशिश करें या गाइड देखें।",
    opt: "वैकल्पिक — सेल्स टीम मेरी संपर्क और स्कूल की जानकारी CRM में सहेजकर इस अनुरोध के लिए मुझसे संपर्क कर सकती है।",
    fields: ["पूरा नाम", "फ़ोन", "पद", "स्कूल", "शहर", "राज्य"],
    refresh: "नए जवाब देखें",
    agent: "सपोर्ट",
    you: "आप",
    answer: "जवाब भेजें",
    hint: "टिकट भेजने के 24 घंटे के अंदर इसी ब्राउज़र में जवाब देखें। केवल सबसे नया टिकट उपलब्ध है।",
    retry: "नए जवाब देखें। बिना HTML के 2–1,500 अक्षर लिखें।",
    open: "टिकट बनाएँ",
    back: "चैट पर लौटें",
    email: "जवाब के लिए ईमेल",
    team: "टीम चुनें",
    message: "आपको क्या मदद चाहिए?",
    note: "टीम को केवल इस फ़ॉर्म की जानकारी मिलेगी। पासवर्ड, OTP या छात्र का रिकॉर्ड न लिखें।",
    consent: "मैं आर्कलिवो को यह अनुरोध सहेजने और इसके बारे में मुझे ईमेल करने की अनुमति देता हूँ।",
    privacy: "गोपनीयता नीति",
    send: "टिकट भेजें",
    invalid: "ईमेल जाँचें और बिना HTML के 10–1,500 अक्षर लिखें।",
    error: "टिकट की पुष्टि नहीं हो सकी। उसी जानकारी के साथ फिर कोशिश करें।",
    wait: "कृपया कुछ समय बाद फिर कोशिश करें।",
    done: "टिकट दर्ज हो गया",
    save: "आगे के लिए यह नंबर सहेज लें।",
    recent: "पिछला टिकट",
    missing: "इस ब्राउज़र में हाल का टिकट नहीं मिला।",
    checkError: "टिकट की जाँच नहीं हो सकी।",
    status: "स्थिति",
    states: {
      NEW: "मिला",
      IN_PROGRESS: "काम जारी है",
      WAITING_FOR_VISITOR: "आपके जवाब का इंतज़ार है",
      RESOLVED: "हल हो गया",
      CLOSED: "बंद",
    },
    safety: "पासवर्ड, OTP या छात्र का रिकॉर्ड न लिखें।",
  },
  hinglish: {
    paused: "Naye tickets abhi band hain. Aap guide use kar sakte hain.",
    daily: "Aaj ki ticket limit poori ho gayi. Subah 5:30 IST ke baad try karein ya guide dekhein.",
    opt: "Optional — Sales team meri contact aur school details CRM mein save karke is request ke liye mujhse contact kar sakti hai.",
    fields: ["Poora naam", "Phone", "Role", "School", "Shehar", "State"],
    refresh: "Naye replies dekhein",
    agent: "Support",
    you: "Aap",
    answer: "Reply bhejein",
    hint: "Ticket bhejne ke 24 ghante ke andar isi browser mein replies dekhein. Sirf latest ticket available hai.",
    retry: "Naye replies check karein. Bina HTML ke 2–1,500 characters likhein.",
    open: "Ticket banayein",
    back: "Chat par lautein",
    email: "Reply ke liye email",
    team: "Team chunein",
    message: "Kya help chahiye?",
    note: "Team ko sirf is form ki details milengi. Password, OTP ya student records na likhein.",
    consent:
      "Arclivo meri request save kar sakta hai aur iske baare mein mujhe email kar sakta hai.",
    privacy: "Privacy policy",
    send: "Ticket bhejein",
    invalid: "Email check karein aur bina HTML ke 10–1,500 characters likhein.",
    error: "Ticket confirm nahi hua. Same details ke saath dobara try karein.",
    wait: "Kuch der baad dobara try karein.",
    done: "Ticket mil gaya",
    save: "Follow-up ke liye ye number save kar lein.",
    recent: "Pichhla ticket",
    missing: "Is browser mein recent ticket nahi mila.",
    checkError: "Ticket check nahi ho paya.",
    status: "Status",
    states: {
      NEW: "Mil gaya",
      IN_PROGRESS: "Kaam jaari hai",
      WAITING_FOR_VISITOR: "Aapke reply ka intezaar hai",
      RESOLVED: "Hal ho gaya",
      CLOSED: "Band",
    },
    safety: "Password, OTP ya student records na likhein.",
  },
};

const contactFields = ["name", "phone", "role", "school", "city", "state"] as const;
type Receipt = {
  revision?: number;
  messages?: { body: string; support: boolean; createdAt: string }[];
  ticketNumber: string;
  department: Department;
  status: string;
};
const fieldStyle =
  "mt-1 w-full rounded-lg border border-(--marketing-border-strong) bg-white px-3 py-2 text-base sm:text-sm";

export function VisitorTicketForm({
  language,
  initialTeam,
  summary,
  paused = false,
  latestOnly = false,
  onBack,
  onCreated,
}: {
  language: GuideLanguage;
  initialTeam: Department;
  summary?: string;
  paused?: boolean;
  latestOnly?: boolean;
  onBack: () => void;
  onCreated?: () => void;
}) {
  const message = useRef<HTMLTextAreaElement>(null);
  const [team, setTeam] = useState(initialTeam);
  const [opted, setOpted] = useState(false);
  const ui = ticketCopy[language];
  const key = useRef<string | null>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(latestOnly);
  const [receipt, setReceipt] = useState<Receipt>();
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function request(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy.current) return;
    setPending(true);
    setError("");
    void sendRequest(event);
  }

  async function sendRequest(event?: FormEvent<HTMLFormElement>) {
    if (busy.current) return;
    busy.current = true;
    try {
      let options: RequestInit = {};
      if (event && receipt) {
        options = {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ticketNumber: receipt.ticketNumber,
            revision: receipt.revision,
            body: new FormData(event.currentTarget).get("body"),
          }),
        };
      } else if (event) {
        const form = new FormData(event.currentTarget);
        key.current ??= crypto.randomUUID();
        options = {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": key.current },
          body: JSON.stringify({
            email: form.get("email"),
            message: form.get("message"),
            department: form.get("department"),
            language,
            consent: form.has("consent"),
            ...(form.get("companyUrl") ? { companyUrl: form.get("companyUrl") } : {}),
            ...(opted
              ? {
                  salesContact: {
                    consent: true,
                    ...Object.fromEntries(contactFields.map((name) => [name, form.get(name)])),
                  },
                }
              : {}),
          }),
        };
      }
      const response = await fetch(api, {
        ...options,
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
      if (response.status === 429 || response.status === 503) {
        const code = (await response.json().catch(() => null))?.error?.code;
        if (code === "PAUSED") return setError(ui.paused);
        if (response.status === 429) return setError(code === "DAILY_LIMIT" ? ui.daily : ui.wait);
      }
      if (receipt && event && !response.ok) return setError(ui.retry);
      if (response.status === 400) return setError(ui.invalid);
      if (!event && response.status === 404) return setError(ui.missing);
      if (!response.ok) throw new Error();
      const { data } = await response.json();
      if (!data?.ticketNumber || !departmentCodes.includes(data.department)) throw new Error();
      setReceipt(data);
      if (event && !receipt) onCreated?.();
      setSubmitted(Boolean(event && !receipt));
    } catch {
      setError(receipt && event ? ui.retry : event ? ui.error : ui.checkError);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  // Only mounted in lookup mode after an explicit click on Latest ticket.
  const lookup = useEffectEvent(() => void sendRequest());
  useEffect(() => {
    if (latestOnly) lookup();
  }, [latestOnly]);

  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain p-4">
      <div className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-(--marketing-cobalt)">
        <button
          type="button"
          className="flex items-center gap-1 py-1"
          onClick={onBack}
          disabled={pending}
        >
          <ArrowLeft aria-hidden="true" size={15} />
          {ui.back}
        </button>
        {!receipt && (
          <button type="button" disabled={pending} onClick={() => void request()}>
            {ui.recent}
          </button>
        )}
      </div>
      {receipt ? (
        <div role="status" className="space-y-3 rounded-xl bg-(--marketing-ivory) p-4">
          <CheckCircle2 className="text-(--marketing-mint-ink)" aria-hidden="true" />
          <h3 className="text-lg font-semibold">{submitted ? ui.done : ui.recent}</h3>
          <p className="font-mono font-semibold break-all select-all">{receipt.ticketNumber}</p>
          <p>
            {departments[receipt.department][language]} · {ui.status} ·{" "}
            {ui.states[receipt.status as keyof typeof ui.states] ?? receipt.status}
          </p>
          <p className="text-xs">
            {ui.save} {ui.hint}
          </p>
          <button
            type="button"
            className="text-sm font-semibold text-(--marketing-cobalt) underline"
            disabled={pending}
            onClick={() => void request()}
          >
            {ui.refresh}
          </button>
          {receipt.messages?.map((item, i) => (
            <div key={item.createdAt + i} className="rounded-lg bg-white p-3 text-sm break-words">
              <strong>{item.support ? ui.agent : ui.you}</strong>
              <p>{item.body}</p>
            </div>
          ))}
          {receipt.status === "WAITING_FOR_VISITOR" && receipt.revision !== undefined && (
            <form key={receipt.ticketNumber} onSubmit={request} className="space-y-2">
              <label className="block text-xs">
                {ui.safety}
                <textarea
                  className={fieldStyle}
                  aria-label={ui.answer}
                  name="body"
                  required
                  minLength={2}
                  maxLength={1500}
                  disabled={pending}
                />
              </label>
              <button
                type="submit"
                disabled={pending}
                className="w-full rounded-lg bg-(--marketing-navy) p-2 text-white"
              >
                {ui.answer}
              </button>
            </form>
          )}
          {error && (
            <p role="alert" className="text-xs text-red-800">
              {error}
            </p>
          )}
        </div>
      ) : latestOnly ? (
        <div className="p-2 text-sm">
          {pending && <p role="status">{ui.recent}…</p>}
          {error && <p role="alert">{error}</p>}
        </div>
      ) : paused ? (
        <div className="p-2 text-sm">
          <p>{ui.paused}</p>
          {error && <p role="alert">{error}</p>}
        </div>
      ) : (
        <form className="space-y-3" onSubmit={request} aria-busy={pending}>
          <h3 className="text-lg font-semibold">{ui.open}</h3>
          <p className="text-xs leading-relaxed text-(--marketing-slate)">{ui.note}</p>
          <input
            name="companyUrl"
            autoComplete="off"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute -left-[10000px] size-px"
          />
          <fieldset disabled={pending} className="min-w-0 space-y-2">
            <label className="block text-xs font-medium">
              {ui.team}
              <select
                className={fieldStyle}
                name="department"
                value={team}
                onChange={(event) => {
                  setTeam(event.target.value as Department);
                  setOpted(false);
                }}
              >
                {departmentCodes.map((code) => (
                  <option key={code} value={code}>
                    {departments[code][language]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium">
              {ui.email}
              <input
                className={fieldStyle}
                required
                autoComplete="email"
                type="email"
                name="email"
                maxLength={254}
              />
            </label>
            <label className="block text-xs font-medium">
              {ui.message}
              <textarea
                className={fieldStyle}
                ref={message}
                name="message"
                rows={3}
                minLength={10}
                maxLength={1500}
                required
                placeholder="10–1,500"
              />
            </label>
            {summary && (
              <button
                type="button"
                disabled={pending}
                className="text-xs font-semibold text-(--marketing-cobalt) underline"
                onClick={() => {
                  const field = message.current;
                  if (!field) return;
                  if (!field.value.trim()) field.value = summary;
                  field.focus();
                }}
              >
                {diagnosticLabels.use[language]}
              </button>
            )}
            {(team === "SALES" || team === "PARTNERSHIPS") && (
              <>
                <label className="flex items-start gap-2 text-xs leading-relaxed">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0"
                    checked={opted}
                    onChange={(event) => setOpted(event.target.checked)}
                  />
                  {ui.opt}
                </label>
                {opted &&
                  contactFields.map((name, i) => (
                    <label key={name} className="block text-xs font-medium">
                      {ui.fields[i]}
                      <input
                        className={fieldStyle}
                        name={name}
                        type={name === "phone" ? "tel" : "text"}
                        minLength={name === "phone" ? 7 : 2}
                        maxLength={[120, 32, 80, 160, 80, 80][i]}
                        required
                      />
                    </label>
                  ))}
              </>
            )}
            <label className="flex items-start gap-2 text-xs leading-relaxed">
              <input name="consent" type="checkbox" required className="mt-1 size-4 shrink-0" />
              {ui.consent}
            </label>
            <a
              className="inline-block text-xs text-(--marketing-cobalt) underline"
              href="/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
            >
              {ui.privacy}
            </a>
          </fieldset>
          {error && (
            <p role="alert" className="text-xs text-red-800">
              {error}
            </p>
          )}
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-(--marketing-navy) p-3 font-semibold text-white disabled:opacity-60"
            type="submit"
            disabled={pending}
          >
            {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
            {ui.send}
          </button>
        </form>
      )}
    </div>
  );
}
