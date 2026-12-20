"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, FileText } from "lucide-react";
import { Button } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentErrorState,
  StudentPageHeader,
  StudentSection,
  StudentSkeleton,
  useStudentT,
} from "../StudentPrimitives";

interface LessonBlock {
  id: string;
  type: string;
  title?: string;
  content?: string;
  url?: string;
  caption?: string;
  language?: string;
  rows?: string[][];
}

interface LessonDetailPayload {
  id: string;
  title: string;
  summary: string | null;
  courseId: string;
  courseTitle: string;
  subject: { id: string; name: string; code: string | null } | null;
  chapter: { id: string; title: string; chapterNumber: number } | null;
  topic: { id: string; title: string } | null;
  publishedAt: string | null;
  revisionNumber: number;
  blocks: LessonBlock[];
  resources: Array<{
    id: string;
    title: string;
    resourceKind: string;
    externalUrl: string | null;
    fileAssetId: string | null;
    fileName: string | null;
    mimeType: string | null;
    sizeBytes: number | null;
  }>;
  progress: {
    opened: boolean;
    firstOpenedAt: string | null;
    completed: boolean;
    completedAt: string | null;
  };
  prevLessonId: string | null;
  prevLessonTitle: string | null;
  nextLessonId: string | null;
  nextLessonTitle: string | null;
}

