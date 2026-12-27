/** Applied only after the caller verifies an active student link. */
export function studentAcademicAccess(permissions: ReadonlySet<string>) {
  const canViewHomework = permissions.has("homework.view") || permissions.has("school.lms.view");
  const canViewResults =
    permissions.has("results.view") || permissions.has("school.results.view.own");
  return {
    canViewHomework,
    canSubmitHomework: canViewHomework && permissions.has("school.lms.assignments.submit"),
    canViewResults,
    canViewReportCards: permissions.has("report_cards.view"),
    canViewExams:
      canViewResults ||
      permissions.has("school.exams.view") ||
      permissions.has("examinations.view"),
  };
}

type StudentWork = {
  dueAt?: Date | string | null;
  schoolTimezone?: string;
  submissions?: readonly { status?: string; grade?: unknown }[];
};

export type StudentWorkState =
  | "DRAFT"
  | "RETURNED"
  | "SUBMITTED"
  | "REVIEWED"
  | "EXCUSED"
  | "OVERDUE"
  | "DUE_TODAY"
  | "UPCOMING";

// Calendar labels use the school's day. The LMS enforces exact deadlines and grace periods.
export function studentSchoolDate(value: string | Date, timezone = "UTC"): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function classifyAssignmentStatus<T extends StudentWork>(
  item: T,
  todayIso: string,
  timezone = item.schoolTimezone,
): StudentWorkState {
  const latest = item.submissions?.[0];
  const status = latest?.status?.toUpperCase();
  if (status === "EXCUSED" || status === "DRAFT") return status;
  if (
    status === "RETURNED" ||
    status === "RETURNED_FOR_CORRECTION" ||
    status === "RESUBMISSION_REQUIRED"
  )
    return "RETURNED";
  if (status === "GRADED" || status === "EVALUATED" || status === "REVIEWED" || latest?.grade)
    return "REVIEWED";
  if (
    status === "SUBMITTED" ||
    status === "SUBMITTED_LATE" ||
    status === "LATE_SUBMITTED" ||
    status === "UNDER_REVIEW" ||
    status === "RESUBMITTED"
  )
    return "SUBMITTED";
  const due = item.dueAt && studentSchoolDate(item.dueAt, timezone);
  if (due && due < todayIso) return "OVERDUE";
  if (due && due === todayIso) return "DUE_TODAY";
  return "UPCOMING";
}

const priority = { OVERDUE: 0, RETURNED: 1, DUE_TODAY: 2, DRAFT: 3, UPCOMING: 4 };
export function isPendingWork(state: StudentWorkState): state is keyof typeof priority {
  return Object.hasOwn(priority, state);
}

export function pendingStudentWork<T extends StudentWork>(
  items: readonly T[],
  todayIso: string,
  timezone?: string,
) {
  return items
    .flatMap((item) => {
      const state = classifyAssignmentStatus(item, todayIso, timezone);
      return isPendingWork(state) ? [{ item, state }] : [];
    })
    .sort(
      (a, b) =>
        priority[a.state] - priority[b.state] ||
        (a.item.dueAt ? +new Date(a.item.dueAt) : Infinity) -
          (b.item.dueAt ? +new Date(b.item.dueAt) : Infinity),
    );
}

export function studentSubmissionAction(
  state: StudentWorkState,
  mode: string,
  allowResubmission: boolean,
): "SUBMIT" | "RESUBMIT" | null {
  if (state === "EXCUSED" || ["NONE", "OFFLINE_APPROVED", "OFFLINE_ONLY"].includes(mode))
    return null;
  if (state === "RETURNED") return "RESUBMIT";
  if (state === "SUBMITTED" || state === "REVIEWED") return allowResubmission ? "RESUBMIT" : null;
  return "SUBMIT";
}

export function isActiveOrUpcomingExam(exam: { bucket: string }) {
  return exam.bucket === "UPCOMING" || exam.bucket === "ACTIVE";
}

export function isTeachingPeriod(slot: {
  isBreak: boolean;
  activeOverride?: { overrideType: string } | null;
}) {
  return !slot.isBreak && slot.activeOverride?.overrideType !== "CANCELLED";
}

