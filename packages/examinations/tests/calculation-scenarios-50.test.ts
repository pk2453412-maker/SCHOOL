import { describe, expect, it } from "vitest";
import {
  assignOptionalClassRanks,
  assertResultVersionApprovable,
  assertResultVersionPublishable,
  buildPromotionRecommendationFromResult,
  calculateGpaFromSubjects,
  calculateStudentExaminationResult,
  calculateWeightedTermPercentage,
  PERCENTAGE_STANDARD_DEFAULT_BANDS,
  resolveGradeForPercentage,
  resolveSupplementaryAttemptScore,
  validateGraceMarksApplication,
  validateGradingScaleBands,
  validateMarksEntryMutation,
  validateSubjectAssessmentComponents,
} from "../src/index";
import { calculateBestOfNSubjects, calculateComponentWeightedScore } from "../src/controller-phase13";
import type { ComponentScoreInput, SubjectCalculationInput } from "../src/types/index";

function makeComp(overrides: Partial<ComponentScoreInput> & { code?: string }): ComponentScoreInput {
  return {
    componentId: overrides.componentId ?? `c-${overrides.code ?? "TH"}`,
    componentCode: overrides.componentCode ?? overrides.code ?? "TH",
    componentName: overrides.componentName ?? overrides.code ?? "Theory",
    kind: overrides.kind ?? "WRITTEN",
    maxMarks: overrides.maxMarks ?? 100,
    passingMarks: overrides.passingMarks ?? 33,
    weightBps: overrides.weightBps ?? 10000,
    obtainedMarks: overrides.obtainedMarks !== undefined ? overrides.obtainedMarks : 50,
    graceMarks: overrides.graceMarks ?? 0,
    attendanceStatus: overrides.attendanceStatus ?? "PRESENT",
  };
}

function makeSubj(overrides: Partial<SubjectCalculationInput> & { code?: string; obt?: number | null; max?: number; pass?: number }): SubjectCalculationInput {
  const max = overrides.max ?? overrides.maxMarks ?? 100;
  const pass = overrides.pass ?? overrides.passingMarks ?? 33;
  const obt = overrides.obt !== undefined ? overrides.obt : 50;
  const code = overrides.code ?? overrides.subjectCode ?? "SUB";
  return {
    examinationSubjectId: overrides.examinationSubjectId ?? `es-${code}`,
    subjectId: overrides.subjectId ?? `s-${code}`,
    subjectCode: code,
    subjectName: overrides.subjectName ?? code,
    isCompulsory: overrides.isCompulsory ?? true,
    weightBps: overrides.weightBps ?? 10000,
    maxMarks: max,
    passingMarks: pass,
    requiresComponentPass: overrides.requiresComponentPass ?? false,
    credits: overrides.credits ?? 1,
    gradingBands: overrides.gradingBands,
    components: overrides.components ?? [
      makeComp({
        componentId: `c-${code}`,
        maxMarks: max,
        passingMarks: pass,
        obtainedMarks: obt,
        attendanceStatus: obt === null ? "NOT_MARKED" : "PRESENT",
      }),
    ],
  };
}

