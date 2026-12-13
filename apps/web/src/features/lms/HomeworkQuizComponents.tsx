"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Clock, HelpCircle, Lock, MessageSquare, Send, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@arclivo/ui";
import { formatCountdownMmSs, formatLmsDate, lmsStatusBadgeVariant } from "./formatters";

export function HomeworkEditor({
  onSubmitHomework,
}: {
  onSubmitHomework?: (data: { title: string; instructions: string; dueAtIso: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Daily Homework Creator</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Homework title (e.g., Exercise 2.4 Q1-Q6)" />
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={3}
          className="w-full rounded-md border border-slate-200 p-2 text-sm"
          placeholder="Instructions and optional offline / digital submission note..."
        />
        <Button
          size="sm"
          onClick={() =>
            onSubmitHomework?.({
              title: title || "Daily Homework",
              instructions: instructions || "Complete assigned problems",
              dueAtIso: new Date(Date.now() + 2 * 86_400_000).toISOString(),
            })
          }
        >
          Save / Publish Homework
        </Button>
      </CardContent>
    </Card>
  );
}

export function AssignmentWizard({
  assignments,
}: {
  assignments: Array<{
    id: string;
    title: string;
    assignmentType: string;
    submissionMode: string;
    maxMarks?: string | number | null;
    dueAt: string | Date;
    status: string;
  }>;
}) {
  return (
    <div className="space-y-3">
      {assignments.map((asg) => (
        <Card key={asg.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm">
            <div>
              <p className="font-medium text-slate-900">{asg.title}</p>
              <p className="text-xs text-slate-500">
                {asg.assignmentType} · Mode: {asg.submissionMode} · Due {formatLmsDate(asg.dueAt)} · Max{" "}
                {asg.maxMarks ?? 0} marks
              </p>
            </div>
            <Badge variant={lmsStatusBadgeVariant(asg.status)}>{asg.status}</Badge>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function AssignmentSubmissionForm({
  assignmentTitle,
  onSubmit,
}: {
  assignmentTitle: string;
  onSubmit?: (text: string) => void;
}) {
  const [responseText, setResponseText] = useState("");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Submit Response: {assignmentTitle}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <textarea
          value={responseText}
          onChange={(e) => setResponseText(e.target.value)}
          rows={4}
          className="w-full rounded-md border border-slate-200 p-2 text-sm"
          placeholder="Write your assignment answer or paste approved private file attachment reference..."
        />
        <Button size="sm" onClick={() => onSubmit?.(responseText)}>
          <Send className="mr-1 h-4 w-4" />
          Submit Authoritatively
        </Button>
      </CardContent>
    </Card>
  );
}

export function SubmissionReviewTable({
  submissions,
  onGrade,
}: {
  submissions: Array<{
    id: string;
    status: string;
    isLate: boolean;
    submittedAt?: string | Date | null;
    assignment?: { title: string; maxMarks?: string | number | null } | null;
    student?: { firstName: string; lastName: string; admissionNumber: string } | null;
    grade?: { obtainedMarks?: string | number | null; gradeStatus: string } | null;
  }>;
  onGrade?: (submissionId: string) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-2">Student</th>
            <th className="px-4 py-2">Assignment</th>
            <th className="px-4 py-2">Status</th>
            <th className="px-4 py-2">Score</th>
            <th className="px-4 py-2 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {submissions.map((sub) => (
            <tr key={sub.id} className="hover:bg-slate-50">
              <td className="px-4 py-2 font-medium text-slate-900">
                {sub.student ? `${sub.student.firstName} ${sub.student.lastName}` : "Student"}{" "}
                <span className="text-xs text-slate-400">({sub.student?.admissionNumber ?? "ADM"})</span>
              </td>
              <td className="px-4 py-2">{sub.assignment?.title ?? "Assignment"}</td>
              <td className="px-4 py-2">
                <Badge variant={lmsStatusBadgeVariant(sub.status)}>{sub.status}</Badge>
              </td>
              <td className="px-4 py-2">
                {sub.grade?.obtainedMarks ?? "—"} / {sub.assignment?.maxMarks ?? "—"}
              </td>
              <td className="px-4 py-2 text-right">
                {onGrade && (
                  <Button size="sm" variant="outline" onClick={() => onGrade(sub.id)}>
                    Review &amp; Grade
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GradingRubricEditor({
  rubrics,
}: {
  rubrics: Array<{
    id: string;
    code: string;
    title: string;
    totalMaxMarks: string | number;
    criteria: Array<{ id: string; title: string; maxMarks: string | number }>;
  }>;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {rubrics.map((r) => (
        <Card key={r.id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Badge variant="outline">{r.code}</Badge>
              <Badge variant="default">{r.totalMaxMarks} Marks</Badge>
            </div>
            <CardTitle className="mt-2 text-base">{r.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {r.criteria.map((c) => (
              <div key={c.id} className="flex justify-between text-slate-600">
                <span>{c.title}</span>
                <span className="font-medium">{c.maxMarks}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function QuestionBankTable({
  questions,
}: {
  questions: Array<{
    id: string;
    questionType: string;
    difficulty: string;
    visibility: string;
    versions: Array<{ promptText: string; maxMarks: string | number }>;
  }>;
}) {
  return (
    <div className="space-y-2">
      {questions.map((q) => (
        <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
          <div className="max-w-xl">
            <p className="font-medium text-slate-900">{q.versions[0]?.promptText ?? "Question"}</p>
            <p className="text-xs text-slate-500">
              {q.questionType} · {q.difficulty} · {q.visibility}
            </p>
          </div>
          <Badge variant="outline">{q.versions[0]?.maxMarks ?? 1} Marks</Badge>
        </div>
      ))}
    </div>
  );
}

export function QuizBuilder({
  quizzes,
}: {
  quizzes: Array<{
    id: string;
    code: string;
    title: string;
    quizType: string;
    durationMinutes: number;
    maxMarks: string | number;
    status: string;
  }>;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {quizzes.map((qz) => (
        <Card key={qz.id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Badge variant="outline">{qz.code}</Badge>
              <Badge variant={lmsStatusBadgeVariant(qz.status)}>{qz.status}</Badge>
            </div>
            <CardTitle className="mt-2 flex items-center gap-2 text-base">
              <HelpCircle className="h-4 w-4 text-sky-600" />
              {qz.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-600">
            Type: {qz.quizType} · Duration: {qz.durationMinutes} min · Max Marks: {qz.maxMarks}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function QuizAttemptWorkspace({
  quizTitle,
  deadlineAtIso,
  questions,
  onAutosave,
  onSubmit,
}: {
  quizTitle: string;
  deadlineAtIso: string;
  questions: Array<{
    attemptQuestionId: string;
    questionType: string;
    promptText: string;
    marksHundredths: number;
    options: Array<{ id: string; optionText: string }>;
  }>;
  onAutosave?: (attemptQuestionId: string, selectedOptionIds: string[]) => void;
  onSubmit?: () => void;
}) {
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    Math.max(0, Math.floor((new Date(deadlineAtIso).getTime() - Date.now()) / 1000)),
  );
  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>({});

  useEffect(() => {
    const timer = setInterval(() => {
      setRemainingSeconds(Math.max(0, Math.floor((new Date(deadlineAtIso).getTime() - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [deadlineAtIso]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{quizTitle}</CardTitle>
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Server-authoritative deadline · Reloading cannot reset timer
            </p>
          </div>
          <Badge variant={remainingSeconds < 120 ? "destructive" : "default"} className="flex items-center gap-1 text-sm">
            <Clock className="h-3.5 w-3.5" />
            {formatCountdownMmSs(remainingSeconds)}
          </Badge>
        </CardHeader>
      </Card>

      {questions.map((q, idx) => (
        <Card key={q.attemptQuestionId}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Q{idx + 1}. {q.promptText} ({(q.marksHundredths / 100).toFixed(1)} marks)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {q.options.map((opt) => {
              const checked = (selectedMap[q.attemptQuestionId] ?? []).includes(opt.id);
              return (
                <label key={opt.id} className="flex cursor-pointer items-center gap-2 rounded border p-2 text-sm hover:bg-slate-50">
                  <input
                    type={q.questionType === "MULTIPLE_CHOICE_MCQ" ? "checkbox" : "radio"}
                    name={q.attemptQuestionId}
                    checked={checked}
                    onChange={() => {
                      const next =
                        q.questionType === "MULTIPLE_CHOICE_MCQ"
                          ? checked
                            ? (selectedMap[q.attemptQuestionId] ?? []).filter((id) => id !== opt.id)
                            : [...(selectedMap[q.attemptQuestionId] ?? []), opt.id]
                          : [opt.id];
                      setSelectedMap((prev) => ({ ...prev, [q.attemptQuestionId]: next }));
                      onAutosave?.(q.attemptQuestionId, next);
                    }}
                  />
                  <span>{opt.optionText}</span>
                </label>
              );
            })}
          </CardContent>
        </Card>
      ))}

      <Button onClick={onSubmit} disabled={remainingSeconds === 0}>
        Submit Quiz Attempt
      </Button>
    </div>
  );
}

export function LearningDiscussion({
  threads,
}: {
  threads: Array<{
    id: string;
    title: string;
    isLocked: boolean;
    isAnnouncement: boolean;
    messages: Array<{ id: string; authorRoleHint: string; messageBody: string; isHidden: boolean }>;
  }>;
}) {
  return (
    <div className="space-y-3">
      {threads.map((t) => (
        <Card key={t.id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquare className="h-4 w-4 text-sky-600" />
                {t.title}
              </CardTitle>
              <div className="flex gap-1">
                {t.isAnnouncement && <Badge variant="default">Announcement</Badge>}
                {t.isLocked && (
                  <Badge variant="outline" className="flex items-center gap-1">
                    <Lock className="h-3 w-3" /> Locked
                  </Badge>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {t.messages.map((m) => (
              <div key={m.id} className="rounded bg-slate-50 p-2">
                <span className="text-xs font-semibold text-slate-600">{m.authorRoleHint}: </span>
                <span className={m.isHidden ? "italic text-slate-400" : "text-slate-800"}>
                  {m.isHidden ? "[Moderated / Hidden]" : m.messageBody}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function LearningCalendar({
  entries,
}: {
  entries: Array<{ id: string; title: string; entryKind: string; startsAt: string | Date }>;
}) {
  return (
    <div className="space-y-2">
      {entries.map((entry) => (
        <div key={entry.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-sky-600" />
            <span className="font-medium text-slate-900">{entry.title}</span>
          </div>
          <Badge variant="outline">
            {entry.entryKind} · {formatLmsDate(entry.startsAt)}
          </Badge>
        </div>
      ))}
    </div>
  );
}

export function LMSReportFilters({
  exportHref = "/api/v1/school/lms/reports/export",
}: {
  exportHref?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-slate-50 p-3">
      <p className="text-sm text-slate-700">Export formula-safe LMS assignment and mastery tabulation reports.</p>
      <a href={exportHref}>
        <Button size="sm" variant="outline">
          Download Tabulation CSV
        </Button>
      </a>
    </div>
  );
}
