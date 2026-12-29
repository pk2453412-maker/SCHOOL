import "server-only";
import { randomUUID } from "node:crypto";
import {
  calculateCompensationBreakdownMinor,
  convertCandidateSchema,
  DEFAULT_ONBOARDING_TASKS,
  employmentOfferInputSchema,
  employmentOfferTransitionSchema,
  findDuplicateEmployeeCandidates,
  formatEmployeeCode,
  generateOfferLetterPdf,
  isValidOfferTransition,
  isValidRecruitmentStageTransition,
  normalizePersonName,
  normalizePhoneDigits,
  onboardingTaskUpdateSchema,
  recruitmentCandidateStageSchema,
  recruitmentFeedbackSchema,
  recruitmentInterviewSchema,
  recruitmentRequisitionSchema,
  type EmployeeLifecycleStatus,
  type EmploymentOfferStatus,
  type OfferLetterSnapshot,
  type RecruitmentPipelineStage,
} from "@arclivo/hrms";
import {
  createEmployeePrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  resolveEmployeePrivateStoragePath,
} from "@arclivo/storage";
import {
  allocateHrmsSequence,
  assertEmployeeBranchAuthorized,
  HrmsServiceError,
  invalidateHrmsWorkspaceCaches,
  recordHrmsAudit,
  runHrmsTransaction,
  writeHrmsPrivateFile,
} from "./hrms-auth";
import { assertHrmsFeatureEnabled, commitOrReleaseEmployeeCapacityInTx, reserveEmployeeCapacityInTx } from "./hrms-capacity";
import { loadAuthorizedEmployeeRowInTx, provisionEmployeeErpAccountInTx } from "./hrms-employee.service";
import { ensureHrmsSchoolDefaultsInTx } from "./hrms-org.service";

const RECRUITMENT_CANDIDATE_STAGES: RecruitmentPipelineStage[] = [
  "APPLIED",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW_SCHEDULED",
  "INTERVIEW_COMPLETED",
  "SELECTED",
  "OFFER_PENDING",
  "OFFER_SENT",
  "OFFER_ACCEPTED",
  "ONBOARDING",
  "HIRED",
  "REJECTED",
  "WITHDRAWN",
];

