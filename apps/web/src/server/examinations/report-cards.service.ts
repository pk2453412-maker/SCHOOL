import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  REPORT_CARD_TEMPLATE_PRESETS,
  createReportCardQrHash,
  hashReportCardSnapshot,
  renderReportCardPdfBuffer,
  reportCardTemplateConfigSchema,
  verifyReportCardQrHash,
  type ReportCardRenderSnapshot,
  type ReportCardTemplatePreset,
} from "@arclivo/examinations";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getPrismaClient } from "@arclivo/database/client";
import {
  ExaminationsServiceError,
  assertExaminationBranchAuthorized,
  assertExaminationStudentScope,
  assertTeacherAssignedToExamSubject,
  getExaminationQrSigningSecret,
  getVerifiedGuardianAcademicStudentIds,
  invalidateExaminationCaches,
  nextExaminationSequenceNumber,
  readExaminationsPrivateFileByStorageKey,
  recordExaminationAudit,
  runExaminationsTransaction,
  saveExaminationsPrivateFile,
} from "./examinations-auth";

const remarkUpsertSchema = z.object({
  examinationId: z.string().uuid(),
  studentId: z.string().uuid(),
  subjectId: z.string().uuid().optional().nullable(),
  remarkRole: z.enum(["SUBJECT_TEACHER", "CLASS_TEACHER", "PRINCIPAL"]).default("CLASS_TEACHER"),
  remarkText: z.string().trim().min(2).max(1500),
  coCurricular: z
    .array(
      z.object({
        area: z.string().trim().min(1).max(80),
        rating: z.string().trim().min(1).max(80),
        notes: z.string().trim().max(300).optional(),
      }),
    )
    .default([]),
  approveImmediately: z.boolean().default(false),
});

const templateUpdateSchema = z.object({
  templateKey: z.string().trim().min(2).max(48),
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(300).optional(),
  pageSize: z.enum(["A4", "LETTER"]).default("A4"),
  orientation: z.enum(["PORTRAIT", "LANDSCAPE"]).default("PORTRAIT"),
  themeColorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#4F46E5"),
  layoutConfig: reportCardTemplateConfigSchema,
});

export async function listOrSeedReportCardTemplates() {
  return runExaminationsTransaction(
    ["report_cards.view", "school.exams.view", "school.exams.report_cards.manage_templates"],
    async (tx, scope) => {
      const existing = await tx.reportCardTemplate.findMany({
        where: { schoolId: scope.schoolId, isActive: true },
        orderBy: { name: "asc" },
      });

      if (existing.length < REPORT_CARD_TEMPLATE_PRESETS.length) {
        const existingKeys = new Set(existing.map((e) => e.templateKey));
        for (const preset of REPORT_CARD_TEMPLATE_PRESETS) {
          if (existingKeys.has(preset.templateKey)) continue;
          await tx.reportCardTemplate.create({
            data: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              templateKey: preset.templateKey,
              name: preset.name,
              pageSize: preset.pageSize,
              orientation: preset.orientation,
              themeColorHex: preset.themeColorHex,
              layoutConfig: preset.layoutConfig as unknown as object,
              isSystemPreset: true,
              isActive: true,
            },
          });
        }
        return tx.reportCardTemplate.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          orderBy: { name: "asc" },
        });
      }
      return existing;
    },
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
  );
}