function renderSafeBlock(block: LessonBlock) {
  switch (block.type) {
    case "HEADING":
      return (
        <h2 key={block.id} className="pt-3 text-xl font-semibold tracking-tight text-foreground">
          {block.title ?? block.content}
        </h2>
      );
    case "OBJECTIVE":
    case "NOTE":
      return (
        <div
          key={block.id}
          className="rounded-md border border-border bg-[var(--accent)]/40 px-4 py-3 text-sm"
        >
          {block.title ? (
            <p className="mb-1 text-xs font-semibold tracking-wider text-[var(--accent-foreground)] uppercase">
              {block.title}
            </p>
          ) : null}
          <p className="whitespace-pre-line text-foreground/90">{block.content}</p>
        </div>
      );
    case "CODE":
    case "FORMULA":
      return (
        <div key={block.id} className="space-y-1">
          {block.title ? <p className="text-xs font-medium text-muted-foreground">{block.title}</p> : null}
          <pre className="overflow-x-auto rounded-md border border-border bg-[var(--student-surface-subtle)] p-3.5 font-mono text-xs text-foreground">
            <code>{block.content}</code>
          </pre>
        </div>
      );
    case "TABLE":
      return block.rows && block.rows.length > 0 ? (
        <div key={block.id} className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-border">
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx} className={rIdx === 0 ? "bg-[var(--student-surface-subtle)] font-semibold" : ""}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-foreground">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null;
    case "IMAGE":
      return block.url ? (
        <figure key={block.id} className="space-y-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={block.url}
            alt={block.caption ?? block.title ?? "Lesson illustration"}
            className="max-h-[480px] rounded-md border border-border object-contain"
          />
          {block.caption ? (
            <figcaption className="text-xs text-muted-foreground">{block.caption}</figcaption>
          ) : null}
        </figure>
      ) : null;
    case "VIDEO":
      return block.url ? (
        <div key={block.id} className="space-y-1.5">
          {block.title ? <p className="text-sm font-medium text-foreground">{block.title}</p> : null}
          <video src={block.url} controls preload="metadata" className="w-full rounded-md border border-border bg-black">
            Your browser does not support video playback.
          </video>
        </div>
      ) : null;
    case "EXTERNAL_LINK":
      return block.url ? (
        <a
          key={block.id}
          href={block.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium text-primary hover:bg-muted"
        >
          <span>{block.title ?? block.url}</span>
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      ) : null;
    case "PRACTICE_QUESTION":
      return (
        <div key={block.id} className="rounded-md border border-border bg-card p-4 text-sm">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Practice Question
          </p>
          <p className="mt-1 whitespace-pre-line font-medium text-foreground">{block.content ?? block.title}</p>
        </div>
      );
    default:
      return (
        <div key={block.id} className="space-y-1.5 text-[15px] leading-relaxed text-foreground/90">
          {block.title ? <h3 className="text-base font-semibold text-foreground">{block.title}</h3> : null}
          <p className="whitespace-pre-line">{block.content}</p>
        </div>
      );
  }
}

export function StudentLessonReaderView({ lessonId }: { lessonId: string }) {
  const { locale } = useStudentT();
  const [lesson, setLesson] = useState<LessonDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingComplete, setMarkingComplete] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await portalApi.get<{ lesson: LessonDetailPayload }>(
        `/api/v1/school/self-service/student/lessons/${encodeURIComponent(lessonId)}`,
        { signal },
      );
      setLesson(payload.lesson);
      if (payload.lesson && !payload.lesson.progress.opened) {
        // Record genuine OPENED view event (never marks COMPLETED automatically).
        void portalApi
          .post(`/api/v1/school/lms/lessons/${encodeURIComponent(lessonId)}/publish`, {
            action: "OPENED",
          })
          .catch(() => undefined);
      }
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load this lesson.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const markComplete = async () => {
    if (!lesson || lesson.progress.completed) return;
    setMarkingComplete(true);
    setError(null);
    try {
      await portalApi.post(`/api/v1/school/lms/lessons/${encodeURIComponent(lesson.id)}/publish`, {
        action: "COMPLETED",
      });
      setLesson((prev) =>
        prev
          ? {
              ...prev,
              progress: {
                ...prev.progress,
                opened: true,
                completed: true,
                completedAt: new Date().toISOString(),
              },
            }
          : prev,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not record lesson completion.");
    } finally {
      setMarkingComplete(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <StudentPageHeader title="Loading lesson…" />
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-6">
          <StudentSkeleton rows={6} />
        </div>
      </div>
    );
  }

  if (error && !lesson) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <StudentPageHeader title="Lesson unavailable" />
        <StudentErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  }

  if (!lesson) return null;

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/portal/student/learning"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Learning Resources
        </Link>
        <StudentPageHeader
          eyebrow={[
            lesson.subject?.name,
            lesson.chapter ? `Ch ${lesson.chapter.chapterNumber}: ${lesson.chapter.title}` : null,
            lesson.publishedAt ? `Published ${formatShortDate(lesson.publishedAt, locale)}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          title={lesson.title}
          subtitle={lesson.summary ?? undefined}
          action={
            lesson.progress.completed ? (
              <StatusIndicator label="Completed" tone="success" />
            ) : (
              <Button size="sm" disabled={markingComplete} onClick={() => void markComplete()}>
                <CheckCircle2 className="mr-1.5 size-4" aria-hidden="true" />
                {markingComplete ? "Saving…" : "Mark as completed"}
              </Button>
            )
          }
        />
      </div>

      {error ? <StudentErrorState message={error} /> : null}

      <div
        data-slot="surface"
        className="space-y-4 rounded-[10px] border border-border bg-card px-5 py-6 sm:px-7"
      >
        {lesson.blocks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No lesson content blocks have been published yet.
          </p>
        ) : (
          lesson.blocks.map((block) => renderSafeBlock(block))
        )}
      </div>

      {lesson.resources.length > 0 ? (
        <StudentSection title="Supporting resources">
          <ul className="divide-y divide-border">
            {lesson.resources.map((res) => (
              <li key={res.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="truncate font-medium text-foreground">{res.title}</span>
                </div>
                {res.externalUrl ? (
                  <a
                    href={res.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Open
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                ) : res.fileAssetId ? (
                  <a
                    href={`/api/v1/school/self-service/student/documents/${encodeURIComponent(res.fileAssetId)}`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Download
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </StudentSection>
      ) : null}

      <nav aria-label="Lesson navigation" className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        {lesson.prevLessonId ? (
          <Link
            href={`/portal/student/learning/lessons/${encodeURIComponent(lesson.prevLessonId)}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {lesson.prevLessonTitle ?? "Previous lesson"}
          </Link>
        ) : (
          <span />
        )}

        {lesson.nextLessonId ? (
          <Link
            href={`/portal/student/learning/lessons/${encodeURIComponent(lesson.nextLessonId)}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            {lesson.nextLessonTitle ?? "Next lesson"}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </nav>
    </article>
  );
}
