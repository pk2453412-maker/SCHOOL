"use client";

import { useCallback, useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import {
  teacherWebApi,
  type TeacherAnnouncementsResponse,
  type TeacherClassDetail,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherSection,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherAnnouncementsView() {
  const { t } = useTeacherT();
  const [data, setData] = useState<TeacherAnnouncementsResponse | null>(null);
  const [classes, setClasses] = useState<TeacherClassDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classKey, setClassKey] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "IMPORTANT" | "EMERGENCY">("NORMAL");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [annPayload, clsPayload] = await Promise.all([
        teacherWebApi.announcements(signal),
        teacherWebApi.classes(undefined, signal),
      ]);
      setData(annPayload);
      setClasses(clsPayload.classes);
      if (!classKey && clsPayload.classes[0]) {
        const first = clsPayload.classes[0];
        setClassKey(`${first.academicClassId}::${first.sectionId ?? ""}`);
      }
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [classKey, t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const [academicClassId, sectionId] = classKey.split("::");
    if (!academicClassId || !title.trim() || !content.trim()) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await teacherWebApi.publishAnnouncement({
        academicClassId,
        sectionId: sectionId || null,
        title: title.trim(),
        content: content.trim(),
        priority,
        publishNow: true,
      });
      setTitle("");
      setContent("");
      setNotice("Announcement published to selected class.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not publish announcement.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Announcements")}
        subtitle={t("Publish class announcements and review past notices")}
      />

      {loading && !data ? (
        <TeacherLoadingState rows={4} />
      ) : error && !data ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          {classes.length > 0 ? (
            <div className="lg:col-span-2">
              <TeacherSection title={t("Publish Announcement")}>
                <form
                  onSubmit={(e) => void handlePublish(e)}
                  data-slot="surface"
                  className="space-y-3 rounded-[10px] border border-border bg-card p-4"
                >
                  {notice ? (
                    <p role="status" className="rounded bg-[var(--success)]/10 px-2.5 py-1.5 text-xs text-[var(--success)]">
                      {notice}
                    </p>
                  ) : null}
                  {error ? (
                    <p role="alert" className="rounded bg-[var(--destructive)]/10 px-2.5 py-1.5 text-xs text-[var(--destructive)]">
                      {error}
                    </p>
                  ) : null}
                  <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                    Class
                    <select
                      value={classKey}
                      onChange={(e) => setClassKey(e.target.value)}
                      required
                      className="min-h-9 rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
                    >
                      {classes.map((c) => {
                        const val = `${c.academicClassId}::${c.sectionId ?? ""}`;
                        return (
                          <option key={val} value={val}>
                            {c.className}
                            {c.sectionName ? ` · ${c.sectionName}` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                    Title
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Announcement title"
                      className="min-h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                    Message
                    <textarea
                      required
                      rows={4}
                      maxLength={2000}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Write notice for your class..."
                      className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                    Priority
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as "NORMAL" | "IMPORTANT" | "EMERGENCY")}
                      className="min-h-9 rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
                    >
                      <option value="NORMAL">Normal</option>
                      <option value="IMPORTANT">Important</option>
                      <option value="EMERGENCY">Emergency</option>
                    </select>
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-9 w-full items-center justify-center rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
                  >
                    {saving ? "Publishing..." : t("Publish Announcement")}
                  </button>
                </form>
              </TeacherSection>
            </div>
          ) : null}

          <div className={classes.length > 0 ? "lg:col-span-3" : "lg:col-span-5"}>
            <TeacherSection title={t("Recent Announcements")}>
              {!data || data.announcements.length === 0 ? (
                <TeacherEmptyState
                  icon={<Megaphone className="size-4.5" aria-hidden="true" />}
                  title={t("No recent announcements")}
                />
              ) : (
                <div
                  data-slot="surface"
                  className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card"
                >
                  {data.announcements.map((ann) => (
                    <article key={ann.id} className="space-y-1.5 px-4 py-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-foreground">{ann.title}</h3>
                        <TeacherStatusIndicator
                          label={ann.priority}
                          tone={ann.priority === "EMERGENCY" ? "error" : ann.priority === "IMPORTANT" ? "warning" : "accent"}
                        />
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">{ann.content}</p>
                      <p className="tabular-nums text-[11px] text-muted-foreground">
                        {new Date(ann.publishedAt ?? ann.createdAt).toLocaleString()}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </TeacherSection>
          </div>
        </div>
      )}
    </div>
  );
}