export async function upsertReportCardTemplate(rawInput: unknown) {
  const input = templateUpdateSchema.parse(rawInput);
  return runExaminationsTransaction(
    "school.exams.report_cards.manage_templates",
    async (tx, scope) => {
      const template = await tx.reportCardTemplate.upsert({
        where: {
          schoolId_templateKey: {
            schoolId: scope.schoolId,
            templateKey: input.templateKey.toUpperCase(),
          },
        },
        create: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          templateKey: input.templateKey.toUpperCase(),
          name: input.name,
          pageSize: input.pageSize,
          orientation: input.orientation,
          themeColorHex: input.themeColorHex,
          layoutConfig: input.layoutConfig as unknown as object,
          isSystemPreset: false,
          isActive: true,
        },
        update: {
          name: input.name,
          pageSize: input.pageSize,
          orientation: input.orientation,
          themeColorHex: input.themeColorHex,
          layoutConfig: input.layoutConfig as unknown as object,
          isActive: true,
        },
      });
      await recordExaminationAudit(tx, scope, {
        action: "REPORT_CARD_TEMPLATE_UPDATED",
        entityType: "ReportCardTemplate",
        entityId: template.id,
        metadata: { templateKey: template.templateKey },
      });
      return template;
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function upsertStudentAssessmentRemark(rawInput: unknown) {
  const input = remarkUpsertSchema.parse(rawInput);
  return runExaminationsTransaction(
    ["marks.enter", "school.exams.marks.enter", "school.exams.results.review"],
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: input.examinationId, schoolId: scope.schoolId },
        select: {
          id: true,
          branchId: true,
          academicSessionId: true,
          startDate: true,
          endDate: true,
        },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      if (
        input.remarkRole === "PRINCIPAL" &&
        !scope.permissions.has("school.exams.results.approve") &&
        !scope.hasSchoolWideAccess
      ) {
        throw new ExaminationsServiceError(
          "Only authorized leadership can author principal remarks.",
          403,
          "FORBIDDEN",
        );
      }

      if (input.subjectId) {
        const examSubj = await tx.examinationSubject.findFirst({
          where: { schoolId: scope.schoolId, examinationId: exam.id, subjectId: input.subjectId },
          select: { academicClassId: true, teachingGroupId: true },
        });
        if (examSubj) {
          await assertTeacherAssignedToExamSubject(tx, scope, {
            branchId: exam.branchId,
            academicSessionId: exam.academicSessionId,
            academicClassId: examSubj.academicClassId,
            examinationStartDate: exam.startDate,
            examinationEndDate: exam.endDate,
            teachingGroupId: examSubj.teachingGroupId,
            subjectId: input.subjectId,
          });
        }
      }

      const existing = await tx.studentAssessmentRemark.findFirst({
        where: {
          schoolId: scope.schoolId,
          examinationId: exam.id,
          studentId: input.studentId,
          subjectId: input.subjectId ?? null,
          remarkRole: input.remarkRole,
        },
      });

      const status =
        input.approveImmediately &&
        (scope.hasSchoolWideAccess || scope.permissions.has("school.exams.results.approve"))
          ? "APPROVED"
          : "DRAFT";

      const remark = existing
        ? await tx.studentAssessmentRemark.update({
            where: { id: existing.id },
            data: {
              remarkText: input.remarkText,
              coCurricularJson: input.coCurricular as unknown as object,
              status,
              authoredByEmpId: scope.employeeId ?? existing.authoredByEmpId,
              ...(status === "APPROVED"
                ? { approvedByUserId: scope.actorId, approvedAt: new Date() }
                : {}),
            },
          })
        : await tx.studentAssessmentRemark.create({
            data: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              examinationId: exam.id,
              studentId: input.studentId,
              subjectId: input.subjectId ?? null,
              remarkRole: input.remarkRole,
              coCurricularJson: input.coCurricular as unknown as object,
              remarkText: input.remarkText,
              status,
              authoredByEmpId: scope.employeeId,
              approvedByUserId: status === "APPROVED" ? scope.actorId : null,
              approvedAt: status === "APPROVED" ? new Date() : null,
            },
          });

      return remark;
    },
    { requireFeatureKey: "examinations", allowTeacherAssignedScope: true },
  );
}

