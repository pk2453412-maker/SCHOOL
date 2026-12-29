export const teacherMarkStatuses = {
  NOT_MARKED: "Not marked",
  PRESENT: "Present",
  ABSENT: "Absent",
  EXEMPTED: "Exempted",
  DEFERRED: "Deferred",
} as const;
export type TeacherMarkStatus = keyof typeof teacherMarkStatuses;

export function teacherMarksLocked(status?: string) {
  return ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "LOCKED"].includes(status ?? "");
}

export function assessTeacherMark(status: TeacherMarkStatus, raw: string, maximum: number) {
  if (!Object.hasOwn(teacherMarkStatuses, status) || status === "NOT_MARKED") {
    return { complete: false, value: null, invalid: !Object.hasOwn(teacherMarkStatuses, status) };
  }
  if (status !== "PRESENT") return { complete: true, value: null, invalid: false };
  const text = raw.trim();
  if (!text) return { complete: false, value: null, invalid: false };
  const value = Number(text);
  if (
    !/^\d+(?:\.\d{1,2})?$/.test(text) ||
    !Number.isFinite(value) ||
    !Number.isFinite(maximum) ||
    value > maximum
  ) {
    return { complete: false, value: null, invalid: true };
  }
  return { complete: true, value, invalid: false };
}