export async function getRecruitmentDashboardOverview() {
  return runHrmsTransaction("hr.recruitment.view", async (tx, scope) => {
    const [reqCount, jobCount, appCount, candBreakdown, interviewsScheduled, offersIssued, onboardings] =
      await Promise.all([
        tx.$queryRaw<Array<{ cnt: number }>>`
          SELECT COUNT(*)::int AS "cnt" FROM "recruitment_requisitions" WHERE "school_id" = ${scope.schoolId}::uuid
        `,
        tx.$queryRaw<Array<{ cnt: number }>>`
          SELECT COUNT(*)::int AS "cnt" FROM "job_openings"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "is_open" = true AND "archived_at" IS NULL
        `.catch(() => [{ cnt: 0 }]),
        tx.$queryRaw<Array<{ cnt: number }>>`
          SELECT COUNT(*)::int AS "cnt" FROM "career_applications" WHERE "school_id" = ${scope.schoolId}::uuid
        `.catch(() => [{ cnt: 0 }]),
        Promise.all(
          RECRUITMENT_CANDIDATE_STAGES.map(async (stage) => ({
            stage,
            cnt: await tx.recruitmentCandidate.count({
              where: { schoolId: scope.schoolId, stage },
            }),
          })),
        ),
        tx.$queryRaw<Array<{ cnt: number }>>`
          SELECT COUNT(*)::int AS "cnt"
          FROM "recruitment_interviews"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "status" = 'SCHEDULED'
        `,
        tx.$queryRaw<Array<{ cnt: number }>>`
          SELECT COUNT(*)::int AS "cnt"
          FROM "employment_offers"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "status"::text IN ('ISSUED', 'ACCEPTED')
        `,
        tx.$queryRaw<Array<{ cnt: number }>>`
          SELECT COUNT(*)::int AS "cnt"
          FROM "employee_onboardings"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "status" = 'IN_PROGRESS'
        `,
      ]);

    const stageCounts: Record<string, number> = {};
    let totalCandidates = 0;
    for (const row of candBreakdown) {
      stageCounts[row.stage] = row.cnt;
      totalCandidates += row.cnt;
    }

    return {
      requisitionsCount: Number(reqCount[0]?.cnt ?? 0),
      openJobPositions: Number(jobCount[0]?.cnt ?? 0),
      careerApplicationsTotal: Number(appCount[0]?.cnt ?? 0),
      totalCandidates,
      stageCounts,
      scheduledInterviews: Number(interviewsScheduled[0]?.cnt ?? 0),
      offersIssuedOrAccepted: Number(offersIssued[0]?.cnt ?? 0),
      activeOnboardings: Number(onboardings[0]?.cnt ?? 0),
    };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function listRequisitionsAndOpenings() {
  return runHrmsTransaction("hr.recruitment.view", async (tx, scope) => {
    const items = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT r."id"::text, r."requisition_code", r."position_title", r."vacancies", r."employment_type"::text,
             r."required_qualification", r."min_experience_years", r."compensation_band_summary",
             r."approval_status", r."linked_job_opening_id"::text, r."application_deadline"::text,
             d."name" AS "department_name", g."name" AS "designation_name", b."name" AS "branch_name",
             j."status"::text AS "job_opening_cms_status"
      FROM "recruitment_requisitions" r
      LEFT JOIN "hr_departments" d ON d."id" = r."department_id" AND d."school_id" = r."school_id"
      LEFT JOIN "hr_designations" g ON g."id" = r."designation_id" AND g."school_id" = r."school_id"
      LEFT JOIN "branches" b ON b."id" = r."branch_id" AND b."school_id" = r."school_id"
      LEFT JOIN "job_openings" j ON j."id" = r."linked_job_opening_id" AND j."school_id" = r."school_id"
      WHERE r."school_id" = ${scope.schoolId}::uuid
      ORDER BY r."created_at" DESC
    `;
    return { items };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function createRecruitmentRequisition(rawInput: unknown) {
  const parsed = recruitmentRequisitionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid recruitment requisition payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.recruitment.manage", async (tx, scope) => {
    if (input.branchId) assertEmployeeBranchAuthorized(scope, input.branchId);
    const seqNum = await allocateHrmsSequence(tx, scope, { seriesKey: "HRMS_REQ", prefix: "REQ", padding: 5 });
    const reqCode = `REQ-${new Date().getFullYear()}-${String(seqNum).padStart(4, "0")}`;
    const reqId = randomUUID();
    let jobOpeningId: string | null = null;

    if (input.createDraftJobOpening) {
      jobOpeningId = randomUUID();
      const slug = `${reqCode.toLowerCase()}-${input.positionTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
      await tx.$executeRaw`
        INSERT INTO "job_openings" (
          "id", "school_id", "branch_id", "title", "slug", "department", "employment_type",
          "required_qualifications", "experience_requirement", "description", "application_deadline", "status"
        )
        VALUES (
          ${jobOpeningId}::uuid, ${scope.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.positionTitle},
          ${slug}, 'School Hiring', ${input.employmentType}, ${input.requiredQualification},
          ${`${input.minExperienceYears}+ years`}, ${input.description},
          ${input.applicationDeadline ?? null}::date, 'DRAFT'::"CmsContentStatus"
        )
      `.catch(() => {
        jobOpeningId = null;
      });
    }

    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "recruitment_requisitions" (
        "id", "school_id", "requisition_code", "position_title", "department_id", "designation_id",
        "branch_id", "vacancies", "employment_type", "required_qualification", "min_experience_years",
        "compensation_band_summary", "description", "hiring_manager_employee_id", "application_deadline",
        "approval_status", "linked_job_opening_id"
      )
      VALUES (
        ${reqId}::uuid, ${scope.schoolId}::uuid, ${reqCode}, ${input.positionTitle}, ${input.departmentId ?? null}::uuid,
        ${input.designationId ?? null}::uuid, ${input.branchId ?? null}::uuid, ${input.vacancies},
        ${input.employmentType}::"EmploymentType", ${input.requiredQualification}, ${input.minExperienceYears},
        ${input.compensationBandSummary ?? null}, ${input.description}, ${input.hiringManagerEmployeeId ?? null}::uuid,
        ${input.applicationDeadline ?? null}::date, 'APPROVED', ${jobOpeningId}::uuid
      )
      RETURNING "id"::text, "requisition_code", "position_title", "approval_status", "linked_job_opening_id"::text
    `;

    return rows[0];
  });
}

export async function syncCareerApplicationsIntoPipeline() {
  return runHrmsTransaction("hr.recruitment.manage", async (tx, scope) => {
    const apps = await tx.$queryRaw<
      Array<{
        id: string;
        job_opening_id: string;
        reference_code: string;
        applicant_name: string;
        email: string;
        phone: string;
        qualifications: string;
        resume_asset_id: string | null;
      }>
    >`
      SELECT ca."id"::text, ca."job_opening_id"::text, ca."reference_code", ca."applicant_name",
             ca."email", ca."phone", ca."qualifications", ca."resume_asset_id"::text
      FROM "career_applications" ca
      LEFT JOIN "recruitment_candidates" rc
        ON rc."career_application_id" = ca."id" AND rc."school_id" = ca."school_id"
      WHERE ca."school_id" = ${scope.schoolId}::uuid AND rc."id" IS NULL
      ORDER BY ca."created_at" ASC
      LIMIT 100
    `.catch(() => []);

    let imported = 0;
    for (const app of apps) {
      const reqRows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"::text FROM "recruitment_requisitions"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "linked_job_opening_id" = ${app.job_opening_id}::uuid
        LIMIT 1
      `;
      await tx.$executeRaw`
        INSERT INTO "recruitment_candidates" (
          "id", "school_id", "requisition_id", "career_application_id", "candidate_code",
          "full_name", "email", "phone", "qualifications_summary", "resume_asset_id", "stage"
        )
        VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${reqRows[0]?.id ?? null}::uuid, ${app.id}::uuid,
          ${`CAN-${app.reference_code}`.slice(0, 48)}, ${app.applicant_name}, ${app.email}, ${app.phone},
          ${app.qualifications.slice(0, 380)}, ${app.resume_asset_id ?? null}::uuid, 'APPLIED'::"RecruitmentPipelineStage"
        )
        ON CONFLICT ("school_id", "career_application_id") DO NOTHING
      `;
      imported += 1;
    }

    return { importedFromCareerApplications: imported };
  });
}

export async function listCandidatesPipeline(params?: { requisitionId?: string; stage?: string; search?: string }) {
  return runHrmsTransaction("hr.recruitment.view", async (tx, scope) => {
    const searchLike = params?.search?.trim() ? `%${params.search.trim().toLowerCase()}%` : null;
    const items = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT c."id"::text, c."candidate_code", c."full_name", c."email", c."phone",
             c."qualifications_summary", c."experience_years", c."stage"::text,
             c."converted_employee_id"::text, c."converted_at"::text, c."created_at"::text,
             r."position_title", r."requisition_code"
      FROM "recruitment_candidates" c
      LEFT JOIN "recruitment_requisitions" r ON r."id" = c."requisition_id" AND r."school_id" = c."school_id"
      WHERE c."school_id" = ${scope.schoolId}::uuid
        AND (${params?.requisitionId ?? null}::uuid IS NULL OR c."requisition_id" = ${params?.requisitionId ?? null}::uuid)
        AND (${params?.stage ?? null}::text IS NULL OR c."stage"::text = ${params?.stage ?? null}::text)
        AND (
          ${searchLike}::text IS NULL
          OR LOWER(c."full_name") LIKE ${searchLike}::text
          OR LOWER(c."email") LIKE ${searchLike}::text
          OR LOWER(c."candidate_code") LIKE ${searchLike}::text
        )
      ORDER BY c."updated_at" DESC
    `;
    return { items };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function createManualCandidate(input: {
  requisitionId?: string | null;
  fullName: string;
  email: string;
  phone: string;
  qualificationsSummary?: string | null;
  experienceYears?: number;
}) {
  return runHrmsTransaction("hr.recruitment.manage", async (tx, scope) => {
    const seqNum = await allocateHrmsSequence(tx, scope, { seriesKey: "HRMS_CAND", prefix: "CAN", padding: 6 });
    const candCode = `CAN-${String(seqNum).padStart(5, "0")}`;
    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "recruitment_candidates" (
        "id", "school_id", "requisition_id", "candidate_code", "full_name", "email", "phone",
        "qualifications_summary", "experience_years", "stage"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${input.requisitionId ?? null}::uuid, ${candCode},
        ${input.fullName.trim()}, ${input.email.trim()}, ${input.phone.trim()},
        ${input.qualificationsSummary ?? null}, ${input.experienceYears ?? 0}, 'APPLIED'::"RecruitmentPipelineStage"
      )
      RETURNING "id"::text, "candidate_code", "full_name", "stage"::text
    `;
    return rows[0];
  });
}

export async function transitionCandidatePipelineStage(candidateId: string, rawInput: unknown) {
  const parsed = recruitmentCandidateStageSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid candidate transition payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.recruitment.manage", async (tx, scope) => {
    const cands = await tx.$queryRaw<Array<{ id: string; stage: RecruitmentPipelineStage }>>`
      SELECT "id"::text, "stage"::text
      FROM "recruitment_candidates"
      WHERE "id" = ${candidateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    const cand = cands[0];
    if (!cand) throw new HrmsServiceError("Candidate not found.", 404, "CANDIDATE_NOT_FOUND");
    if (!isValidRecruitmentStageTransition(cand.stage, input.stage)) {
      throw new HrmsServiceError(`Stage transition from ${cand.stage} to ${input.stage} is not allowed.`, 409, "INVALID_STAGE_TRANSITION");
    }

    const updated = await tx.$queryRaw<Array<Record<string, unknown>>>`
      UPDATE "recruitment_candidates"
      SET "stage" = ${input.stage}::"RecruitmentPipelineStage",
          "internal_notes" = COALESCE(${input.internalNotes ?? null}, "internal_notes"),
          "assigned_reviewer_user_id" = COALESCE(${input.assignedReviewerUserId ?? null}::uuid, "assigned_reviewer_user_id"),
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${candidateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      RETURNING "id"::text, "stage"::text, "candidate_code"
    `;
    return updated[0];
  });
}

export async function scheduleCandidateInterview(candidateId: string, rawInput: unknown) {
  const parsed = recruitmentInterviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid interview schedule payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.recruitment.manage", async (tx, scope) => {
    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "recruitment_interviews" (
        "id", "school_id", "candidate_id", "round_name", "scheduled_at", "interview_type",
        "location_or_link", "interviewer_user_ids", "evaluation_criteria", "created_by_user_id"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${candidateId}::uuid, ${input.roundName}, ${input.scheduledAt}::timestamptz,
        ${input.interviewType}, ${input.locationOrLink ?? null},
        ${JSON.stringify(input.interviewerUserIds)}::jsonb, ${JSON.stringify(input.evaluationCriteria)}::jsonb, ${scope.actorId}::uuid
      )
      RETURNING "id"::text, "round_name", "scheduled_at"::text, "status"
    `;

    await tx.$executeRaw`
      UPDATE "recruitment_candidates"
      SET "stage" = 'INTERVIEW_SCHEDULED'::"RecruitmentPipelineStage", "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${candidateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        AND "stage"::text IN ('APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW_COMPLETED')
    `;
    return rows[0];
  });
}

export async function submitInterviewFeedbackRecord(interviewId: string, rawInput: unknown) {
  const parsed = recruitmentFeedbackSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid interview feedback payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.recruitment.manage", async (tx, scope) => {
    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "recruitment_interview_feedback" (
        "id", "school_id", "interview_id", "interviewer_user_id", "rating", "recommendation", "private_notes"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${interviewId}::uuid, ${scope.actorId}::uuid,
        ${input.rating}, ${input.recommendation}, ${input.privateNotes}
      )
      RETURNING "id"::text, "rating", "recommendation", "created_at"::text
    `;

    await tx.$executeRaw`
      UPDATE "recruitment_interviews"
      SET "status" = 'COMPLETED'
      WHERE "id" = ${interviewId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;
    return rows[0];
  });
}