export async function generateReportCardsForExamination(rawInput: {
  examinationId: string;
  templateId?: string;
  templateKey?: string;
  studentIds?: string[];
  changeReason?: string;
}) {
  const result = await runExaminationsTransaction(
    ["report_cards.generate", "school.exams.report_cards.generate"],
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: rawInput.examinationId, schoolId: scope.schoolId },
        include: {
          school: { select: { name: true } },
          branch: { select: { id: true, name: true } },
          academicSession: { select: { id: true, name: true } },
        },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      // Only generate report cards from APPROVED or PUBLISHED results — never unapproved drafts
      const activeVersion = await tx.resultVersion.findFirst({
        where: {
          schoolId: scope.schoolId,
          examinationId: exam.id,
          supersededById: null,
          status: { in: ["APPROVED", "PUBLISHED"] },
        },
        orderBy: { versionNumber: "desc" },
      });
      if (!activeVersion) {
        throw new ExaminationsServiceError(
          "An approved or published result version is required before generating report cards.",
          409,
          "RESULT_NOT_APPROVED",
        );
      }

      let template = rawInput.templateId
        ? await tx.reportCardTemplate.findFirst({
            where: { id: rawInput.templateId, schoolId: scope.schoolId, isActive: true },
          })
        : rawInput.templateKey
          ? await tx.reportCardTemplate.findFirst({
              where: {
                schoolId: scope.schoolId,
                templateKey: rawInput.templateKey.toUpperCase(),
                isActive: true,
              },
            })
          : await tx.reportCardTemplate.findFirst({
              where: { schoolId: scope.schoolId, isActive: true },
              orderBy: { createdAt: "asc" },
            });

      if (!template) {
        const preset = REPORT_CARD_TEMPLATE_PRESETS[0]!;
        template = await tx.reportCardTemplate.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            templateKey: preset.templateKey,
            name: preset.name,
            pageSize: preset.pageSize,
            orientation: preset.orientation,
            themeColorHex: preset.themeColorHex,
            layoutConfig: preset.layoutConfig as unknown as object,
            isSystemPreset: true,
            isActive: true,
          },
        });
      }

      const studentResults = await tx.studentExaminationResult.findMany({
        where: {
          schoolId: scope.schoolId,
          resultVersionId: activeVersion.id,
          ...(rawInput.studentIds?.length ? { studentId: { in: rawInput.studentIds } } : {}),
        },
        include: {
          student: { select: { id: true, admissionNumber: true, preferredDisplayName: true } },
          studentEnrollment: { select: { id: true, className: true, sectionName: true } },
          academicClass: { select: { name: true } },
          subjectResults: {
            include: { subject: { select: { code: true, name: true } } },
          },
        },
      });

      if (studentResults.length === 0) {
        throw new ExaminationsServiceError(
          "No eligible student results found in approved version.",
          404,
          "NO_RESULTS",
        );
      }

      const matchedPreset =
        REPORT_CARD_TEMPLATE_PRESETS.find((p) => p.templateKey === template.templateKey) ??
        REPORT_CARD_TEMPLATE_PRESETS[0]!;
      const parsedTemplate = reportCardTemplateConfigSchema.parse({
        templateKey: template.templateKey,
        name: template.name,
        pageSize: "A4",
        orientation: template.orientation === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT",
        themeColorHex: template.themeColorHex,
        layoutConfig: template.layoutConfig,
      });
      const templatePreset: ReportCardTemplatePreset = {
        templateKey: matchedPreset.templateKey,
        name: parsedTemplate.name,
        description: matchedPreset.description,
        pageSize: "A4",
        orientation: parsedTemplate.orientation,
        themeColorHex: parsedTemplate.themeColorHex,
        layoutConfig: {
          showStudentPhoto: parsedTemplate.layoutConfig.showStudentPhoto,
          showAttendanceSummary: parsedTemplate.layoutConfig.showAttendanceSummary,
          showTheoryPracticalSplit: parsedTemplate.layoutConfig.showTheoryPracticalSplit,
          showGradePoints: parsedTemplate.layoutConfig.showGradePoints,
          showCoCurricular: parsedTemplate.layoutConfig.showCoCurricular,
          showRank: parsedTemplate.layoutConfig.showRank,
          showRemarks: parsedTemplate.layoutConfig.showRemarks,
          headerStyle: parsedTemplate.layoutConfig.headerStyle,
          columns: parsedTemplate.layoutConfig.columns,
        },
      };

      const generatedCards = [];
      for (const sr of studentResults) {
        const candidate = await tx.examinationCandidate.findFirst({
          where: { schoolId: scope.schoolId, examinationId: exam.id, studentId: sr.studentId },
          select: { examRollNumber: true },
        });
        const remarks = await tx.studentAssessmentRemark.findMany({
          where: {
            schoolId: scope.schoolId,
            examinationId: exam.id,
            studentId: sr.studentId,
            status: "APPROVED",
          },
        });
        const teacherRemark =
          remarks.find((r) => r.remarkRole === "CLASS_TEACHER")?.remarkText ?? null;
        const principalRemark =
          remarks.find((r) => r.remarkRole === "PRINCIPAL")?.remarkText ?? null;
        const coCurricularItems = remarks.flatMap((r) =>
          Array.isArray(r.coCurricularJson)
            ? (r.coCurricularJson as Array<{ area: string; rating: string }>).map((c) => ({
                area: String(c.area ?? ""),
                rating: String(c.rating ?? ""),
              }))
            : [],
        );

        // Fetch actual daily attendance summary during exam's academic session
        const dailyAttendance = await tx.studentDailyAttendance.findMany({
          where: {
            schoolId: scope.schoolId,
            studentEnrollmentId: sr.studentEnrollmentId,
          },
          select: { status: true },
        });
        const totalAttDays = dailyAttendance.filter((d) => d.status !== "NOT_MARKED").length;
        const presentAttDays = dailyAttendance.filter(
          (d) => d.status === "PRESENT" || d.status === "LATE" || d.status === "HALF_DAY",
        ).length;
        const attendanceSummaryText =
          totalAttDays > 0
            ? `${presentAttDays} / ${totalAttDays} days (${((presentAttDays / totalAttDays) * 100).toFixed(1)}%)`
            : "Attendance summary unavailable for session";

        const promo = await tx.promotionRecommendation.findFirst({
          where: {
            schoolId: scope.schoolId,
            fromSessionId: exam.academicSessionId,
            studentId: sr.studentId,
          },
          select: { status: true },
        });

        // Mark any prior report card revision for this student result superseded
        const priorCards = await tx.reportCard.findMany({
          where: { schoolId: scope.schoolId, studentResultId: sr.id },
          orderBy: { revisionNumber: "desc" },
        });
        const nextRevision = (priorCards[0]?.revisionNumber ?? 0) + 1;
        if (priorCards[0] && !priorCards[0].isSuperseded) {
          await tx.reportCard.update({
            where: { id: priorCards[0].id },
            data: { isSuperseded: true },
          });
        }

        const reportCardNumber = await nextExaminationSequenceNumber(
          tx,
          scope.schoolId,
          "exam_report_cards",
          `RC-${new Date().getUTCFullYear()}-`,
          6,
        );
        const issuedAt = new Date();
        const issuedDateIso = issuedAt.toISOString();

        const snapshot: ReportCardRenderSnapshot = {
          schoolName: exam.school.name,
          branchName: exam.branch.name,
          academicSessionName: exam.academicSession.name,
          examinationName: exam.name,
          reportCardNumber,
          resultVersionNumber: activeVersion.versionNumber,
          revisionNumber: nextRevision,
          issuedDateIso,
          studentName: sr.student.preferredDisplayName,
          admissionNumber: sr.student.admissionNumber,
          examRollNumber: candidate?.examRollNumber ?? null,
          className: sr.studentEnrollment.className || sr.academicClass.name,
          sectionName: sr.studentEnrollment.sectionName,
          overallStatus: sr.status,
          percentage: Number(sr.percentage),
          overallGrade: sr.overallGrade,
          gpa: sr.gpa ? Number(sr.gpa) : null,
          maxMarksTotal: Number(sr.maxMarksTotal),
          obtainedMarksTotal: Number(sr.obtainedMarksTotal),
          attendanceSummaryText,
          teacherRemark,
          principalRemark,
          promotionStatusLabel: promo?.status ?? null,
          coCurricularItems,
          subjects: sr.subjectResults.map((sub) => {
            const breakdown = Array.isArray(sub.componentBreakdown)
              ? (sub.componentBreakdown as Array<{
                  componentCode?: string;
                  obtainedMarks?: number | null;
                }>)
              : [];
            const theoryItem = breakdown.find((c) => /TH|WRIT/i.test(c.componentCode ?? ""));
            const practicalItem = breakdown.find((c) => /PR|LAB|INT/i.test(c.componentCode ?? ""));
            return {
              subjectCode: sub.subject.code,
              subjectName: sub.subject.name,
              maxMarks: Number(sub.maxMarks),
              obtainedMarks: Number(sub.obtainedMarks),
              theoryMarks: theoryItem?.obtainedMarks ?? null,
              practicalMarks: practicalItem?.obtainedMarks ?? null,
              percentage: Number(sub.percentage),
              grade: sub.grade,
              gradePoint: sub.gradePoint ? Number(sub.gradePoint) : null,
              status: sub.status,
            };
          }),
          template: templatePreset,
        };

        const pdfBuffer = await renderReportCardPdfBuffer(snapshot);
        const savedFile = await saveExaminationsPrivateFile({
          tx,
          schoolId: scope.schoolId,
          branchId: exam.branchId,
          bucket: "report-cards",
          originalName: `${reportCardNumber}.pdf`,
          mimeType: "application/pdf",
          data: pdfBuffer,
        });

        const snapshotHash = hashReportCardSnapshot(snapshot);
        const qrVerifyHash = createReportCardQrHash({
          schoolId: scope.schoolId,
          reportCardNumber,
          issuedDateIso,
          overallStatus: sr.status,
          secret: getExaminationQrSigningSecret(),
        });

        const card = await tx.reportCard.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            academicSessionId: exam.academicSessionId,
            branchId: exam.branchId,
            examinationId: exam.id,
            resultVersionId: activeVersion.id,
            studentResultId: sr.id,
            templateId: template.id,
            studentId: sr.studentId,
            studentEnrollmentId: sr.studentEnrollmentId,
            reportCardNumber,
            revisionNumber: nextRevision,
            snapshotData: snapshot as unknown as object,
            snapshotHash,
            qrVerifyHash,
            pdfFileId: savedFile.fileAssetId,
            storageKey: savedFile.storageKey,
            issuedByUserId: scope.actorId,
            issuedAt,
          },
        });

        await tx.reportCardRevision.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            reportCardId: card.id,
            revisionNumber: nextRevision,
            changeReason:
              rawInput.changeReason ??
              (nextRevision === 1
                ? "Initial report card generation"
                : "Revised publication report card"),
            snapshotHash,
            createdById: scope.actorId,
          },
        });

        generatedCards.push(card);
      }

      await recordExaminationAudit(tx, scope, {
        action: "REPORT_CARDS_GENERATED",
        entityType: "Examination",
        entityId: exam.id,
        metadata: { count: generatedCards.length, templateKey: template.templateKey },
      });

      return {
        generatedCount: generatedCards.length,
        cards: generatedCards,
        schoolId: scope.schoolId,
      };
    },
    { requireFeatureKey: "examinations" },
  );

  await invalidateExaminationCaches(result.schoolId);
  return { generatedCount: result.generatedCount, cards: result.cards };
}

