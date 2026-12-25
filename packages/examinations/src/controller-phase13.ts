import { z } from "zod";
import { applyRoundingRatio, fromScaledHundredths, toScaledHundredths } from "./calculations/rounding";
import type { RoundingMode } from "./types/index";

export const examControllerRecordKinds = [
  "QUESTION_PAPER",
  "BLUEPRINT",
  "EXAM_INCIDENT",
  "ANSWER_SHEET_BUNDLE",
  "EVALUATOR_ASSIGNMENT",
  "INVIGILATOR_REPLACEMENT",
  "EXAM_NOTICE",
  "EXAM_TASK",
] as const;
export type ExamControllerRecordKind = (typeof examControllerRecordKinds)[number];

export const examControllerRecordPermissions: Record<ExamControllerRecordKind, string> = {
  QUESTION_PAPER: "school.exams.configure",
  BLUEPRINT: "school.exams.configure",
  EXAM_INCIDENT: "school.exams.mark_attendance",
  ANSWER_SHEET_BUNDLE: "school.exams.marks.view",
  EVALUATOR_ASSIGNMENT: "school.exams.marks.view",
  INVIGILATOR_REPLACEMENT: "school.exams.manage_invigilators",
  EXAM_NOTICE: "school.exams.view",
  EXAM_TASK: "school.exams.view",
};

export const examControllerLabels: Record<string, [string, string]> = {
  Examination: ["Examination", "परीक्षा"],
  "Examination Controller": ["Examination Controller", "परीक्षा नियंत्रक"],
  Timetable: ["Examination Timetable", "परीक्षा समय सारणी"],
  "Question Paper": ["Question Paper", "प्रश्न पत्र"],
  "Admit Card": ["Admit Card", "प्रवेश पत्र"],
  "Answer Sheet": ["Answer Sheet", "उत्तर पुस्तिका"],
  "Examination Room": ["Examination Room", "परीक्षा कक्ष"],
  Attendance: ["Attendance", "उपस्थिति"],
  "Marks Entry": ["Marks Entry", "अंक दर्ज करें"],
  "Maximum Marks": ["Maximum Marks", "पूर्णांक"],
  "Obtained Marks": ["Obtained Marks", "प्राप्तांक"],
  Result: ["Result", "परीक्षा परिणाम"],
  "Report Card": ["Report Card", "प्रगति पत्र"],
  Percentage: ["Percentage", "प्रतिशत"],
  Rechecking: ["Rechecking", "पुनः जाँच"],
  Reevaluation: ["Reevaluation", "पुनर्मूल्यांकन"],
  "Supplementary Examination": ["Supplementary Examination", "पूरक परीक्षा"],
  Promotion: ["Promotion", "कक्षा पदोन्नति"],
  COMPLETED: ["Completed", "पूर्ण"],
  VERIFIED: ["Verified", "सत्यापित"],
  APPROVED: ["Approved", "स्वीकृत"],
  RESULTS_PUBLISHED: ["Published", "प्रकाशित"],
  SCHEDULED: ["Scheduled", "निर्धारित"],
  ACTIVE: ["Active", "सक्रिय"],
  PENDING: ["Pending", "लंबित"],
  SUBMITTED: ["Submitted", "जमा"],
  UNDER_REVIEW: ["Under Review", "समीक्षाधीन"],
  RETURNED: ["Returned", "वापस भेजा गया"],
  LOCKED: ["Locked", "लॉक"],
  DRAFT: ["Draft", "मसौदा"],
  OVERDUE: ["Overdue", "विलंबित"],
  REJECTED: ["Rejected", "अस्वीकृत"],
  FINALIZED: ["Finalized", "अंतिम रूप"],
};

export function examLabel(key: string, language: string): string {
  return examControllerLabels[key]?.[language === "hi" ? 1 : 0] ?? key.replace(/_/g, " ");
}

export type ExamSemanticTone = "success" | "info" | "warning" | "error" | "neutral";

/**
 * Semantic status color + readable label mapping per Section 4 specification:
 * Green: Completed/Verified, Blue: Scheduled/Active, Orange: Pending/Approaching,
 * Red: Overdue/Requires correction, Grey: Draft/Inactive.
 */
