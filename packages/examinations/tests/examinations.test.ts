import { describe, expect, it } from "vitest";
import {
  allocateExaminationSeating,
  assignOptionalClassRanks,
  assertResultVersionApprovable,
  assertResultVersionPublishable,
  assertValidExamLifecycleTransition,
  buildExaminationAnalytics,
  buildPromotionRecommendationFromResult,
  calculateGpaFromSubjects,
  calculateStudentExaminationResult,
  calculateWeightedTermPercentage,
  createAdmitCardQrHash,
  createReportCardQrHash,
  evaluateExamCandidateEligibility,
  EXAMINATIONS_QUEUE_NAME,
  executeExaminationsBackgroundJob,
  exportTabulationRegisterCsv,
  parseMarksCsv,
  PERCENTAGE_STANDARD_DEFAULT_BANDS,
  REPORT_CARD_TEMPLATE_PRESETS,
  renderAdmitCardPdfBuffer,
  renderReportCardPdfBuffer,
  renderSeatingPlanPdfBuffer,
  resolveSupplementaryAttemptScore,
  solveExaminationSchedule,
  validateExamScheduleEntries,
  validateGraceMarksApplication,
  validateGradingScaleBands,
  validateInvigilatorAssignment,
  validateMarksEntryMutation,
  validateSubjectAssessmentComponents,
  verifyAdmitCardQrHash,
  verifyReportCardQrHash,
} from "../src/index";

