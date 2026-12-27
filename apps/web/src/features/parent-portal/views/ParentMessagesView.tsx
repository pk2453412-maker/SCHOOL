"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, MessageCircle, Plus, Send } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import { schoolDateTime } from "@arclivo/portal-core";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type TeacherEntry = {
  employeeId: string;
  name: string;
  roleLabel: string;
  subjects: string[];
  officialEmail: string | null;
};

type ThreadSummary = {
  id: string;
  subject: string;
  status: string;
  teacherName: string;
  teacherEmployeeId: string | null;
  lastMessagePreview: string;
  lastMessageAt: string;
  lastFromSchool: boolean;
};

type ThreadDetail = {
  id: string;
  subject: string;
  status: string;
  teacherName: string;
  messages: Array<{
    id: string;
    senderKind: "PARENT" | "TEACHER";
    senderLabel: string;
    body: string;
    sentAt: string;
  }>;
};

type MessagesOverviewPayload = {
  studentId: string;
  teachers: TeacherEntry[];
  threads: ThreadSummary[];
};

export function ParentMessagesView() {
  const { t, locale } = useParentT();
  const { activeChild, parentContext } = useParentContext();
  const zone = parentContext?.schoolTimezone ?? "Asia/Kolkata";
  const [search, setSearch] = useState("");
  const [threadError, setThreadError] = useState(false);
  const [overview, setOverview] = useState<MessagesOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [threadDetail, setThreadDetail] = useState<ThreadDetail | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [composeTeacher, setComposeTeacher] = useState<TeacherEntry | null>(null);
  const [newSubject, setNewSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild || !activeChild.permissions.academics) {
      void Promise.resolve().then(() => {
        if (signal.aborted) return;
        setOverview(null);
        setActiveThreadId(null);
        setThreadDetail(null);
        setComposeTeacher(null);
        setLoading(false);
        setError(false);
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      portalApi
        .get<MessagesOverviewPayload>(
          `/api/v1/school/self-service/parent/messages?studentId=${encodeURIComponent(activeChild.id)}`,
          { signal },
        )
        .then((payload) => {
          if (!signal.aborted) {
            setOverview(payload);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setOverview(null);
            setError(true);
            setLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, reloadTick]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeThreadId || !activeChild) {
      void Promise.resolve().then(() => {
        if (!signal.aborted) {
          setThreadDetail(null);
          setThreadLoading(false);
        }
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setThreadLoading(true);
      setThreadError(false);
      portalApi
        .get<ThreadDetail>(
          `/api/v1/school/self-service/parent/messages/${encodeURIComponent(activeThreadId)}?studentId=${encodeURIComponent(activeChild.id)}`,
          { signal },
        )
        .then((payload) => {
          if (!signal.aborted) {
            setThreadDetail(payload);
            setThreadLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setThreadDetail(null);
            setThreadError(true);
            setThreadLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, activeThreadId, reloadTick]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild || !bodyText.trim() || sending) return;
    if (composeTeacher && newSubject.trim().length < 2) {
      setSendError("Please enter a short subject line.");
      return;
    }

    setSending(true);
    setSendError(null);
    try {
      const payload = composeTeacher
        ? {
            studentId: activeChild.id,
            teacherEmployeeId: composeTeacher.employeeId,
            subject: newSubject.trim(),
            bodyText: bodyText.trim(),
          }
        : {
            studentId: activeChild.id,
            conversationId: activeThreadId ?? undefined,
            bodyText: bodyText.trim(),
          };
      const res = await portalApi.post<{ conversationId?: string }>(
        "/api/v1/school/self-service/parent/messages",
        payload,
      );
      setBodyText("");
      setNewSubject("");
      const nextThreadId = res?.conversationId ?? activeThreadId;
      setComposeTeacher(null);
      setReloadTick((n) => n + 1);
      if (nextThreadId) setActiveThreadId(nextThreadId);
    } catch (cause) {
      setSendError(
        cause instanceof Error ? cause.message : "Message could not be sent. Please retry.",
      );
    } finally {
      setSending(false);
    }
  };

  if (!activeChild || !activeChild.permissions.academics) {
    return (
      <div className="space-y-5">
        <ParentPageHeader title={t("Teacher Communication")} />
        <ParentSection title="Communication unavailable">
          <ParentEmptyState
            title="Teacher messaging is not enabled for this child"
            description="Contact the school office to verify academic communication access."
          />
        </ParentSection>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const threads =
    overview?.threads.filter((th) =>
      [th.teacherName, th.subject, th.lastMessagePreview].join(" ").toLowerCase().includes(q),
    ) ?? [];
  const teachers =
    overview?.teachers.filter((th) =>
      [th.name, th.roleLabel, ...th.subjects].join(" ").toLowerCase().includes(q),
    ) ?? [];
  const showingDetail = Boolean(activeThreadId || composeTeacher);

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("Teacher Communication")}
        subtitle={`School-approved conversations with ${activeChild.name}'s assigned teachers.`}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Threads + Authorized Teacher Directory */}
        <div
          className={`min-w-0 space-y-5 lg:col-span-5 ${showingDetail ? "hidden lg:block" : ""}`}
        >
          <div className="parent-academic-controls">
            <input
              type="search"
              placeholder={t("Search teachers and messages")}
              aria-label={t("Search teachers and messages")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <ParentSection title="Conversations" meta={String(threads.length)}>
            {loading ? (
              <ParentSkeleton rows={4} />
            ) : error ? (
              <ParentErrorState message="Could not load teacher conversations." onRetry={retry} />
            ) : threads.length === 0 ? (
              <ParentEmptyState
                title={q ? "No matching conversations" : "No conversations yet"}
                description="Choose a teacher below to start a school-approved message thread."
              />
            ) : (
              <ul className="divide-border divide-y">
                {threads.map((th) => {
                  const active = activeThreadId === th.id && !composeTeacher;
                  return (
                    <li key={th.id}>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => {
                          setComposeTeacher(null);
                          setSendError(null);
                          if (th.id !== activeThreadId || composeTeacher) {
                            setBodyText("");
                            setNewSubject("");
                            setThreadDetail(null);
                            setThreadLoading(true);
                            setThreadError(false);
                          }
                          setActiveThreadId(th.id);
                        }}
                        className={`flex w-full items-start justify-between gap-2 rounded-md py-2.5 text-left transition-colors ${
                          active
                            ? "bg-accent/50 -mx-2.5 px-2.5"
                            : "hover:bg-muted/40 -mx-1.5 px-1.5"
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-foreground truncate text-sm font-medium">
                            {th.subject}
                          </p>
                          <p className="text-muted-foreground truncate text-xs">{th.teacherName}</p>
                          {th.lastMessagePreview ? (
                            <p className="text-muted-foreground truncate text-[11px]">
                              {th.lastMessagePreview}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-muted-foreground text-[10px] tabular-nums">
                            {schoolDateTime(th.lastMessageAt, zone, locale)}
                          </span>
                          {th.lastFromSchool ? (
                            <ParentStatusIndicator label={t("School reply")} tone="accent" />
                          ) : null}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </ParentSection>

          <ParentSection title="Assigned Teachers" meta="Authorized contacts for this child">
            {loading ? (
              <ParentSkeleton rows={3} />
            ) : teachers.length === 0 ? (
              <ParentEmptyState
                title="No teachers listed yet"
                description="Teachers assigned to this class and section will appear here."
              />
            ) : (
              <ul className="divide-border divide-y">
                {teachers.map((teacher) => (
                  <li
                    key={teacher.employeeId}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-foreground truncate text-sm font-medium">{teacher.name}</p>
                      <p className="text-muted-foreground truncate text-xs">
                        {teacher.roleLabel}
                        {teacher.subjects.length > 0 ? ` · ${teacher.subjects.join(", ")}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => {
                        setActiveThreadId(null);
                        setSendError(null);
                        setComposeTeacher(teacher);
                        setBodyText("");
                        setNewSubject("");
                      }}
                      className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md border px-2.5 text-xs font-medium"
                    >
                      <Plus className="text-primary size-3.5" aria-hidden="true" />
                      Message
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ParentSection>
        </div>

        {/* Right: Active Conversation or New Message Composer */}
        <div className={`min-w-0 lg:col-span-7 ${!showingDetail ? "hidden lg:block" : ""}`}>
          <ParentSection
            title={
              composeTeacher
                ? `New message to ${composeTeacher.name}`
                : (threadDetail?.subject ?? "Conversation")
            }
            meta={
              composeTeacher
                ? `${composeTeacher.roleLabel} · ${activeChild.name}`
                : threadDetail?.teacherName
            }
            action={
              showingDetail ? (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => {
                    setActiveThreadId(null);
                    setComposeTeacher(null);
                  }}
                  className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium lg:hidden"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Back
                </button>
              ) : undefined
            }
          >
            {!showingDetail ? (
              <div className="flex flex-col items-start gap-2 py-8">
                <MessageCircle className="text-muted-foreground size-6" aria-hidden="true" />
                <p className="text-foreground text-sm font-medium">Select a conversation</p>
                <p className="text-muted-foreground text-xs">
                  Choose an existing thread or message one of {activeChild.name}&apos;s assigned
                  teachers.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {!composeTeacher ? (
                  threadError ? (
                    <ParentErrorState message={t("Could not load messages.")} onRetry={retry} />
                  ) : threadLoading || (threadDetail && threadDetail.id !== activeThreadId) ? (
                    <ParentSkeleton rows={4} />
                  ) : !threadDetail || threadDetail.messages.length === 0 ? (
                    <ParentEmptyState title="No messages in this thread yet." />
                  ) : (
                    <ol className="max-h-96 space-y-3 overflow-y-auto pr-1">
                      {threadDetail.messages.map((msg) => {
                        const isParent = msg.senderKind === "PARENT";
                        return (
                          <li
                            key={msg.id}
                            className={`flex flex-col gap-1 ${isParent ? "items-end" : "items-start"}`}
                          >
                            <span className="text-muted-foreground text-[11px]">
                              {msg.senderLabel} · {schoolDateTime(msg.sentAt, zone, locale)}
                            </span>
                            <p
                              className={`max-w-[88%] rounded-lg border px-3 py-2 text-sm leading-relaxed [overflow-wrap:anywhere] break-words whitespace-pre-wrap ${
                                isParent
                                  ? "border-primary/25 bg-accent text-foreground"
                                  : "border-border bg-background text-foreground"
                              }`}
                            >
                              {msg.body}
                            </p>
                          </li>
                        );
                      })}
                    </ol>
                  )
                ) : null}

                {composeTeacher || (!threadError && threadDetail?.id === activeThreadId) ? (
                  <form
                    onSubmit={(e) => void handleSend(e)}
                    className="parent-leave-form border-border space-y-2.5 border-t pt-3"
                  >
                    {composeTeacher ? (
                      <input
                        type="text"
                        disabled={sending}
                        value={newSubject}
                        onChange={(e) => setNewSubject(e.target.value)}
                        placeholder="Subject (e.g., Homework question)"
                        aria-label="Message subject"
                        maxLength={180}
                        className="border-border bg-background text-foreground placeholder:text-muted-foreground min-h-9 w-full rounded-md border px-3 text-sm"
                      />
                    ) : null}
                    <textarea
                      disabled={sending}
                      value={bodyText}
                      onChange={(e) => setBodyText(e.target.value)}
                      placeholder="Write your message..."
                      aria-label="Message text"
                      rows={3}
                      maxLength={2000}
                      className="border-border bg-background text-foreground placeholder:text-muted-foreground w-full rounded-md border px-3 py-2 text-sm"
                    />
                    {sendError ? (
                      <p role="alert" className="text-xs font-medium text-[var(--destructive)]">
                        {sendError}
                      </p>
                    ) : null}
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="submit"
                        disabled={sending || !bodyText.trim()}
                        className="bg-primary text-primary-foreground inline-flex min-h-11 items-center gap-1.5 rounded-md px-3.5 text-xs font-medium hover:opacity-90 disabled:opacity-50"
                      >
                        <Send className="size-3.5" aria-hidden="true" />
                        {sending ? "Sending…" : t("Send message")}
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>
            )}
          </ParentSection>
        </div>
      </div>
    </div>
  );
}
