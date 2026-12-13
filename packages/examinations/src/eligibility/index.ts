export interface EligibilityStudentInput {
  studentId: string;
  studentEnrollmentId: string;
  studentStatus: string;
  enrollmentStatus: string;
  enrollmentDate: Date;
  completionDate?: Date | null;
  attendancePctBps?: number | null;
  hasFeeDues?: boolean;
  manualOverrideEligible?: boolean | null;
  enrolledSubjectIds: ReadonlySet<string>;
  requiredSubjectId?: string;
}

/**
 * Evaluates exam eligibility strictly on academic enrollment, subject enrollment,
 * and approved attendance policy—never barring a student solely for unpaid school fees.
 */
export function evaluateExamCandidateEligibility(input: {
  student: EligibilityStudentInput;
  examStartDate: Date;
  minAttendancePctBps?: number | null;
}): { eligible: boolean; reason: string } {
  const s = input.student;
  if (s.studentStatus !== "ACTIVE" && s.studentStatus !== "ON_LEAVE") {
    return { eligible: false, reason: `Student status ${s.studentStatus} is ineligible` };
  }
  if (s.enrollmentStatus !== "ACTIVE") {
    return { eligible: false, reason: `Enrollment status ${s.enrollmentStatus} is inactive` };
  }
  if (s.completionDate && s.completionDate.getTime() < input.examStartDate.getTime()) {
    return { eligible: false, reason: "Student enrollment ended before examination start date" };
  }
  if (s.requiredSubjectId && !s.enrolledSubjectIds.has(s.requiredSubjectId)) {
    return { eligible: false, reason: "Student is not enrolled in target examination subject" };
  }
  if (s.manualOverrideEligible === true) {
    return { eligible: true, reason: "Approved manual eligibility exception" };
  }
  if (s.manualOverrideEligible === false) {
    return { eligible: false, reason: "Manually excluded by approved examination committee review" };
  }
  if (
    input.minAttendancePctBps !== null &&
    input.minAttendancePctBps !== undefined &&
    s.attendancePctBps !== null &&
    s.attendancePctBps !== undefined &&
    s.attendancePctBps < input.minAttendancePctBps
  ) {
    return { eligible: false, reason: "Below approved minimum attendance policy threshold (review required)" };
  }
  // Policy invariant: outstanding fee dues (s.hasFeeDues) must never block exam eligibility
  return { eligible: true, reason: "Eligible per academic enrollment policy" };
}
