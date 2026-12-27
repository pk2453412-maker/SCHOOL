import { studentScore } from "./student-results";
import type { StudentWorkState } from "./student-work";

export function parentWorkBadge(state: StudentWorkState, urgency: string | null) {
  const labels = {
    REVIEWED: "Reviewed",
    SUBMITTED: "Submitted",
    EXCUSED: "Excused",
    DRAFT: "Draft",
    RETURNED: "Returned",
    OVERDUE: "Overdue",
    DUE_TODAY: "Due today",
    UPCOMING: "Upcoming",
  };
  const late = urgency === "overdue";
  return {
    label: labels[state] + (late && state !== "OVERDUE" ? " · Overdue" : ""),
    tone:
      late || state === "RETURNED"
        ? ("error" as const)
        : state === "REVIEWED"
          ? ("success" as const)
          : state === "SUBMITTED" || state === "EXCUSED"
            ? ("accent" as const)
            : ("warning" as const),
  };
}

export function schoolDateTime(value: string, timezone: string, locale = "en") {
  const date = new Date(value);
  if (!Number.isFinite(+date)) return "—";
  try {
    return date.toLocaleString(locale.startsWith("hi") ? "hi-IN" : "en-IN", {
      timeZone: timezone,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return date.toISOString();
  }
}

export function parentExam<T extends { id: string; startDate: string; endDate: string }>(
  exams: readonly T[],
  selectedId: string | null,
  today: string,
) {
  const ordered = [...exams].sort((a, b) => a.startDate.localeCompare(b.startDate));
  return (
    ordered.find((exam) => exam.id === selectedId) ??
    ordered.find((exam) => exam.endDate >= today) ??
    ordered.at(-1) ??
    null
  );
}

export function parentResultScore(result: {
  status?: string;
  obtainedMarksTotal: number | string;
  maxMarksTotal: number | string;
  percentage: number | string;
  overallGrade: string | null;
}) {
  return studentScore({ ...result, examination: { name: "" } });
}

export function parentScoreText(score: ReturnType<typeof studentScore>) {
  return score.marks
    ? [score.marks, score.percentText, score.grade].filter(Boolean).join(" · ")
    : score.label;
}

export function addDaysIso(iso: string, delta: number): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function parentMonthCells<T extends { startDate: string; endDate: string }>(
  month: string,
  items: readonly T[],
) {
  const first = new Date(month + "-01T00:00:00Z");
  const padding = first.getUTCDay();
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return Array.from({ length: padding + days }, (_, index) => {
    const day = index - padding + 1;
    if (day < 1) return { day: null, iso: null, items: [] as T[] };
    const iso = month + "-" + String(day).padStart(2, "0");
    return {
      day,
      iso,
      items: items.filter((item) => item.startDate <= iso && item.endDate >= iso),
    };
  });
}
