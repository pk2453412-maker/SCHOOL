"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Eye, FileText } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentMetric,
  StudentPageHeader,
  StudentSection,
  StudentSkeleton,
  useStudentT,
} from "../StudentPrimitives";

interface SessionOption {
  id: string;
  name: string;
  isCurrent: boolean;
  isArchived: boolean;
}

interface ResultRow {
  id: string;
  obtainedMarksTotal: number;
  maxMarksTotal: number;
  percentage: number;
  overallGrade: string | null;
  gpa: number | null;
  status: string;
  examination: {
    id: string;
    name: string;
    termName: string | null;
    startDate: string;
  };
  remarks: Array<{ id: string; role: string; text: string }>;
  subjectResults: Array<{
    id: string;
    subject: { name: string; colorHex?: string | null };
    obtainedMarks: number;
    maxMarks: number;
    percentage: number;
    grade: string | null;
    status: string;
    remark?: string | null;
  }>;
}

interface ReportCardRow {
  id: string;
  issuedAt: string;
  examination: { name: string };
  pdfUrl: string;
}

export function StudentResultsView() {
  const { t, locale } = useStudentT();
  const [results, setResults] = useState<ResultRow[]>([]);
  const [reportCards, setReportCards] = useState<ReportCardRow[]>([]);
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [isArchived, setIsArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewPdf, setPreviewPdf] = useState<{ title: string; url: string } | null>(null);

  const load = useCallback(async (sid: string, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const url = sid
        ? `/api/v1/school/self-service/student/results?academicSessionId=${encodeURIComponent(sid)}`
        : "/api/v1/school/self-service/student/results";
      const payload = await portalApi.get<{
        results: ResultRow[];
        reportCards?: ReportCardRow[];
        availableSessions?: SessionOption[];
        isArchivedSession?: boolean;
      }>(url, { signal });
      setResults(Array.isArray(payload.results) ? payload.results : []);
      setReportCards(Array.isArray(payload.reportCards) ? payload.reportCards : []);
      if (Array.isArray(payload.availableSessions)) setSessions(payload.availableSessions);
      setIsArchived(Boolean(payload.isArchivedSession));
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load results.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(sessionId, controller.signal);
    });
    return () => controller.abort();
  }, [sessionId, load]);

  const latest = results[0] ?? null;

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("Results & Report Cards")}
        subtitle="Official published marks, grades, historical comparisons, remarks, and report cards."
        action={
          sessions.length > 1 ? (
            <select
              aria-label="Select academic session"
              value={sessionId}
              onChange={(e) => setSessionId(e.currentTarget.value)}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <option value="">Current session</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.isArchived ? " (Read-only)" : ""}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />

      {isArchived ? (
        <div className="rounded-md border border-border bg-[var(--warning)]/10 px-3.5 py-2 text-xs font-medium text-foreground">
          Viewing historical academic session results (read-only archive).
        </div>
      ) : null}

      <section aria-label="Result highlights" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StudentMetric
          label="Latest percentage"
          value={latest ? `${latest.percentage.toFixed(1)}%` : "—"}
          meta={latest ? latest.examination.name : "No published results"}
          tone={latest ? (latest.percentage >= 60 ? "success" : "warning") : "default"}
          loading={loading}
          error={Boolean(error)}
          onRetry={() => void load(sessionId)}
        />
        <StudentMetric
          label="Overall grade"
          value={latest?.overallGrade ?? "—"}
          meta={
            latest ? `${latest.obtainedMarksTotal} / ${latest.maxMarksTotal} marks` : "Pending release"
          }
          loading={loading}
          error={Boolean(error)}
        />
        <StudentMetric
          label="Report cards"
          value={reportCards.length}
          meta="Official PDF downloads"
          loading={loading}
          error={Boolean(error)}
        />
      </section>

      {!loading && !error && results.length >= 2 ? (
        <StudentSection title="Examination performance history" meta="Percentage across published examinations">
          <ul className="space-y-3" aria-label="Examination performance history">
            {[...results].reverse().map((r) => (
              <li key={r.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-foreground">
                    {r.examination.name}
                    <span className="ml-1.5 text-muted-foreground">
                      ({formatShortDate(r.examination.startDate, locale)})
                    </span>
                  </span>
                  <span className="tabular-nums shrink-0 font-semibold text-foreground">
                    {r.percentage.toFixed(1)}% ({r.obtainedMarksTotal}/{r.maxMarksTotal})
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(r.percentage)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-[var(--primary)]"
                    style={{ width: `${Math.min(100, Math.max(0, r.percentage))}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </StudentSection>
      ) : null}

      {reportCards.length > 0 ? (
        <StudentSection title={t("Report Cards")}>
          <ul className="divide-y divide-border">
            {reportCards.map((rc) => (
              <li key={rc.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-[var(--student-surface-subtle)] text-muted-foreground">
                    <FileText className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      Report card · {rc.examination.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      Issued {formatShortDate(rc.issuedAt, locale)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusIndicator label="Published" tone="success" />
                  <button
                    type="button"
                    onClick={() => setPreviewPdf({ title: `Report card · ${rc.examination.name}`, url: rc.pdfUrl })}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Eye className="size-3.5" aria-hidden="true" />
                    Preview
                  </button>
                  <a
                    href={rc.pdfUrl}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Download className="size-3.5" aria-hidden="true" />
                    PDF
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </StudentSection>
      ) : null}

      {loading ? (
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentSkeleton rows={5} />
        </div>
      ) : error ? (
        <StudentErrorState message={error} onRetry={() => void load(sessionId)} />
      ) : results.length === 0 ? (
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentEmptyState
            title={t("No published results yet")}
            description="Only officially published examination results are visible here."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {results.map((result) => (
            <StudentSection
              key={result.id}
              title={result.examination.name}
              meta={[
                formatShortDate(result.examination.startDate, locale),
                result.examination.termName,
                `${result.obtainedMarksTotal} / ${result.maxMarksTotal} (${result.percentage.toFixed(1)}%)`,
              ]
                .filter(Boolean)
                .join(" · ")}
              action={
                result.overallGrade ? (
                  <StatusIndicator label={`Grade ${result.overallGrade}`} tone="success" />
                ) : null
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground">
                      <th className="pb-2 font-medium">Subject</th>
                      <th className="pb-2 text-right font-medium">Marks</th>
                      <th className="pb-2 text-right font-medium">Percentage</th>
                      <th className="pb-2 text-right font-medium">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {result.subjectResults.map((sr) => (
                      <tr key={sr.id}>
                        <td className="py-2.5">
                          <p className="font-medium text-foreground">{sr.subject.name}</p>
                          <div className="mt-1 h-1.5 w-32 max-w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, sr.percentage))}%`,
                                backgroundColor: sr.subject.colorHex || "var(--primary)",
                              }}
                            />
                          </div>
                        </td>
                        <td className="tabular-nums py-2.5 text-right text-foreground">
                          {sr.obtainedMarks} / {sr.maxMarks}
                        </td>
                        <td className="tabular-nums py-2.5 text-right text-muted-foreground">
                          {sr.percentage.toFixed(1)}%
                        </td>
                        <td className="py-2.5 text-right font-medium text-foreground">
                          {sr.grade ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {result.remarks.length > 0 ? (
                <div className="mt-4 space-y-1.5 border-t border-border pt-3 text-xs">
                  <p className="font-semibold text-foreground">Published remarks</p>
                  {result.remarks.map((rm) => (
                    <p key={rm.id} className="text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {rm.role.replaceAll("_", " ")}:
                      </span>{" "}
                      {rm.text}
                    </p>
                  ))}
                </div>
              ) : null}
            </StudentSection>
          ))}
        </div>
      )}

      {/* Official Report Card PDF Preview (never dark-inverted) */}
      <Dialog open={Boolean(previewPdf)} onOpenChange={(open) => { if (!open) setPreviewPdf(null); }}>
        <DialogContent className="student-theme max-w-4xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-6">{previewPdf?.title}</DialogTitle>
          </DialogHeader>
          {previewPdf ? (
            <div className="space-y-3">
              <iframe
                title={previewPdf.title}
                src={previewPdf.url}
                className="h-[72vh] w-full rounded-md border border-border bg-white"
              />
              <div className="flex justify-end">
                <a
                  href={previewPdf.url}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Download official PDF
                </a>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
