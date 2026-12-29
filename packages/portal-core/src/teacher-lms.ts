export const CANONICAL_ASSIGNMENT_TYPES = [
  { value: "HOMEWORK", label: "Homework" },
  { value: "CLASSWORK", label: "Classwork" },
  { value: "WORKSHEET", label: "Worksheet" },
  { value: "PROJECT", label: "Project" },
  { value: "PRACTICAL", label: "Practical" },
  { value: "ESSAY", label: "Essay" },
  { value: "RESEARCH", label: "Research" },
] as const;

export type CanonicalAssignmentType = (typeof CANONICAL_ASSIGNMENT_TYPES)[number]["value"];

export const CANONICAL_SUBMISSION_MODES = [
  {
    value: "TEXT",
    label: "Text response",
    description: "Students type answers directly in the app or web portal.",
  },
  {
    value: "PHOTO",
    label: "Photo upload",
    description: "Students upload clear images of written notebook work.",
  },
  {
    value: "PDF",
    label: "PDF upload",
    description: "Students submit a scanned PDF document.",
  },
  {
    value: "DOCUMENT",
    label: "Document upload",
    description: "Students upload a PDF or worksheet document.",
  },
  {
    value: "MULTI_ATTACHMENT",
    label: "Multiple attachments",
    description: "Students can combine written notes, links, and multiple files.",
  },
  {
    value: "OFFLINE_APPROVED",
    label: "Offline notebook submission",
    description: "Students submit physical notebooks in class.",
  },
  {
    value: "NONE",
    label: "No digital submission required",
    description: "Read-only instruction or verbal preparation task.",
  },
] as const;

export type CanonicalSubmissionMode = (typeof CANONICAL_SUBMISSION_MODES)[number]["value"];

export const PENDING_TEACHER_REVIEW_STATUSES = [
  "SUBMITTED",
  "SUBMITTED_LATE",
  "RESUBMITTED",
] as const;

export function getSubmissionModeLabel(mode: string): string {
  const match = CANONICAL_SUBMISSION_MODES.find((m) => m.value === mode);
  return match?.label ?? mode.replace(/_/g, " ");
}

function getTzParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }
  const parts = formatter.formatToParts(date);
  const pick = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const rawHour = pick("hour");
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: pick("minute"),
  };
}

/**
 * Converts a school-local calendar date (YYYY-MM-DD) and wall-clock time (HH:mm)
 * inside `timeZone` (e.g. "Asia/Kolkata") into an authoritative UTC ISO string.
 * Two-pass solver handles arbitrary UTC offsets and DST transitions deterministically.
 */
export function zonedDateTimeToUtcIso(
  dateIso: string,
  timeHhmm: string,
  timeZone = "UTC",
): string {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  const tm = /^(\d{1,2}):(\d{2})$/.exec(timeHhmm.trim());
  if (!dm || !tm) {
    throw new Error("Invalid school date or time format.");
  }
  const year = Number(dm[1]);
  const month = Number(dm[2]);
  const day = Number(dm[3]);
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error("Out-of-range school date or time value.");
  }

  const desiredUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let candidateMs = desiredUtcMs;
  for (let pass = 0; pass < 3; pass += 1) {
    const p = getTzParts(new Date(candidateMs), timeZone);
    const actualAsUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0, 0);
    const diffMs = desiredUtcMs - actualAsUtcMs;
    if (diffMs === 0) break;
    candidateMs += diffMs;
  }
  return new Date(candidateMs).toISOString();
}

export function utcIsoToZonedDateAndTime(
  utcIso: string | Date | null | undefined,
  timeZone = "UTC",
): { dateIso: string; timeHhmm: string } {
  if (!utcIso) return { dateIso: "", timeHhmm: "23:59" };
  const date = utcIso instanceof Date ? utcIso : new Date(utcIso);
  if (Number.isNaN(date.getTime())) return { dateIso: "", timeHhmm: "23:59" };
  const p = getTzParts(date, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    dateIso: `${p.year}-${pad(p.month)}-${pad(p.day)}`,
    timeHhmm: `${pad(p.hour)}:${pad(p.minute)}`,
  };
}

