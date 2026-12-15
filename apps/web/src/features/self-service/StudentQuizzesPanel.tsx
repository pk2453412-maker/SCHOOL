"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { portalApi } from "@arclivo/api-client";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

type QuizAttemptSummary = {
  id: string;
  attemptNumber: number;
  status: string;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
  resultPublished: boolean;
};

type Quiz = {
  id: string;
  title: string;
  instructions: string | null;
  quizType: string;
  maxMarks: number;
  durationMinutes: number;
  attemptLimit: number;
  availableFrom: string | null;
  availableUntil: string | null;
  subject: { name: string; code: string };
  academicClass: { name: string };
  attempts: QuizAttemptSummary[];
};

type QuizQuestion = {
  attemptQuestionId: string;
  questionType: string;
  promptText: string;
  imageAltText: string | null;
  marksHundredths: number;
  displayOrder: number;
  options: Array<{ id: string; optionText: string }>;
};

type QuizAnswer = {
  selectedOptionIds: string[];
  textResponse: string;
  numericResponse: number | null;
};

type AttemptSession = {
  attemptId: string;
  quizTitle: string;
  startedAtIso: string;
  deadlineAtIso: string;
  serverNowIso: string;
  questions: QuizQuestion[];
  savedAnswers: Array<{
    attemptQuestionId: string;
    answerPayloadJson: unknown;
    savedAtIso: string | null;
  }>;
};

type ReleasedQuizResult = {
  attemptId: string;
  status: string;
  result: {
    totalMarks: number | string;
    maxMarks: number | string;
    percentage: number | string;
    passed: boolean;
    resultPublished: boolean;
  } | null;
  answersRevealed: boolean;
  breakdown: Array<{
    attemptQuestionId: string;
    promptText: string;
    awardedMarks: number | string | null;
    teacherComment: string | null;
    explanationText: string | null;
    correctOptionIds: string[] | null;
  }>;
};

const EMPTY_ANSWER: QuizAnswer = {
  selectedOptionIds: [],
  textResponse: "",
  numericResponse: null,
};

function readSavedAnswer(value: unknown): QuizAnswer {
  if (!value || typeof value !== "object") return EMPTY_ANSWER;
  const payload = value as Record<string, unknown>;
  return {
    selectedOptionIds: Array.isArray(payload.selectedOptionIds)
      ? payload.selectedOptionIds.filter((item): item is string => typeof item === "string")
      : [],
    textResponse: typeof payload.textResponse === "string" ? payload.textResponse : "",
    numericResponse:
      typeof payload.numericResponse === "number" && Number.isFinite(payload.numericResponse)
        ? payload.numericResponse
        : null,
  };
}

function formatRemaining(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return [hours, minutes, remainingSeconds].map((part) => String(part).padStart(2, "0")).join(":");
}

