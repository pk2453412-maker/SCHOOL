import { createHash } from "node:crypto";
import type {
  GradeBandDefinition,
  RoundingMode,
  StudentResultStatus,
  SubjectCalculationInput,
} from "../types/index";
import { interpretExamAttendanceForScoring } from "../attendance/index";
import { resolveGradeForPercentage } from "../grading/index";

/** Converts a decimal score to integer hundredths (1.25 -> 125n) to avoid binary float drift. */
export function toScaledHundredths(value: number): bigint {
  return BigInt(Math.round(value * 100));
}

export function fromScaledHundredths(scaled: bigint): number {
  return Number(scaled) / 100;
}

export function applyRoundingRatio(numerator: bigint, denominator: bigint, mode: RoundingMode = "HALF_UP"): bigint {
  if (denominator <= 0n) return 0n;
  const q = numerator / denominator;
  const r = numerator % denominator;
  if (r === 0n) return q;
  if (mode === "FLOOR") return q;
  if (mode === "CEIL") return numerator > 0n ? q + 1n : q;
  // HALF_UP
  return r * 2n >= denominator ? q + 1n : q;
}

export interface CalculatedComponentBreakdown {
  componentId: string;
  componentCode: string;
  componentName: string;
  maxMarks: number;
  obtainedMarks: number | null;
  graceMarks: number;
  attendanceStatus: string;
  componentPassed: boolean;
}

export interface CalculatedSubjectOutcome {
  examinationSubjectId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  isCompulsory: boolean;
  maxMarks: number;
  obtainedMarks: number;
  weightedMarks: number;
  graceMarksApplied: number;
  percentage: number;
  grade: string | null;
  gradePoint: number | null;
  credits: number;
  status: StudentResultStatus;
  isMissingAssessment: boolean;
  componentBreakdown: CalculatedComponentBreakdown[];
}

export interface CalculatedStudentExamResult {
  studentId: string;
  maxMarksTotal: number;
  obtainedMarksTotal: number;
  percentage: number;
  overallGrade: string | null;
  gpa: number | null;
  status: StudentResultStatus;
  missingCount: number;
  subjectResults: CalculatedSubjectOutcome[];
  resultHash: string;
}

export interface WeightedAssessmentTermScore {
  termCode: string;
  weightBps: number;
  obtainedMarks: number;
  maxMarks: number;
}

/**
 * Computes weighted aggregate percentage across terms/assessments by normalizing each
 * assessment strictly against its own maximum marks before applying basis-point weights.
 */
export function calculateWeightedTermPercentage(
  terms: readonly WeightedAssessmentTermScore[],
  roundingMode: RoundingMode = "HALF_UP",
): { percentage: number; totalWeightBps: number } {
  const totalWeightBps = terms.reduce((s, t) => s + t.weightBps, 0);
  if (totalWeightBps !== 10_000) {
    throw new Error(`Weighted assessment weights must reconcile to 10000 bps (100%), got ${totalWeightBps}`);
  }

  // Scaled to 100 * 10000 for exact summation
  let weightedPctScaled10k = 0n;
  for (const t of terms) {
    if (t.maxMarks <= 0) {
      throw new RangeError(`Assessment ${t.termCode} maximum marks must be positive`);
    }
    const obtH = toScaledHundredths(t.obtainedMarks);
    const maxH = toScaledHundredths(t.maxMarks);
    // normalized pct in [0..10000 hundredths] = (obtH * 10000) / maxH
    const termPctScaled = applyRoundingRatio(obtH * 10_000n, maxH, roundingMode);
    weightedPctScaled10k += termPctScaled * BigInt(t.weightBps);
  }

  const finalHundredths = applyRoundingRatio(weightedPctScaled10k, 10_000n, roundingMode);
  return {
    percentage: fromScaledHundredths(finalHundredths),
    totalWeightBps,
  };
}

/**
 * Computes GPA strictly from configured grade points without applying arbitrary percentage multipliers.
 */
export function calculateGpaFromSubjects(input: {
  subjects: ReadonlyArray<{ gradePoint: number | null; credits?: number; status: StudentResultStatus }>;
  creditWeighted: boolean;
  roundingMode?: RoundingMode;
}): number | null {
  const eligible = input.subjects.filter(
    (s) => s.gradePoint !== null && s.status !== "EXEMPTED" && s.status !== "NOT_APPLICABLE",
  );
  if (eligible.length === 0) return null;

  if (!input.creditWeighted) {
    const sumH = eligible.reduce((acc, s) => acc + toScaledHundredths(s.gradePoint!), 0n);
    return fromScaledHundredths(applyRoundingRatio(sumH, BigInt(eligible.length), input.roundingMode ?? "HALF_UP"));
  }

  let weightedSumH = 0n;
  let totalCreditsH = 0n;
  for (const s of eligible) {
    const cr = toScaledHundredths(s.credits ?? 1);
    weightedSumH += toScaledHundredths(s.gradePoint!) * cr;
    totalCreditsH += cr;
  }
  if (totalCreditsH <= 0n) return null;
  return fromScaledHundredths(applyRoundingRatio(weightedSumH, totalCreditsH, input.roundingMode ?? "HALF_UP"));
}

