"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, MessageSquare, Send } from "lucide-react";
import {
  teacherWebApi,
  type TeacherMessagesInboxResponse,
  type TeacherThreadDetailResponse,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherMessagesView() {
  const { t } = useTeacherT();
  const [inbox, setInbox] = useState<TeacherMessagesInboxResponse | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [thread, setThread] = useState<TeacherThreadDetailResponse | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInbox = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.messages(signal);
      setInbox(payload);
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t]);

  const loadThread = useCallback(async (id: string, signal?: AbortSignal) => {
    try {
      const payload = await teacherWebApi.thread(id, signal);
      setThread(payload);
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    }
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void loadInbox(controller.signal);
    });
    return () => controller.abort();
  }, [loadInbox]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      if (!activeId) {
        setThread(null);
      } else {
        void loadThread(activeId, controller.signal);
      }
    });
    return () => controller.abort();
  }, [activeId, loadThread]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !replyBody.trim()) return;
    setSending(true);
    setError(null);
    try {
      await teacherWebApi.replyThread(activeId, replyBody.trim());
      setReplyBody("");
      await Promise.all([loadThread(activeId), loadInbox()]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Reply could not be sent.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Messages")}
        subtitle={t("Reply to parent conversations linked to your classes")}
      />

      {loading && !inbox ? (
        <TeacherLoadingState rows={4} />
      ) : error && !inbox ? (
        <TeacherErrorState message={error} onRetry={() => void loadInbox()} />
      ) : !inbox || inbox.threads.length === 0 ? (
        <TeacherEmptyState
          icon={<MessageSquare className="size-4.5" aria-hidden="true" />}
          title="No parent messages yet"
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-5">
          {/* Inbox list */}
          <div
            data-slot="surface"
            className={`divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card lg:col-span-2 ${
              activeId ? "hidden lg:block" : "block"
            }`}
          >
            {inbox.threads.map((item) => {
              const selected = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-muted/50 ${
                    selected ? "bg-[var(--accent)]/60" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {item.parentName}
                    </span>
                    {item.unreadCount > 0 ? (
                      <span className="tabular-nums rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                        {item.unreadCount}
                      </span>
                    ) : null}
                  </div>
                  {item.studentName || item.subject ? (
                    <p className="truncate text-xs font-medium text-primary">
                      {[item.subject, item.studentName].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                  <p className="truncate text-xs text-muted-foreground">{item.lastMessagePreview}</p>
                </button>
              );
            })}
          </div>

          {/* Thread detail */}
          <div
            data-slot="surface"
            className={`flex min-h-[380px] flex-col overflow-hidden rounded-[10px] border border-border bg-card lg:col-span-3 ${
              activeId ? "flex" : "hidden lg:flex"
            }`}
          >
            {!thread ? (
              <div className="flex flex-1 items-center justify-center p-8 text-xs text-muted-foreground">
                Select a conversation to view messages
              </div>
            ) : (
              <>
                <header className="flex items-center gap-2 border-b border-border px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setActiveId(null)}
                    aria-label={t("Back to Inbox")}
                    className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted lg:hidden"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{thread.parentName}</p>
                    {thread.subject ? (
                      <p className="truncate text-xs text-muted-foreground">{thread.subject}</p>
                    ) : null}
                  </div>
                </header>

                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {thread.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm ${
                        msg.senderKind === "TEACHER"
                          ? "ml-auto bg-primary text-primary-foreground"
                          : "bg-muted text-foreground"
                      }`}
                    >
                      <p className="text-[10px] font-medium opacity-80">{msg.senderLabel}</p>
                      <p className="mt-0.5 leading-relaxed">{msg.body}</p>
                      <p className="mt-1 tabular-nums text-[10px] opacity-70">
                        {new Date(msg.sentAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>

                <form onSubmit={(e) => void handleReply(e)} className="flex gap-2 border-t border-border p-3">
                  <input
                    type="text"
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Write a reply..."
                    aria-label="Write a reply"
                    className="min-h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyBody.trim()}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    <Send className="size-3.5" aria-hidden="true" />
                    {t("Send")}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