describe("@arclivo/examinations Core Engine", () => {
  it("validates terms, assessment component totals, scheduling conflicts, auto-solver, seating limits, and leave-aware invigilators", async () => {
    validateSubjectAssessmentComponents({
      subjectCode: "SCI",
      subjectMaxMarks: 100,
      subjectPassingMarks: 33,
      components: [
        { code: "TH", name: "Theory", maxMarks: 70, passingMarks: 23, weightBps: 7000 },
        { code: "PR", name: "Practical", maxMarks: 20, passingMarks: 7, weightBps: 2000 },
        { code: "IA", name: "Internal Assessment", maxMarks: 10, passingMarks: 3, weightBps: 1000 },
      ],
    });

    // Reject duplicate component double-counting
    expect(() =>
      validateSubjectAssessmentComponents({
        subjectCode: "MATH",
        subjectMaxMarks: 100,
        subjectPassingMarks: 33,
        components: [
          { code: "TH", name: "Theory", maxMarks: 50, weightBps: 5000 },
          { code: "TH", name: "Theory Duplicate", maxMarks: 50, weightBps: 5000 },
        ],
      }),
    ).toThrow(/Duplicate/);

    // Hard schedule conflict detection + infeasible solver diagnosis
    const conflictRes = validateExamScheduleEntries({
      examStartDateIso: "2027-03-01",
      examEndDateIso: "2027-03-10",
      holidayDateIsos: new Set(["2027-03-03"]),
      roomsById: new Map([["r1", { roomId: "r1", roomName: "Hall A", examCapacity: 30 }]]),
      entries: [
        {
          examinationSubjectId: "es-1",
          academicClassId: "c1",
          subjectId: "s1",
          examinationRoomId: "r1",
          examDateIso: "2027-03-03",
          startMinute: 540,
          endMinute: 720,
          candidateCount: 35,
        },
        {
          examinationSubjectId: "es-2",
          academicClassId: "c1",
          subjectId: "s2",
          examinationRoomId: "r1",
          examDateIso: "2027-03-03",
          startMinute: 600,
          endMinute: 720,
          candidateCount: 25,
        },
      ],
    });
    expect(conflictRes.valid).toBe(false);
    expect(conflictRes.conflicts.some((c) => c.code === "HOLIDAY_CONFLICT")).toBe(true);
    expect(conflictRes.conflicts.some((c) => c.code === "ROOM_CAPACITY_EXCEEDED")).toBe(true);
    expect(conflictRes.conflicts.some((c) => c.code === "CLASS_OVERLAP")).toBe(true);

    const solved = solveExaminationSchedule({
      subjectsToSchedule: [
        { examinationSubjectId: "es-1", academicClassId: "c1", subjectId: "s1", durationMinutes: 180, candidateCount: 25 },
        { examinationSubjectId: "es-2", academicClassId: "c1", subjectId: "s2", durationMinutes: 180, candidateCount: 25 },
      ],
      availableDates: ["2027-03-01", "2027-03-02", "2027-03-03"],
      holidayDateIsos: new Set(["2027-03-02"]),
      dailySlots: [{ sessionSlot: "MORNING", startMinute: 540, endMinute: 720 }],
      rooms: [{ roomId: "r1", roomName: "Hall A", examCapacity: 30 }],
    });
    expect(solved.status).toBe("SOLVED");
    expect(solved.scheduled.map((s) => s.examDateIso)).not.toContain("2027-03-02");

    // Eligibility never blocks strictly for unpaid fees
    expect(
      evaluateExamCandidateEligibility({
        student: {
          studentId: "st1",
          studentEnrollmentId: "enr1",
          studentStatus: "ACTIVE",
          enrollmentStatus: "ACTIVE",
          enrollmentDate: new Date("2026-04-01"),
          hasFeeDues: true,
          enrolledSubjectIds: new Set(["s1"]),
          requiredSubjectId: "s1",
        },
        examStartDate: new Date("2027-03-01"),
      }).eligible,
    ).toBe(true);

    // Seating enforces room limits & invigilator blocks approved leave
    const seating = allocateExaminationSeating({
      rooms: [{ roomId: "r1", roomCode: "H1", roomName: "Hall 1", examCapacity: 2, rowsCount: 2, columnsCount: 2, accessibleSeats: 1 }],
      candidates: [
        { candidateId: "c1", studentId: "st1", examRollNumber: "ANN-01", studentName: "Aarav", className: "VIII", accessibleSeat: false },
        { candidateId: "c2", studentId: "st2", examRollNumber: "ANN-02", studentName: "Diya", className: "IX", accessibleSeat: true },
        { candidateId: "c3", studentId: "st3", examRollNumber: "ANN-03", studentName: "Kabir", className: "VIII", accessibleSeat: false },
      ],
      interleaveClasses: true,
    });
    expect(seating.seats).toHaveLength(2);
    expect(seating.unassignedCandidates).toHaveLength(1);
    const seatingPdf = await renderSeatingPlanPdfBuffer({ schoolName: "SPS", examName: "Annual", seats: seating.seats });
    expect(seatingPdf.subarray(0, 4).toString("utf8")).toBe("%PDF");

    const invigFail = validateInvigilatorAssignment({
      employeeId: "emp-1",
      employeeBranchId: "b1",
      scheduleBranchId: "b1",
      examDateIso: "2027-03-01",
      startMinute: 540,
      endMinute: 720,
      approvedLeaveDates: new Set(["2027-03-01"]),
      existingDuties: [],
      targetRoomId: "r1",
    });
    expect(invigFail.ok).toBe(false);
  });

  it("enforces marks bounds, weighted math across differing maxMarks, grading bands, GPA, incomplete distinction, and approvals", () => {
    expect(() =>
      validateMarksEntryMutation({
        obtainedMarks: 105,
        maxMarks: 100,
        allowNegative: false,
        attendanceStatus: "PRESENT",
        isEntryLocked: false,
        submissionStatus: "DRAFT",
      }),
    ).toThrow(/exceed component maximum/);

    expect(() =>
      validateMarksEntryMutation({
        obtainedMarks: -2,
        maxMarks: 100,
        allowNegative: false,
        attendanceStatus: "PRESENT",
        isEntryLocked: false,
        submissionStatus: "DRAFT",
      }),
    ).toThrow(/Negative/);

    expect(() =>
      validateMarksEntryMutation({
        obtainedMarks: 80,
        maxMarks: 100,
        allowNegative: false,
        attendanceStatus: "PRESENT",
        isEntryLocked: true,
        submissionStatus: "LOCKED",
      }),
    ).toThrow(/Locked/);

    // Section 33 exact weighted math across differing maxMarks (UT 20/25 = 80%, HY 60/80 = 75%, Annual 90/100 = 90%) -> 83.5%
    const weighted = calculateWeightedTermPercentage([
      { termCode: "UT1", weightBps: 2000, obtainedMarks: 20, maxMarks: 25 },
      { termCode: "HY", weightBps: 3000, obtainedMarks: 60, maxMarks: 80 },
      { termCode: "ANN", weightBps: 5000, obtainedMarks: 90, maxMarks: 100 },
    ]);
    expect(weighted.percentage).toBe(83.5);

    validateGradingScaleBands(PERCENTAGE_STANDARD_DEFAULT_BANDS);

    // Result calculation with Theory+Practical passing criteria + GPA
    const calcPass = calculateStudentExaminationResult({
      studentId: "st-pass",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      gpaEnabled: true,
      subjects: [
        {
          examinationSubjectId: "es-sci",
          subjectId: "sci",
          subjectCode: "SCI",
          subjectName: "Science",
          isCompulsory: true,
          requiresComponentPass: true,
          maxMarks: 100,
          passingMarks: 33,
          weightBps: 10000,
          components: [
            { componentId: "c1", componentCode: "TH", componentName: "Theory", kind: "WRITTEN", maxMarks: 70, passingMarks: 23, weightBps: 7000, obtainedMarks: 60, graceMarks: 0, attendanceStatus: "PRESENT" },
            { componentId: "c2", componentCode: "PR", componentName: "Practical", kind: "PRACTICAL", maxMarks: 30, passingMarks: 10, weightBps: 3000, obtainedMarks: 25, graceMarks: 0, attendanceStatus: "PRESENT" },
          ],
        },
      ],
    });
    expect(calcPass.status).toBe("PASS");
    expect(calcPass.percentage).toBe(85);
    expect(calcPass.overallGrade).toBe("A");
    expect(calcPass.gpa).toBe(9);

    // Missing compulsory marks remain INCOMPLETE rather than failed or zeroed
    const calcIncomplete = calculateStudentExaminationResult({
      studentId: "st-inc",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [
        {
          examinationSubjectId: "es-sci",
          subjectId: "sci",
          subjectCode: "SCI",
          subjectName: "Science",
          isCompulsory: true,
          requiresComponentPass: true,
          maxMarks: 100,
          passingMarks: 33,
          weightBps: 10000,
          components: [
            { componentId: "c1", componentCode: "TH", componentName: "Theory", kind: "WRITTEN", maxMarks: 100, passingMarks: 33, weightBps: 10000, obtainedMarks: null, graceMarks: 0, attendanceStatus: "NOT_MARKED" },
          ],
        },
      ],
    });
    expect(calcIncomplete.status).toBe("INCOMPLETE");

    // Credit-weighted GPA + Grace moderation + Supplementary + Ranks + Approval/Publication gates
    expect(
      calculateGpaFromSubjects({
        subjects: [
          { gradePoint: 9, credits: 4, status: "PASS" },
          { gradePoint: 8, credits: 2, status: "PASS" },
        ],
        creditWeighted: true,
      }),
    ).toBe(8.67);

    expect(
      validateGraceMarksApplication({
        originalObtainedMarks: 31,
        proposedGraceMarks: 2,
        subjectMaxMarks: 100,
        policyMaxGracePerSubject: 3,
        reason: "Reviewed academic committee grace moderation",
      }).effectiveObtainedMarks,
    ).toBe(33);

    expect(
      resolveSupplementaryAttemptScore({
        originalMarks: 24,
        supplementaryMarks: 52,
        policy: "HIGHEST_VALID",
        originalPassed: false,
      }).source,
    ).toBe("SUPPLEMENTARY");

    const ranks = assignOptionalClassRanks([
      calcPass,
      calcIncomplete,
    ]);
    expect(ranks.get("st-pass")).toBe(1);
    expect(ranks.has("st-inc")).toBe(false);

    expect(() => assertValidExamLifecycleTransition("RESULT_CALCULATED", "RESULT_PUBLISHED")).toThrow(/Invalid/);
    expect(() =>
      assertResultVersionApprovable({
        resultStatus: "CALCULATED",
        versionHash: calcPass.resultHash,
        unresolvedIncompleteSubmissionsCount: 1,
      }),
    ).toThrow();
    expect(() =>
      assertResultVersionPublishable({
        resultVersionStatus: "CALCULATED",
        hasAuthorizedApprovals: false,
      }),
    ).toThrow(/approval/i);
    expect(
      buildPromotionRecommendationFromResult({
        overallResultStatus: "PASS",
        compulsorySubjectsPassed: true,
        isFinalGraduatingGrade: false,
      }).recommendedStatus,
    ).toBe("RECOMMENDED_FOR_PROMOTION");
  });

  it("supports all 10 report card PDF templates, admit cards, QR hashes, formula-safe CSV imports/exports, analytics, and BullMQ contracts", async () => {
    expect(REPORT_CARD_TEMPLATE_PRESETS).toHaveLength(10);

    const admitBuf = await renderAdmitCardPdfBuffer({
      schoolName: "Springfield Public School",
      branchName: "Main Campus",
      academicSessionName: "2026-27",
      examName: "Annual Examination 2027",
      cardNumber: "ADM-2027-0001",
      studentName: "Aarav Sharma",
      admissionNumber: "00105",
      examRollNumber: "ANN-2027-0042",
      className: "Class VIII",
      sectionName: "A",
      roomSummary: "Hall 1 (Seat A-01)",
      instructions: "Carry school ID card 20 minutes before reporting time.",
      subjects: [{ subjectCode: "SCI", subjectName: "Science", examDateIso: "2027-03-05", timeSlot: "09:00-12:00", roomName: "Hall 1" }],
    });
    expect(admitBuf.subarray(0, 4).toString("utf8")).toBe("%PDF");

    const admitDigest = createAdmitCardQrHash({ schoolId: "s1", cardNumber: "ADM-2027-0001", issuedDateIso: "2027-02-20", secret: "sec" });
    expect(verifyAdmitCardQrHash({ schoolId: "s1", cardNumber: "ADM-2027-0001", issuedDateIso: "2027-02-20", digest: admitDigest, secret: "sec" })).toBe(true);

    // Render every single one of the 10 templates
    for (const preset of REPORT_CARD_TEMPLATE_PRESETS) {
      const pdf = await renderReportCardPdfBuffer({
        schoolName: "Springfield Public School",
        branchName: "Main Campus",
        academicSessionName: "2026-27",
        examinationName: "Annual Consolidated 2027",
        reportCardNumber: `RC-2027-${preset.templateKey}`,
        resultVersionNumber: 1,
        revisionNumber: 1,
        issuedDateIso: "2027-03-31T00:00:00Z",
        studentName: "Diya Nair",
        admissionNumber: "00421",
        examRollNumber: "ANN-0042",
        className: "Class VIII",
        sectionName: "A",
        maxMarksTotal: 100,
        obtainedMarksTotal: 88,
        percentage: 88,
        overallGrade: "A",
        gpa: 9,
        overallStatus: "PASS",
        attendanceSummaryText: "210 / 220 days (95.45%)",
        teacherRemark: "Consistent analytical work.",
        principalRemark: "Promoted with distinction.",
        promotionStatusLabel: "Promoted to Class IX",
        coCurricularItems: [{ area: "Robotics Club", rating: "A" }],
        subjects: [{ subjectName: "Mathematics", maxMarks: 100, obtainedMarks: 88, percentage: 88, grade: "A", gradePoint: 9, status: "PASS" }],
        template: preset,
      });
      expect(pdf.subarray(0, 4).toString("utf8")).toBe("%PDF");
    }

    const rcDigest = createReportCardQrHash({ schoolId: "s1", reportCardNumber: "RC-1", issuedDateIso: "2027-03-31", overallStatus: "PASS", secret: "sec" });
    expect(verifyReportCardQrHash({ schoolId: "s1", reportCardNumber: "RC-1", issuedDateIso: "2027-03-31", overallStatus: "PASS", digest: rcDigest, secret: "sec" })).toBe(true);

    // CSV formula defense & leading zero preservation
    const imported = parseMarksCsv(
      `admission_number,exam_roll_number,subject_code,component_code,obtained_marks,assessment_status,remarks\n"00105","ANN-001","MATH","TH","92.5","PRESENT","Good"\n"=CMD()","ANN-002","MATH","TH","50","PRESENT","Formula"`,
    );
    expect(imported[0]?.admissionNumber).toBe("00105");
    expect(imported[1]?.errors.length).toBeGreaterThan(0);

    const exportedCsv = exportTabulationRegisterCsv([
      { admissionNumber: "00105", studentName: "=Malicious", className: "VIII", obtainedTotal: 92.5, maxTotal: 100, percentage: 92.5, overallGrade: "A+", status: "PASS" },
    ]);
    expect(exportedCsv).toContain("'=Malicious");

    const analytics = buildExaminationAnalytics([
      {
        studentId: "st1",
        className: "VIII",
        sectionName: "A",
        percentage: 80,
        overallGrade: "A",
        status: "PASS",
        subjectResults: [{ subjectCode: "SCI", subjectName: "Science", obtainedMarks: 80, maxMarks: 100, percentage: 80, status: "PASS", isMissingAssessment: false }],
      },
      {
        studentId: "st2",
        className: "VIII",
        sectionName: "A",
        percentage: 0,
        overallGrade: null,
        status: "INCOMPLETE",
        subjectResults: [{ subjectCode: "SCI", subjectName: "Science", obtainedMarks: 0, maxMarks: 100, percentage: 0, status: "INCOMPLETE", isMissingAssessment: true }],
      },
    ]);
    expect(analytics.evaluatedDenominator).toBe(1);
    expect(analytics.subjectAverages[0]?.averagePercentage).toBe(80); // Never dragged down to 40 by missing student

    expect(EXAMINATIONS_QUEUE_NAME).toBe("arclivo-examinations");
    const jobRes = await executeExaminationsBackgroundJob("exams.calculate-results", {
      schoolId: "11111111-1111-4111-8111-111111111111",
      examinationId: "22222222-2222-4222-8222-222222222222",
      actorUserId: "33333333-3333-4333-8333-333333333333",
      idempotencyKey: "calc-001",
      requestedAtIso: "2027-03-20T00:00:00Z",
    });
    expect(jobRes.status).toBe("COMPLETED");
  });
});