/** Deterministic student examination result calculation engine. */
export function calculateStudentExaminationResult(input: {
  studentId: string;
  subjects: readonly SubjectCalculationInput[];
  defaultGradingBands: readonly GradeBandDefinition[];
  overallPassingPctBps: number;
  absentScoredZeroPolicy?: boolean;
  roundingMode?: RoundingMode;
  gpaEnabled?: boolean;
  creditWeightedGpa?: boolean;
  compartmentMaxSubjects?: number;
}): CalculatedStudentExamResult {
  const mode = input.roundingMode ?? "HALF_UP";
  const subjectResults: CalculatedSubjectOutcome[] = [];
  let maxTotalH = 0n;
  let obtTotalH = 0n;
  let missingCount = 0;
  let compulsoryFailCount = 0;
  let absentSubjectCount = 0;

  for (const subj of input.subjects) {
    let subjMaxH = 0n;
    let subjObtH = 0n;
    let graceH = 0n;
    let subjMissing = false;
    let subjFailedComponent = false;
    let allAbsent = subj.components.length > 0;
    let allExempt = subj.components.length > 0;
    const componentBreakdown: CalculatedComponentBreakdown[] = [];

    for (const comp of subj.components) {
      const attInterp = interpretExamAttendanceForScoring({
        attendanceStatus: comp.attendanceStatus,
        obtainedMarks: comp.obtainedMarks,
        absentScoredZeroPolicy: Boolean(input.absentScoredZeroPolicy),
      });
      if (comp.attendanceStatus !== "ABSENT") allAbsent = false;
      if (comp.attendanceStatus !== "EXEMPTED" && comp.attendanceStatus !== "DEFERRED") allExempt = false;

      if (attInterp.excludedFromDenominator) {
        componentBreakdown.push({
          componentId: comp.componentId,
          componentCode: comp.componentCode,
          componentName: comp.componentName,
          maxMarks: comp.maxMarks,
          obtainedMarks: null,
          graceMarks: 0,
          attendanceStatus: comp.attendanceStatus,
          componentPassed: true,
        });
        continue;
      }

      if (attInterp.missingCompulsory || attInterp.effectiveObtainedMarks === null) {
        subjMissing = true;
      }

      const compMaxH = toScaledHundredths(comp.maxMarks);
      const compObtH = attInterp.effectiveObtainedMarks !== null ? toScaledHundredths(attInterp.effectiveObtainedMarks) : 0n;
      const compGraceH = toScaledHundredths(comp.graceMarks);
      const effectiveWithGrace = compObtH + compGraceH > compMaxH ? compMaxH : compObtH + compGraceH;

      let componentPassed = !subjMissing;
      if (subj.requiresComponentPass && comp.passingMarks !== null && comp.passingMarks !== undefined) {
        componentPassed = effectiveWithGrace >= toScaledHundredths(comp.passingMarks);
        if (!componentPassed) subjFailedComponent = true;
      }

      subjMaxH += compMaxH;
      subjObtH += effectiveWithGrace;
      graceH += compGraceH;

      componentBreakdown.push({
        componentId: comp.componentId,
        componentCode: comp.componentCode,
        componentName: comp.componentName,
        maxMarks: comp.maxMarks,
        obtainedMarks: attInterp.effectiveObtainedMarks,
        graceMarks: comp.graceMarks,
        attendanceStatus: comp.attendanceStatus,
        componentPassed,
      });
    }

    if (allExempt) {
      subjectResults.push({
        examinationSubjectId: subj.examinationSubjectId,
        subjectId: subj.subjectId,
        subjectCode: subj.subjectCode,
        subjectName: subj.subjectName,
        isCompulsory: subj.isCompulsory,
        maxMarks: 0,
        obtainedMarks: 0,
        weightedMarks: 0,
        graceMarksApplied: 0,
        percentage: 0,
        grade: "EX",
        gradePoint: null,
        credits: subj.credits ?? 1,
        status: "EXEMPTED",
        isMissingAssessment: false,
        componentBreakdown,
      });
      continue;
    }

    // Reconcile scaled totals to subject configured maxMarks cleanly
    const effectiveSubjMaxH = subjMaxH > 0n ? subjMaxH : toScaledHundredths(subj.maxMarks);
    const pctH = applyRoundingRatio(subjObtH * 10_000n, effectiveSubjMaxH, mode);
    const pct = fromScaledHundredths(pctH);
    const bands = subj.gradingBands ?? input.defaultGradingBands;
    const matchedBand = bands.length > 0 && !subjMissing ? resolveGradeForPercentage(pct, bands) : null;

    let subjStatus: StudentResultStatus;
    if (allAbsent && !input.absentScoredZeroPolicy) {
      subjStatus = "ABSENT";
      absentSubjectCount += 1;
      missingCount += 1;
    } else if (subjMissing) {
      subjStatus = "INCOMPLETE";
      missingCount += 1;
    } else if (subjFailedComponent || subjObtH < toScaledHundredths(subj.passingMarks) || (matchedBand && !matchedBand.isPassing)) {
      subjStatus = "FAIL";
      if (subj.isCompulsory) compulsoryFailCount += 1;
    } else {
      subjStatus = "PASS";
    }

    maxTotalH += effectiveSubjMaxH;
    obtTotalH += subjObtH;

    subjectResults.push({
      examinationSubjectId: subj.examinationSubjectId,
      subjectId: subj.subjectId,
      subjectCode: subj.subjectCode,
      subjectName: subj.subjectName,
      isCompulsory: subj.isCompulsory,
      maxMarks: fromScaledHundredths(effectiveSubjMaxH),
      obtainedMarks: fromScaledHundredths(subjObtH),
      weightedMarks: fromScaledHundredths(applyRoundingRatio(subjObtH * BigInt(subj.weightBps), 10_000n, mode)),
      graceMarksApplied: fromScaledHundredths(graceH),
      percentage: pct,
      grade: matchedBand?.gradeLabel ?? null,
      gradePoint: matchedBand?.gradePoint ?? null,
      credits: subj.credits ?? 1,
      status: subjStatus,
      isMissingAssessment: subjMissing || (allAbsent && !input.absentScoredZeroPolicy),
      componentBreakdown,
    });
  }

  const overallPctH = maxTotalH > 0n ? applyRoundingRatio(obtTotalH * 10_000n, maxTotalH, mode) : 0n;
  const overallPct = fromScaledHundredths(overallPctH);
  const overallBand =
    missingCount === 0 && input.defaultGradingBands.length > 0
      ? resolveGradeForPercentage(overallPct, input.defaultGradingBands)
      : null;

  let overallStatus: StudentResultStatus;
  if (absentSubjectCount === subjectResults.length && subjectResults.length > 0) {
    overallStatus = "ABSENT";
  } else if (missingCount > 0) {
    // Do not mark incomplete results as failed silently
    overallStatus = "INCOMPLETE";
  } else if (compulsoryFailCount > 0 || Number(overallPctH) < input.overallPassingPctBps) {
    const compLimit = input.compartmentMaxSubjects ?? 1;
    overallStatus =
      compulsoryFailCount > 0 && compulsoryFailCount <= compLimit && Number(overallPctH) >= input.overallPassingPctBps
        ? "COMPARTMENT"
        : "FAIL";
  } else {
    overallStatus = "PASS";
  }

  const gpa = input.gpaEnabled
    ? calculateGpaFromSubjects({
        subjects: subjectResults,
        creditWeighted: Boolean(input.creditWeightedGpa),
        roundingMode: mode,
      })
    : null;

  const canonical = JSON.stringify({
    studentId: input.studentId,
    maxMarksTotal: fromScaledHundredths(maxTotalH),
    obtainedMarksTotal: fromScaledHundredths(obtTotalH),
    overallPct,
    overallStatus,
    subjectResults: subjectResults.map((s) => [s.examinationSubjectId, s.obtainedMarks, s.status]),
  });

  return {
    studentId: input.studentId,
    maxMarksTotal: fromScaledHundredths(maxTotalH),
    obtainedMarksTotal: fromScaledHundredths(obtTotalH),
    percentage: overallPct,
    overallGrade: overallBand?.gradeLabel ?? null,
    gpa,
    status: overallStatus,
    missingCount,
    subjectResults,
    resultHash: createHash("sha256").update(canonical).digest("hex"),
  };
}

/** Optional dense/competition ranking for eligible PASS results; never includes incomplete or withheld students. */
export function assignOptionalClassRanks(
  results: ReadonlyArray<{ studentId: string; status: StudentResultStatus; percentage: number; obtainedMarksTotal: number }>,
  tiePolicy: "STANDARD_COMPETITION" | "DENSE" = "STANDARD_COMPETITION",
): Map<string, number> {
  const rankable = results
    .filter((r) => r.status === "PASS")
    .sort((a, b) => b.percentage - a.percentage || b.obtainedMarksTotal - a.obtainedMarksTotal);

  const ranks = new Map<string, number>();
  let prevKey = "";
  let currentRank = 0;

  for (let i = 0; i < rankable.length; i += 1) {
    const item = rankable[i]!;
    const key = `${item.percentage}:${item.obtainedMarksTotal}`;
    if (key !== prevKey) {
      currentRank = tiePolicy === "DENSE" ? currentRank + 1 : i + 1;
      prevKey = key;
    }
    ranks.set(item.studentId, currentRank);
  }
  return ranks;
}