export async function listAuthorizedReportCards(filters?: {
  examinationId?: string;
  studentId?: string;
}) {
  return runExaminationsTransaction(
    [
      "report_cards.view",
      "school.exams.view",
      "school.results.view.own",
      "school.results.view.linked",
    ],
    async (tx, scope) => {
      const studentFilter =
        scope.accessMode === "SELF_STUDENT"
          ? { studentId: scope.selfStudentId! }
          : scope.accessMode === "LINKED_GUARDIAN"
            ? { studentId: { in: scope.linkedStudentIds } }
            : filters?.studentId
              ? { studentId: filters.studentId }
              : {};

      const isParentOrStudent =
        scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";

      return tx.reportCard.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(filters?.examinationId ? { examinationId: filters.examinationId } : {}),
          ...studentFilter,
          ...(isParentOrStudent
            ? { resultVersion: { isPublished: true }, isSuperseded: false }
            : {}),
        },
        include: {
          student: { select: { id: true, admissionNumber: true, preferredDisplayName: true } },
          examination: { select: { id: true, code: true, name: true } },
          template: { select: { id: true, templateKey: true, name: true } },
          resultVersion: { select: { versionNumber: true, isPublished: true } },
        },
        orderBy: [{ issuedAt: "desc" }],
        take: 100,
      });
    },
    {
      requireFeatureKey: "examinations",
      allowSuspendedSchoolReadOnly: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function listOwnAuthorizedReportCards() {
  return runExaminationsTransaction(
    "report_cards.view",
    async (tx, scope) => {
      if (scope.accessMode !== "SELF_STUDENT" || !scope.selfStudentId) {
        throw new ExaminationsServiceError(
          "A linked student account is required to view personal report cards.",
          403,
          "FORBIDDEN",
        );
      }

      return tx.reportCard.findMany({
        where: {
          schoolId: scope.schoolId,
          studentId: scope.selfStudentId,
          studentResult: { isPublished: true, status: { not: "WITHHELD" } },
          isSuperseded: false,
          resultVersion: { isPublished: true },
        },
        select: {
          id: true,
          issuedAt: true,
          examination: { select: { name: true } },
          resultVersion: { select: { isPublished: true } },
        },
        orderBy: { issuedAt: "desc" },
        take: 100,
      });
    },
    {
      requireFeatureKey: "examinations",
      allowSuspendedSchoolReadOnly: true,
      allowSelfStudentAccess: true,
      forceSelfStudentAccess: true,
    },
  );
}

export async function listVerifiedGuardianReportCards(rawStudentId: string | null) {
  const studentId = z.uuid().parse(rawStudentId);
  return runExaminationsTransaction(
    ["report_cards.view", "school.results.view.linked"],
    async (tx, scope) => {
      const studentIds = await getVerifiedGuardianAcademicStudentIds(tx, scope);
      if (!studentIds.includes(studentId)) {
        throw new ExaminationsServiceError("Report cards are unavailable for this child.", 404, "REPORT_CARD_NOT_FOUND");
      }
      return tx.reportCard.findMany({
        where: {
          schoolId: scope.schoolId,
          studentId,
          isSuperseded: false,
          storageKey: { not: null },
          studentResult: { isPublished: true, status: { not: "WITHHELD" } },
          resultVersion: { isPublished: true },
        },
        select: { id: true, issuedAt: true, examination: { select: { name: true } } },
        orderBy: { issuedAt: "desc" },
        take: 100,
      });
    },
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true, allowLinkedGuardianAccess: true },
  );
}