export const studentWorkFilters = [
  ["pending", "Pending"],
  ["submitted", "Submitted"],
  ["due_today", "Due today"],
  ["overdue", "Overdue"],
  ["draft", "Drafts"],
  ["returned", "Returned"],
  ["reviewed", "Reviewed"],
  ["upcoming", "Upcoming"],
  ["excused", "Excused"],
  ["all", "All"],
] as const;
export type StudentWorkFilter = (typeof studentWorkFilters)[number][0];

// A draft or returned assignment can also be overdue. Preserve both facts.
export function studentAssignmentList<
  T extends StudentWork & {
    title: string;
    instructions?: string;
    subject?: { id?: string; name: string } | null;
  },
>(
  items: readonly T[],
  options: {
    todayIso: string;
    tab: StudentWorkFilter;
    subject: string;
    query: string;
    sortBy?: "due" | "title";
  },
) {
  const counts = Object.fromEntries(studentWorkFilters.map(([key]) => [key, 0])) as Record<
    StudentWorkFilter,
    number
  >;
  const search = options.query.trim().toLowerCase();
  const visible = items.flatMap((item) => {
    const subject = item.subject;
    if (options.subject !== "ALL" && (subject?.id || subject?.name) !== options.subject) return [];
    if (
      search &&
      ![item.title, subject?.name, item.instructions].join(" ").toLowerCase().includes(search)
    )
      return [];
    const state = classifyAssignmentStatus(item, options.todayIso);
    const deadline = item.dueAt ? studentSchoolDate(item.dueAt, item.schoolTimezone) : "";
    const pending = isPendingWork(state);
    const urgency =
      !pending || !deadline
        ? null
        : deadline < options.todayIso
          ? "overdue"
          : deadline === options.todayIso
            ? "due_today"
            : "upcoming";
    const groups = new Set<StudentWorkFilter>(["all", state.toLowerCase() as StudentWorkFilter]);
    if (pending) groups.add("pending");
    if (state === "REVIEWED") groups.add("submitted");
    if (urgency) groups.add(urgency);
    for (const group of groups) counts[group]++;
    return groups.has(options.tab) ? [{ item, state, urgency, deadline }] : [];
  });
  const due = (item: T) => (item.dueAt ? new Date(item.dueAt).getTime() : Infinity);
  visible.sort((a, b) =>
    options.sortBy === "title"
      ? a.item.title.localeCompare(b.item.title)
      : due(a.item) - due(b.item) || a.item.title.localeCompare(b.item.title),
  );
  return { visible, counts };
}

export function studentResponseError(input: {
  responseText: string;
  externalRefUrl: string;
  attachmentCount: number;
  draft: boolean;
}) {
  const url = input.externalRefUrl.trim();
  if (input.attachmentCount > 10) return "Attach up to 10 files.";
  if (input.responseText.length > 30000) return "Keep your response under 30,001 characters.";
  if (url) {
    try {
      const parsed = new URL(url);
      if (
        !["https:", "http:"].includes(parsed.protocol) ||
        parsed.username ||
        parsed.password ||
        url.length > 500
      )
        return "Enter a valid web link of up to 500 characters.";
    } catch {
      return "Enter a valid web link of up to 500 characters.";
    }
  }
  if (!input.draft && !input.responseText.trim() && !url && !input.attachmentCount)
    return "Add an answer, a link or an attachment before submitting.";
  return null;
}

export function studentDeadlineClosed(
  item: {
    dueAt?: string | null;
    allowLateSubmission?: boolean;
    gracePeriodMinutes?: number;
  },
  now = Date.now(),
) {
  if (!item.dueAt || item.allowLateSubmission !== false) return false;
  return now > Date.parse(item.dueAt) + Math.max(0, item.gracePeriodMinutes ?? 0) * 60_000;
}

export function studentDueLabel(value: string, timezone = "UTC", locale = "en-IN") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const format = (timeZone: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone,
      ...(!dateOnly ? { hour: "numeric" as const, minute: "2-digit" as const } : {}),
    }).format(date);
  try {
    return format(dateOnly ? "UTC" : timezone);
  } catch {
    return format("UTC");
  }
}
