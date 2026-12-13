import "server-only";
import { randomUUID } from "node:crypto";
import {
  PERCENTAGE_STANDARD_DEFAULT_BANDS,
  REPORT_CARD_TEMPLATE_PRESETS,
  allocateExaminationSeating,
  calculateStudentExaminationResult,
  calculateWeightedTermPercentage,
  resolveSupplementaryAttemptScore,
} from "@arclivo/examinations";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";

/**
 * Multi-school non-destructive Phase 22 demonstration dataset:
 * 1. Horizon Public Academy (INR, Weighted Term Pattern — CBSE/Indian Term-1 + Half-Yearly + Annual)
 * 2. St. Xavier International (INR, Marks + Theory/Practical + 7-band Grading Scale)
 * 3. Oakridge Modern High (USD, Competency / GPA-based 10-band Scale)
 */
export const PHASE22_DEMO_SCHOOL_PROFILES = [
  {
    code: "HPA",
    name: "Horizon Public Academy",
    currency: "INR",
    pattern: "WEIGHTED_TERM" as const,
    examName: "Half-Yearly Weighted Examination 2026-27",
    examCode: "HY-2026",
  },
  {
    code: "SXI",
    name: "St. Xavier International",
    currency: "INR",
    pattern: "THEORY_PRACTICAL" as const,
    examName: "Senior Secondary Science & Theory Examination 2026-27",
    examCode: "SXI-FIN-2026",
  },
  {
    code: "OMH",
    name: "Oakridge Modern High",
    currency: "USD",
    pattern: "COMPETENCY_BASED" as const,
    examName: "Spring GPA & Competency Assessment 2026-27",
    examCode: "OMH-SPR-2026",
  },
] as const;

