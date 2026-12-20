"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  PlayCircle,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentPageHeader,
  StudentSearchInput,
  StudentSection,
  StudentSkeleton,
  StudentTabs,
  useStudentT,
} from "../StudentPrimitives";

interface CourseLessonRow {
  id: string;
  title: string;
  summary: string | null;
  displayOrder: number;
  chapterId: string | null;
  publishedAt: string | null;
  opened: boolean;
  completed: boolean;
}

interface CourseRow {
  id: string;
  code?: string | null;
  title: string;
  description: string | null;
  subjectId: string;
  subject: { id: string; name: string; code?: string | null } | null;
  lessons: CourseLessonRow[];
}

interface MaterialRow {
  id: string;
  title: string;
  description: string | null;
  materialKind: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string | null;
  chapterId: string | null;
  chapterTitle: string | null;
  externalUrl: string | null;
  fileAssetId: string | null;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  publishedAt: string | null;
  streamUrl: string | null;
}

interface AcademicsPayload {
  subjects?: Array<{ id: string; name: string }>;
  courses?: CourseRow[];
  materials?: MaterialRow[];
}

function formatBytes(bytes: number | null | undefined): string | null {
  if (!bytes || !Number.isFinite(bytes)) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isPreviewable(mimeType: string | null | undefined): "pdf" | "image" | "video" | null {
  if (!mimeType) return null;
  const m = mimeType.toLowerCase();
  if (m === "application/pdf") return "pdf";
  if (m.startsWith("image/")) return "image";
  if (m.startsWith("video/")) return "video";
  return null;
}

export function StudentLearningView() {
  const { t, locale } = useStudentT();
  const [data, setData] = useState<AcademicsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"materials" | "courses">("courses");
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [kindFilter, setKindFilter] = useState("ALL");
  const [previewItem, setPreviewItem] = useState<MaterialRow | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await portalApi.get<AcademicsPayload>(
        "/api/v1/school/self-service/student/academics",
        { signal },
      );
      setData(payload);
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load learning resources.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const subjects = data?.subjects ?? [];

  const materialKinds = useMemo(() => {
    const set = new Set<string>();
    for (const m of data?.materials ?? []) {
      if (m.materialKind) set.add(m.materialKind);
    }
    return [...set].sort();
  }, [data?.materials]);

  const continueLearning = useMemo(() => {
    for (const course of data?.courses ?? []) {
      const inProgress = course.lessons.find((l) => l.opened && !l.completed);
      if (inProgress) {
        return { course, lesson: inProgress };
      }
    }
    return null;
  }, [data?.courses]);

  const materials = useMemo(() => {
    const list = data?.materials ?? [];
    const q = query.trim().toLowerCase();
    return list.filter((m) => {
      if (subjectFilter !== "ALL" && m.subjectId !== subjectFilter) return false;
      if (kindFilter !== "ALL" && m.materialKind !== kindFilter) return false;
      if (!q) return true;
      return `${m.title} ${m.subjectName ?? ""} ${m.chapterTitle ?? ""} ${m.description ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [data?.materials, query, subjectFilter, kindFilter]);

  const courses = useMemo(() => {
    const list = data?.courses ?? [];
    const q = query.trim().toLowerCase();
    return list.filter((c) => {
      if (subjectFilter !== "ALL" && c.subjectId !== subjectFilter) return false;
      if (!q) return true;
      return `${c.title} ${c.subject?.name ?? ""} ${c.description ?? ""} ${c.lessons.map((l) => l.title).join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [data?.courses, query, subjectFilter]);

  const previewKind = previewItem ? isPreviewable(previewItem.mimeType) : null;

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("Learning Resources")}
        subtitle="Published subject courses, interactive lesson reader, notes, PDFs, and study materials."
        action={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {subjects.length > 0 ? (
              <select
                aria-label="Filter by subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <option value="ALL">All subjects</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            ) : null}
            {tab === "materials" && materialKinds.length > 1 ? (
              <select
                aria-label="Filter by resource type"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <option value="ALL">All types</option>
                {materialKinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            ) : null}
            <StudentSearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search lessons or files..."
              label="Search learning resources"
              className="w-full sm:w-52"
            />
          </div>
        }
      />

      {!loading && !error && continueLearning ? (
        <section
          aria-label="Continue learning"
          data-slot="surface"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-primary/25 bg-[var(--accent)]/40 px-4 py-3.5 sm:px-5"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-[var(--accent-foreground)] uppercase">
              Continue learning
            </p>
            <p className="truncate text-sm font-semibold text-foreground">
              {continueLearning.lesson.title}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {[continueLearning.course.subject?.name, continueLearning.course.title]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <Link
            href={`/portal/student/learning/lessons/${encodeURIComponent(continueLearning.lesson.id)}`}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md bg-[var(--primary)] px-3.5 text-xs font-medium text-[var(--primary-foreground)] hover:opacity-90"
          >
            <PlayCircle className="size-4" aria-hidden="true" />
            Resume lesson
          </Link>
        </section>
      ) : null}

      <StudentTabs
        label="Learning resource tabs"
        value={tab}
        onChange={setTab}
        items={[
          { value: "courses", label: "Courses & lessons", count: courses.length },
          { value: "materials", label: "Study materials", count: materials.length },
        ]}
      />

      {loading ? (
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentSkeleton rows={5} />
        </div>
      ) : error ? (
        <StudentErrorState message={error} onRetry={() => void load()} />
      ) : tab === "materials" ? (
        <StudentSection title="Published materials" meta={`${materials.length} items`}>
          {materials.length === 0 ? (
            <StudentEmptyState
              title={t("No learning materials available")}
              description="Study materials uploaded by your teachers appear here."
            />
          ) : (
            <ul className="divide-y divide-border">
              {materials.map((mat) => {
                const canPreview = Boolean(mat.streamUrl && isPreviewable(mat.mimeType));
                const meta = [
                  mat.subjectName,
                  mat.chapterTitle,
                  mat.materialKind?.replaceAll("_", " "),
                  formatBytes(mat.sizeBytes),
                  mat.publishedAt ? formatShortDate(mat.publishedAt, locale) : null,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <li
                    key={mat.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-[var(--student-surface-subtle)] text-muted-foreground">
                        <FileText className="size-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{mat.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {meta || mat.fileName || "Learning resource"}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {canPreview ? (
                        <button
                          type="button"
                          onClick={() => setPreviewItem(mat)}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <Eye className="size-3.5" aria-hidden="true" />
                          Preview
                        </button>
                      ) : null}
                      {mat.streamUrl ? (
                        <a
                          href={mat.streamUrl}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <Download className="size-3.5" aria-hidden="true" />
                          Download
                        </a>
                      ) : mat.externalUrl ? (
                        <a
                          href={mat.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          Open
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </StudentSection>
      ) : (
        <div className="space-y-4">
          {courses.length === 0 ? (
            <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
              <StudentEmptyState
                title="No published courses yet"
                description="Published subject courses and lessons appear here."
              />
            </div>
          ) : (
            courses.map((course) => {
              const completed = course.lessons.filter((l) => l.completed).length;
              return (
                <StudentSection
                  key={course.id}
                  title={course.title}
                  meta={[
                    course.subject?.name,
                    `${course.lessons.length} lessons`,
                    course.lessons.length > 0 ? `${completed} completed` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                >
                  {course.description ? (
                    <p className="mb-3 text-sm text-muted-foreground">{course.description}</p>
                  ) : null}
                  {course.lessons.length > 0 ? (
                    <ul className="divide-y divide-border">
                      {course.lessons.map((lesson) => (
                        <li
                          key={lesson.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-2.5">
                            {lesson.completed ? (
                              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
                            ) : (
                              <BookOpen className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                            )}
                            <div className="min-w-0">
                              <Link
                                href={`/portal/student/learning/lessons/${encodeURIComponent(lesson.id)}`}
                                className="block truncate text-sm font-medium text-foreground hover:text-primary"
                              >
                                {lesson.title}
                              </Link>
                              {lesson.summary ? (
                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                  {lesson.summary}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <StatusIndicator
                              label={
                                lesson.completed
                                  ? "Completed"
                                  : lesson.opened
                                    ? "In progress"
                                    : "Not started"
                              }
                              tone={
                                lesson.completed
                                  ? "success"
                                  : lesson.opened
                                    ? "accent"
                                    : "neutral"
                              }
                            />
                            <Link
                              href={`/portal/student/learning/lessons/${encodeURIComponent(lesson.id)}`}
                              className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                            >
                              Read
                              <ChevronRight className="size-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <FolderOpen className="size-4" aria-hidden="true" />
                      <span>No lessons published inside this course yet.</span>
                    </div>
                  )}
                </StudentSection>
              );
            })
          )}
        </div>
      )}

      {/* Protected Resource Preview Modal */}
      <Dialog open={Boolean(previewItem)} onOpenChange={(open) => { if (!open) setPreviewItem(null); }}>
        <DialogContent className="student-theme max-w-4xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-6">{previewItem?.title}</DialogTitle>
          </DialogHeader>
          {previewItem?.streamUrl ? (
            <div className="space-y-3">
              {previewKind === "pdf" ? (
                <iframe
                  title={previewItem.title}
                  src={previewItem.streamUrl}
                  className="h-[68vh] w-full rounded-md border border-border bg-white"
                />
              ) : previewKind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewItem.streamUrl}
                  alt={previewItem.title}
                  className="mx-auto max-h-[68vh] rounded-md border border-border object-contain"
                />
              ) : previewKind === "video" ? (
                <video
                  src={previewItem.streamUrl}
                  controls
                  preload="metadata"
                  className="max-h-[68vh] w-full rounded-md border border-border bg-black"
                >
                  Your browser does not support video playback.
                </video>
              ) : (
                <StudentEmptyState
                  title="Preview unavailable"
                  description="Download this file to view it on your device."
                />
              )}
              <div className="flex justify-end">
                <a
                  href={previewItem.streamUrl}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Authorized download
                </a>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
