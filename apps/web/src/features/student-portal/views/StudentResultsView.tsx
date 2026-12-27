"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Download, Eye, FileText, MessageSquareText } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import {
  selectedStudentResult,
  studentReportFor,
  studentScore,
  type StudentResultItem,
  type StudentReportCard,
} from "@arclivo/portal-core";
import {
  StudentEmptyState,
  StudentErrorState,
  StudentPageHeader,
  StudentSection,
  StudentSkeleton,
  useStudentT,
} from "../StudentPrimitives";

interface SessionOption {
  id: string;
  name: string;
  isArchived: boolean;
}
interface ResultData {
  academicSessionId: string | null;
  isArchivedSession: boolean;
  availableSessions: SessionOption[];
  results: StudentResultItem[];
  reportCards: StudentReportCard[];
}

export function StudentResultsView() {
  const { t } = useStudentT();
  const requested = useSearchParams().get("exam");
  const [session, setSession] = useState("");
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [data, setData] = useState<ResultData>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const query = session ? "?academicSessionId=" + encodeURIComponent(session) : "";
    void portalApi
      .get<ResultData>("/api/v1/school/self-service/student/results" + query, {
        signal: controller.signal,
      })
      .then((response) => {
        if (controller.signal.aborted) return;
        if (session && response.academicSessionId !== session) throw new Error("Session mismatch");
        setSessions(response.availableSessions);
        setData(response);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [session, attempt]);

  const activeSession = session || data?.academicSessionId || "";
  const current = sessions.find((s) => s.id === activeSession);
  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("Results & Report Cards")}
        action={
          sessions.length > 0 && (
            <label className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
              {t("Academic session")}
              <select
                value={activeSession}
                className="border-input bg-card text-foreground min-h-10 max-w-full rounded-lg border px-3 text-sm font-medium"
                onChange={(e) => {
                  setData(undefined);
                  setFailed(false);
                  setSession(e.currentTarget.value);
                }}
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )
        }
      />
      {(data?.isArchivedSession || current?.isArchived) && (
        <p className="bg-accent text-accent-foreground rounded-lg px-4 py-3 text-sm">
          {t("Archived Session (Read-only)")}
        </p>
      )}
      {failed ? (
        <StudentErrorState
          message={t("Could not load results.")}
          onRetry={() => {
            setFailed(false);
            setAttempt((a) => a + 1);
          }}
        />
      ) : !data ? (
        <StudentSkeleton rows={5} />
      ) : !data.results.length ? (
        <div data-slot="surface" className="p-5">
          <StudentEmptyState
            title={t("No published results yet")}
            description={t("Results appear here when your school publishes them.")}
          />
        </div>
      ) : (
        <ResultDetails
          key={JSON.stringify([activeSession, requested])}
          data={data}
          initialExam={session ? null : requested}
        />
      )}
    </div>
  );
}