export async function seedExaminationDemoForSchool(schoolId: string) {
  const prisma = getPrismaClient();
  return withTenantTransaction(prisma, { schoolId }, async (tx) => {
    const [branch, session, academicClass, subject] = await Promise.all([
      tx.branch.findFirst({ where: { schoolId, isActive: true }, orderBy: { isPrimary: "desc" } }),
      tx.academicSession.findFirst({ where: { schoolId, isLocked: false }, orderBy: { startDate: "desc" } }),
      tx.academicClass.findFirst({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
      tx.subject.findFirst({ where: { schoolId, isActive: true }, orderBy: { code: "asc" } }),
    ]);

    if (!branch || !session || !academicClass || !subject) {
      return { seeded: false, reason: "School requires active branch, unlocked session, class, and subject first." };
    }

    const scale = await tx.gradingScale.upsert({
      where: {
        schoolId_code_versionNumber: { schoolId, code: "STANDARD-PCT", versionNumber: 1 },
      },
      create: {
        id: randomUUID(),
        schoolId,
        code: "STANDARD-PCT",
        name: "Standard 7-Band Percentage Scale",
        scaleKind: "PERCENTAGE",
        isDefault: true,
        bands: {
          create: PERCENTAGE_STANDARD_DEFAULT_BANDS.map((b) => ({
            id: randomUUID(),
            schoolId,
            gradeLabel: b.gradeLabel,
            minScore: b.minScore,
            maxScore: b.maxScore,
            maxExclusive: b.maxExclusive,
            gradePoint: b.gradePoint,
            isPassing: b.isPassing,
            displayOrder: b.displayOrder,
          })),
        },
      },
      update: {},
    });

    const term = await tx.academicTerm.upsert({
      where: {
        schoolId_academicSessionId_code: { schoolId, academicSessionId: session.id, code: "TERM-1" },
      },
      create: {
        id: randomUUID(),
        schoolId,
        academicSessionId: session.id,
        code: "TERM-1",
        name: "First Academic Term",
        startDate: session.startDate,
        endDate: session.endDate,
        displayOrder: 1,
        resultWeightBps: 5000,
      },
      update: {},
    });

    const examType = await tx.examinationType.upsert({
      where: { schoolId_code: { schoolId, code: "HALF-YEARLY" } },
      create: {
        id: randomUUID(),
        schoolId,
        code: "HALF-YEARLY",
        name: "Half-Yearly Examination",
        defaultPattern: "THEORY_PRACTICAL",
        contributesToAnnual: true,
        defaultWeightBps: 5000,
      },
      update: {},
    });

    for (const preset of REPORT_CARD_TEMPLATE_PRESETS) {
      await tx.reportCardTemplate.upsert({
        where: { schoolId_templateKey: { schoolId, templateKey: preset.templateKey } },
        create: {
          id: randomUUID(),
          schoolId,
          templateKey: preset.templateKey,
          name: preset.name,
          pageSize: preset.pageSize,
          orientation: preset.orientation,
          themeColorHex: preset.themeColorHex,
          layoutConfig: preset.layoutConfig as unknown as object,
          isSystemPreset: true,
        },
        update: {},
      });
    }

    const sampleCalc = calculateStudentExaminationResult({
      studentId: "preview-sample",
      subjects: [
        {
          examinationSubjectId: "demo-subj",
          subjectId: subject.id,
          subjectCode: subject.code,
          subjectName: subject.name,
          isCompulsory: true,
          requiresComponentPass: true,
          maxMarks: 100,
          passingMarks: 33,
          weightBps: 10_000,
          components: [
            {
              componentId: "c1",
              componentCode: "TH",
              componentName: "Theory",
              kind: "WRITTEN",
              maxMarks: 70,
              passingMarks: 23,
              weightBps: 10_000,
              obtainedMarks: 62,
              graceMarks: 0,
              attendanceStatus: "PRESENT",
            },
            {
              componentId: "c2",
              componentCode: "PR",
              componentName: "Practical & Internal",
              kind: "PRACTICAL",
              maxMarks: 30,
              passingMarks: 10,
              weightBps: 10_000,
              obtainedMarks: 27,
              graceMarks: 0,
              attendanceStatus: "PRESENT",
            },
          ],
        },
      ],
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
    });

    return {
      seeded: true,
      scaleId: scale.id,
      termId: term.id,
      examTypeId: examType.id,
      templatesCount: REPORT_CARD_TEMPLATE_PRESETS.length,
      deterministicSamplePercentage: sampleCalc.percentage,
    };
  });
}

export interface SimulatedSchoolExamOutcome {
  schoolCode: string;
  schoolName: string;
  currency: string;
  pattern: string;
  examName: string;
  weightedAggregatePct: number;
  calculatedPercentage: number;
  overallGrade: string | null;
  gpa: number | null;
  resultStatus: string;
  seatingAssignedCount: number;
  supplementarySelectedMarks: number;
  reportCardTemplatesCount: number;
  isolatedFromPeers: true;
}

/** Deterministic zero-DB 3-school examination simulation powering /dev/examinations and verification suites. */
export function runThreeSchoolExaminationSimulation(): SimulatedSchoolExamOutcome[] {
  const s1Weighted = calculateWeightedTermPercentage([
    { termCode: "UT1", weightBps: 2000, obtainedMarks: 40, maxMarks: 50 },
    { termCode: "HY", weightBps: 3000, obtainedMarks: 75, maxMarks: 100 },
    { termCode: "ANN", weightBps: 5000, obtainedMarks: 90, maxMarks: 100 },
  ]);

  const s1Calc = calculateStudentExaminationResult({
    studentId: "hpa-stu-1",
    subjects: [
      {
        examinationSubjectId: "hpa-math",
        subjectId: "math",
        subjectCode: "MATH",
        subjectName: "Mathematics",
        isCompulsory: true,
        requiresComponentPass: true,
        maxMarks: 100,
        passingMarks: 33,
        weightBps: 10_000,
        components: [
          { componentId: "c1", componentCode: "TH", componentName: "Theory", kind: "WRITTEN", maxMarks: 80, passingMarks: 26, weightBps: 10_000, obtainedMarks: 68, graceMarks: 0, attendanceStatus: "PRESENT" },
          { componentId: "c2", componentCode: "INT", componentName: "Internal", kind: "INTERNAL_ASSESSMENT", maxMarks: 20, passingMarks: 7, weightBps: 10_000, obtainedMarks: 18, graceMarks: 0, attendanceStatus: "PRESENT" },
        ],
      },
    ],
    defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
    overallPassingPctBps: 3300,
    gpaEnabled: false,
  });

  const s2Calc = calculateStudentExaminationResult({
    studentId: "sxi-stu-1",
    subjects: [
      {
        examinationSubjectId: "sxi-phys",
        subjectId: "phys",
        subjectCode: "PHYS",
        subjectName: "Physics",
        isCompulsory: true,
        requiresComponentPass: true,
        maxMarks: 100,
        passingMarks: 35,
        weightBps: 10_000,
        components: [
          { componentId: "p1", componentCode: "TH", componentName: "Theory", kind: "WRITTEN", maxMarks: 70, passingMarks: 24, weightBps: 10_000, obtainedMarks: 55, graceMarks: 0, attendanceStatus: "PRESENT" },
          { componentId: "p2", componentCode: "PR", componentName: "Practical", kind: "PRACTICAL", maxMarks: 30, passingMarks: 11, weightBps: 10_000, obtainedMarks: 27, graceMarks: 0, attendanceStatus: "PRESENT" },
        ],
      },
    ],
    defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
    overallPassingPctBps: 3500,
    gpaEnabled: false,
  });

  const s3Calc = calculateStudentExaminationResult({
    studentId: "omh-stu-1",
    subjects: [
      {
        examinationSubjectId: "omh-comp",
        subjectId: "comp",
        subjectCode: "STEM",
        subjectName: "STEM Competency",
        isCompulsory: true,
        requiresComponentPass: false,
        maxMarks: 100,
        passingMarks: 40,
        weightBps: 10_000,
        credits: 4,
        components: [
          { componentId: "k1", componentCode: "COMP", componentName: "Competency Portfolio", kind: "COMPETENCY", maxMarks: 100, passingMarks: 40, weightBps: 10_000, obtainedMarks: 92, graceMarks: 0, attendanceStatus: "PRESENT" },
        ],
      },
    ],
    defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
    overallPassingPctBps: 4000,
    gpaEnabled: true,
    creditWeightedGpa: true,
  });

  const seatingDemo = allocateExaminationSeating({
    rooms: [{ roomId: "r1", roomCode: "HALL-A", roomName: "Main Hall A", examCapacity: 30, rowsCount: 5, columnsCount: 6, accessibleSeats: 2 }],
    candidates: [
      { candidateId: "c1", studentId: "st1", examRollNumber: "EX-001", studentName: "Aarav Sharma", className: "Class VIII", accessibleSeat: false },
      { candidateId: "c2", studentId: "st2", examRollNumber: "EX-002", studentName: "Diya Nair", className: "Class IX", accessibleSeat: true },
    ],
    interleaveClasses: true,
  });

  const suppDemo = resolveSupplementaryAttemptScore({
    originalMarks: 28,
    supplementaryMarks: 52,
    policy: "HIGHEST_VALID",
    originalPassed: false,
  });

  return [
    {
      schoolCode: "HPA",
      schoolName: "Horizon Public Academy",
      currency: "INR",
      pattern: "WEIGHTED_TERM",
      examName: "Half-Yearly Weighted Examination 2026-27",
      weightedAggregatePct: s1Weighted.percentage,
      calculatedPercentage: s1Calc.percentage,
      overallGrade: s1Calc.overallGrade,
      gpa: s1Calc.gpa,
      resultStatus: s1Calc.status,
      seatingAssignedCount: seatingDemo.seats.length,
      supplementarySelectedMarks: suppDemo.selectedMarks,
      reportCardTemplatesCount: REPORT_CARD_TEMPLATE_PRESETS.length,
      isolatedFromPeers: true,
    },
    {
      schoolCode: "SXI",
      schoolName: "St. Xavier International",
      currency: "INR",
      pattern: "THEORY_PRACTICAL",
      examName: "Senior Secondary Science & Theory Examination 2026-27",
      weightedAggregatePct: s2Calc.percentage,
      calculatedPercentage: s2Calc.percentage,
      overallGrade: s2Calc.overallGrade,
      gpa: s2Calc.gpa,
      resultStatus: s2Calc.status,
      seatingAssignedCount: seatingDemo.seats.length,
      supplementarySelectedMarks: suppDemo.selectedMarks,
      reportCardTemplatesCount: REPORT_CARD_TEMPLATE_PRESETS.length,
      isolatedFromPeers: true,
    },
    {
      schoolCode: "OMH",
      schoolName: "Oakridge Modern High",
      currency: "USD",
      pattern: "COMPETENCY_BASED",
      examName: "Spring GPA & Competency Assessment 2026-27",
      weightedAggregatePct: s3Calc.percentage,
      calculatedPercentage: s3Calc.percentage,
      overallGrade: s3Calc.overallGrade,
      gpa: s3Calc.gpa,
      resultStatus: s3Calc.status,
      seatingAssignedCount: seatingDemo.seats.length,
      supplementarySelectedMarks: suppDemo.selectedMarks,
      reportCardTemplatesCount: REPORT_CARD_TEMPLATE_PRESETS.length,
      isolatedFromPeers: true,
    },
  ];
}