export async function createEmploymentOfferLetter(rawInput: unknown) {
  const parsed = employmentOfferInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid employment offer payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.recruitment.approve", async (tx, scope) => {
    const cands = await tx.$queryRaw<Array<{ id: string; full_name: string; candidate_code: string }>>`
      SELECT "id"::text, "full_name", "candidate_code"
      FROM "recruitment_candidates" WHERE "id" = ${input.candidateId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const cand = cands[0];
    if (!cand) throw new HrmsServiceError("Candidate not found.", 404, "CANDIDATE_NOT_FOUND");

    const seqNum = await allocateHrmsSequence(tx, scope, { seriesKey: "HRMS_OFFER", prefix: "OFR", padding: 5 });
    const offerNumber = `OFR-${new Date().getFullYear()}-${String(seqNum).padStart(4, "0")}`;

    const [branches, depts, desigs] = await Promise.all([
      input.branchId
        ? tx.$queryRaw<Array<{ name: string }>>`SELECT "name" FROM "branches" WHERE "id" = ${input.branchId}::uuid AND "school_id" = ${scope.schoolId}::uuid`
        : Promise.resolve([]),
      input.departmentId
        ? tx.$queryRaw<Array<{ name: string }>>`SELECT "name" FROM "hr_departments" WHERE "id" = ${input.departmentId}::uuid AND "school_id" = ${scope.schoolId}::uuid`
        : Promise.resolve([]),
      input.designationId
        ? tx.$queryRaw<Array<{ name: string }>>`SELECT "name" FROM "hr_designations" WHERE "id" = ${input.designationId}::uuid AND "school_id" = ${scope.schoolId}::uuid`
        : Promise.resolve([]),
    ]);

    const snapshot: OfferLetterSnapshot = {
      offerNumber,
      schoolName: scope.schoolName,
      schoolCode: scope.schoolCode,
      branchName: branches[0]?.name ?? null,
      candidateName: cand.full_name,
      candidateCode: cand.candidate_code,
      positionTitle: input.positionTitle,
      departmentName: depts[0]?.name ?? null,
      designationName: desigs[0]?.name ?? null,
      employmentType: input.employmentType,
      proposedJoiningDate: input.proposedJoiningDate,
      validUntilDate: input.validUntilDate,
      annualGrossMinor: input.annualGrossMinor,
      currency: input.currency.toUpperCase(),
      probationMonths: input.probationMonths,
      signatoryName: input.signatoryName,
      signatoryTitle: input.signatoryTitle,
    };

    const offerId = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "employment_offers" (
        "id", "school_id", "candidate_id", "offer_number", "position_title", "department_id", "designation_id", "branch_id",
        "employment_type", "proposed_joining_date", "valid_until_date", "annual_gross_minor", "currency",
        "probation_months", "signatory_name", "signatory_title", "status", "immutable_snapshot"
      )
      VALUES (
        ${offerId}::uuid, ${scope.schoolId}::uuid, ${cand.id}::uuid, ${offerNumber}, ${input.positionTitle},
        ${input.departmentId ?? null}::uuid, ${input.designationId ?? null}::uuid, ${input.branchId ?? null}::uuid,
        ${input.employmentType}::"EmploymentType", ${input.proposedJoiningDate}::date, ${input.validUntilDate}::date,
        ${input.annualGrossMinor}, ${input.currency.toUpperCase()}, ${input.probationMonths},
        ${input.signatoryName}, ${input.signatoryTitle}, 'DRAFT'::"EmploymentOfferStatus", ${JSON.stringify(snapshot)}::jsonb
      )
      RETURNING "id"::text, "offer_number", "status"::text
    `;
    return rows[0];
  });
}