async function downloadReportCardPdfForAccess(
  reportCardId: string,
  audience: "authorized" | "student" | "guardian",
) {
  return runExaminationsTransaction(
    audience === "student"
      ? "report_cards.view"
      : audience === "guardian"
        ? ["report_cards.view", "school.results.view.linked"]
        : [
          "report_cards.view",
          "school.exams.view",
          "school.results.view.own",
          "school.results.view.linked",
        ],
    async (tx, scope) => {
      const guardianStudentIds = audience === "guardian"
        ? await getVerifiedGuardianAcademicStudentIds(tx, scope)
        : undefined;
      const card = await tx.reportCard.findFirst({
        where: {
          id: reportCardId,
          schoolId: scope.schoolId,
          ...(audience === "student" || audience === "guardian" ? {
            studentResult: { isPublished: true, status: { not: "WITHHELD" } },
          } : {}),
          ...(guardianStudentIds ? {
            studentId: { in: guardianStudentIds },
            isSuperseded: false,
            resultVersion: { isPublished: true },
          } : {}),
        },
        include: {
          resultVersion: { select: { isPublished: true } },
        },
      });
      if (!card || !card.storageKey) {
        throw new ExaminationsServiceError(
          "Report card PDF not found.",
          404,
          "REPORT_CARD_NOT_FOUND",
        );
      }

      assertExaminationBranchAuthorized(scope, card.branchId);
      assertExaminationStudentScope(scope, card.studentId);

      if (
        (scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN") &&
        card.isSuperseded
      ) {
        throw new ExaminationsServiceError(
          "Superseded report cards are not available in self-service.",
          404,
          "REPORT_CARD_NOT_FOUND",
        );
      }

      if (
        (scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN") &&
        !card.resultVersion.isPublished
      ) {
        throw new ExaminationsServiceError(
          "Draft or unpublished report cards are not released.",
          403,
          "RESULT_NOT_PUBLISHED",
        );
      }

      const buffer = await readExaminationsPrivateFileByStorageKey(scope.schoolId, card.storageKey);
      return {
        filename: `${card.reportCardNumber}.pdf`,
        mimeType: "application/pdf",
        buffer,
      };
    },
    {
      requireFeatureKey: "examinations",
      allowSuspendedSchoolReadOnly: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
      ...(audience === "student" ? { forceSelfStudentAccess: true } : {}),
    },
  );
}

export async function downloadReportCardPdf(reportCardId: string) {
  return downloadReportCardPdfForAccess(reportCardId, "authorized");
}

export async function downloadOwnReportCardPdf(reportCardId: string) {
  return downloadReportCardPdfForAccess(reportCardId, "student");
}

export async function downloadVerifiedGuardianReportCardPdf(reportCardId: string) {
  return downloadReportCardPdfForAccess(z.uuid().parse(reportCardId), "guardian");
}

export async function verifyPublicReportCardQr(input: {
  schoolId: string;
  reportCardNumber: string;
  digest: string;
}) {
  return withTenantTransaction(getPrismaClient(), { schoolId: input.schoolId }, async (tx) => {
    const card = await tx.reportCard.findFirst({
      where: { schoolId: input.schoolId, reportCardNumber: input.reportCardNumber.trim() },
      select: {
        schoolId: true,
        reportCardNumber: true,
        issuedAt: true,
        isSuperseded: true,
        studentResult: { select: { status: true } },
        school: { select: { name: true } },
        examination: { select: { name: true } },
        resultVersion: { select: { isPublished: true, versionNumber: true } },
      },
    });
    if (!card || !card.resultVersion.isPublished) {
      return { verified: false, reason: "Report card number not found or unpublished." };
    }
    const valid = verifyReportCardQrHash({
      schoolId: card.schoolId,
      reportCardNumber: card.reportCardNumber,
      issuedDateIso: card.issuedAt.toISOString(),
      overallStatus: card.studentResult.status,
      digest: input.digest,
      secret: getExaminationQrSigningSecret(),
    });
    if (!valid) {
      return { verified: false, reason: "Verification signature mismatch." };
    }
    // Strictly non-PII minimal metadata
    return {
      verified: true,
      reportCardNumber: card.reportCardNumber,
      schoolName: card.school.name,
      examinationName: card.examination.name,
      resultVersionNumber: card.resultVersion.versionNumber,
      isSuperseded: card.isSuperseded,
      overallStatus: card.studentResult.status,
      issuedDate: card.issuedAt.toISOString().slice(0, 10),
    };
  });
}
