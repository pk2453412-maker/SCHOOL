import { schoolDateTime } from "./parent-academics";

export function meetingTimes(start: string, end: string, zone: string, locale = "en") {
  const finish = new Date(end);
  if (!Number.isFinite(+finish)) return schoolDateTime(start, zone, locale);
  try {
    return (
      schoolDateTime(start, zone, locale) +
      " – " +
      finish.toLocaleTimeString(locale.startsWith("hi") ? "hi-IN" : "en-IN", {
        timeZone: zone,
        hour: "numeric",
        minute: "2-digit",
      })
    );
  } catch {
    return schoolDateTime(start, zone, locale);
  }
}

export function childMeetings<
  T extends { meetingId: string },
  B extends { studentId: string; meetingId: string; status: string },
>(slots: T[], bookings: B[], studentId?: string) {
  const own = bookings.filter((b) => b.studentId === studentId);
  const booked = new Set(
    own.filter((b) => ["PENDING", "CONFIRMED"].includes(b.status)).map((b) => b.meetingId),
  );
  return {
    bookings: own,
    slots: studentId ? slots.filter((s) => !booked.has(s.meetingId)) : [],
    alternatives: (booking: B) =>
      own.includes(booking) ? slots.filter((s) => s.meetingId === booking.meetingId) : [],
  };
}

export const loanFilters = ["All", "Borrowed", "Overdue", "History"] as const;
export type LoanFilter = (typeof loanFilters)[number];
export function filterLoans<
  T extends { status: string; isOverdue: boolean; bookTitle: string; barcode: string },
>(loans: T[], filter: LoanFilter, search = "") {
  const q = search.trim().toLowerCase();
  return loans.filter(
    (l) =>
      (filter === "All" ||
        (filter === "Borrowed"
          ? l.status === "ACTIVE"
          : filter === "Overdue"
            ? l.isOverdue
            : l.status !== "ACTIVE")) &&
      (l.bookTitle + " " + l.barcode).toLowerCase().includes(q),
  );
}

// A datetime-local field is a school wall clock, even for a guardian travelling abroad.
function schoolInstant(value: string, zone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const target = Date.parse(value + ":00Z");
  if (!Number.isFinite(target) || new Date(target).toISOString().slice(0, 16) !== value)
    return null;
  try {
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    let instant = target;
    for (let i = 0; i < 3; i++) {
      const parts = Object.fromEntries(clock.formatToParts(instant).map((p) => [p.type, p.value]));
      const delta =
        target -
        Date.parse(
          parts.year +
            "-" +
            parts.month +
            "-" +
            parts.day +
            "T" +
            parts.hour +
            ":" +
            parts.minute +
            ":00Z",
        );
      if (delta === 0) return new Date(instant).toISOString();
      instant += delta;
    }
  } catch {
    return null;
  }
  return null;
}
export function hostelTimes(from: string, to: string, zone: string, now = Date.now()) {
  const departureAt = schoolInstant(from, zone),
    returnBy = schoolInstant(to, zone);
  if (!departureAt || !returnBy) return { error: "Enter valid school dates and times." } as const;
  if (Date.parse(departureAt) <= now) return { error: "Choose a future departure time." } as const;
  if (returnBy <= departureAt)
    return { error: "Return time must be after departure time." } as const;
  return { departureAt, returnBy } as const;
}
export const correctionFields = {
  STUDENT: [
    { value: "name", label: "Student name" },
    { value: "dateOfBirth", label: "Date of birth" },
    { value: "gender", label: "Gender" },
    { value: "rollNumber", label: "Roll number" },
    { value: "admissionNumber", label: "Admission number" },
  ],
  GUARDIAN: [
    { value: "fullName", label: "Guardian name" },
    { value: "phone", label: "Phone" },
    { value: "email", label: "Email" },
    { value: "occupation", label: "Occupation" },
    { value: "addressSummary", label: "Address" },
  ],
};
export function profileCorrection(
  profile: { student: { id: string }; guardian: { id: string } },
  entityType: keyof typeof correctionFields,
  field: string,
  value: string,
  reason: string,
) {
  const record = entityType === "STUDENT" ? profile.student : profile.guardian;
  if (!record.id || !field.trim() || !value.trim() || !reason.trim() || reason.trim().length > 500)
    throw new Error("Complete the correction request.");
  const current: unknown = Object.entries(record).find(([key]) => key === field.trim())?.[1];
  return {
    type: "profile_correction" as const,
    entityType,
    entityId: record.id,
    currentValues: { [field.trim()]: typeof current === "string" ? current : null },
    requestedValues: { [field.trim()]: value.trim() },
    reason: reason.trim(),
  };
}
