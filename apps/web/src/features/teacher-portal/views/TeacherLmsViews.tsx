"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  HelpCircle,
  ListChecks,
  Plus,
  Send,
  Upload,
  X,
} from "lucide-react";
import { formatZonedDateTimeLabel, zonedDateTimeToUtcIso } from "@arclivo/portal-core";
import {
  teacherWebApi,
  type TeacherClassSummary,
  type TeacherLearningMaterialItem,
  type TeacherLmsClassroomItem,
  type TeacherQuestionBankItem,
  type TeacherQuestionItem,
  type TeacherQuizItem,
  type TeacherQuizResultsSummary,
  type TeacherSyllabusItem,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherMetricCard,
  TeacherPageHeader,
  TeacherSearchInput,
  TeacherStatusIndicator,
  TeacherTabs,
  useTeacherT,
} from "../TeacherPrimitives";

/* -------------------------------------------------------------------------- */
/* 1. TEACHER SYLLABUS & CHAPTER PROGRESS VIEW (/portal/lms/syllabus)         */
/* -------------------------------------------------------------------------- */

export function TeacherSyllabusView() {
  const { t } = useTeacherT();
  const [syllabuses, setSyllabuses] = useState<TeacherSyllabusItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [completedInput, setCompletedInput] = useState("0");
  const [statusInput, setStatusInput] = useState<
    "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "REVIEW_REQUIRED"
  >("IN_PROGRESS");
  const [notesInput, setNotesInput] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await teacherWebApi.syllabuses(signal);
      if (signal?.aborted) return;
      const list = res.syllabuses ?? [];
      setSyllabuses(list);
      setSelectedId((cur) => (list.some((s) => s.id === cur) ? cur : (list[0]?.id ?? "")));
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const activeSyllabus = useMemo(
    () => syllabuses.find((s) => s.id === selectedId) ?? syllabuses[0] ?? null,
    [syllabuses, selectedId],
  );
  const chapters = activeSyllabus?.versions[0]?.chapters ?? [];

  async function saveChapterProgress(chapterId: string, maxTopics: number) {
    if (saving) return;
    setActionError(null);
    setNotice(null);
    const completed = Number(completedInput);
    if (!Number.isInteger(completed) || completed < 0 || completed > maxTopics) {
      setActionError(`Completed topics must be between 0 and ${maxTopics}.`);
      return;
    }
    setSaving(true);
    try {
      await teacherWebApi.updateSyllabusProgress({
        syllabusChapterId: chapterId,
        status: statusInput,
        completedTopicsCount: completed,
        totalTopicsCount: maxTopics,
        notes: notesInput.trim() || undefined,
      });
      setEditingChapterId(null);
      setNotice(t("Chapter Progress updated and synced with Student Subject Progress."));
      await load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not update chapter progress.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Subjects & Syllabus")}
        subtitle="Track weighted curriculum progress for your assigned classes and subjects."
        action={
          <Link
            href="/portal/teacher/lesson-plans"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            {t("Lesson Plans")} →
          </Link>
        }
      />

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[10px] border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          <CheckCircle2 className="size-4 text-[var(--success)]" aria-hidden="true" />
          {notice}
        </div>
      ) : null}
      {actionError ? (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          {actionError}
        </div>
      ) : null}

      {loading && syllabuses.length === 0 ? (
        <TeacherLoadingState rows={4} />
      ) : error && syllabuses.length === 0 ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : syllabuses.length === 0 ? (
        <TeacherEmptyState
          icon={<ListChecks className="size-4.5" />}
          title="No published syllabus assigned"
          description="Published curriculum versions for your assigned subjects appear here."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-card p-4">
            <label className="grid gap-1 text-xs font-medium text-foreground">
              Select Subject & Class Syllabus
              <select
                value={activeSyllabus?.id ?? ""}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setEditingChapterId(null);
                }}
                className="min-h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground"
              >
                {syllabuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.academicClass?.name ?? "Class"} · {s.subject?.name ?? "Subject"} ({s.title})
                  </option>
                ))}
              </select>
            </label>
            {activeSyllabus ? (
              <div className="min-w-52 space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <span>{activeSyllabus.completionSummary.completedChapters} / {activeSyllabus.completionSummary.totalChapters} Chapters</span>
                  <span className="tabular-nums text-primary">
                    {Math.round(activeSyllabus.completionSummary.completionPercentage)}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(activeSyllabus.completionSummary.completionPercentage)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${Math.round(activeSyllabus.completionSummary.completionPercentage)}%` }}
                  />
                </div>
              </div>
            ) : null}
          </div>

          <div className="space-y-3">
            {chapters.map((ch) => {
              const pr = ch.progressRecords[0];
              const maxTopics = Math.max(1, ch.topics.length);
              const completed = pr?.completedTopics ?? 0;
              const status = (pr?.status ?? "NOT_STARTED") as
                | "NOT_STARTED"
                | "IN_PROGRESS"
                | "COMPLETED"
                | "REVIEW_REQUIRED";
              const editing = editingChapterId === ch.id;

              return (
                <article
                  key={ch.id}
                  data-slot="surface"
                  className="space-y-3 rounded-[10px] border border-border bg-card p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        {String(ch.chapterNumber).padStart(2, "0")} · {ch.title}
                      </h3>
                      <p className="text-xs tabular-nums text-muted-foreground">
                        {completed} / {maxTopics} topics covered
                        {pr?.teachingNotes ? ` · Note: ${pr.teachingNotes}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <TeacherStatusIndicator
                        label={status.replace(/_/g, " ")}
                        tone={
                          status === "COMPLETED"
                            ? "success"
                            : status === "IN_PROGRESS"
                              ? "accent"
                              : status === "REVIEW_REQUIRED"
                                ? "warning"
                                : "neutral"
                        }
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (editing) {
                            setEditingChapterId(null);
                          } else {
                            setEditingChapterId(ch.id);
                            setCompletedInput(String(completed));
                            setStatusInput(status);
                            setNotesInput(pr?.teachingNotes ?? "");
                          }
                        }}
                        className="min-h-8 rounded-md border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        {editing ? "Cancel" : "Update Progress"}
                      </button>
                    </div>
                  </div>

                  {ch.topics.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {ch.topics.map((tp) => (
                        <li
                          key={tp.id}
                          className="rounded border border-border bg-muted/30 px-2 py-0.5 text-xs text-muted-foreground"
                        >
                          {tp.title}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {editing ? (
                    <div className="grid gap-3 rounded-lg border border-border bg-muted/20 p-3.5 sm:grid-cols-3">
                      <label className="grid gap-1 text-xs font-medium">
                        Status
                        <select
                          value={statusInput}
                          onChange={(e) =>
                            setStatusInput(
                              e.target.value as
                                | "NOT_STARTED"
                                | "IN_PROGRESS"
                                | "COMPLETED"
                                | "REVIEW_REQUIRED",
                            )
                          }
                          className="min-h-9 rounded border border-input bg-card px-2 text-xs"
                        >
                          <option value="NOT_STARTED">Not Started</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="COMPLETED">Completed</option>
                          <option value="REVIEW_REQUIRED">Review Required</option>
                        </select>
                      </label>
                      <label className="grid gap-1 text-xs font-medium">
                        Completed Topics (0–{maxTopics})
                        <input
                          type="number"
                          min={0}
                          max={maxTopics}
                          value={completedInput}
                          onChange={(e) => setCompletedInput(e.target.value)}
                          className="min-h-9 rounded border border-input bg-card px-2 text-xs tabular-nums"
                        />
                      </label>
                      <label className="grid gap-1 text-xs font-medium sm:col-span-3">
                        Teaching Notes
                        <input
                          type="text"
                          maxLength={500}
                          value={notesInput}
                          onChange={(e) => setNotesInput(e.target.value)}
                          placeholder="Optional coverage remarks..."
                          className="min-h-9 rounded border border-input bg-card px-2.5 text-xs"
                        />
                      </label>
                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void saveChapterProgress(ch.id, maxTopics)}
                          className="min-h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground"
                        >
                          {saving ? "Saving…" : "Save Progress"}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. TEACHER STUDY MATERIALS VIEW (/portal/lms/materials)                    */
/* -------------------------------------------------------------------------- */

const MATERIAL_CATEGORIES = [
  { value: "NOTE", label: "Study Notes (PDF/Doc)" },
  { value: "WORKSHEET", label: "Worksheet" },
  { value: "SLIDES", label: "Presentation Slides" },
  { value: "DOCUMENT", label: "Document" },
  { value: "SPREADSHEET", label: "Spreadsheet" },
  { value: "IMAGE", label: "Diagram / Image" },
  { value: "VIDEO", label: "Video Resource" },
  { value: "AUDIO", label: "Audio Resource" },
  { value: "EXTERNAL_LINK", label: "Educational Link" },
] as const;

export function TeacherMaterialsView() {
  const { t, locale } = useTeacherT();
  const [materials, setMaterials] = useState<TeacherLearningMaterialItem[]>([]);
  const [classes, setClasses] = useState<TeacherClassSummary[]>([]);
  const [classrooms, setClassrooms] = useState<TeacherLmsClassroomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [kindFilter, setKindFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Add material modal
  const [addOpen, setAddOpen] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [category, setCategory] = useState("NOTE");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [uploadedAsset, setUploadedAsset] = useState<{
    fileAssetId: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [matRes, clsRes, roomRes] = await Promise.all([
        teacherWebApi.materials(undefined, signal),
        teacherWebApi.classes({}, signal).catch(() => null),
        teacherWebApi.lmsClassrooms(signal).catch(() => ({ classrooms: [] })),
      ]);
      if (signal?.aborted) return;
      setMaterials(matRes.materials ?? []);
      setClasses(clsRes?.classes ?? []);
      setClassrooms(roomRes.classrooms ?? []);
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const subjectOptions = useMemo(() => {
    const m = new Map<string, { id: string; name: string }>();
    for (const c of classes) {
      for (const s of c.subjects) m.set(s.subjectId, { id: s.subjectId, name: s.subjectName });
    }
    for (const mat of materials) {
      if (mat.subject) m.set(mat.subject.id, { id: mat.subject.id, name: mat.subject.name });
    }
    return Array.from(m.values());
  }, [classes, materials]);

  const activeSubjectId = subjectId || subjectOptions[0]?.id || "";

  const visibleMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (subjectFilter !== "ALL" && m.subjectId !== subjectFilter) return false;
      if (kindFilter !== "ALL" && m.materialKind !== kindFilter) return false;
      if (statusFilter !== "ALL" && m.status !== statusFilter) return false;
      if (q) {
        const hay = [m.title, m.description, m.subject?.name, m.fileAsset?.originalFilename]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [materials, subjectFilter, kindFilter, statusFilter, search]);

  async function handleFileSelect(file: File) {
    if (uploading) return;
    setUploading(true);
    setActionError(null);
    const bucket =
      category === "WORKSHEET"
        ? "worksheets"
        : category === "VIDEO"
          ? "videos"
          : category === "AUDIO"
            ? "audio"
            : "notes";
    try {
      const res = await teacherWebApi.uploadLmsFile(file, bucket);
      setUploadedAsset(res);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Upload Failed"));
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveMaterial() {
    if (saving || uploading) return;
    setActionError(null);
    setNotice(null);
    if (!activeSubjectId || title.trim().length < 2) {
      setActionError("Select a subject and enter a material title.");
      return;
    }
    if (!uploadedAsset && !externalUrl.trim()) {
      setActionError("Upload a file or provide an educational link before publishing.");
      return;
    }
    setSaving(true);
    try {
      await teacherWebApi.createMaterial({
        subjectId: activeSubjectId,
        digitalClassroomId: classroomId || null,
        category,
        title: title.trim(),
        description: description.trim() || undefined,
        externalUrl: externalUrl.trim() || null,
        fileAssetId: uploadedAsset?.fileAssetId ?? null,
        storageSubcategory:
          category === "WORKSHEET"
            ? "worksheets"
            : category === "VIDEO"
              ? "videos"
              : category === "AUDIO"
                ? "audio"
                : "notes",
        mimeType: uploadedAsset?.mimeType,
        sizeBytes: uploadedAsset?.sizeBytes ?? 0,
      });
      setAddOpen(false);
      setTitle("");
      setDescription("");
      setExternalUrl("");
      setUploadedAsset(null);
      setNotice(t("Study material published to authorized students."));
      await load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not save study material.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(mat: TeacherLearningMaterialItem, status: "PUBLISHED" | "ARCHIVED") {
    try {
      await teacherWebApi.updateMaterial(mat.id, { status });
      setNotice(status === "ARCHIVED" ? t("Archived") : t("Published"));
      await load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not update material.");
    }
  }

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Study Materials")}
        subtitle="Upload private notes, worksheets, media, and curated external links."
        action={
          subjectOptions.length > 0 ? (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-95"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add Material
            </button>
          ) : null
        }
      />

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[10px] border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          <CheckCircle2 className="size-4 text-[var(--success)]" />
          {notice}
        </div>
      ) : null}
      {actionError ? (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          {actionError}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-border bg-card p-3">
        <TeacherSearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search study materials..."
          label="Search materials"
          className="w-full sm:w-64"
        />
        <select
          aria-label="Filter by subject"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="ALL">{t("All Subjects")}</option>
          {subjectOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by kind"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="ALL">All Formats</option>
          {MATERIAL_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="ALL">{t("All")}</option>
          <option value="PUBLISHED">{t("Published")}</option>
          <option value="ARCHIVED">{t("Archived")}</option>
        </select>
      </div>

      {loading && materials.length === 0 ? (
        <TeacherLoadingState rows={4} />
      ) : error && materials.length === 0 ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : visibleMaterials.length === 0 ? (
        <TeacherEmptyState
          icon={<BookOpen className="size-4.5" />}
          title="No study materials found"
          description="Upload documents or add verified external learning links."
        />
      ) : (
        <div className="space-y-3">
          {visibleMaterials.map((m) => (
            <article
              key={m.id}
              data-slot="surface"
              className="flex flex-col gap-3 rounded-[10px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <h3 className="truncate text-sm font-semibold text-foreground">{m.title}</h3>
                  <TeacherStatusIndicator
                    label={m.status}
                    tone={m.status === "PUBLISHED" ? "success" : "neutral"}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {[
                    m.subject?.name,
                    m.materialKind.replace(/_/g, " "),
                    m.fileAsset?.sizeBytes
                      ? `${Math.max(1, Math.round(Number(m.fileAsset.sizeBytes) / 1024))} KB`
                      : null,
                    m.publishedAt
                      ? formatZonedDateTimeLabel(m.publishedAt, "Asia/Kolkata", locale)
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {m.fileAssetId ? (
                  <>
                    <a
                      href={`/api/v1/school/lms/files/${encodeURIComponent(m.fileAssetId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2.5 font-medium text-foreground hover:bg-muted"
                    >
                      <Eye className="size-3.5" aria-hidden="true" />
                      {t("Preview")}
                    </a>
                    <a
                      href={`/api/v1/school/lms/files/${encodeURIComponent(m.fileAssetId)}?download=1`}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2.5 font-medium text-primary hover:bg-muted"
                    >
                      <Download className="size-3.5" aria-hidden="true" />
                      Download
                    </a>
                  </>
                ) : null}
                {m.externalUrl ? (
                  <a
                    href={m.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2.5 font-medium text-primary hover:bg-muted"
                  >
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                    Open Resource
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={() =>
                    void toggleStatus(m, m.status === "ARCHIVED" ? "PUBLISHED" : "ARCHIVED")
                  }
                  className="inline-flex min-h-8 items-center rounded-md border border-border px-2.5 font-medium text-muted-foreground hover:bg-muted"
                >
                  {m.status === "ARCHIVED" ? "Republish" : "Archive"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {addOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Study Material"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-[10px] border border-border bg-card p-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-base font-semibold text-foreground">Add Study Material</h2>
              <button type="button" onClick={() => setAddOpen(false)}>
                <X className="size-4 text-muted-foreground" />
              </button>
            </div>
            <div className="grid gap-3">
              <label className="grid gap-1 text-xs font-medium">
                Subject *
                <select
                  value={activeSubjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="min-h-9 rounded border border-input bg-background px-2.5 text-sm"
                >
                  {subjectOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium">
                Classroom (optional)
                <select
                  value={classroomId}
                  onChange={(e) => setClassroomId(e.target.value)}
                  className="min-h-9 rounded border border-input bg-background px-2.5 text-sm"
                >
                  <option value="">All my classes for this subject</option>
                  {classrooms
                    .filter((c) => !activeSubjectId || c.subjectId === activeSubjectId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.academicClass?.name} {c.classSection?.name ?? ""} · {c.title}
                      </option>
                    ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium">
                Resource Format
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="min-h-9 rounded border border-input bg-background px-2.5 text-sm"
                >
                  {MATERIAL_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium">
                Title *
                <input
                  type="text"
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="min-h-9 rounded border border-input bg-background px-3 text-sm"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                Description
                <textarea
                  rows={2}
                  maxLength={1500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="rounded border border-input bg-background px-3 py-2 text-sm"
                />
              </label>
              <div className="space-y-2 rounded border border-border bg-muted/20 p-3 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-border bg-card px-3 py-1.5 font-medium text-foreground hover:bg-muted">
                  <Upload className="size-3.5 text-primary" />
                  {uploading ? "Uploading…" : t("Upload File")}
                  <input
                    type="file"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.currentTarget.files?.[0];
                      e.currentTarget.value = "";
                      if (f) void handleFileSelect(f);
                    }}
                  />
                </label>
                {uploadedAsset ? (
                  <p className="font-medium text-primary">
                    Ready: {uploadedAsset.originalName} ({Math.max(1, Math.round(uploadedAsset.sizeBytes / 1024))} KB)
                  </p>
                ) : null}
              </div>
              <label className="grid gap-1 text-xs font-medium">
                External Link (or leave blank if file uploaded)
                <input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://..."
                  className="min-h-9 rounded border border-input bg-background px-3 text-sm"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="min-h-9 rounded-md border border-border px-3 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || uploading}
                onClick={() => void handleSaveMaterial()}
                className="min-h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground"
              >
                {saving ? "Publishing…" : "Publish Material"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. TEACHER QUIZZES, QUESTION BANK & RESULTS (/portal/lms/quizzes)          */
/* -------------------------------------------------------------------------- */

export function TeacherQuizzesView({
  defaultTab = "quizzes",
}: {
  defaultTab?: "quizzes" | "question-bank" | "results";
}) {
  const { t, locale } = useTeacherT();
  const [tab, setTab] = useState<"quizzes" | "question-bank" | "results">(defaultTab);
  const [quizzes, setQuizzes] = useState<TeacherQuizItem[]>([]);
  const [banks, setBanks] = useState<TeacherQuestionBankItem[]>([]);
  const [questions, setQuestions] = useState<TeacherQuestionItem[]>([]);
  const [classrooms, setClassrooms] = useState<TeacherLmsClassroomItem[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState("");
  const [quizSummary, setQuizSummary] = useState<TeacherQuizResultsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Create Question state
  const [qBankId, setQBankId] = useState("");
  const [newBankTitle, setNewBankTitle] = useState("");
  const [qType, setQType] = useState<"SINGLE_CHOICE_MCQ" | "MULTIPLE_CHOICE_MCQ" | "TRUE_FALSE" | "SHORT_ANSWER" | "NUMERIC">("SINGLE_CHOICE_MCQ");
  const [qDifficulty, setQDifficulty] = useState<"EASY" | "MEDIUM" | "HARD">("MEDIUM");
  const [qPrompt, setQPrompt] = useState("");
  const [qMarks, setQMarks] = useState("2");
  const [qNumericAns, setQNumericAns] = useState("");
  const [qOptions, setQOptions] = useState([
    { key: "A", text: "", isCorrect: true },
    { key: "B", text: "", isCorrect: false },
    { key: "C", text: "", isCorrect: false },
    { key: "D", text: "", isCorrect: false },
  ]);

  // Create Quiz state
  const [createQuizOpen, setCreateQuizOpen] = useState(false);
  const [quizClassroomId, setQuizClassroomId] = useState("");
  const [quizTitle, setQuizTitle] = useState("");
  const [quizType, setQuizType] = useState<"PRACTICE" | "GRADED" | "CHAPTER_TEST" | "REVISION">("GRADED");
  const [quizInstructions, setQuizInstructions] = useState("");
  const [quizDuration, setQuizDuration] = useState("30");
  const [quizAttempts, setQuizAttempts] = useState("1");
  const [quizAvailFromDate, setQuizAvailFromDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [quizAvailFromTime, setQuizAvailFromTime] = useState("08:00");
  const [quizAvailUntilDate, setQuizAvailUntilDate] = useState(() =>
    new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
  );
  const [quizAvailUntilTime, setQuizAvailUntilTime] = useState("23:59");
  const [quizReleasePolicy, setQuizReleasePolicy] = useState<
    "AFTER_TEACHER_PUBLISH" | "AFTER_SUBMISSION" | "IMMEDIATE_PRACTICE"
  >("AFTER_TEACHER_PUBLISH");
  const [selectedQuestionVerIds, setSelectedQuestionVerIds] = useState<string[]>([]);

  // Manual quiz grading state
  const [manualMarksByQ, setManualMarksByQ] = useState<Record<string, string>>({});

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [qzRes, qbRes, qsRes, clrRes] = await Promise.all([
        teacherWebApi.quizzes(signal),
        teacherWebApi.questionBanks(signal).catch(() => ({ questionBanks: [] })),
        teacherWebApi.questionBankQuestions(signal).catch(() => ({ questions: [] })),
        teacherWebApi.lmsClassrooms(signal).catch(() => ({ classrooms: [] })),
      ]);
      if (signal?.aborted) return;
      const qList = qzRes.quizzes ?? [];
      setQuizzes(qList);
      const bankList = qbRes.questionBanks ?? [];
      setBanks(bankList);
      setQuestions(qsRes.questions ?? []);
      const roomList = clrRes.classrooms ?? [];
      setClassrooms(roomList);
      setQBankId((cur) => (bankList.some((b) => b.id === cur) ? cur : (bankList[0]?.id ?? "")));
      setQuizClassroomId((cur) => (roomList.some((c) => c.id === cur) ? cur : (roomList[0]?.id ?? "")));
      setSelectedQuizId((cur) => (qList.some((q) => q.id === cur) ? cur : (qList[0]?.id ?? "")));
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (tab !== "results" || !selectedQuizId) return;
    let cancelled = false;
    void teacherWebApi
      .quizResults(selectedQuizId)
      .then((res) => {
        if (!cancelled) setQuizSummary(res);
      })
      .catch((cause) => {
        if (!cancelled) {
          setQuizSummary(null);
          setActionError(cause instanceof Error ? cause.message : "Could not load quiz results.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tab, selectedQuizId]);

  async function handleCreateBank() {
    const clr = classrooms.find((c) => c.id === quizClassroomId) ?? classrooms[0];
    if (!clr || newBankTitle.trim().length < 2) {
      setActionError("Select a classroom and enter a question bank title.");
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const res = await teacherWebApi.createQuestionBank({
        academicClassId: clr.academicClassId,
        subjectId: clr.subjectId,
        title: newBankTitle.trim(),
      });
      setNewBankTitle("");
      if (res.questionBank?.id) setQBankId(res.questionBank.id);
      await load();
      setNotice("Question bank created.");
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not create question bank.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddQuestion() {
    const bank = banks.find((b) => b.id === qBankId);
    if (!bank) {
      setActionError("Create or select a question bank first.");
      return;
    }
    if (qPrompt.trim().length < 2) {
      setActionError("Enter the question prompt.");
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const options =
        qType === "SINGLE_CHOICE_MCQ" || qType === "MULTIPLE_CHOICE_MCQ" || qType === "TRUE_FALSE"
          ? (qType === "TRUE_FALSE" ? qOptions.slice(0, 2) : qOptions).filter((o) => o.text.trim())
          : [];
      await teacherWebApi.createQuestion({
        questionBankId: bank.id,
        subjectId: bank.subjectId,
        questionType: qType,
        difficulty: qDifficulty,
        promptText: qPrompt.trim(),
        maxMarks: Math.max(0.5, Number(qMarks) || 1),
        options,
        numericCorrectAnswer: qType === "NUMERIC" ? Number(qNumericAns) : undefined,
      });
      setQPrompt("");
      setNotice("Question added to bank.");
      await load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Question validation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateQuiz() {
    const clr = classrooms.find((c) => c.id === quizClassroomId);
    if (!clr || quizTitle.trim().length < 2 || selectedQuestionVerIds.length === 0) {
      setActionError("Select classroom, title, and at least one question from the bank.");
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const fromIso = zonedDateTimeToUtcIso(quizAvailFromDate, quizAvailFromTime, "Asia/Kolkata");
      const untilIso = zonedDateTimeToUtcIso(quizAvailUntilDate, quizAvailUntilTime, "Asia/Kolkata");
      await teacherWebApi.createQuiz({
        digitalClassroomId: clr.id,
        subjectId: clr.subjectId,
        academicSessionId: clr.academicSessionId,
        quizType,
        title: quizTitle.trim(),
        instructions: quizInstructions.trim() || undefined,
        availableFromIso: fromIso,
        availableUntilIso: untilIso,
        durationMinutes: Math.max(1, Number(quizDuration) || 30),
        maxAttempts: Math.max(1, Number(quizAttempts) || 1),
        feedbackReleasePolicy: quizReleasePolicy,
        questionVersionIds: selectedQuestionVerIds,
      });
      setCreateQuizOpen(false);
      setQuizTitle("");
      setSelectedQuestionVerIds([]);
      setNotice("Quiz created as Draft. Publish it when ready for students.");
      await load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Quiz could not be created.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReleaseAttemptResult(attemptId: string, publishResults: boolean) {
    if (!selectedQuizId) return;
    setBusy(true);
    setActionError(null);
    try {
      const grades = Object.entries(manualMarksByQ)
        .filter(([, val]) => val.trim() !== "")
        .map(([attemptQuestionId, val]) => ({
          attemptQuestionId,
          awardedMarks: Number(val),
        }));
      await teacherWebApi.gradeAndReleaseQuiz(selectedQuizId, {
        attemptId,
        grades,
        publishResults,
      });
      const updated = await teacherWebApi.quizResults(selectedQuizId);
      setQuizSummary(updated);
      setNotice(publishResults ? "Quiz results released to student." : "Grading saved.");
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not update quiz result.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Quizzes & Tests")}
        subtitle="Manage online assessments, confidential question banks, and released student results."
        action={
          <button
            type="button"
            onClick={() => setCreateQuizOpen(true)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Create Quiz
          </button>
        }
      />

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[10px] border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          <CheckCircle2 className="size-4 text-[var(--success)]" />
          {notice}
        </div>
      ) : null}
      {actionError ? (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          {actionError}
        </div>
      ) : null}

      <TeacherTabs
        label="Quiz workspace sections"
        value={tab}
        onChange={setTab}
        items={[
          { value: "quizzes", label: t("Quizzes"), count: quizzes.length },
          { value: "question-bank", label: t("Question Bank"), count: questions.length },
          { value: "results", label: t("Quiz Results") },
        ]}
      />

      {loading && quizzes.length === 0 ? (
        <TeacherLoadingState rows={4} />
      ) : error && quizzes.length === 0 ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : tab === "quizzes" ? (
        <div className="space-y-4">
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TeacherMetricCard
              label={t("Published")}
              value={quizzes.filter((q) => q.status === "PUBLISHED").length}
            />
            <TeacherMetricCard
              label={t("Drafts")}
              value={quizzes.filter((q) => q.status === "DRAFT").length}
            />
            <TeacherMetricCard label={t("Question Bank")} value={questions.length} />
            <TeacherMetricCard
              label="Total Attempts"
              value={quizzes.reduce((s, q) => s + (q._count?.attempts ?? 0), 0)}
            />
          </section>

          {quizzes.length === 0 ? (
            <TeacherEmptyState
              icon={<HelpCircle className="size-4.5" />}
              title="No quizzes created yet"
              description="Add questions to your Question Bank and publish your first online quiz."
            />
          ) : (
            <div className="space-y-3">
              {quizzes.map((qz) => (
                <article
                  key={qz.id}
                  data-slot="surface"
                  className="flex flex-col gap-3 rounded-[10px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-foreground">{qz.title}</h3>
                      <TeacherStatusIndicator
                        label={qz.status}
                        tone={qz.status === "PUBLISHED" ? "success" : "warning"}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {[
                        qz.subject?.name,
                        qz.academicClass?.name,
                        `${qz.durationMinutes} min`,
                        `${Number(qz.maxMarks)} Marks`,
                        `Attempts: ${qz._count?.attempts ?? 0}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {qz.status === "DRAFT" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await teacherWebApi.publishQuiz(qz.id);
                            setNotice("Quiz published to enrolled classroom students.");
                            await load();
                          } catch (cause) {
                            setActionError(cause instanceof Error ? cause.message : "Publish failed.");
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="inline-flex min-h-8 items-center gap-1 rounded-md bg-primary px-3 font-medium text-primary-foreground"
                      >
                        <Send className="size-3.5" aria-hidden="true" />
                        Publish
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedQuizId(qz.id);
                        setTab("results");
                      }}
                      className="inline-flex min-h-8 items-center rounded-md border border-border px-3 font-medium text-foreground hover:bg-muted"
                    >
                      View Results
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : tab === "question-bank" ? (
        <div className="space-y-5">
          <div className="grid gap-4 rounded-[10px] border border-border bg-card p-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <h3 className="text-sm font-semibold text-foreground">Create Question Bank</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBankTitle}
                  onChange={(e) => setNewBankTitle(e.target.value)}
                  placeholder="e.g., Grade 8 Algebra Bank"
                  className="min-h-9 min-w-0 flex-1 rounded border border-input bg-background px-2.5 text-xs"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCreateBank()}
                  className="min-h-9 shrink-0 rounded bg-primary px-3 text-xs font-medium text-primary-foreground"
                >
                  Create
                </button>
              </div>
              <label className="grid gap-1 text-xs font-medium">
                Active Bank
                <select
                  value={qBankId}
                  onChange={(e) => setQBankId(e.target.value)}
                  className="min-h-9 rounded border border-input bg-background px-2.5 text-xs"
                >
                  {banks.length === 0 ? <option value="">No question bank yet</option> : null}
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.subject?.name})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-3 border-t border-border pt-3 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
              <h3 className="text-sm font-semibold text-foreground">Add Question</h3>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  value={qType}
                  onChange={(e) => setQType(e.target.value as typeof qType)}
                  className="min-h-9 rounded border border-input bg-background px-2 text-xs"
                >
                  <option value="SINGLE_CHOICE_MCQ">Single Choice MCQ</option>
                  <option value="MULTIPLE_CHOICE_MCQ">Multiple Choice MCQ</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="NUMERIC">Numeric</option>
                  <option value="SHORT_ANSWER">Short Answer</option>
                </select>
                <select
                  value={qDifficulty}
                  onChange={(e) => setQDifficulty(e.target.value as typeof qDifficulty)}
                  className="min-h-9 rounded border border-input bg-background px-2 text-xs"
                >
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={qMarks}
                  onChange={(e) => setQMarks(e.target.value)}
                  placeholder="Marks"
                  className="min-h-9 rounded border border-input bg-background px-2 text-xs tabular-nums"
                />
              </div>
              <textarea
                rows={2}
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="Question text..."
                className="w-full rounded border border-input bg-background px-3 py-2 text-xs"
              />
              {qType === "NUMERIC" ? (
                <input
                  type="number"
                  step="any"
                  value={qNumericAns}
                  onChange={(e) => setQNumericAns(e.target.value)}
                  placeholder="Numeric correct answer"
                  className="min-h-8 w-48 rounded border border-input bg-background px-2 text-xs tabular-nums"
                />
              ) : qType !== "SHORT_ANSWER" ? (
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {(qType === "TRUE_FALSE" ? qOptions.slice(0, 2) : qOptions).map((opt, idx) => (
                    <div key={opt.key} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={opt.isCorrect}
                        onChange={(e) =>
                          setQOptions((prev) =>
                            prev.map((o, i) =>
                              i === idx
                                ? { ...o, isCorrect: e.target.checked }
                                : qType !== "MULTIPLE_CHOICE_MCQ" && e.target.checked
                                  ? { ...o, isCorrect: false }
                                  : o,
                            ),
                          )
                        }
                      />
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) =>
                          setQOptions((prev) =>
                            prev.map((o, i) => (i === idx ? { ...o, text: e.target.value } : o)),
                          )
                        }
                        placeholder={`Option ${opt.key}`}
                        className="min-h-8 min-w-0 flex-1 rounded border border-input bg-background px-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAddQuestion()}
                className="min-h-8 rounded bg-primary px-3.5 text-xs font-medium text-primary-foreground"
              >
                Save Question
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {questions.map((q) => {
              const latestVer = q.versions[0];
              return (
                <div
                  key={q.id}
                  data-slot="surface"
                  className="rounded-[10px] border border-border bg-card p-3.5 text-xs"
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-semibold text-foreground">{latestVer?.promptText ?? "Question"}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {q.questionType.replace(/_/g, " ")} · {q.difficulty} · {Number(latestVer?.maxMarks ?? 1)} marks
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* RESULTS & GRADING TAB */
        <div className="space-y-4">
          <label className="grid max-w-md gap-1 text-xs font-medium">
            Select Quiz
            <select
              value={selectedQuizId}
              onChange={(e) => setSelectedQuizId(e.target.value)}
              className="min-h-9 rounded border border-input bg-card px-3 text-sm"
            >
              {quizzes.map((qz) => (
                <option key={qz.id} value={qz.id}>
                  {qz.title} ({qz.subject?.name})
                </option>
              ))}
            </select>
          </label>

          {quizSummary ? (
            <>
              <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <TeacherMetricCard
                  label="Submitted Students"
                  value={`${quizSummary.summary.uniqueStudentsSubmitted}/${quizSummary.summary.totalEligibleStudents}`}
                  meta={`${quizSummary.summary.completionPct}% completion`}
                />
                <TeacherMetricCard
                  label="Total Attempts"
                  value={quizSummary.summary.totalAttempts}
                  meta={`${quizSummary.summary.pendingManualCount} pending review`}
                />
                <TeacherMetricCard
                  label="Average Score"
                  value={quizSummary.summary.averageScore ?? "—"}
                  meta={`Max ${quizSummary.quiz.maxMarks}`}
                />
                <TeacherMetricCard
                  label="Highest Score"
                  value={quizSummary.summary.highestScore ?? "—"}
                />
              </section>

              {quizSummary.attempts.length === 0 ? (
                <TeacherEmptyState title="No student attempts recorded yet" />
              ) : (
                <div className="space-y-3">
                  {quizSummary.attempts.map((att) => (
                    <article
                      key={att.id}
                      data-slot="surface"
                      className="space-y-3 rounded-[10px] border border-border bg-card p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {att.student.firstName} {att.student.lastName} (#{att.attemptNumber})
                          </p>
                          <p className="text-muted-foreground">
                            {att.submittedAtIso
                              ? formatZonedDateTimeLabel(att.submittedAtIso, "Asia/Kolkata", locale)
                              : "In progress"}
                            {att.result
                              ? ` · Score ${att.result.totalMarks}/${att.result.maxMarks} (${att.result.percentage}%)`
                              : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <TeacherStatusIndicator
                            label={att.result?.resultPublished ? "Published" : att.status}
                            tone={att.result?.resultPublished ? "success" : "warning"}
                          />
                          {!att.result?.resultPublished && att.status !== "IN_PROGRESS" ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleReleaseAttemptResult(att.id, true)}
                              className="rounded bg-primary px-3 py-1 font-medium text-primary-foreground"
                            >
                              Release Result
                            </button>
                          ) : null}
                        </div>
                      </div>
                      {att.answers.some((ans) => !ans.isAutoGraded && ans.questionType === "SHORT_ANSWER") ? (
                        <div className="space-y-2 border-t border-border pt-2">
                          {att.answers
                            .filter((ans) => !ans.isAutoGraded)
                            .map((ans) => (
                              <div key={ans.attemptQuestionId} className="flex flex-wrap items-center justify-between gap-2">
                                <span className="min-w-0 flex-1">
                                  Q{ans.displayOrder}: {ans.promptText} —{" "}
                                  <em>{ans.answerPayloadJson?.textResponse ?? "No response"}</em>
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  max={ans.maxMarks}
                                  step="0.5"
                                  placeholder={`0–${ans.maxMarks}`}
                                  value={
                                    manualMarksByQ[ans.attemptQuestionId] ??
                                    (ans.awardedMarks != null ? String(ans.awardedMarks) : "")
                                  }
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setManualMarksByQ((prev) => ({
                                      ...prev,
                                      [ans.attemptQuestionId]: v,
                                    }));
                                  }}
                                  className="min-h-7 w-20 rounded border border-input bg-background px-2 text-right tabular-nums"
                                />
                              </div>
                            ))}
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* Create Quiz Modal */}
      {createQuizOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Quiz"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-[10px] border border-border bg-card p-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-base font-semibold text-foreground">Create Online Quiz</h2>
              <button type="button" onClick={() => setCreateQuizOpen(false)}>
                <X className="size-4 text-muted-foreground" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-medium">
                Classroom & Subject *
                <select
                  value={quizClassroomId}
                  onChange={(e) => setQuizClassroomId(e.target.value)}
                  className="min-h-9 rounded border border-input bg-background px-2 text-xs"
                >
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.academicClass?.name} {c.classSection?.name ?? ""} · {c.subject?.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium">
                Quiz Type
                <select
                  value={quizType}
                  onChange={(e) => setQuizType(e.target.value as typeof quizType)}
                  className="min-h-9 rounded border border-input bg-background px-2 text-xs"
                >
                  <option value="GRADED">Graded Quiz</option>
                  <option value="PRACTICE">Practice Quiz</option>
                  <option value="CHAPTER_TEST">Chapter Test</option>
                  <option value="REVISION">Revision Test</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium sm:col-span-2">
                Title *
                <input
                  type="text"
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  className="min-h-9 rounded border border-input bg-background px-3 text-sm"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("Quiz Duration")} (min)
                <input
                  type="number"
                  min={1}
                  max={360}
                  value={quizDuration}
                  onChange={(e) => setQuizDuration(e.target.value)}
                  className="min-h-9 rounded border border-input bg-background px-2 text-xs tabular-nums"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("Attempt Limit")}
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={quizAttempts}
                  onChange={(e) => setQuizAttempts(e.target.value)}
                  className="min-h-9 rounded border border-input bg-background px-2 text-xs tabular-nums"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1 text-xs font-medium">
                  Available Date
                  <input
                    type="date"
                    value={quizAvailFromDate}
                    onChange={(e) => setQuizAvailFromDate(e.target.value)}
                    className="min-h-8 rounded border border-input bg-background px-2 text-xs"
                  />
                </label>
                <label className="grid gap-1 text-xs font-medium">
                  Time
                  <input
                    type="time"
                    value={quizAvailFromTime}
                    onChange={(e) => setQuizAvailFromTime(e.target.value)}
                    className="min-h-8 rounded border border-input bg-background px-2 text-xs"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1 text-xs font-medium">
                  Close Date
                  <input
                    type="date"
                    value={quizAvailUntilDate}
                    onChange={(e) => setQuizAvailUntilDate(e.target.value)}
                    className="min-h-8 rounded border border-input bg-background px-2 text-xs"
                  />
                </label>
                <label className="grid gap-1 text-xs font-medium">
                  Time
                  <input
                    type="time"
                    value={quizAvailUntilTime}
                    onChange={(e) => setQuizAvailUntilTime(e.target.value)}
                    className="min-h-8 rounded border border-input bg-background px-2 text-xs"
                  />
                </label>
              </div>
              <label className="grid gap-1 text-xs font-medium sm:col-span-2">
                Result Release Policy
                <select
                  value={quizReleasePolicy}
                  onChange={(e) => setQuizReleasePolicy(e.target.value as typeof quizReleasePolicy)}
                  className="min-h-9 rounded border border-input bg-background px-2 text-xs"
                >
                  <option value="AFTER_TEACHER_PUBLISH">After Teacher Releases Results</option>
                  <option value="AFTER_SUBMISSION">Immediately After Submission</option>
                  <option value="IMMEDIATE_PRACTICE">Practice Mode Immediate Feedback</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium sm:col-span-2">
                {t("Instructions")}
                <textarea
                  rows={2}
                  value={quizInstructions}
                  onChange={(e) => setQuizInstructions(e.target.value)}
                  className="rounded border border-input bg-background px-3 py-2 text-xs"
                />
              </label>
            </div>
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-xs font-semibold text-foreground">
                Select Questions from Bank ({selectedQuestionVerIds.length} selected)
              </p>
              {questions.length === 0 ? (
                <p className="text-xs text-muted-foreground">Add questions in the Question Bank tab first.</p>
              ) : (
                <div className="max-h-44 space-y-1.5 overflow-y-auto">
                  {questions.map((q) => {
                    const ver = q.versions[0];
                    if (!ver) return null;
                    const checked = selectedQuestionVerIds.includes(ver.id);
                    return (
                      <label
                        key={q.id}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded border border-border px-2.5 py-1.5 text-xs"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const on = e.currentTarget.checked;
                              setSelectedQuestionVerIds((prev) =>
                                on ? [...prev, ver.id] : prev.filter((id) => id !== ver.id),
                              );
                            }}
                          />
                          <span className="truncate">{ver.promptText}</span>
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {Number(ver.maxMarks)}m
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setCreateQuizOpen(false)}
                className="min-h-9 rounded-md border border-border px-3 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCreateQuiz()}
                className="min-h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground"
              >
                {busy ? "Creating…" : "Save Quiz Draft"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