export function formatZonedDateTimeLabel(
  utcIso: string | Date | null | undefined,
  timeZone = "UTC",
  locale = "en-IN",
): string {
  if (!utcIso) return "";
  const date = utcIso instanceof Date ? utcIso : new Date(utcIso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timeZone || "UTC",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export function validateTeacherEvaluationMarks(
  rawInput: string,
  maxMarks: number | null | undefined,
): { valid: true; value: number | null } | { valid: false; message: string } {
  const trimmed = rawInput.trim();
  const effectiveMax = maxMarks !== null && maxMarks !== undefined ? Number(maxMarks) : null;
  if (!trimmed) {
    return { valid: true, value: null };
  }
  if (effectiveMax !== null && effectiveMax <= 0) {
    const parsedZeroTest = Number(trimmed);
    if (Number.isFinite(parsedZeroTest) && parsedZeroTest === 0) {
      return { valid: true, value: null };
    }
    return {
      valid: false,
      message: "This assignment is ungraded (0 max marks) and does not accept numerical scores.",
    };
  }
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return { valid: false, message: "Enter a valid number for marks." };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) {
    return { valid: false, message: "Marks cannot be negative." };
  }
  if (effectiveMax !== null && value > effectiveMax) {
    return {
      valid: false,
      message: `Marks (${value}) cannot exceed assignment maximum (${effectiveMax}).`,
    };
  }
  const parts = trimmed.split(".");
  if (parts[1] && parts[1].length > 2) {
    return { valid: false, message: "Use up to 2 decimal places for marks." };
  }
  return { valid: true, value: Number(value.toFixed(2)) };
}

export interface ClassroomSelectionCandidate {
  id: string;
  academicClassId?: string | null;
  classSectionId?: string | null;
  subjectId?: string | null;
  academicClass?: { id: string } | null;
  classSection?: { id: string } | null;
}

/**
 * Resolves the intended classroom without silently substituting classrooms[0]
 * when route params specify a class/section/subject that does not exist or when multiple options exist.
 */
export function resolveRequestedClassroomSelection(input: {
  classrooms: readonly ClassroomSelectionCandidate[];
  currentSelectedId?: string;
  requestedClassId?: string;
  requestedSectionId?: string;
  requestedSubjectId?: string;
}): { selectedId: string; error: string | null } {
  const {
    classrooms,
    currentSelectedId,
    requestedClassId,
    requestedSectionId,
    requestedSubjectId,
  } = input;

  if (currentSelectedId && classrooms.some((c) => c.id === currentSelectedId)) {
    return { selectedId: currentSelectedId, error: null };
  }
  if (requestedClassId) {
    const matches = classrooms.filter((c) => {
      const clsId = c.academicClassId ?? c.academicClass?.id ?? "";
      const secId = c.classSectionId ?? c.classSection?.id ?? null;
      return (
        clsId === requestedClassId &&
        (!requestedSectionId || secId === requestedSectionId) &&
        (!requestedSubjectId || c.subjectId === requestedSubjectId)
      );
    });
    if (matches.length === 1) {
      return { selectedId: matches[0]!.id, error: null };
    }
    if (matches.length > 1) {
      return { selectedId: "", error: null };
    }
    return {
      selectedId: "",
      error: "No authorized classroom matches the requested class and section.",
    };
  }
  if (classrooms.length === 1) {
    return { selectedId: classrooms[0]!.id, error: null };
  }
  return { selectedId: "", error: null };
}

// Homework targets a whole roster, while the directory is paginated.
export async function loadTeacherRoster<T extends { id: string }>(
  fetchPage: (page: number, pageSize: number) => Promise<{
    students: T[];
    pagination: { hasMore: boolean; page: number; totalPages: number };
  }>,
) {
  const roster = new Map<string, T>();
  for (let page = 1; ; page++) {
    const { students, pagination } = await fetchPage(page, 100);
    for (const student of students) roster.set(student.id, student);
    if (!pagination.hasMore) return Array.from(roster.values());
    if (pagination.page !== page || page >= pagination.totalPages || !students.length) {
      throw new Error("Incomplete class roster");
    }
  }
}
