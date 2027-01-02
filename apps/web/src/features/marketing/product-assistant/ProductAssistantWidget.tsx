"use client";
import { useActivityLog } from "./useActivityLog";
import { activityHeaders } from "./activity-client";
import dynamic from "next/dynamic";
import { adminLabels, type AdminTopic } from "./admin-guide";
import { diagnosticLabels, issueSummary, screenshotEnabled } from "./diagnostics";
import { imageCopy, imageReply } from "./image-support";
import { useImageAttachment } from "./useImageAttachment";
import { guideRoute } from "./guide-routing";
import { GuideFeedback } from "./GuideFeedback";
import { Mascot, CharacterButtons, useCharacter } from "./character/Character";
import type { Reaction } from "./character/settings";
import { useActivity } from "./character/useActivity";
import { PanelReaction } from "./character/panel-reaction";
import { OwnerPanel } from "./OwnerPanel";
import { ownerLabels, type OwnerTopic } from "./owner-guide";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock3,
  Database,
  Globe2,
  ImagePlus,
  Inbox,
  KeyRound,
  LayoutGrid,
  MessageCircleQuestion,
  MonitorPlay,
  Phone,
  ReceiptText,
  RotateCcw,
  School,
  ArrowUp,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  TicketCheck,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import styles from "./support-widget.module.css";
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
import { supportLinks, type Audience } from "./support-flows";
import { roleGuides, roleKeys, type RoleKey } from "./role-guides";
import { SchoolPicker } from "./SchoolPicker";
import {
  lookupLink,
  privateCopy,
  titles,
  type LookupTopic,
} from "@/features/verified-support/lookup";
import {
  schoolCopy,
  schoolPrompts,
  schoolReply,
  formatSchoolAnswer,
  type PublishedSchool,
  type SchoolSelection,
  type SchoolInfo,
} from "./school-guide";

const AdminPanel = dynamic(() => import("./AdminPanel").then((m) => m.AdminPanel));

const stage =
  process.env.NEXT_PUBLIC_SUPPORT_SCREENSHOTS ??
  (process.env.NODE_ENV === "development" ? "all" : "off");
interface ChatTurn {
  id: number;
  question: string;
  thumbnail?: string;
  response: ProductAssistantAnswer;
  language: GuideLanguage;
  generation?: "pending" | "fallback" | "generated";
  generated?: string;
  checkingSchool?: boolean;
  lookup?: LookupTopic;
}