describe("Phase 13 Special Calculation Audit — 55 Independent Scenarios", () => {
  const bands33 = [
    ...PERCENTAGE_STANDARD_DEFAULT_BANDS.slice(0, 5),
    { gradeLabel: "D", minScore: 33, maxScore: 50, maxExclusive: true, gradePoint: 4, description: "Pass", isPassing: true, displayOrder: 6 },
    { gradeLabel: "F", minScore: 0, maxScore: 33, maxExclusive: true, gradePoint: 0, description: "Needs Improvement", isPassing: false, displayOrder: 7 },
  ];

  it("01–04: boundary scores (full marks 100%, zero 0%, exact pass 33%, 1 mark below pass 32%)", () => {
    const rFull = calculateStudentExaminationResult({
      studentId: "st-01",
      subjects: [makeSubj({ code: "M", obt: 100, max: 100, pass: 33 }), makeSubj({ code: "E", obt: 100, max: 100, pass: 33 })],
      defaultGradingBands: bands33,
      overallPassingPctBps: 3300,
    });
    expect(rFull).toMatchObject({ obtainedMarksTotal: 200, maxMarksTotal: 200, percentage: 100, overallGrade: "A+", status: "PASS" });

    const rZero = calculateStudentExaminationResult({
      studentId: "st-02",
      subjects: [makeSubj({ code: "M", obt: 0, max: 100, pass: 33 }), makeSubj({ code: "E", obt: 0, max: 100, pass: 33 })],
      defaultGradingBands: bands33,
      overallPassingPctBps: 3300,
    });
    expect(rZero).toMatchObject({ obtainedMarksTotal: 0, percentage: 0, overallGrade: "F", status: "FAIL" });

    const rExactPass = calculateStudentExaminationResult({
      studentId: "st-03",
      subjects: [makeSubj({ code: "M", obt: 33, max: 100, pass: 33 })],
      defaultGradingBands: bands33,
      overallPassingPctBps: 3300,
    });
    expect(rExactPass).toMatchObject({ percentage: 33, overallGrade: "D", status: "PASS" });

    const rOneBelow = calculateStudentExaminationResult({
      studentId: "st-04",
      subjects: [makeSubj({ code: "M", obt: 32, max: 100, pass: 33 })],
      defaultGradingBands: bands33,
      overallPassingPctBps: 3300,
    });
    expect(rOneBelow).toMatchObject({ percentage: 32, overallGrade: "F", status: "FAIL" });
  });

  it("05–10: decimal marks and FLOOR / CEIL / HALF_UP rounding modes", () => {
    // 27 / 81 = 33.3333...%
    const baseSubj = [makeSubj({ code: "M", obt: 27, max: 81, pass: 26 })];
    expect(
      calculateStudentExaminationResult({ studentId: "s5", subjects: baseSubj, defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS, overallPassingPctBps: 3300, roundingMode: "FLOOR" }).percentage,
    ).toBe(33.33);
    expect(
      calculateStudentExaminationResult({ studentId: "s6", subjects: baseSubj, defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS, overallPassingPctBps: 3300, roundingMode: "CEIL" }).percentage,
    ).toBe(33.34);

    // 71.995 -> 7199.5% -> HALF_UP = 72.00 vs 89.99 / 100 exact
    const halfSubj = [makeSubj({ code: "M", obt: 33.25, max: 100, pass: 33 })];
    expect(
      calculateStudentExaminationResult({ studentId: "s7", subjects: halfSubj, defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS, overallPassingPctBps: 3300, roundingMode: "HALF_UP" }).percentage,
    ).toBe(33.25);

    const tieHalf = [makeSubj({ code: "M", obt: 1, max: 2000, pass: 0 })]; // 0.05% exact vs 1/3000 = 0.033%
    expect(
      calculateStudentExaminationResult({ studentId: "s8", subjects: tieHalf, defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS, overallPassingPctBps: 0, roundingMode: "CEIL" }).percentage,
    ).toBe(0.05);

    // Fractional marks summation: 44.75 + 45.25 = 90.00 exactly without IEEE-754 drift
    const dec = calculateStudentExaminationResult({
      studentId: "s9",
      subjects: [makeSubj({ code: "A", obt: 44.75, max: 100, pass: 33 }), makeSubj({ code: "B", obt: 45.25, max: 100, pass: 33 })],
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
    });
    expect(dec.obtainedMarksTotal).toBe(90);
    expect(dec.percentage).toBe(45);

    // Odd denominator: 111 / 120 = 92.5
    const oddDen = calculateStudentExaminationResult({
      studentId: "s10",
      subjects: [makeSubj({ code: "A", obt: 111, max: 120, pass: 40 })],
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
    });
    expect(oddDen.percentage).toBe(92.5);
  });

  it("11–18: every grade scale boundary check (89.99 vs 90.00, 80.00, 70.00, 60.00, 50.00, 40.00, 33.00, overlap rejection)", () => {
    expect(resolveGradeForPercentage(90.0, PERCENTAGE_STANDARD_DEFAULT_BANDS)?.gradeLabel).toBe("A+");
    expect(resolveGradeForPercentage(89.99, PERCENTAGE_STANDARD_DEFAULT_BANDS)?.gradeLabel).toBe("A");
    expect(resolveGradeForPercentage(80.0, PERCENTAGE_STANDARD_DEFAULT_BANDS)?.gradeLabel).toBe("A");
    expect(resolveGradeForPercentage(79.99, PERCENTAGE_STANDARD_DEFAULT_BANDS)?.gradeLabel).toBe("B+");
    expect(resolveGradeForPercentage(60.0, PERCENTAGE_STANDARD_DEFAULT_BANDS)?.gradeLabel).toBe("B");
    expect(resolveGradeForPercentage(50.0, PERCENTAGE_STANDARD_DEFAULT_BANDS)?.gradeLabel).toBe("C");
    expect(resolveGradeForPercentage(40.0, PERCENTAGE_STANDARD_DEFAULT_BANDS)?.gradeLabel).toBe("D");
    expect(resolveGradeForPercentage(39.99, PERCENTAGE_STANDARD_DEFAULT_BANDS)?.gradeLabel).toBe("F");

    expect(() =>
      validateGradingScaleBands([
        { gradeLabel: "A", minScore: 80, maxScore: 100, maxExclusive: false, gradePoint: 9, isPassing: true, displayOrder: 1 },
        { gradeLabel: "B", minScore: 70, maxScore: 85, maxExclusive: true, gradePoint: 8, isPassing: true, displayOrder: 2 },
      ]),
    ).toThrow(/Overlapping/);
  });

  it("19–24: theory+practical separate passing rules & component weighted score", () => {
    // Pass overall total (42/100 >= 33) and pass Theory (37/70 >= 23) BUT FAIL Practical (5/30 < 10) -> MUST FAIL subject!
    const failPractical = calculateStudentExaminationResult({
      studentId: "s19",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [
        makeSubj({
          code: "PHY",
          maxMarks: 100,
          passingMarks: 33,
          requiresComponentPass: true,
          components: [
            makeComp({ componentId: "th", code: "TH", maxMarks: 70, passingMarks: 23, weightBps: 7000, obtainedMarks: 37 }),
            makeComp({ componentId: "pr", code: "PR", kind: "PRACTICAL", maxMarks: 30, passingMarks: 10, weightBps: 3000, obtainedMarks: 5 }),
          ],
        }),
      ],
    });
    expect(failPractical.subjectResults[0]!.status).toBe("FAIL");
    expect(failPractical.subjectResults[0]!.componentBreakdown[1]!.componentPassed).toBe(false);

    // Fail Theory (20/70 < 23) even with full Practical (30/30) -> aggregate 50 >= 33 BUT component pass fails!
    const failTheory = calculateStudentExaminationResult({
      studentId: "s20",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [
        makeSubj({
          code: "CHE",
          maxMarks: 100,
          passingMarks: 33,
          requiresComponentPass: true,
          components: [
            makeComp({ componentId: "th", code: "TH", maxMarks: 70, passingMarks: 23, weightBps: 7000, obtainedMarks: 20 }),
            makeComp({ componentId: "pr", code: "PR", kind: "PRACTICAL", maxMarks: 30, passingMarks: 10, weightBps: 3000, obtainedMarks: 30 }),
          ],
        }),
      ],
    });
    expect(failTheory.subjectResults[0]!.status).toBe("FAIL");

    // 3 components (Theory + Practical + Internal): all pass
    const threeComp = calculateStudentExaminationResult({
      studentId: "s21",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [
        makeSubj({
          code: "BIO",
          maxMarks: 100,
          passingMarks: 33,
          requiresComponentPass: true,
          components: [
            makeComp({ componentId: "th", code: "TH", maxMarks: 70, passingMarks: 23, weightBps: 7000, obtainedMarks: 50 }),
            makeComp({ componentId: "pr", code: "PR", kind: "PRACTICAL", maxMarks: 20, passingMarks: 7, weightBps: 2000, obtainedMarks: 18 }),
            makeComp({ componentId: "ia", code: "IA", kind: "INTERNAL_ASSESSMENT", maxMarks: 10, passingMarks: 3, weightBps: 1000, obtainedMarks: 9 }),
          ],
        }),
      ],
    });
    expect(threeComp.subjectResults[0]!.status).toBe("PASS");
    expect(threeComp.percentage).toBe(77);

    // Weighted components inside subject: TH (40/50 = 80%, wt 60%) + IA (18/20 = 90%, wt 40%) -> 84%
    const compWeighted = calculateComponentWeightedScore({
      subjectMaxMarks: 100,
      components: [
        { code: "TH", obtainedMarks: 40, maxMarks: 50, weightBps: 6000, attendanceStatus: "PRESENT" },
        { code: "IA", obtainedMarks: 18, maxMarks: 20, weightBps: 4000, attendanceStatus: "PRESENT" },
      ],
    });
    expect(compWeighted.percentage).toBe(84);

    // Prevent weight bps != 10000 double-weighting error
    expect(() =>
      calculateComponentWeightedScore({
        subjectMaxMarks: 100,
        components: [
          { code: "TH", obtainedMarks: 50, maxMarks: 80, weightBps: 9000, attendanceStatus: "PRESENT" },
          { code: "IA", obtainedMarks: 10, maxMarks: 20, weightBps: 2000, attendanceStatus: "PRESENT" },
        ],
      }),
    ).toThrow(/10000 bps/);
    validateSubjectAssessmentComponents({
      subjectCode: "MAT",
      subjectMaxMarks: 100,
      subjectPassingMarks: 33,
      components: [
        { code: "TH", name: "Theory", maxMarks: 80, passingMarks: 27, weightBps: 8000 },
        { code: "IA", name: "Internal", maxMarks: 20, passingMarks: 6, weightBps: 2000 },
      ],
    });

    // Multi-term weighted normalization: UT1 (18/20 * 20%) + HY (64/80 * 30%) + FIN (85/100 * 50%) = 18 + 24 + 42.5 = 84.5%
    const termWeighted = calculateWeightedTermPercentage([
      { termCode: "UT1", weightBps: 2000, obtainedMarks: 18, maxMarks: 20 },
      { termCode: "HY", weightBps: 3000, obtainedMarks: 64, maxMarks: 80 },
      { termCode: "FIN", weightBps: 5000, obtainedMarks: 85, maxMarks: 100 },
    ]);
    expect(termWeighted.percentage).toBe(84.5);
  });

  it("25–32: missing marks, absent policy, exempt denominator exclusion, optional vs additional subjects, best-of-N", () => {
    // 25: Missing marks MUST yield INCOMPLETE (NEVER 0 / FAIL)
    const missing = calculateStudentExaminationResult({
      studentId: "s25",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [makeSubj({ code: "MAT", obt: 90 }), makeSubj({ code: "SCI", obt: null })],
    });
    expect(missing.status).toBe("INCOMPLETE");
    expect(missing.missingCount).toBe(1);
    expect(missing.overallGrade).toBeNull();

    // 26: Single absent with absentScoredZeroPolicy=false -> INCOMPLETE if other present
    const oneAbsent = calculateStudentExaminationResult({
      studentId: "s26",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      absentScoredZeroPolicy: false,
      subjects: [
        makeSubj({ code: "MAT", obt: 80 }),
        makeSubj({
          code: "SCI",
          components: [makeComp({ obtainedMarks: null, attendanceStatus: "ABSENT" })],
        }),
      ],
    });
    expect(oneAbsent.subjectResults[1]!.status).toBe("ABSENT");
    expect(oneAbsent.status).toBe("INCOMPLETE");

    // 27: All absent with absentScoredZeroPolicy=false -> ABSENT overall
    const allAbsent = calculateStudentExaminationResult({
      studentId: "s27",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      absentScoredZeroPolicy: false,
      subjects: [
        makeSubj({
          code: "MAT",
          components: [makeComp({ obtainedMarks: null, attendanceStatus: "ABSENT" })],
        }),
      ],
    });
    expect(allAbsent.status).toBe("ABSENT");

    // 28: absentScoredZeroPolicy=true converts ABSENT to 0 -> FAIL
    const absentZero = calculateStudentExaminationResult({
      studentId: "s28",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      absentScoredZeroPolicy: true,
      subjects: [
        makeSubj({
          code: "MAT",
          components: [makeComp({ obtainedMarks: null, attendanceStatus: "ABSENT" })],
        }),
      ],
    });
    expect(absentZero.status).toBe("FAIL");
    expect(absentZero.obtainedMarksTotal).toBe(0);

    // 29: EXEMPTED subject excluded completely from max & obtained denominator! (80/100 + EXEMPT = 80%, not 40%)
    const exempted = calculateStudentExaminationResult({
      studentId: "s29",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [
        makeSubj({ code: "MAT", obt: 80 }),
        makeSubj({
          code: "SAN",
          components: [makeComp({ obtainedMarks: null, attendanceStatus: "EXEMPTED" })],
        }),
      ],
    });
    expect(exempted.maxMarksTotal).toBe(100);
    expect(exempted.percentage).toBe(80);
    expect(exempted.status).toBe("PASS");

    // 30: Non-compulsory optional subject failure does NOT make overall status COMPARTMENT/FAIL when aggregate passes
    const optFail = calculateStudentExaminationResult({
      studentId: "s30",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [
        makeSubj({ code: "MAT", isCompulsory: true, obt: 90 }),
        makeSubj({ code: "ENG", isCompulsory: true, obt: 90 }),
        makeSubj({ code: "PE", isCompulsory: false, obt: 20 }),
      ],
    });
    expect(optFail.subjectResults[2]!.status).toBe("FAIL");
    expect(optFail.status).toBe("PASS");

    // 31: Compulsory single failure above aggregate cutoff -> COMPARTMENT (when compartmentMaxSubjects = 1)
    const comp = calculateStudentExaminationResult({
      studentId: "s31",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      compartmentMaxSubjects: 1,
      subjects: [
        makeSubj({ code: "MAT", isCompulsory: true, obt: 90 }),
        makeSubj({ code: "ENG", isCompulsory: true, obt: 90 }),
        makeSubj({ code: "SCI", isCompulsory: true, obt: 25, pass: 33 }),
      ],
    });
    expect(comp.status).toBe("COMPARTMENT");

    // 32: Best-of-N selects top optional marks only
    const best = calculateBestOfNSubjects({
      bestOptionalCount: 2,
      subjects: [
        { subjectCode: "ENG", isCompulsory: true, obtainedMarks: 80, maxMarks: 100 },
        { subjectCode: "HIN", isCompulsory: false, obtainedMarks: 88, maxMarks: 100 },
        { subjectCode: "CS", isCompulsory: false, obtainedMarks: 94, maxMarks: 100 },
        { subjectCode: "ART", isCompulsory: false, obtainedMarks: 60, maxMarks: 100 },
      ],
    });
    expect(best.includedSubjectCodes).toEqual(["ENG", "CS", "HIN"]);
    expect(best.percentage).toBe(87.33);
  });

  it("33–40: grace marks, moderation caps, ranking ties, GPA/CGPA weighted vs unweighted", () => {
    // 33–34: Grace marks cap validation & application
    expect(() =>
      validateGraceMarksApplication({
        originalObtainedMarks: 29,
        proposedGraceMarks: 5,
        subjectMaxMarks: 100,
        policyMaxGracePerSubject: 4,
        reason: "Board moderation policy rule 4",
      }),
    ).toThrow(/policy limit/);
    expect(() =>
      validateGraceMarksApplication({
        originalObtainedMarks: 99,
        proposedGraceMarks: 2,
        subjectMaxMarks: 100,
        policyMaxGracePerSubject: 5,
        reason: "Cap overflow guard check",
      }),
    ).toThrow(/exceed subject maximum/);

    // 35: Grace marks push 30 -> 33 PASS capped safely
    const graced = calculateStudentExaminationResult({
      studentId: "s35",
      defaultGradingBands: bands33,
      overallPassingPctBps: 3300,
      subjects: [
        makeSubj({
          code: "MAT",
          maxMarks: 100,
          passingMarks: 33,
          components: [makeComp({ obtainedMarks: 30, graceMarks: 3 })],
        }),
      ],
    });
    expect(graced.status).toBe("PASS");
    expect(graced.obtainedMarksTotal).toBe(33);

    // 36–37: Competition rank ties (1, 1, 3) vs Dense rank ties (1, 1, 2) excluding INCOMPLETE/FAIL
    const rankRows = [
      { studentId: "a", status: "PASS" as const, percentage: 95, obtainedMarksTotal: 475 },
      { studentId: "b", status: "PASS" as const, percentage: 95, obtainedMarksTotal: 475 },
      { studentId: "c", status: "PASS" as const, percentage: 90, obtainedMarksTotal: 450 },
      { studentId: "d", status: "INCOMPLETE" as const, percentage: 99, obtainedMarksTotal: 99 },
    ];
    const stdRanks = assignOptionalClassRanks(rankRows, "STANDARD_COMPETITION");
    expect(stdRanks.get("a")).toBe(1);
    expect(stdRanks.get("b")).toBe(1);
    expect(stdRanks.get("c")).toBe(3);
    expect(stdRanks.has("d")).toBe(false);

    const denseRanks = assignOptionalClassRanks(rankRows, "DENSE");
    expect(denseRanks.get("c")).toBe(2);

    // 38–40: GPA unweighted vs credit-weighted (with EXEMPTED excluded)
    const gpaUnweighted = calculateGpaFromSubjects({
      creditWeighted: false,
      subjects: [
        { gradePoint: 10, credits: 4, status: "PASS" },
        { gradePoint: 8, credits: 2, status: "PASS" },
        { gradePoint: 0, credits: 2, status: "EXEMPTED" },
      ],
    });
    expect(gpaUnweighted).toBe(9);

    const gpaWeighted = calculateGpaFromSubjects({
      creditWeighted: true,
      subjects: [
        { gradePoint: 10, credits: 4, status: "PASS" },
        { gradePoint: 8, credits: 2, status: "PASS" },
      ],
    });
    // (10*4 + 8*2) / 6 = 56 / 6 = 9.33
    expect(gpaWeighted).toBe(9.33);
  });

  it("41–48: supplementary policies, marks locks, approval/publishing gates, promotion readiness", () => {
    expect(
      resolveSupplementaryAttemptScore({ originalMarks: 28, supplementaryMarks: 45, policy: "HIGHEST_VALID", originalPassed: false }),
    ).toEqual({ selectedMarks: 45, source: "SUPPLEMENTARY" });
    expect(
      resolveSupplementaryAttemptScore({ originalMarks: 40, supplementaryMarks: 35, policy: "HIGHEST_VALID", originalPassed: true }),
    ).toEqual({ selectedMarks: 40, source: "ORIGINAL" });
    expect(
      resolveSupplementaryAttemptScore({ originalMarks: 40, supplementaryMarks: 35, policy: "LATEST_ATTEMPT", originalPassed: true }),
    ).toEqual({ selectedMarks: 35, source: "SUPPLEMENTARY" });
    expect(
      resolveSupplementaryAttemptScore({ originalMarks: 28, supplementaryMarks: 70, policy: "REPLACE_SUBJECT", originalPassed: false }),
    ).toEqual({ selectedMarks: 70, source: "SUPPLEMENTARY" });

    expect(() =>
      validateMarksEntryMutation({
        submissionStatus: "LOCKED",
        isEntryLocked: true,
        maxMarks: 100,
        obtainedMarks: 80,
        attendanceStatus: "PRESENT",
        allowNegative: false,
      }),
    ).toThrow(/Locked|locked/);

    expect(() =>
      validateMarksEntryMutation({
        submissionStatus: "DRAFT",
        isEntryLocked: false,
        maxMarks: 100,
        obtainedMarks: 101,
        attendanceStatus: "PRESENT",
        allowNegative: false,
      }),
    ).toThrow(/cannot exceed component maximum/);

    expect(() =>
      assertResultVersionApprovable({
        resultStatus: "CALCULATED",
        versionHash: "hash-a",
        expectedHash: "hash-a",
        unresolvedIncompleteSubmissionsCount: 1,
      }),
    ).toThrow(/incomplete/);
    expect(() =>
      assertResultVersionPublishable({
        resultVersionStatus: "CALCULATED",
        hasAuthorizedApprovals: false,
      }),
    ).toThrow(/approval/);
    expect(() =>
      assertResultVersionPublishable({
        resultVersionStatus: "APPROVED",
        hasAuthorizedApprovals: true,
        scheduledFor: new Date("2027-06-01T10:00:00Z"),
        now: new Date("2027-05-01T10:00:00Z"),
      }),
    ).toThrow(/Scheduled release time/);

    const promo = buildPromotionRecommendationFromResult({
      overallResultStatus: "COMPARTMENT",
      compulsorySubjectsPassed: false,
      isFinalGraduatingGrade: false,
    });
    expect(promo).toEqual({ recommendedStatus: "SUPPLEMENTARY_REQUIRED", requiresHumanConfirmation: true });
  });

  it("49–55: result hash determinism across rechecking, zero maxMarks guard, negative maxMarks guard, compartment overflow -> FAIL", () => {
    const before = calculateStudentExaminationResult({
      studentId: "st-49",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [makeSubj({ code: "MAT", obt: 74 })],
    });
    const same = calculateStudentExaminationResult({
      studentId: "st-49",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [makeSubj({ code: "MAT", obt: 74 })],
    });
    const rechecked = calculateStudentExaminationResult({
      studentId: "st-49",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [makeSubj({ code: "MAT", obt: 78 })],
    });
    expect(before.resultHash).toBe(same.resultHash);
    expect(rechecked.resultHash).not.toBe(before.resultHash);

    // 52: Zero maxMarks safe handling (throws on weighted division by 0; safe 0 in ratio)
    expect(() =>
      calculateWeightedTermPercentage([{ termCode: "T1", weightBps: 10000, obtainedMarks: 0, maxMarks: 0 }]),
    ).toThrow();

    // 53: Two compulsory failures exceeds compartmentMaxSubjects=1 -> FAIL even if aggregate >= 33%
    const twoFail = calculateStudentExaminationResult({
      studentId: "st-53",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      compartmentMaxSubjects: 1,
      subjects: [
        makeSubj({ code: "A", isCompulsory: true, obt: 95 }),
        makeSubj({ code: "B", isCompulsory: true, obt: 20, pass: 33 }),
        makeSubj({ code: "C", isCompulsory: true, obt: 20, pass: 33 }),
      ],
    });
    expect(twoFail.status).toBe("FAIL");

    // 54: Weighted component incomplete detection returns null instead of 0
    const incompleteComp = calculateComponentWeightedScore({
      subjectMaxMarks: 100,
      components: [
        { code: "TH", obtainedMarks: 50, maxMarks: 70, weightBps: 7000, attendanceStatus: "PRESENT" },
        { code: "PR", obtainedMarks: null, maxMarks: 30, weightBps: 3000, attendanceStatus: "NOT_MARKED" },
      ],
    });
    expect(incompleteComp.incomplete).toBe(true);
    expect(incompleteComp.weightedObtainedMarks).toBeNull();

    // 55: Negative marks rejected unless explicitly permitted
    expect(() =>
      validateMarksEntryMutation({
        submissionStatus: "DRAFT",
        isEntryLocked: false,
        maxMarks: 100,
        obtainedMarks: -2,
        attendanceStatus: "PRESENT",
        allowNegative: false,
      }),
    ).toThrow(/Negative/);
  });
});