export async function transitionEmploymentOffer(offerId: string, rawInput: unknown) {
  const parsed = employmentOfferTransitionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid offer transition payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.recruitment.approve", async (tx, scope) => {
    const offers = await tx.$queryRaw<
      Array<{ id: string; candidate_id: string; offer_number: string; status: EmploymentOfferStatus; immutable_snapshot: OfferLetterSnapshot }>
    >`
      SELECT "id"::text, "candidate_id"::text, "offer_number", "status"::text, "immutable_snapshot"
      FROM "employment_offers"
      WHERE "id" = ${offerId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    const offer = offers[0];
    if (!offer) throw new HrmsServiceError("Employment offer not found.", 404, "OFFER_NOT_FOUND");
    if (!isValidOfferTransition(offer.status, input.toStatus)) {
      throw new HrmsServiceError(`Offer transition from ${offer.status} to ${input.toStatus} is invalid.`, 409, "INVALID_TRANSITION");
    }

    let pdfFileAssetId: string | null = null;
    if (input.toStatus === "ISSUED") {
      const pdfBytes = await generateOfferLetterPdf(offer.immutable_snapshot);
      const { storageKey } = await writeHrmsPrivateFile(tx, scope.schoolId, offer.candidate_id, "offers", pdfBytes);
      const fileName = `${offer.offer_number}.pdf`;

      pdfFileAssetId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "file_assets" (
          "id", "school_id", "category", "visibility", "storage_key", "original_filename", "mime_type", "byte_size", "uploaded_by_user_id"
        )
        VALUES (
          ${pdfFileAssetId}::uuid, ${scope.schoolId}::uuid, 'DOCUMENTS'::"FileCategory", 'PRIVATE'::"FileVisibility",
          ${storageKey}, ${fileName}, 'application/pdf', ${pdfBytes.byteLength}, ${scope.actorId}::uuid
        )
      `;
    }

    await tx.$executeRaw`
      UPDATE "employment_offers"
      SET "status" = ${input.toStatus}::"EmploymentOfferStatus",
          "approved_by_user_id" = COALESCE("approved_by_user_id", ${input.toStatus === "APPROVED" ? scope.actorId : null}::uuid),
          "issued_at" = COALESCE("issued_at", ${input.toStatus === "ISSUED" ? new Date() : null}),
          "accepted_at" = COALESCE("accepted_at", ${input.toStatus === "ACCEPTED" ? new Date() : null}),
          "pdf_file_asset_id" = COALESCE(${pdfFileAssetId}::uuid, "pdf_file_asset_id")
      WHERE "id" = ${offerId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    if (input.toStatus === "ISSUED") {
      await tx.$executeRaw`
        UPDATE "recruitment_candidates" SET "stage" = 'OFFER_SENT'::"RecruitmentPipelineStage", "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${offer.candidate_id}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    } else if (input.toStatus === "ACCEPTED") {
      await tx.$executeRaw`
        UPDATE "recruitment_candidates" SET "stage" = 'OFFER_ACCEPTED'::"RecruitmentPipelineStage", "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${offer.candidate_id}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    }

    return { offerId, status: input.toStatus, pdfGenerated: Boolean(pdfFileAssetId) };
  });
}

export async function convertCandidateToEmployee(candidateId: string, rawInput: unknown) {
  const parsed = convertCandidateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid candidate conversion payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  let clearSchoolId = "";

  const result = await runHrmsTransaction("hr.recruitment.approve", async (tx, scope) => {
    clearSchoolId = scope.schoolId;
    await assertHrmsFeatureEnabled(tx, scope.schoolId);
    await ensureHrmsSchoolDefaultsInTx(tx, scope.schoolId);
    assertEmployeeBranchAuthorized(scope, input.branchId);

    // Row-lock candidate strictly to prevent concurrent double conversion!
    const cands = await tx.$queryRaw<
      Array<{
        id: string;
        full_name: string;
        email: string;
        phone: string;
        stage: RecruitmentPipelineStage;
        converted_employee_id: string | null;
      }>
    >`
      SELECT "id"::text, "full_name", "email", "phone", "stage"::text, "converted_employee_id"::text
      FROM "recruitment_candidates"
      WHERE "id" = ${candidateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      LIMIT 1
      FOR UPDATE
    `;
    const cand = cands[0];
    if (!cand) throw new HrmsServiceError("Candidate not found.", 404, "CANDIDATE_NOT_FOUND");
    if (cand.converted_employee_id) {
      throw new HrmsServiceError("Candidate has already been converted to an employee record.", 409, "ALREADY_CONVERTED", {
        convertedEmployeeId: cand.converted_employee_id,
      });
    }
    if (!["SELECTED", "OFFER_ACCEPTED", "ONBOARDING"].includes(cand.stage)) {
      throw new HrmsServiceError(
        `Candidate must be in SELECTED or OFFER_ACCEPTED stage before conversion (current: ${cand.stage}).`,
        409,
        "STAGE_NOT_ELIGIBLE",
      );
    }

    const nameParts = cand.full_name.trim().split(/\s+/);
    const firstName = nameParts[0] || cand.full_name;
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "Staff";

    const existing = await tx.$queryRaw<
      Array<{
        employee_id: string;
        employee_code: string;
        legacy_code: string | null;
        display_name: string;
        normalized_official_email: string | null;
        normalized_phone: string | null;
        date_of_birth: string | null;
        branch_name: string | null;
        status: EmployeeLifecycleStatus;
      }>
    >`
      SELECT e."id"::text AS "employee_id", e."employee_code", e."legacy_code", e."display_name",
             e."normalized_official_email", e."normalized_phone", e."date_of_birth"::text,
             b."name" AS "branch_name", e."status"::text
      FROM "employees" e
      LEFT JOIN "branches" b ON b."id" = e."current_branch_id" AND b."school_id" = e."school_id"
      WHERE e."school_id" = ${scope.schoolId}::uuid AND e."archived_at" IS NULL
      LIMIT 500
    `;

    const duplicates = findDuplicateEmployeeCandidates(
      { firstName, lastName, officialEmail: cand.email, personalPhone: cand.phone },
      existing.map((r) => ({
        employeeId: r.employee_id,
        employeeCode: r.employee_code,
        legacyCode: r.legacy_code,
        displayName: r.display_name,
        normalizedOfficialEmail: r.normalized_official_email,
        normalizedPhone: r.normalized_phone,
        dateOfBirth: r.date_of_birth,
        branchName: r.branch_name,
        status: r.status,
      })),
    );
    if (duplicates.length > 0 && !input.confirmDuplicateOverride) {
      throw new HrmsServiceError("Duplicate employee match detected.", 409, "DUPLICATE_EMPLOYEE_WARNING", { duplicates });
    }

    const isTeacher = input.categoryKey.toUpperCase() === "TEACHING";
    const { reservationId } = await reserveEmployeeCapacityInTx(tx, scope.schoolId, {
      totalCount: 1,
      teacherCount: isTeacher ? 1 : 0,
    });

    const seqNum = await allocateHrmsSequence(tx, scope, {
      seriesKey: isTeacher ? "HRMS_TCH_CODE" : "HRMS_EMP_CODE",
      prefix: isTeacher ? "TCH" : "EMP",
      padding: 6,
    });
    const joiningYear = Number(input.joiningDate.slice(0, 4)) || new Date().getFullYear();
    const empCode = formatEmployeeCode(
      { prefix: isTeacher ? "TCH-" : "EMP-", includeYear: isTeacher, padding: 6 },
      seqNum,
      joiningYear,
    );

    const employeeId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "employees" (
        "id", "school_id", "employee_code", "first_name", "last_name", "display_name", "normalized_name",
        "official_email", "normalized_official_email", "personal_phone", "normalized_phone",
        "category_key", "is_teacher", "employment_type", "joining_date", "status",
        "current_branch_id", "current_department_id", "current_designation_id", "created_by_user_id"
      )
      VALUES (
        ${employeeId}::uuid, ${scope.schoolId}::uuid, ${empCode}, ${firstName}, ${lastName}, ${cand.full_name},
        ${normalizePersonName(cand.full_name)}, ${cand.email}, ${cand.email.trim().toLowerCase()},
        ${cand.phone}, ${normalizePhoneDigits(cand.phone)}, ${input.categoryKey.toUpperCase()}, ${isTeacher},
        ${input.employmentType}::"EmploymentType", ${input.joiningDate}::date, 'ONBOARDING'::"EmployeeLifecycleStatus",
        ${input.branchId}::uuid, ${input.departmentId ?? null}::uuid, ${input.designationId ?? null}::uuid, ${scope.actorId}::uuid
      )
    `;

    await tx.$executeRaw`
      INSERT INTO "employee_profiles" ("id", "school_id", "employee_id")
      VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid)
    `;

    if (isTeacher) {
      await tx.$executeRaw`
        INSERT INTO "teacher_profiles" ("id", "school_id", "employee_id")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid)
      `;
    }

    await tx.$executeRaw`
      INSERT INTO "employment_records" (
        "id", "school_id", "employee_id", "employment_type", "branch_id", "department_id", "designation_id",
        "joining_date", "status", "created_by_user_id"
      )
      VALUES (
        ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.employmentType}::"EmploymentType",
        ${input.branchId}::uuid, ${input.departmentId ?? null}::uuid, ${input.designationId ?? null}::uuid,
        ${input.joiningDate}::date, 'ACTIVE', ${scope.actorId}::uuid
      )
    `;

    const onboardingId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "employee_onboardings" ("id", "school_id", "employee_id", "status")
      VALUES (${onboardingId}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, 'IN_PROGRESS')
    `;
    for (const task of DEFAULT_ONBOARDING_TASKS) {
      await tx.$executeRaw`
        INSERT INTO "employee_onboarding_tasks" ("id", "school_id", "onboarding_id", "task_key", "title", "owner_role")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${onboardingId}::uuid, ${task.taskKey}, ${task.title}, ${task.ownerRole})
      `;
    }

    await tx.$executeRaw`
      UPDATE "recruitment_candidates"
      SET "stage" = 'HIRED'::"RecruitmentPipelineStage",
          "converted_employee_id" = ${employeeId}::uuid,
          "converted_at" = CURRENT_TIMESTAMP,
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${candidateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    if (input.sendErpInvite && input.inviteRoleKey) {
      await provisionEmployeeErpAccountInTx(
        tx,
        scope,
        { id: employeeId, first_name: firstName, last_name: lastName, official_email: cand.email },
        { roleKey: input.inviteRoleKey, branchIds: [input.branchId] },
      );
    }

    await commitOrReleaseEmployeeCapacityInTx(tx, scope.schoolId, reservationId, "COMMIT");

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_CANDIDATE_CONVERTED",
      entityType: "RecruitmentCandidate",
      entityId: candidateId,
      metadata: { empCode, empId: employeeId },
    });

    return { candidateId, employeeId, employeeCode: empCode, onboardingId };
  });

  if (clearSchoolId) await invalidateHrmsWorkspaceCaches(clearSchoolId);
  return result;
}