const languages = { en: "English", hi: "हिन्दी", hinglish: "Hinglish" } as const;
const topicIcons: Record<string, LucideIcon> = {
  "Ticket status": TicketCheck,
  "Storage limits": Database,
  "Fee receipt": ReceiptText,
  "Login help": KeyRound,
  "What does Arclivo do?": Sparkles,
  "How much does it cost?": Tag,
  "Book a demo": MonitorPlay,
  "Build a school website": Globe2,
  "Explore mobile apps": Smartphone,
  "Admission dates": CalendarDays,
  "Published fees": ReceiptText,
  "School contact": Phone,
  "Office hours": Clock3,
  "Latest notices": Bell,
};
const workspaceQuestions = [
  { en: "Ticket status", hi: "टिकट की स्थिति", hinglish: "Ticket ka status" },
  { en: "Storage limits", hi: "स्टोरेज सीमा", hinglish: "Storage limit" },
  { en: "Fee receipt", hi: "फीस की रसीद", hinglish: "Fees ki receipt" },
  { en: "Login help", hi: "लॉगिन में मदद", hinglish: "Login nahi ho raha" },
];
const copy = {
  en: {
    welcome: ["How can I", "help you?"],
    privacy: "Keep passwords and personal details private.",
    placeholder: "Ask about Arclivo…",
    send: "Send question",
    reset: "Clear chat",
    close: "Close guide",
    limit: "Please wait a minute before asking more questions.",
  },
  hi: {
    welcome: ["मैं आपकी कैसे", "मदद करूँ?"],
    privacy: "पासवर्ड और निजी जानकारी साझा न करें।",
    placeholder: "आर्कलिवो के बारे में पूछें…",
    send: "सवाल भेजें",
    reset: "चैट साफ़ करें",
    close: "गाइड बंद करें",
    limit: "अगला सवाल पूछने से पहले एक मिनट रुकें।",
  },
  hinglish: {
    welcome: ["Kaise help", "karun?"],
    privacy: "Password aur personal details share na karein.",
    placeholder: "Arclivo se poochhein…",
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
  audience = "visitor",
  ownerScope,
  adminScope,
  site,
  marketingOrigin,
  portalOrigin,
}: {
  preview?: boolean;
  supportMode?: "active" | "paused" | "faq";
  audience?: Audience;
  ownerScope?: string;
  adminScope?: string;
  site?: PublishedSchool;
  marketingOrigin?: string;
  portalOrigin?: string;
}) {
  const { locale, t } = useMarketingLocale();
  const workspace = audience === "visitor" ? undefined : supportLinks[audience];
  const [open, setOpen] = useState(preview || !!workspace || !!site);
  const [tool, setTool] = useState<{ topic: OwnerTopic | "menu"; language: GuideLanguage }>();
  const owner = audience === "owner" && !preview && ownerScope;
  const admin = audience === "admin" && !preview && adminScope;
  const allowScan =
    !preview && (!workspace || !!owner || !!admin) && screenshotEnabled(stage, !!workspace);
  const [adminTool, setAdminTool] = useState<{
    topic: AdminTopic | "menu";
    language: GuideLanguage;
  }>();
  function closeGuide() {
    image.clear();
    setTurns((items) =>
      items.map((turn) => (turn.thumbnail ? { ...turn, thumbnail: undefined } : turn)),
    );
    setAdminTool(undefined);
    setTool(undefined);
    setOpen(false);
  }
  const publicGuide = !workspace && !preview;
  const [choosing, setChoosing] = useState(false);
  const [selection, setSelection] = useState<SchoolSelection | undefined>(
    site ? { school: site } : undefined,
  );
  const campus = selection?.school.branches.find((b) => b.key === selection.branch);
  const [selected, setSelected] = useState<GuideLanguage>();
  const [guideRole, setGuideRole] = useState<RoleKey>();
  const language = selected ?? locale;
  const ui = copy[language];

  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const activityLog = useActivityLog(turns, audience, guideRole, preview);
  const [handoff, setHandoff] = useState<"form" | "latest" | null>(null);
  const last = turns.at(-1);
  const active = turns.filter((turn) => turn.response.topicId).at(-1);
  const schoolPayment =
    last?.response.topicId === "school-payment" || last?.response.topicId === "payment-pending";
  const canUseVisitorForm =
    !workspace && !preview && supportMode !== "faq" && !schoolPayment && !last?.lookup;
  const showLatest = canUseVisitorForm && last?.response.latest;
  const ticketLanguage = selected ?? last?.language ?? locale;
  const [triedTurn, setTriedTurn] = useState<number>();
  const summary = issueSummary(last?.response, ticketLanguage, triedTurn === last?.id);
  const [limited, setLimited] = useState(false);
  const recent = useRef<number[]>([]);
  const counter = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const imageTurn = useRef<HTMLDivElement>(null);
  const canAttach = allowScan && open && !handoff && !adminTool && !tool && !choosing;
  const image = useImageAttachment(canAttach);
  const scanning = !!image.draft?.reading;
  const placeholder = image.draft
    ? imageCopy.placeholder[language]
    : selection
      ? schoolCopy.placeholder[language]
      : ui.placeholder;
  const pending = scanning || last?.generation === "pending" || last?.checkingSchool;
  const welcome = !turns.length && !image.draft && !adminTool && !tool && !choosing && !handoff;
  const character = useCharacter();
  const [panelReaction, signal] = useState<Reaction>();
  const [notice, setNotice] = useState<"ticket" | "solved">();
  const [helpedTurn, setHelpedTurn] = useState<number>();
  const [animated, setAnimated] = useState(false);
  const motion = character.settings?.motion;
  const activity = useActivity({
    motion,
    surface: animated && character.mode === "play" ? (open ? "dialog" : "launcher") : undefined,
    busy: open && (!!pending || panelReaction === "searching"),
    attachment: !!image.draft?.thumb,
    composing: !!input,
    reply: pending ? undefined : last?.id,
  });
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), 2600 / (motion?.speed ?? 1));
    return () => clearTimeout(timer);
  }, [notice, motion?.speed]);
  // Resolve the event here so that the animation layer never sees chat content.
  function currentReaction(): Reaction {
    if (scanning) return "scanning";
    if (pending || panelReaction === "searching") return "searching";
    const { gesture } = activity;
    if (gesture === "inactive" || gesture === "wake" || gesture === "open") return gesture;
    if (panelReaction) return panelReaction;
    if (gesture === "typing" || gesture === "scanning") return gesture;
    const topicId = last?.response.topicId;
    if (schoolPayment || topicId === "verified-payment") return "payment";
    if (topicId === "login" || topicId === "recover") return "recovery";
    if (topicId === "service-error") return "offline";
    if (notice) return notice;
    if (handoff === "form") return "writing";
    if (handoff || tool || adminTool || choosing) return "reading";
    return gesture;
  }

  function chooseSchool(next?: SchoolSelection) {
    image.clear();
    setSelection(site && !next ? { school: site } : next);
    setChoosing(false);
    const resume = !selection && next && last?.lookup;
    if (!resume) activityLog.reset();
    setTurns(
      resume ? [{ ...last, response: { ...last.response, answer: privateCopy.intro } }] : [],
    );
    setInput(
      !resume && !selection && next && last?.response.answer === schoolCopy.chooseFirst
        ? last.question
        : "",
    );
    setGuideRole(undefined);
    setLimited(false);
    setHandoff(null);
    field.current?.focus();
  }

  useEffect(() => {
    if (!open) {
      if (wasOpen.current) launcher.current?.focus({ preventScroll: true });
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    field.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeGuide();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open, handoff, choosing, tool, adminTool, image.clear]);

  useEffect(() => {
    const conversation = log.current;
    if (!conversation) return;
    // On short screens the whole dialog scrolls between the sticky header and composer.
    const dialog = conversation.parentElement;
    const viewport = dialog && dialog.scrollHeight > dialog.clientHeight ? dialog : conversation;
    if (imageTurn.current && !limited && viewport === conversation) {
      // Start at the image and diagnosis, even if the answer has many follow-up links.
      const start =
        imageTurn.current.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
      viewport.scrollTop += start - 10;
      return;
    }
    viewport.scrollTop = turns.length || limited ? viewport.scrollHeight : 0;
  }, [open, turns, limited, language, handoff]);

  function attach(files: File[]) {
    if (pending || !canAttach) return;
    void image.attach(files);
    field.current?.focus({ preventScroll: true });
  }

  async function sendImage() {
    if (!canAttach || !image.draft?.thumb || pending) return;
    if (!recordQuestion(recent.current)) {
      setLimited(true);
      return;
    }
    setLimited(false);
    const caption = input.trim();
    const replyIn = selected ?? detectGuideLanguage(caption, ticketLanguage);
    const result = await image.analyze(replyIn !== "en");
    if (!result) return;
    const turn: ChatTurn = {
      id: ++counter.current,
      language: replyIn,
      thumbnail: result.thumb,
      question: caption || imageCopy.sent[replyIn],
      response: imageReply(result.facts, caption, audience),
    };
    setTurns((items) => [...items.slice(-29), turn]);
    setInput("");
    field.current?.focus({ preventScroll: true });
  }

  async function handleAsk(value: string, suggestedLanguage?: GuideLanguage, roleChoice?: RoleKey) {
    const question = value.trim().slice(0, 300);
    if (!question || pending) return;
    if (image.draft) {
      setInput(question);
      field.current?.focus();
      return;
    }
    if (!recordQuestion(recent.current)) {
      setLimited(true);
      return;
    }
    setLimited(false);
    setNotice(undefined);
    const previous = turns.at(-1);
    const response = answerPublicProductQuestion(
      question,
      roleChoice ? undefined : active?.response.topicId,
      audience,
      roleChoice ? undefined : active?.response.device,
      roleChoice ?? guideRole,
    );
    const { lookup, schoolTopic, adminTopic, ownerTopic } = guideRoute(
      question,
      response,
      roleChoice ? "guide" : admin ? "admin" : owner ? "owner" : publicGuide ? "public" : "guide",
      !!selection,
      active?.response.topicId,
      !!portalOrigin,
    );
    if (response.role && !schoolTopic && !lookup) setGuideRole(response.role);
    const replyIn =
      selected ?? suggestedLanguage ?? detectGuideLanguage(question, previous?.language ?? locale);
    const id = ++counter.current;
    if (adminTopic || ownerTopic) {
      // Tool questions may include account identifiers. Keep only the routing metadata.
      activityLog.send({
        kind: "question",
        outcome: "received",
        turn: String(id),
        language: replyIn,
        topic: adminTopic || ownerTopic || "",
      });
    }
    if (adminTopic) {
      setInput("");
      setAdminTool({ topic: adminTopic, language: replyIn });
      return;
    }
    if (ownerTopic) {
      setInput("");
      setTool({ topic: ownerTopic, language: replyIn });
      return;
    }
    const scope = admin || owner;
    const topic =
      ((preview && !workspace) || (scope && supportMode === "active")) &&
      !lookup &&
      !schoolTopic &&
      !guideRole &&
      !roleChoice &&
      !response.localOnly &&
      response.reviewedTopic;
    const turn: ChatTurn = { id, question, response, language: replyIn };
    if (lookup) {
      turn.lookup = lookup;
      // Keep names and record numbers out of the public conversation.
      turn.question = titles[lookup][replyIn];
      turn.response = {
        mode: "SEARCH_GROUNDED_GUIDE",
        modeDisclosure: { en: "Private school lookup", hi: "निजी स्कूल जानकारी" },
        topicId: "verified-" + lookup,
        blockedPromptInjection: false,
        localOnly: true,
        citations: [],
        answer: selection ? privateCopy.intro : schoolCopy.chooseFirst,
      };
    }
    if (schoolTopic) {
      turn.response = schoolReply(
        schoolTopic,
        selection ? schoolCopy.waiting : schoolCopy.chooseFirst,
      );
      turn.checkingSchool = !!selection;
    }
    if (topic) turn.generation = "pending";
    setTurns((previous) => [...previous.slice(-29), turn]);
    setInput("");
    field.current?.focus({ preventScroll: true });
    if (schoolTopic && selection) {
      const { school, branch } = selection;
      let answer = schoolReply(schoolTopic, schoolCopy.error);
      try {
        const params = new URLSearchParams({
          site: school.hostname,
          ref: school.ref,
          topic: schoolTopic,
        });
        if (branch) params.set("branch", branch);
        const result = await fetch("/api/v1/public/school-guide?" + params, {
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        });
        if (result.ok) {
          const info: SchoolInfo = await result.json();
          if (
            info.school.ref === school.ref &&
            info.school.hostname === school.hostname &&
            (!branch || info.school.branches.some((b) => b.key === branch))
          )
            answer = formatSchoolAnswer(info, schoolTopic, question, branch, !!site);
        } else if (result.status === 404) answer = schoolReply(schoolTopic, schoolCopy.changed);
        else if (result.status === 429) answer = schoolReply(schoolTopic, schoolCopy.limited);
      } catch {
        // Keep product guidance available if public school data is offline.
      }
      // IDs are never reused, even when a school switch clears pending turns.
      setTurns((items) =>
        items.map((item) =>
          item.id === id ? { ...item, response: answer, checkingSchool: false } : item,
        ),
      );
      return;
    }
    if (!topic) return;

    let generated: string | undefined;
    try {
      const endpoint = preview
        ? "/dev/product-assistant/preview?" + new URLSearchParams({ topic, language: replyIn })
        : admin
          ? "/api/v1/platform/support/assistant"
          : "/api/v1/school/owner-assistant";
      const result = await fetch(endpoint, {
        method: "POST",
        ...(!preview && {
          headers: { "Content-Type": "application/json", ...activityHeaders(id) },
          body: JSON.stringify({ action: "gemini", scope, topic, language: replyIn }),
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (result.ok) {
        const { answer } = await result.json();
        if (typeof answer === "string" && answer.trim()) generated = answer;
      }
    } catch {
      // Keep the reviewed answer and its links available if generation fails.
    }
    setTurns((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, generated, generation: generated ? "generated" : "fallback" }
          : item,
      ),
    );
  }

  return (
    <div
      style={
        !workspace && !site && character.settings?.side === "left"
          ? { left: 12, right: "auto" }
          : undefined
      }
      className={
        workspace || site
          ? undefined
          : "fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 sm:right-5 sm:bottom-5 print:hidden"
      }
    >
      {!open ? (
        <button
          ref={launcher}
          {...activity.launcherEvents}
          style={
            character.settings && character.mode !== "hide"
              ? {
                  background: "transparent",
                  border: 0,
                  boxShadow: "none",
                  width: "auto",
                  height: "auto",
                }
              : undefined
          }
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          title={workspace ? "Arclivo support" : t("assistantButtonLabel")}
          className={
            workspace || site
              ? "grid size-12 cursor-pointer place-items-center rounded-full border border-white bg-(--marketing-navy) text-white shadow-lg hover:text-(--marketing-gold)"
              : "marketing-guide"
          }
        >
          <Mascot control={character} event={activity.gesture} onAnimated={setAnimated} />
          <span className="sr-only">
            {workspace ? "Arclivo support" : t("assistantButtonLabel")}
          </span>
        </button>
      ) : null}
      {(open || handoff) && (
        <div
          role="dialog"
          style={
            !open
              ? { display: "none" }
              : workspace || site
                ? { maxHeight: "calc(100dvh - 6rem)" }
                : undefined
          }
          aria-modal="false"
          aria-label={workspace ? "Arclivo support" : t("assistantTitle")}
          data-welcome={welcome}
          data-language={language}
          className={styles.dialog}
          onDragOver={
            canAttach
              ? (event) => {
                  if (event.dataTransfer.types.includes("Files")) event.preventDefault();
                }
              : undefined
          }
          onDrop={
            canAttach
              ? (event) => {
                  if (event.dataTransfer.files.length) {
                    event.preventDefault();
                    attach(Array.from(event.dataTransfer.files));
                  }
                }
              : undefined
          }
          onPaste={
            canAttach
              ? (event) => {
                  if (event.clipboardData.files.length) {
                    event.preventDefault();
                    attach(Array.from(event.clipboardData.files));
                  }
                }
              : undefined
          }
        >
          <div className={styles.header}>
            <div className={styles.heroArt} aria-hidden>
              <svg className={styles.doodles} viewBox="0 0 172 132" fill="none">
                <path
                  d="M9 89Q30 107 88 98T164 56"
                  stroke="#fff"
                  strokeWidth="2.5"
                  strokeDasharray="4 6"
                  strokeLinecap="round"
                />
                <path
                  d="M28 19q1 13 12 14-12 2-12 15-2-13-13-15 11-1 13-14ZM145 79q1 8 9 10-8 1-9 11-2-10-10-11 9-2 10-10Z"
                  fill="#7346ce"
                />
                <path d="M150 25q2 8 10 9-8 1-10 10-1-9-9-10 8-1 9-9Z" fill="white" />
                <path
                  d="m131 26 5-10m-1 17 10-4M42 108l-7 7"
                  stroke="#ec7543"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
              <div className={styles.avatar}>
                {open && (
                  <Mascot
                    control={character}
                    header
                    event={currentReaction()}
                    onAnimated={setAnimated}
                  />
                )}
              </div>
            </div>
            {welcome && (
              <h3 className={styles.greeting}>
                {ui.welcome[0]}
                <span>
                  {ui.welcome[1]}
                  <svg viewBox="0 0 136 11" fill="none" aria-hidden preserveAspectRatio="none">
                    <path
                      d="M2 9Q46 -2 133 6"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h3>
            )}
            <div className={styles.identity}>
              <h2>{workspace ? "Arclivo support" : t("assistantTitle")}</h2>
              <p>
                {workspace
                  ? audience === "owner"
                    ? "School Owner"
                    : "Super Admin"
                  : preview
                    ? "Gemini · Internal preview"
                    : t("assistantModeBadge")}
              </p>
            </div>
            <CharacterButtons control={character} />
            {turns.length > 0 && !scanning && !handoff && !choosing && !tool && !adminTool && (
              <button
                type="button"
                onClick={() => {
                  chooseSchool();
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
              onClick={closeGuide}
              aria-label={ui.close}
              title={ui.close}
              className={styles.close}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <PanelReaction.Provider value={signal}>
            {adminTool && admin ? (
              <AdminPanel
                scope={admin}
                start={adminTool.topic}
                language={adminTool.language}
                onBack={() => setAdminTool(undefined)}
              />
            ) : tool && owner ? (
              <OwnerPanel
                summary={summary}
                scope={owner}
                start={tool.topic}
                language={tool.language}
                onBack={() => setTool(undefined)}
              />
            ) : choosing ? (
              <SchoolPicker
                site={site}
                current={selection}
                language={language}
                onChoose={chooseSchool}
                onBack={() => setChoosing(false)}
              />
            ) : handoff && canUseVisitorForm ? (
              <VisitorTicketForm
                onCreated={() => setNotice("ticket")}
                summary={summary?.body}
                paused={supportMode === "paused"}
                latestOnly={handoff === "latest"}
                language={ticketLanguage}
                initialTeam={suggestDepartment(last?.question ?? "", last?.response.topicId)}
                onBack={() => setHandoff(null)}
              />
            ) : (
              <>
                <div className={styles.context}>
                  {(admin || owner) && (
                    <button
                      type="button"
                      onClick={() =>
                        admin
                          ? setAdminTool({ topic: "menu", language })
                          : setTool({ topic: "menu", language })
                      }
                      className={styles.tools}
                    >
                      <LayoutGrid size={16} aria-hidden />
                      {admin ? adminLabels.menu[language] : ownerLabels.menu[language]}
                      <ChevronRight size={16} aria-hidden />
                    </button>
                  )}
                  {publicGuide && (
                    <button
                      type="button"
                      disabled={!!site && !site.branches.length}
                      onClick={() => setChoosing(true)}
                      className={styles.tools}
                    >
                      <School size={16} aria-hidden />
                      {selection ? (
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">
                            {selection.school.name}
                            {campus ? " · " + campus.name : ""}
                          </span>
                          <span className="block truncate font-normal">
                            {selection.school.hostname}
                          </span>
                        </span>
                      ) : (
                        schoolCopy.choose[language]
                      )}
                      {(!site || site.branches.length > 0) && <ChevronDown size={16} aria-hidden />}
                    </button>
                  )}
                  <label className={styles.role}>
                    <UsersRound size={16} aria-hidden />
                    <span className="sr-only">
                      {{ en: "Role guide", hi: "भूमिका गाइड", hinglish: "Role guide" }[language]}
                    </span>
                    <select
                      title={guideRole ? roleGuides[guideRole].name[language] : undefined}
                      value={guideRole ?? ""}
                      disabled={pending || !!image.draft}
                      onChange={(event) => {
                        const next = roleKeys.find((key) => key === event.target.value);
                        if (next) void handleAsk(roleGuides[next].name[language], language, next);
                        else {
                          setGuideRole(undefined);
                          activityLog.reset();
                          setTurns([]);
                          setInput("");
                          setLimited(false);
                        }
                      }}
                    >
                      <option value="">
                        {{ en: "All roles", hi: "सभी भूमिकाएँ", hinglish: "Sabhi roles" }[language]}
                      </option>
                      {roleKeys.map((key) => (
                        <option key={key} value={key}>
                          {roleGuides[key].name[language]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={16} aria-hidden />
                  </label>
                </div>
                <div ref={log} className={styles.conversation} data-chatting={!!turns.length}>
                  {selection && (
                    <p className={styles.schoolPrompt}>{schoolCopy.promptSelected[language]}</p>
                  )}
                  <div className={styles.topics}>
                    {(selection
                      ? schoolPrompts(selection.school)
                      : workspace
                        ? workspaceQuestions
                        : ASSISTANT_SUGGESTED_QUESTIONS
                    ).map((q) => {
                      const Icon = topicIcons[q.en] ?? MessageCircleQuestion;
                      return (
                        <button
                          key={q.en}
                          type="button"
                          disabled={pending}
                          onClick={() => void handleAsk(q[language], language)}
                        >
                          <span>
                            <Icon size={19} aria-hidden />
                          </span>
                          {q[language]}
                          <ArrowUpRight size={16} aria-hidden />
                        </button>
                      );
                    })}
                  </div>
                  <div role="log" aria-live="polite" className="space-y-4 [overflow-wrap:anywhere]">
                    {turns.map((turn) => (
                      <div
                        key={turn.id}
                        ref={turn.thumbnail && turn === last ? imageTurn : undefined}
                        className="space-y-2"
                      >
                        <div className={styles.question}>
                          {turn.thumbnail && (
                            <img
                              className={styles.sentImage}
                              src={turn.thumbnail}
                              alt={imageCopy.sent[turn.language]}
                            />
                          )}
                          {turn.question}
                        </div>
                        <div className={styles.answer}>
                          {publicGuide && turn.response.assistedFaq && (
                            <p className="text-xs font-semibold text-(--marketing-slate)">
                              {
                                {
                                  en: "Gemini-assisted FAQ",
                                  hi: "Gemini की मदद से तैयार FAQ",
                                  hinglish: "Gemini ki madad se taiyar FAQ",
                                }[turn.language]
                              }
                            </p>
                          )}
                          {turn.generation && (
                            <p className="text-xs font-semibold text-(--marketing-slate)">
                              {turn.generation === "pending"
                                ? {
                                    en: "Asking Gemini…",
                                    hi: "Gemini जवाब तैयार कर रहा है…",
                                    hinglish: "Gemini jawab bana raha hai…",
                                  }[turn.language]
                                : turn.generation === "generated"
                                  ? preview
                                    ? "Gemini preview"
                                    : "Gemini · Arclivo"
                                  : {
                                      en: "Gemini unavailable · FAQ",
                                      hi: "Gemini उपलब्ध नहीं है · गाइड का जवाब",
                                      hinglish: "Gemini available nahi hai · FAQ",
                                    }[turn.language]}
                            </p>
                          )}
                          <p
                            lang={turn.language === "hinglish" ? "hi-Latn" : turn.language}
                            className="leading-relaxed whitespace-pre-line"
                          >
                            {turn.generated ?? turn.response.answer[turn.language]}
                          </p>
                          {turn.lookup && selection && portalOrigin && (
                            <a
                              href={lookupLink(portalOrigin, selection, turn.lookup, turn.language)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-2 rounded-xl bg-(--marketing-soft-blue) px-3 py-2 text-sm font-semibold text-(--marketing-cobalt)"
                            >
                              <span>
                                {privateCopy.open[turn.language]} ·{" "}
                                {titles[turn.lookup][turn.language]}
                              </span>
                              <ArrowUpRight size={18} aria-hidden />
                            </a>
                          )}
                          {turn.generated && (
                            <details className="text-xs leading-relaxed">
                              <summary className="cursor-pointer font-semibold">
                                {
                                  {
                                    en: "Compare with approved answer",
                                    hi: "मूल जवाब देखें",
                                    hinglish: "Original jawab dekhein",
                                  }[turn.language]
                                }
                              </summary>
                              {turn.response.answer[turn.language]}
                            </details>
                          )}
                          {turn.response.sourceReview && (
                            <p className="text-xs text-(--marketing-slate)">
                              {
                                {
                                  en: "Guide version",
                                  hi: "गाइड संस्करण",
                                  hinglish: "Guide version",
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
                                  href={
                                    marketingOrigin &&
                                    !turn.response.topicId?.startsWith("school-") &&
                                    cite.href.startsWith("/")
                                      ? marketingOrigin + cite.href
                                      : cite.href
                                  }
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
                          {publicGuide &&
                            !site &&
                            !turn.lookup &&
                            !turn.response.blockedPromptInjection &&
                            !turn.checkingSchool &&
                            turn.id === last?.id && (
                              <GuideFeedback
                                onHelpful={() => setNotice("solved")}
                                onOutcome={(outcome) =>
                                  activityLog.send({
                                    kind: "feedback",
                                    outcome,
                                    turn: String(turn.id),
                                    language: turn.language,
                                  })
                                }
                                language={turn.language}
                                department={suggestDepartment(turn.question, turn.response.topicId)}
                                matched={!!turn.response.topicId}
                              />
                            )}
                          {(admin || owner || site) &&
                            turn.response.reviewedTopic &&
                            turn.id === last?.id &&
                            !pending && (
                              <button
                                type="button"
                                className="text-xs font-semibold text-(--marketing-cobalt) hover:underline disabled:no-underline"
                                disabled={helpedTurn === turn.id}
                                onClick={() => {
                                  setHelpedTurn(turn.id);
                                  setNotice("solved");
                                  activityLog.send({ kind: "feedback", outcome: "helpful" });
                                }}
                              >
                                {helpedTurn === turn.id
                                  ? {
                                      en: "Glad that helped!",
                                      hi: "खुशी हुई कि मदद मिली!",
                                      hinglish: "Khushi hui ki help mili!",
                                    }[turn.language]
                                  : {
                                      en: "That helped",
                                      hi: "इससे मदद मिली",
                                      hinglish: "Isse help mili",
                                    }[turn.language]}
                              </button>
                            )}
                          {last?.id === turn.id &&
                            summary &&
                            (admin || owner || (canUseVisitorForm && supportMode === "active")) && (
                              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                                {summary.step && !admin && (
                                  <label className="flex w-full items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={triedTurn === turn.id}
                                      onChange={(e) =>
                                        setTriedTurn(e.target.checked ? turn.id : undefined)
                                      }
                                    />
                                    {summary.step}
                                  </label>
                                )}
                                {diagnosticLabels.stuck[ticketLanguage]}
                                <button
                                  type="button"
                                  className="rounded-lg bg-(--marketing-soft-blue) px-3 py-2 font-semibold"
                                  onClick={() => {
                                    if (owner)
                                      setTool({ topic: "tickets", language: ticketLanguage });
                                    else if (admin)
                                      setAdminTool({ topic: "queue", language: ticketLanguage });
                                    else setHandoff("form");
                                  }}
                                >
                                  {diagnosticLabels.handoff[ticketLanguage]}
                                </button>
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
                    if (image.draft) void sendImage();
                    else void handleAsk(input);
                  }}
                  className={styles.composer}
                >
                  <div className={styles.shortcuts}>
                    <div role="group" aria-label="Language" className={styles.languages}>
                      {Object.entries(languages).map(([key, name]) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={language === key}
                          onClick={() => setSelected(key as GuideLanguage)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                    {workspace && (
                      <Link
                        href={workspace.href}
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className={styles.inbox}
                      >
                        <Inbox size={16} aria-hidden />
                        {workspace.label[ticketLanguage]}
                      </Link>
                    )}
                    {showLatest && (
                      <button
                        type="button"
                        onClick={() => setHandoff("latest")}
                        className={styles.inbox}
                      >
                        {ticketCopy[ticketLanguage].recent}
                      </button>
                    )}
                    {canUseVisitorForm && !(showLatest && supportMode === "paused") && (
                      <button
                        type="button"
                        className={styles.inbox}
                        onClick={() => {
                          setHandoff("form");
                          activityLog.send({ kind: "handoff", outcome: "requested" });
                        }}
                      >
                        <TicketCheck size={16} aria-hidden />
                        {supportMode === "paused"
                          ? ticketCopy[ticketLanguage].recent
                          : ticketCopy[ticketLanguage].open}
                      </button>
                    )}
                  </div>
                  {allowScan && (
                    <input
                      type="file"
                      hidden
                      ref={image.fileInput}
                      accept="image/png,image/jpeg"
                      aria-label={imageCopy.open[language]}
                      onChange={(e) => {
                        const files = Array.from(e.currentTarget.files ?? []);
                        e.currentTarget.value = "";
                        attach(files);
                      }}
                    />
                  )}
                  {image.error && (
                    <div className={styles.imageError} role="alert">
                      {imageCopy[image.error][language]}
                    </div>
                  )}
                  <div className={styles.inputShell}>
                    {image.draft && (
                      <div className={styles.attachment} role="status">
                        {image.draft.thumb && (
                          <img alt={imageCopy.sent[language]} src={image.draft.thumb} />
                        )}
                        <div>
                          <strong>
                            {
                              imageCopy[
                                scanning ? "reading" : image.draft.thumb ? "ready" : "loading"
                              ][language]
                            }
                          </strong>
                          {!scanning && <small>{imageCopy.hint[language]}</small>}
                        </div>
                        <button
                          type="button"
                          aria-label={imageCopy[scanning ? "cancel" : "remove"][language]}
                          onClick={() => {
                            image.clear();
                            field.current?.focus();
                          }}
                        >
                          <X size={16} aria-hidden />
                        </button>
                      </div>
                    )}
                    <div className={styles.entry}>
                      {allowScan && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => image.fileInput.current?.click()}
                          aria-label={imageCopy.open[language]}
                          title={imageCopy.open[language]}
                        >
                          <ImagePlus size={18} aria-hidden="true" />
                        </button>
                      )}
                      <input
                        ref={field}
                        readOnly={scanning}
                        type="text"
                        maxLength={300}
                        autoComplete="off"
                        aria-label={placeholder}
                        value={input}
                        onChange={(event) => {
                          setInput(event.target.value);
                          activity.typing();
                        }}
                        placeholder={placeholder}
                      />
                      <button
                        type="submit"
                        disabled={pending || (image.draft ? !image.draft.thumb : !input.trim())}
                        aria-label={ui.send}
                      >
                        <ArrowUp size={21} strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {!preview && (
                    <label className="flex items-start gap-2 px-1 text-[11px] text-slate-500">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={activityLog.transcript}
                        onChange={(e) => activityLog.setTranscript(e.target.checked)}
                      />
                      {
                        {
                          en: "Allow text from new messages to be saved for admin review for 30 days. Images are excluded.",
                          hi: "नए संदेशों का टेक्स्ट 30 दिन तक एडमिन समीक्षा के लिए सेव करने दें। चित्र सेव नहीं होंगे।",
                          hinglish:
                            "Naye messages ka text 30 din admin review ke liye save hone dein. Images save nahi hongi.",
                        }[language]
                      }
                    </label>
                  )}
                  <p className={styles.privacy}>
                    <ShieldCheck
                      className="size-3.5 shrink-0 text-(--marketing-mint-ink)"
                      aria-hidden="true"
                    />
                    {ui.privacy}
                  </p>
                </form>
              </>
            )}
          </PanelReaction.Provider>
        </div>
      )}
    </div>
  );
}