function ResultDetails({ data, initialExam }: { data: ResultData; initialExam: string | null }) {
  const { t, locale } = useStudentT();
  const [examId, setExamId] = useState(initialExam);
  const [preview, setPreview] = useState(false);
  const date = (iso?: string) =>
    iso
      ? new Intl.DateTimeFormat(locale, {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(iso))
      : "";
  const result = selectedStudentResult(data.results, examId);
  const history = data.results.map((row) => ({ row, score: studentScore(row) }));
  const changeExam = (id: string) => {
    setPreview(false);
    setExamId(id);
  };
  if (!result)
    return (
      <StudentErrorState
        message={t("This exam result is unavailable.")}
        onRetry={() => setExamId(null)}
      />
    );
  const score = studentScore(result);
  const card = studentReportFor(result, data.reportCards);
  const exam = result.examination;
  const metrics = [
    [t("Marks"), score.marks],
    [t("Grade"), score.grade],
    [t("Class position"), score.rank ? "#" + score.rank : null],
  ].filter(([, value]) => value);
  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,31%)]">
      <div className="min-w-0 space-y-4">
        {history.length > 1 && (
          <select
            className="border-input bg-card min-h-11 w-full rounded-lg border px-3 text-sm font-medium lg:hidden"
            aria-label={t("Select exam")}
            value={exam.id}
            onChange={(e) => changeExam(e.currentTarget.value)}
          >
            {history.map(({ row }) => (
              <option key={row.id} value={row.examination.id}>
                {row.examination.name} · {date(row.examination.startDate)}
              </option>
            ))}
          </select>
        )}
        <section
          aria-label={t("Published Result")}
          className="rounded-xl bg-[#064d3b] p-4 text-white sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs font-medium text-[#b6edcf]">
                {[exam.termName, date(exam.startDate)].filter(Boolean).join(" · ")}
              </p>
              <h2 className="text-xl leading-tight font-semibold tracking-tight wrap-anywhere sm:text-2xl">
                {exam.name}
              </h2>
              {score.label && (
                <p className="inline-flex items-center gap-1.5 text-sm">
                  {exam && result.status === "PASS" && (
                    <CheckCircle2 className="size-4" aria-hidden />
                  )}
                  {t(score.label)}
                </p>
              )}
            </div>
            {score.progress !== null && (
              <div className="relative grid size-[86px] shrink-0 place-items-center sm:size-24">
                <svg
                  viewBox="0 0 100 100"
                  aria-hidden
                  className="absolute inset-0 size-full -rotate-90"
                  fill="none"
                  strokeWidth="6"
                >
                  <circle cx="50" cy="50" r="45" stroke="#397563" />
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    pathLength="1"
                    strokeDasharray={score.progress + " 1"}
                    strokeLinecap="round"
                    stroke="#a5ecc6"
                  />
                </svg>
                <span className="text-lg font-semibold tracking-tight tabular-nums">
                  {score.percentText}
                </span>
              </div>
            )}
          </div>
          {metrics.length > 0 && (
            <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/20 pt-3 sm:gap-x-14">
              {metrics.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-[#b6edcf]">{label}</dt>
                  <dd className="mt-0.5 text-lg font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
        {card && (
          <div data-slot="surface" className="flex flex-wrap items-center gap-3 p-4">
            <FileText className="text-primary size-5" aria-hidden />
            <div className="min-w-28 flex-1">
              <h3 className="text-sm font-semibold">{t("Report Card")}</h3>
              <p className="text-muted-foreground text-xs">{date(card.issuedAt)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPreview(true)}
                className="hover:bg-muted inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium"
              >
                <Eye className="size-4" aria-hidden />
                {t("Preview")}
              </button>
              <a
                className="bg-primary text-primary-foreground inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium"
                download
                href={card.pdfUrl}
                aria-label={t("Download official PDF")}
              >
                <Download className="size-4" aria-hidden />
                PDF
              </a>
            </div>
            <Dialog open={preview} onOpenChange={setPreview}>
              <DialogContent className="student-theme max-w-4xl">
                <DialogHeader>
                  <DialogTitle className="pr-6">
                    {t("Report Card")} · {exam.name}
                  </DialogTitle>
                </DialogHeader>
                {preview && (
                  <iframe
                    title={t("Report Card")}
                    src={card.pdfUrl}
                    className="h-[65vh] w-full rounded-lg bg-white"
                  />
                )}
                <a
                  href={card.pdfUrl}
                  download
                  className="text-primary text-sm font-medium underline"
                >
                  {t("Download official PDF")}
                </a>
              </DialogContent>
            </Dialog>
          </div>
        )}
        <StudentSection title={t("Subject Performance")}>
          <ul className="divide-border divide-y">
            {result.subjectResults.map((row) => {
              const sub = studentScore(row);
              return (
                <li key={row.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 font-medium wrap-anywhere">{row.subject.name}</span>
                    <span className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                      <span className="text-muted-foreground">{sub.marks ?? t(sub.label)}</span>
                      {sub.marks && <strong className="text-sm">{sub.percentText}</strong>}
                      {sub.grade && (
                        <span className="bg-accent text-accent-foreground min-w-8 rounded-md px-2 py-1 text-center font-semibold">
                          {sub.grade}
                        </span>
                      )}
                    </span>
                  </div>
                  {sub.progress !== null && (
                    <div aria-hidden className="bg-muted h-1.5 overflow-hidden rounded-full">
                      <div
                        className="bg-primary h-full rounded-full"
                        style={{ width: sub.progress * 100 + "%" }}
                      />
                    </div>
                  )}
                  {row.remark && (
                    <p className="text-muted-foreground text-xs wrap-anywhere">{row.remark}</p>
                  )}
                </li>
              );
            })}
          </ul>
          {!result.subjectResults.length && (
            <p className="text-muted-foreground text-sm">{t("No subject marks published.")}</p>
          )}
        </StudentSection>
      </div>
      <div className="min-w-0 space-y-4">
        {history.length > 1 && (
          <StudentSection title={t("Exam history")}>
            <ul className="space-y-2">
              {history.map(({ row, score: entry }) => (
                <li key={row.id}>
                  <button
                    type="button"
                    aria-pressed={row.id === result.id}
                    onClick={() => {
                      changeExam(row.examination.id);
                      if (window.matchMedia("(max-width: 1023px)").matches) window.scrollTo(0, 0);
                    }}
                    className="hover:bg-muted aria-pressed:border-primary/20 aria-pressed:bg-accent aria-pressed:text-accent-foreground w-full space-y-2 rounded-lg border border-transparent p-3 text-left"
                  >
                    <span className="flex items-start justify-between gap-2 text-sm font-semibold">
                      <span className="wrap-anywhere">{row.examination.name}</span>
                      <span className="tabular-nums">{entry.percentText}</span>
                    </span>
                    <span className="block text-xs">
                      {date(row.examination.startDate)} · {entry.marks ?? t(entry.label)}
                    </span>
                    {entry.progress !== null && (
                      <span
                        aria-hidden
                        className="bg-primary/10 block h-1 overflow-hidden rounded-full"
                      >
                        <span
                          className="bg-primary block h-full rounded-full"
                          style={{ width: entry.progress * 100 + "%" }}
                        />
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </StudentSection>
        )}
        {Boolean(result.remarks?.length) && (
          <StudentSection title={t("Teacher remarks")}>
            <div className="space-y-4">
              {result.remarks?.map((rm) => (
                <div key={rm.id} className="space-y-2">
                  <p className="text-primary flex items-center gap-2 text-xs font-medium">
                    <MessageSquareText className="size-4" aria-hidden />
                    {rm.role === "CLASS_TEACHER"
                      ? t("Class teacher")
                      : t(rm.role.replaceAll("_", " "))}
                  </p>
                  <p className="text-sm leading-relaxed wrap-anywhere">{rm.text}</p>
                </div>
              ))}
            </div>
          </StudentSection>
        )}
      </div>
    </div>
  );
}