export function mapExamStatusBadge(
  status: string,
  language = "en",
): { tone: ExamSemanticTone; label: string } {
  const s = status.trim().toUpperCase();
  if (
    ["COMPLETED", "VERIFIED", "APPROVED", "FINALIZED", "RESULTS_PUBLISHED", "PUBLISHED", "VALID", "LOCKED", "PASS", "PROMOTION_APPROVED"].includes(s)
  ) {
    return { tone: "success", label: examLabel(s, language) };
  }
  if (["SCHEDULED", "ACTIVE", "ONGOING", "IN_PROGRESS", "MARKS_ENTRY", "EVALUATION_IN_PROGRESS"].includes(s)) {
    return { tone: "info", label: examLabel(s, language) };
  }
  if (["PENDING", "SUBMITTED", "UNDER_REVIEW", "APPROVAL_PENDING", "AWAITING_APPROVAL", "VERIFICATION_PENDING", "APPROACHING"].includes(s)) {
    return { tone: "warning", label: examLabel(s, language) };
  }
  if (["OVERDUE", "RETURNED", "REJECTED", "CANCELLED", "FAIL", "CORRECTION_REQUIRED", "REVOKE", "REVOKED", "INVALID"].includes(s)) {
    return { tone: "error", label: examLabel(s, language) };
  }
  return { tone: "neutral", label: examLabel(s, language) };
}

export const examQuestionTypes = [
  "MCQ_SINGLE",
  "MCQ_MULTIPLE",
  "TRUE_FALSE",
  "FILL_BLANKS",
  "MATCH_FOLLOWING",
  "SHORT_ANSWER",
  "LONG_ANSWER",
  "CASE_BASED",
  "NUMERICAL",
  "DIAGRAM_BASED",
  "PRACTICAL_TASK",
] as const;

