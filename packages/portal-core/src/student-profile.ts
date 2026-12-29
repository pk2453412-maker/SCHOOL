export const studentCorrectionFields = {
  name: "Full name",
  email: "Email",
  className: "Class",
  sectionName: "Section",
  rollNumber: "Roll number",
  bloodGroup: "Blood group",
} as const;

export type StudentCorrectionField = keyof typeof studentCorrectionFields;

export interface StudentProfileRecord {
  studentId: string;
  name: string;
  email: string | null;
  className: string | null;
  sectionName: string | null;
  rollNumber: string | null;
  bloodGroup: string | null;
  studentStatus: string;
  enrollmentStatus: string | null;
  academicSessionId: string | null;
  isArchivedSession: boolean;
  availableSessions: ReadonlyArray<{
    id: string;
    name: string;
    isCurrent: boolean;
    isLocked: boolean;
    isArchived: boolean;
  }>;
}

export function canRequestStudentCorrection(profile: StudentProfileRecord) {
  const session = profile.availableSessions.find((s) => s.id === profile.academicSessionId);
  return Boolean(
    profile.studentId &&
    profile.studentStatus === "ACTIVE" &&
    profile.enrollmentStatus === "ACTIVE" &&
    !profile.isArchivedSession &&
    session?.isCurrent &&
    !session.isArchived &&
    !session.isLocked,
  );
}

export function studentCorrection(
  profile: StudentProfileRecord,
  field: StudentCorrectionField,
  value: string,
  reason: string,
) {
  if (!canRequestStudentCorrection(profile) || !Object.hasOwn(studentCorrectionFields, field)) {
    return { error: "Corrections require an active enrollment in the current session." } as const;
  }
  const next = value.trim();
  if (!next || next.length > 200 || next === profile[field]?.trim()) {
    return { error: "Enter a different value of up to 200 characters." } as const;
  }
  if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
    return { error: "Enter a valid email address." } as const;
  }
  if (!reason.trim() || reason.trim().length > 500) {
    return { error: "Provide a reason of up to 500 characters." } as const;
  }
  return {
    payload: {
      type: "profile_correction",
      entityType: "STUDENT",
      entityId: profile.studentId,
      currentValues: { [field]: profile[field] },
      requestedValues: { [field]: next },
      reason: reason.trim(),
    },
  } as const;
}