export function StudentQuizzesPanel() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [activeAttempt, setActiveAttempt] = useState<AttemptSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, QuizAnswer>>({});
  const [releasedResult, setReleasedResult] = useState<ReleasedQuizResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [clockTick, setClockTick] = useState<number | null>(null);
  const attemptRef = useRef<AttemptSession | null>(null);
  const answerQueueRef = useRef(new Map<string, QuizAnswer>());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savePromiseRef = useRef<Promise<void> | null>(null);
  const [clockAnchor, setClockAnchor] = useState<{ serverMs: number; clientMs: number } | null>(
    null,
  );
  const finishingRef = useRef(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    const payload = await portalApi.get<{ quizzes: Quiz[] }>(
      "/api/v1/school/self-service/student/quizzes",
      { signal },
    );
    setQuizzes(Array.isArray(payload.quizzes) ? payload.quizzes : []);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Quizzes could not be loaded.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick(Date.now()), 1000);
    const firstTick = window.setTimeout(() => setClockTick(Date.now()), 0);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(firstTick);
    };
  }, []);

  const remainingMs = (() => {
    if (!activeAttempt || !clockAnchor || clockTick === null) return 0;
    const estimatedServerNow =
      clockAnchor.serverMs + (clockTick - clockAnchor.clientMs);
    return Date.parse(activeAttempt.deadlineAtIso) - estimatedServerNow;
  })();

  const flushAnswers = useCallback(async () => {
    const session = attemptRef.current;
    if (!session) return;
    if (savePromiseRef.current) await savePromiseRef.current;

    const queued = Array.from(answerQueueRef.current.entries());
    if (queued.length === 0) return;
    for (const [questionId] of queued) answerQueueRef.current.delete(questionId);

    const saving = (async () => {
      for (const [attemptQuestionId, answer] of queued) {
        await portalApi.post(
          `/api/v1/school/lms/quiz-attempts/${encodeURIComponent(session.attemptId)}/autosave`,
          { attemptQuestionId, ...answer },
        );
      }
    })();
    savePromiseRef.current = saving;
    setSaveState("saving");
    try {
      await saving;
      setSaveState("saved");
    } catch (cause) {
      for (const [questionId, answer] of queued) {
        if (!answerQueueRef.current.has(questionId)) answerQueueRef.current.set(questionId, answer);
      }
      setSaveState("idle");
      setError(cause instanceof Error ? cause.message : "Your answer could not be saved.");
      throw cause;
    } finally {
      if (savePromiseRef.current === saving) savePromiseRef.current = null;
    }
  }, []);

  function setAnswer(questionId: string, answer: QuizAnswer) {
    setAnswers((current) => ({ ...current, [questionId]: answer }));
    answerQueueRef.current.set(questionId, answer);
    setSaveState("idle");
    setError(null);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void flushAnswers().catch(() => undefined);
    }, 700);
  }

  async function startOrResume(quiz: Quiz, clientStartedAt: number) {
    setBusy(true);
    setError(null);
    setNotice(null);
    setReleasedResult(null);
    try {
      const payload = await portalApi.post<{ attemptSession: AttemptSession }>(
        `/api/v1/school/lms/quizzes/${encodeURIComponent(quiz.id)}/start`,
        {},
      );
      const session = payload.attemptSession;
      const restored = Object.fromEntries(
        session.savedAnswers.map((saved) => [
          saved.attemptQuestionId,
          readSavedAnswer(saved.answerPayloadJson),
        ]),
      );
      attemptRef.current = session;
      setActiveAttempt(session);
      setAnswers(restored);
      answerQueueRef.current.clear();
      setClockAnchor({ serverMs: Date.parse(session.serverNowIso), clientMs: clientStartedAt });
      finishingRef.current = false;
      setSaveState("saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Quiz could not be started.");
    } finally {
      setBusy(false);
    }
  }

  const finishAttempt = useCallback(
    async (timedOut = false) => {
      const session = attemptRef.current;
      if (!session || finishingRef.current) return;
      finishingRef.current = true;
      setBusy(true);
      setError(null);
      if (timerRef.current) clearTimeout(timerRef.current);
      try {
        await flushAnswers();
        await portalApi.post(
          `/api/v1/school/lms/quiz-attempts/${encodeURIComponent(session.attemptId)}/submit`,
          {},
        );
        answerQueueRef.current.clear();
        attemptRef.current = null;
        setActiveAttempt(null);
        setAnswers({});
        setNotice(
          timedOut
            ? "The server closed your quiz attempt when its deadline passed."
            : "Your quiz was submitted and confirmed by the school server.",
        );
        setSaveState("idle");
        await load();
      } catch (cause) {
        finishingRef.current = false;
        setError(cause instanceof Error ? cause.message : "Your quiz could not be submitted.");
      } finally {
        setBusy(false);
      }
    },
    [flushAnswers, load],
  );

  useEffect(() => {
    if (activeAttempt && remainingMs <= 0 && !busy && !finishingRef.current) {
      void finishAttempt(true);
    }
  }, [activeAttempt, busy, finishAttempt, remainingMs]);

  async function showResult(attemptId: string) {
    setBusy(true);
    setError(null);
    setReleasedResult(null);
    try {
      const payload = await portalApi.get<{ quizResult: ReleasedQuizResult }>(
        `/api/v1/school/self-service/student/quizzes/attempts/${encodeURIComponent(attemptId)}/result`,
      );
      setReleasedResult(payload.quizResult);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Quiz result could not be loaded.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Online quizzes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p role="status" className="text-muted-foreground text-sm">
              Loading your quizzes...
            </p>
          ) : null}
          {error ? (
            <div className="space-y-2" role="alert">
              <p className="text-destructive text-sm">{error}</p>
              {!activeAttempt ? (
                <Button type="button" size="sm" variant="outline" onClick={() => void load()}>
                  Retry
                </Button>
              ) : null}
            </div>
          ) : null}
          {notice ? (
            <p role="status" className="text-primary text-sm">
              {notice}
            </p>
          ) : null}
          {!loading && !error && quizzes.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No published quizzes are available for your active classes.
            </p>
          ) : null}
          <ul className="divide-border divide-y">
            {quizzes.map((quiz) => {
              const openAttempt = quiz.attempts.find((attempt) => attempt.status === "IN_PROGRESS");
              const usedAttempts = quiz.attempts.length;
              const now = clockTick ?? 0;
              const clockReady = clockTick !== null;
              const notStarted = quiz.availableFrom ? Date.parse(quiz.availableFrom) > now : false;
              const closed = quiz.availableUntil ? Date.parse(quiz.availableUntil) < now : false;
              const canStart =
                clockReady && !openAttempt && usedAttempts < quiz.attemptLimit && !notStarted && !closed;
              return (
                <li key={quiz.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-medium">{quiz.title}</p>
                      <p className="text-muted-foreground text-xs">
                        {quiz.subject.name} · {quiz.academicClass.name} · {quiz.durationMinutes} min
                        · {quiz.maxMarks} marks
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {notStarted
                          ? `Opens ${new Date(quiz.availableFrom!).toLocaleString()}`
                          : closed
                            ? "Availability window closed"
                            : `${usedAttempts} / ${quiz.attemptLimit} attempts used`}
                      </p>
                    </div>
                    <Badge variant={notStarted || closed ? "outline" : "secondary"}>
                      {notStarted
                        ? "Scheduled"
                        : closed
                          ? "Closed"
                          : quiz.quizType.replaceAll("_", " ")}
                    </Badge>
                  </div>
                  {quiz.instructions ? (
                    <details className="text-xs">
                      <summary className="min-h-8 cursor-pointer py-2 font-medium">
                        Instructions
                      </summary>
                      <p className="whitespace-pre-wrap">{quiz.instructions}</p>
                    </details>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    {openAttempt || canStart ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy || Boolean(activeAttempt)}
                        onClick={() => void startOrResume(quiz, Date.now())}
                      >
                        {openAttempt ? "Resume attempt" : "Start quiz"}
                      </Button>
                    ) : usedAttempts >= quiz.attemptLimit ? (
                      <span className="text-muted-foreground self-center text-xs">
                        Attempt limit reached
                      </span>
                    ) : null}
                    {quiz.attempts
                      .filter((attempt) => attempt.status !== "IN_PROGRESS")
                      .map((attempt) => (
                        <Button
                          key={attempt.id}
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || Boolean(activeAttempt)}
                          onClick={() => void showResult(attempt.id)}
                        >
                          {attempt.resultPublished
                            ? "View released result"
                            : "Check result release"}{" "}
                          · Attempt {attempt.attemptNumber}
                        </Button>
                      ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {releasedResult ? (
        <Card>
          <CardHeader>
            <CardTitle>Quiz result</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {releasedResult.result ? (
              <p className="text-sm font-medium" role="status">
                {String(releasedResult.result.totalMarks)} /{" "}
                {String(releasedResult.result.maxMarks)} marks ·{" "}
                {String(releasedResult.result.percentage)}%
                {releasedResult.result.passed ? " · Passed" : " · Not passed"}
              </p>
            ) : (
              <p className="text-muted-foreground text-sm" role="status">
                Your result has not been released by the school yet.
              </p>
            )}
            {releasedResult.answersRevealed
              ? releasedResult.breakdown.map((question, index) => (
                  <div
                    key={question.attemptQuestionId}
                    className="border-border space-y-1 border-t pt-3"
                  >
                    <p className="text-sm font-medium">
                      {index + 1}. {question.promptText}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {question.awardedMarks == null
                        ? "Awaiting review"
                        : `Marks: ${String(question.awardedMarks)}`}
                    </p>
                    {question.teacherComment ? (
                      <p className="text-sm">{question.teacherComment}</p>
                    ) : null}
                    {question.explanationText ? (
                      <p className="text-muted-foreground text-sm">{question.explanationText}</p>
                    ) : null}
                  </div>
                ))
              : null}
          </CardContent>
        </Card>
      ) : null}

      {activeAttempt ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>{activeAttempt.quizTitle}</CardTitle>
              <p className="text-sm font-semibold" aria-live="polite" aria-label="Time remaining">
                {formatRemaining(remainingMs)}
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-muted-foreground text-xs" role="status">
              {saveState === "saving"
                ? "Saving answers..."
                : saveState === "saved"
                  ? "Answers saved"
                  : "Unsaved answer changes"}
              . The school server enforces the attempt deadline.
            </p>
            {activeAttempt.questions.map((question) => {
              const answer = answers[question.attemptQuestionId] ?? EMPTY_ANSWER;
              const multiChoice = question.questionType === "MULTIPLE_CHOICE_MCQ";
              const choiceQuestion =
                multiChoice ||
                question.questionType === "SINGLE_CHOICE_MCQ" ||
                question.questionType === "TRUE_FALSE";
              return (
                <fieldset
                  key={question.attemptQuestionId}
                  className="border-border space-y-2 border-t pt-4"
                  disabled={busy}
                >
                  <legend className="text-sm font-medium">
                    {question.displayOrder}. {question.promptText} (
                    {(question.marksHundredths / 100).toFixed(2)} marks)
                  </legend>
                  {question.imageAltText ? (
                    <p className="text-muted-foreground text-xs">{question.imageAltText}</p>
                  ) : null}
                  {choiceQuestion ? (
                    <div className="space-y-2">
                      {question.options.map((option) => {
                        const checked = answer.selectedOptionIds.includes(option.id);
                        return (
                          <label key={option.id} className="flex min-h-8 items-start gap-2 text-sm">
                            <input
                              type={multiChoice ? "checkbox" : "radio"}
                              name={question.attemptQuestionId}
                              checked={checked}
                              onChange={() =>
                                setAnswer(
                                  question.attemptQuestionId,
                                  multiChoice
                                    ? {
                                        ...answer,
                                        selectedOptionIds: checked
                                          ? answer.selectedOptionIds.filter(
                                              (id) => id !== option.id,
                                            )
                                          : [...answer.selectedOptionIds, option.id],
                                      }
                                    : { ...answer, selectedOptionIds: [option.id] },
                                )
                              }
                              className="mt-0.5 size-4 accent-indigo-600"
                            />
                            <span>{option.optionText}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : question.questionType === "NUMERIC" ? (
                    <label className="grid max-w-xs gap-1 text-xs">
                      Your answer
                      <input
                        type="number"
                        step="any"
                        value={answer.numericResponse ?? ""}
                        onChange={(event) =>
                          setAnswer(question.attemptQuestionId, {
                            ...answer,
                            numericResponse:
                              event.target.value === "" ? null : Number(event.target.value),
                          })
                        }
                        className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                      />
                    </label>
                  ) : (
                    <label className="grid gap-1 text-xs">
                      Your answer
                      <textarea
                        value={answer.textResponse}
                        onChange={(event) =>
                          setAnswer(question.attemptQuestionId, {
                            ...answer,
                            textResponse: event.target.value,
                          })
                        }
                        maxLength={10000}
                        rows={question.questionType === "SHORT_ANSWER" ? 3 : 5}
                        className="border-input bg-background min-h-20 rounded-md border px-3 py-2 text-sm"
                      />
                    </label>
                  )}
                </fieldset>
              );
            })}
            <div className="flex flex-wrap items-center gap-3 border-t pt-4">
              <Button type="button" disabled={busy} onClick={() => void finishAttempt()}>
                {busy ? "Submitting..." : "Submit quiz"}
              </Button>
              <p className="text-muted-foreground text-xs">
                Submission is final. Your answers are saved automatically.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