export const examRecordCreateSchema = z
  .object({
    examinationId: z.string().uuid().optional().nullable(),
    academicClassId: z.string().uuid().optional().nullable(),
    subjectId: z.string().uuid().optional().nullable(),
    roomId: z.string().uuid().optional().nullable(),
    kind: z.enum(examControllerRecordKinds),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(3).max(2000).default("Examination operational entry"),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
    confidential: z.boolean().default(false),
    assignedUserId: z.string().uuid().optional().nullable(),
    dueAt: z.string().datetime().optional().nullable(),
    data: z.record(z.string(), z.unknown()).default({}),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const examRecordTransitionSchema = z
  .object({
    id: z.string().uuid(),
    expectedVersion: z.number().int().min(1),
    action: z.enum([
      "SUBMIT",
      "START_REVIEW",
      "RETURN",
      "APPROVE",
      "FINALIZE",
      "RESOLVE",
      "ESCALATE",
      "COMPLETE",
      "ACKNOWLEDGE",
      "CLOSE",
    ]),
    remarks: z.string().trim().min(2).max(500).default("Action recorded"),
    materialChange: z.boolean().optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export function nextExamRecordStatus(
  kind: ExamControllerRecordKind,
  currentStatus: string,
  action: z.infer<typeof examRecordTransitionSchema>["action"],
  materialChange = false,
): string {
  if (kind === "QUESTION_PAPER" && materialChange && ["APPROVED", "FINALIZED"].includes(currentStatus)) {
    // Material edits invalidate previous paper approvals and require reapproval.
    return "RETURNED";
  }
  const map: Record<string, Record<string, string>> = {
    SUBMIT: { DRAFT: "SUBMITTED", RETURNED: "SUBMITTED" },
    START_REVIEW: { SUBMITTED: "UNDER_REVIEW" },
    RETURN: { SUBMITTED: "RETURNED", UNDER_REVIEW: "RETURNED" },
    APPROVE: { SUBMITTED: "APPROVED", UNDER_REVIEW: "APPROVED" },
    FINALIZE: { APPROVED: "FINALIZED" },
    RESOLVE: { SUBMITTED: "RESOLVED", UNDER_REVIEW: "RESOLVED" },
    ESCALATE: { SUBMITTED: "UNDER_REVIEW", UNDER_REVIEW: "UNDER_REVIEW" },
    COMPLETE: { SUBMITTED: "COMPLETED", UNDER_REVIEW: "COMPLETED", APPROVED: "COMPLETED" },
    ACKNOWLEDGE: { SUBMITTED: "ACKNOWLEDGED" },
    CLOSE: { RESOLVED: "CLOSED", COMPLETED: "CLOSED", FINALIZED: "CLOSED" },
  };
  const next = map[action]?.[currentStatus];
  if (!next) {
    throw new Error(`Invalid transition ${action} from ${currentStatus} on ${kind}`);
  }
  return next;
}

export interface QuestionPaperSectionItem {
  questionId: string;
  sectionCode: string;
  marks: number;
  choiceGroupId?: string | null;
  hasAnswerKey: boolean;
  chapter?: string;
  difficulty?: "EASY" | "MEDIUM" | "HARD";
}

/**
 * Validates question paper attainable marks cleanly:
 * - Prevents duplicate questions across sections
 * - Ensures internal OR choice groups only count the higher/configured choice once rather than summing both alternatives!
 */
export function validateQuestionPaperDesign(input: {
  declaredMaxMarks: number;
  questions: readonly QuestionPaperSectionItem[];
  requireAnswerKeys?: boolean;
}): {
  valid: boolean;
  calculatedAttainableMarks: number;
  errors: string[];
} {
  const errors: string[] = [];
  const seen = new Set<string>();
  const choiceGroups = new Map<string, number[]>();
  let totalAttainableH = 0n;

  for (const q of input.questions) {
    if (seen.has(q.questionId)) {
      errors.push(`Duplicate question detected: ${q.questionId}`);
    }
    seen.add(q.questionId);
    if (q.marks <= 0) {
      errors.push(`Question ${q.questionId} marks must be positive`);
    }
    if (input.requireAnswerKeys && !q.hasAnswerKey) {
      errors.push(`Question ${q.questionId} is missing an authorized answer key`);
    }
    if (q.choiceGroupId) {
      const list = choiceGroups.get(q.choiceGroupId) ?? [];
      list.push(q.marks);
      choiceGroups.set(q.choiceGroupId, list);
    } else {
      totalAttainableH += toScaledHundredths(q.marks);
    }
  }

  for (const [groupId, marksList] of choiceGroups.entries()) {
    if (marksList.length < 2) {
      errors.push(`Internal choice group ${groupId} must contain at least 2 options`);
    }
    const maxInChoice = Math.max(...marksList);
    const minInChoice = Math.min(...marksList);
    if (maxInChoice !== minInChoice) {
      errors.push(`Internal choice options in ${groupId} must carry equal marks`);
    }
    totalAttainableH += toScaledHundredths(maxInChoice);
  }

  const calculatedAttainableMarks = fromScaledHundredths(totalAttainableH);
  if (Math.abs(calculatedAttainableMarks - input.declaredMaxMarks) > 0.01) {
    errors.push(
      `Attainable marks (${calculatedAttainableMarks}) do not match declared maximum marks (${input.declaredMaxMarks})`,
    );
  }

  return {
    valid: errors.length === 0,
    calculatedAttainableMarks,
    errors,
  };
}

export function comparePaperWithBlueprint(input: {
  blueprintChapters: Array<{ chapter: string; expectedMarks: number }>;
  questions: readonly QuestionPaperSectionItem[];
}): {
  matched: boolean;
  gaps: Array<{ chapter: string; expected: number; actual: number; diff: number }>;
} {
  const actualByChapter = new Map<string, number>();
  const countedChoice = new Set<string>();
  for (const q of input.questions) {
    if (q.choiceGroupId) {
      if (countedChoice.has(q.choiceGroupId)) continue;
      countedChoice.add(q.choiceGroupId);
    }
    const ch = (q.chapter ?? "General").trim();
    actualByChapter.set(ch, (actualByChapter.get(ch) ?? 0) + q.marks);
  }
  const gaps: Array<{ chapter: string; expected: number; actual: number; diff: number }> = [];
  for (const item of input.blueprintChapters) {
    const actual = actualByChapter.get(item.chapter.trim()) ?? 0;
    if (Math.abs(actual - item.expectedMarks) > 0.01) {
      gaps.push({
        chapter: item.chapter,
        expected: item.expectedMarks,
        actual,
        diff: actual - item.expectedMarks,
      });
    }
  }
  return { matched: gaps.length === 0, gaps };
}

export function generateExamRollNumberPreview(input: {
  prefix: string;
  startingNumber: number;
  padLength?: number;
  students: ReadonlyArray<{ studentId: string; studentName: string; admissionNumber: string }>;
  existingRollNumbers?: ReadonlySet<string>;
}): Array<{ studentId: string; studentName: string; admissionNumber: string; proposedRollNumber: string; duplicateConflict: boolean }> {
  const pad = Math.max(2, Math.min(8, input.padLength ?? 3));
  const used = new Set(input.existingRollNumbers ?? []);
  return input.students.map((st, idx) => {
    const num = String(input.startingNumber + idx).padStart(pad, "0");
    const proposedRollNumber = `${input.prefix.trim()}${num}`;
    const duplicateConflict = used.has(proposedRollNumber);
    used.add(proposedRollNumber);
    return {
      studentId: st.studentId,
      studentName: st.studentName,
      admissionNumber: st.admissionNumber,
      proposedRollNumber,
      duplicateConflict,
    };
  });
}

export function inspectSeatingCapacityGap(input: {
  rooms: ReadonlyArray<{ id: string; name: string; examCapacity: number; isAvailableForExam: boolean }>;
  totalCandidates: number;
}): { totalAvailableSeats: number; shortage: number; sufficient: boolean } {
  const totalAvailableSeats = input.rooms
    .filter((r) => r.isAvailableForExam)
    .reduce((sum, r) => sum + Math.max(0, r.examCapacity), 0);
  const shortage = Math.max(0, input.totalCandidates - totalAvailableSeats);
  return {
    totalAvailableSeats,
    shortage,
    sufficient: shortage === 0,
  };
}

export function validateInvigilatorReplacement(input: {
  replacementEmployeeId: string;
  onApprovedLeave: boolean;
  hasTeachingTimetableConflict: boolean;
  alreadyAssignedAtSameSlot: boolean;
}): { allowed: boolean; reason: string | null } {
  if (input.onApprovedLeave) {
    return { allowed: false, reason: "Selected replacement employee is on approved leave." };
  }
  if (input.hasTeachingTimetableConflict) {
    return { allowed: false, reason: "Selected employee has a conflicting regular class timetable slot." };
  }
  if (input.alreadyAssignedAtSameSlot) {
    return { allowed: false, reason: "Selected employee is already assigned to another examination room in this shift." };
  }
  return { allowed: true, reason: null };
}

export type AdmitCardVerificationState =
  | "VALID"
  | "VERIFICATION_PENDING"
  | "REGISTRATION_UNAVAILABLE"
  | "INCORRECT_EXAMINATION"
  | "REISSUED_DOCUMENT"
  | "CANCELLED_DOCUMENT"
  | "ADDITIONAL_REVIEW_REQUIRED"
  | "NETWORK_UNAVAILABLE";

export function verifyAdmitCardQrToken(input: {
  scannedCode: string;
  expectedExaminationId: string;
  record?: {
    examinationId: string;
    cardNumber: string;
    revokedAt: string | null;
    eligible: boolean;
    reissuedCardNumber?: string | null;
  } | null;
  isOffline?: boolean;
}): { state: AdmitCardVerificationState; message: string } {
  if (input.isOffline) {
    return {
      state: "NETWORK_UNAVAILABLE",
      message: "Network unavailable. Use authorized manual candidate verification without denying exam entry.",
    };
  }
  if (!input.record) {
    return {
      state: "REGISTRATION_UNAVAILABLE",
      message: "No active candidate registration found for this admit card reference.",
    };
  }
  if (input.record.revokedAt) {
    return {
      state: input.record.reissuedCardNumber ? "REISSUED_DOCUMENT" : "CANCELLED_DOCUMENT",
      message: input.record.reissuedCardNumber
        ? `Superseded by reissued card ${input.record.reissuedCardNumber}.`
        : "Admit card was revoked and requires examination controller review.",
    };
  }
  if (input.record.examinationId !== input.expectedExaminationId) {
    return {
      state: "INCORRECT_EXAMINATION",
      message: "Admit card belongs to a different examination.",
    };
  }
  if (!input.record.eligible) {
    return {
      state: "ADDITIONAL_REVIEW_REQUIRED",
      message: "Candidate eligibility requires controller verification.",
    };
  }
  return {
    state: "VALID",
    message: `Verified admit card ${input.record.cardNumber}`,
  };
}

/** Computes Best-of-N aggregate keeping all compulsory subjects and highest-scoring optional subjects. */
export function calculateBestOfNSubjects(input: {
  subjects: ReadonlyArray<{ subjectCode: string; isCompulsory: boolean; obtainedMarks: number; maxMarks: number }>;
  bestOptionalCount: number;
  roundingMode?: RoundingMode;
}): { totalObtained: number; totalMax: number; percentage: number; includedSubjectCodes: string[] } {
  const compulsory = input.subjects.filter((s) => s.isCompulsory);
  const optional = input.subjects
    .filter((s) => !s.isCompulsory)
    .sort((a, b) => b.obtainedMarks / Math.max(1, b.maxMarks) - a.obtainedMarks / Math.max(1, a.maxMarks))
    .slice(0, Math.max(0, input.bestOptionalCount));

  const included = [...compulsory, ...optional];
  const obtH = included.reduce((sum, s) => sum + toScaledHundredths(s.obtainedMarks), 0n);
  const maxH = included.reduce((sum, s) => sum + toScaledHundredths(s.maxMarks), 0n);
  const pctH = maxH > 0n ? applyRoundingRatio(obtH * 10_000n, maxH, input.roundingMode ?? "HALF_UP") : 0n;

  return {
    totalObtained: fromScaledHundredths(obtH),
    totalMax: fromScaledHundredths(maxH),
    percentage: fromScaledHundredths(pctH),
    includedSubjectCodes: included.map((s) => s.subjectCode),
  };
}

export function checkResultPublicationReadiness(input: {
  pendingMarksCount: number;
  unverifiedMarksCount: number;
  incompleteStudentCount: number;
  approvedResultVersionId: string | null;
  unresolvedRecheckingCount: number;
}): { ready: boolean; blockingReasons: string[] } {
  const blockingReasons: string[] = [];
  if (input.pendingMarksCount > 0) blockingReasons.push(`${input.pendingMarksCount} marks batch(es) pending submission`);
  if (input.unverifiedMarksCount > 0) blockingReasons.push(`${input.unverifiedMarksCount} marks batch(es) unverified or unlocked`);
  if (input.incompleteStudentCount > 0) blockingReasons.push(`${input.incompleteStudentCount} student result(s) incomplete`);
  if (!input.approvedResultVersionId) blockingReasons.push("Executive result approval signature is missing");
  if (input.unresolvedRecheckingCount > 0) blockingReasons.push(`${input.unresolvedRecheckingCount} open rechecking exception(s)`);
  return { ready: blockingReasons.length === 0, blockingReasons };
}

export const EXAM_ALLOWED_OFFLINE_DRAFTS = [
  "EXAM_ATTENDANCE_DRAFT",
  "MARKS_ENTRY_DRAFT",
  "EXAM_MARKS_DRAFT",
  "TIMETABLE_PREP_DRAFT",
  "ROOM_INSPECTION_NOTE",
  "INVIGILATION_NOTE",
  "EXAM_INCIDENT_DRAFT",
] as const;

export function isExamActionAllowedOffline(action: string): boolean {
  return (EXAM_ALLOWED_OFFLINE_DRAFTS as readonly string[]).includes(action);
}

export function sanitizeExamCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+@-]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function calculateComponentWeightedScore(input: {
  subjectMaxMarks: number;
  components: ReadonlyArray<{
    code: string;
    obtainedMarks: number | null;
    maxMarks: number;
    weightBps: number;
    attendanceStatus: string;
  }>;
  roundingMode?: RoundingMode;
}): { incomplete: boolean; weightedObtainedMarks: number | null; percentage: number | null; totalWeightBps: number } {
  const totalWeightBps = input.components.reduce((sum, c) => sum + c.weightBps, 0);
  if (totalWeightBps !== 10_000) {
    throw new Error(`Component weights must total 10000 bps (100%), got ${totalWeightBps}`);
  }
  let weightedPctScaled10k = 0n;
  for (const c of input.components) {
    if (c.attendanceStatus === "EXEMPTED") continue;
    if (c.attendanceStatus === "DEFERRED") {
      return { incomplete: true, weightedObtainedMarks: null, percentage: null, totalWeightBps };
    }
    if (c.obtainedMarks === null || c.attendanceStatus === "NOT_MARKED") {
      return { incomplete: true, weightedObtainedMarks: null, percentage: null, totalWeightBps };
    }
    if (c.maxMarks <= 0) {
      throw new RangeError(`Component ${c.code} maxMarks must be positive`);
    }
    const obtH = toScaledHundredths(c.obtainedMarks);
    const maxH = toScaledHundredths(c.maxMarks);
    const compPctH = applyRoundingRatio(obtH * 10_000n, maxH, input.roundingMode ?? "HALF_UP");
    weightedPctScaled10k += compPctH * BigInt(c.weightBps);
  }
  const finalPctH = applyRoundingRatio(weightedPctScaled10k, 10_000n, input.roundingMode ?? "HALF_UP");
  const subjMaxH = toScaledHundredths(input.subjectMaxMarks);
  const weightedObtainedH = applyRoundingRatio(subjMaxH * finalPctH, 10_000n, input.roundingMode ?? "HALF_UP");
  return {
    incomplete: false,
    weightedObtainedMarks: fromScaledHundredths(weightedObtainedH),
    percentage: fromScaledHundredths(finalPctH),
    totalWeightBps,
  };
}

export function buildExamCsvExport(input: {
  headers: readonly string[];
  rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>;
}): string {
  return [
    input.headers.map(sanitizeExamCsvCell).join(","),
    ...input.rows.map((r) => r.map(sanitizeExamCsvCell).join(",")),
  ].join("\r\n");
}