export async function listActiveOnboardings() {
  return runHrmsTransaction("hr.onboarding.manage", async (tx, scope) => {
    const items = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT o."id"::text AS "onboarding_id", o."status", o."started_at"::text, o."completed_at"::text,
             e."id"::text AS "employee_id", e."employee_code", e."display_name",
             COUNT(t."id")::int AS "total_tasks",
             COUNT(t."id") FILTER (WHERE t."is_completed" = true)::int AS "completed_tasks",
             COALESCE(
               jsonb_agg(
                 jsonb_build_object(
                   'id', t."id"::text,
                   'title', t."title",
                   'is_completed', t."is_completed",
                   'evidence_note', t."evidence_note"
                 ) ORDER BY t."created_at" ASC
               ) FILTER (WHERE t."id" IS NOT NULL),
               '[]'::jsonb
             ) AS "tasks"
      FROM "employee_onboardings" o
      INNER JOIN "employees" e ON e."id" = o."employee_id" AND e."school_id" = o."school_id"
      LEFT JOIN "employee_onboarding_tasks" t ON t."onboarding_id" = o."id" AND t."school_id" = o."school_id"
      WHERE o."school_id" = ${scope.schoolId}::uuid
      GROUP BY o."id", e."id"
      ORDER BY o."started_at" DESC
    `;
    return { items };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function updateOnboardingTaskItem(taskId: string, rawInput: unknown) {
  const parsed = onboardingTaskUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid onboarding task update.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.onboarding.manage", async (tx, scope) => {
    const updated = await tx.$queryRaw<Array<{ id: string; onboarding_id: string }>>`
      UPDATE "employee_onboarding_tasks"
      SET "is_completed" = ${input.isCompleted},
          "evidence_note" = COALESCE(${input.evidenceNote ?? null}, "evidence_note"),
          "completed_by_user_id" = ${input.isCompleted ? scope.actorId : null}::uuid,
          "completed_at" = ${input.isCompleted ? new Date() : null}
      WHERE "id" = ${taskId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      RETURNING "id"::text, "onboarding_id"::text
    `;
    if (!updated[0]) throw new HrmsServiceError("Onboarding task not found.", 404, "TASK_NOT_FOUND");

    const counts = await tx.$queryRaw<Array<{ pending_cnt: number; employee_id: string }>>`
      SELECT COUNT(*) FILTER (WHERE t."is_completed" = false)::int AS "pending_cnt",
             o."employee_id"::text
      FROM "employee_onboardings" o
      LEFT JOIN "employee_onboarding_tasks" t ON t."onboarding_id" = o."id" AND t."school_id" = o."school_id"
      WHERE o."id" = ${updated[0].onboarding_id}::uuid AND o."school_id" = ${scope.schoolId}::uuid
      GROUP BY o."employee_id"
    `;
    const allDone = Number(counts[0]?.pending_cnt ?? 1) === 0;
    if (allDone) {
      await tx.$executeRaw`
        UPDATE "employee_onboardings" SET "status" = 'COMPLETED', "completed_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${updated[0].onboarding_id}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    }
    return { taskId, isCompleted: input.isCompleted, onboardingCompleted: allDone };
  });
}
