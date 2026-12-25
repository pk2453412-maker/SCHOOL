import "server-only";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { getPrismaClient } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  assertUploadSize,
  createWebsiteCmsPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  inspectUploadedFileSignature,
  resolveSafeStoragePath,
  resolveWebsiteCmsPrivateStoragePath,
  sanitizeFilename,
  type WebsiteCmsPrivateBucket,
} from "@arclivo/storage";
import {
  admissionApplicationIntakeSchema,
  admissionConfigInputSchema,
  getAdmissionIntakeAvailability,
  admissionEnquiryIntakeSchema,
  admissionFormDefinitionSchema,
  alumniRegistrationIntakeSchema,
  applicationReviewUpdateSchema,
  assertHoneypotEmpty,
  assertSafeAdmissionFormFields,
  buildPhase17AdmissionHandoffPayload,
  careerApplicationIntakeSchema,
  checkPublicSubmissionRateLimit,
  contactEnquiryIntakeSchema,
  escapeCsvCell,
  isValidAdmissionStatusTransition,
  type AdmissionApplicationStatus,
} from "@arclivo/cms";
import {
  buildSubmissionIdempotencyKey,
  generateApplicationTrackingToken,
  hashTrackingToken,
} from "@arclivo/cms/forms-tokens";
import { executeCmsBackgroundJob } from "@arclivo/cms/jobs";
import { assertWebsiteBuilderWriteEntitlement, assertWebsiteStorageQuota } from "@/server/school/website-entitlements";
import { CmsServiceError, runSchoolCmsTransaction } from "./cms-auth";

const PUBLIC_UPLOAD_ALLOWED_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

export async function getSchoolAdmissionConfig() {
  return runSchoolCmsTransaction("school.cms.view", async (tx, ctx) => {
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT * FROM "admission_configurations"
      WHERE "school_id" = ${ctx.schoolId}::uuid
        AND (${ctx.branchScopeId ?? null}::uuid IS NULL OR "branch_id" IS NULL OR "branch_id" = ${ctx.branchScopeId ?? null}::uuid)
      ORDER BY CASE WHEN "branch_id" = ${ctx.branchScopeId ?? null}::uuid THEN 0 ELSE 1 END, "updated_at" DESC LIMIT 1
    `;
    return rows[0] ?? null;
  });
}

export async function saveSchoolAdmissionConfig(rawBody: unknown) {
  const input = admissionConfigInputSchema.parse(rawBody);
  return runSchoolCmsTransaction("school.admission_applications.manage", async (tx, ctx) => {
    if (ctx.branchScopeId && input.branchId && input.branchId !== ctx.branchScopeId) {
      throw new CmsServiceError("Admission settings must use the active branch.", 403, "BRANCH_SCOPE_DENIED");
    }
    const branchId = ctx.branchScopeId ?? input.branchId ?? null;
    if (branchId) {
      const branch = await tx.branch.findFirst({
        where: { id: branchId, schoolId: ctx.schoolId, isActive: true },
        select: { id: true },
      });
      if (!branch) throw new CmsServiceError("The selected branch is not available.", 400, "BRANCH_UNAVAILABLE");
    }
    await tx.$queryRaw<Array<{ locked: null }>>`
      SELECT pg_advisory_xact_lock(hashtextextended(
        ${ctx.schoolId} || ':' || ${input.academicSession} || ':' || COALESCE(${branchId ?? null}::text, ''), 0
      )) AS locked
    `;
    const id = randomUUID();
    const updated = await tx.$executeRaw`
      UPDATE "admission_configurations" SET
        "is_open" = ${input.isOpen},
        "available_classes" = ${JSON.stringify(input.availableClasses)}::jsonb,
        "eligibility_summary" = ${input.eligibilitySummary ?? null},
        "age_requirements" = ${input.ageRequirements ?? null},
        "process_steps" = ${JSON.stringify(input.processSteps)}::jsonb,
        "required_documents" = ${JSON.stringify(input.requiredDocuments)}::jsonb,
        "opens_on" = ${input.opensOn ?? null}::date,
        "closes_on" = ${input.closesOn ?? null}::date,
        "contact_email" = ${input.contactEmail ?? null},
        "contact_phone" = ${input.contactPhone ?? null},
        "instructions" = ${input.instructions ?? null},
        "faqs" = ${JSON.stringify(input.faqs)}::jsonb,
        "updated_at" = CURRENT_TIMESTAMP
      WHERE "school_id" = ${ctx.schoolId}::uuid AND "academic_session" = ${input.academicSession}
        AND "branch_id" IS NOT DISTINCT FROM ${branchId}::uuid
    `;
    if (updated === 0) {
      await tx.$executeRaw`
        INSERT INTO "admission_configurations" (
          "id", "school_id", "branch_id", "is_open", "academic_session", "available_classes",
          "eligibility_summary", "age_requirements", "process_steps", "required_documents",
          "opens_on", "closes_on", "contact_email", "contact_phone", "instructions", "faqs", "updated_at"
        ) VALUES (
          ${id}::uuid, ${ctx.schoolId}::uuid, ${branchId}::uuid, ${input.isOpen}, ${input.academicSession},
          ${JSON.stringify(input.availableClasses)}::jsonb, ${input.eligibilitySummary ?? null}, ${input.ageRequirements ?? null},
          ${JSON.stringify(input.processSteps)}::jsonb, ${JSON.stringify(input.requiredDocuments)}::jsonb,
          ${input.opensOn ?? null}::date, ${input.closesOn ?? null}::date, ${input.contactEmail ?? null},
          ${input.contactPhone ?? null}, ${input.instructions ?? null}, ${JSON.stringify(input.faqs)}::jsonb, CURRENT_TIMESTAMP
        )
      `;
    }
    return { saved: true, academicSession: input.academicSession };
  });
}

export async function listAdmissionFormDefinitions() {
  return runSchoolCmsTransaction("school.admission_applications.view", async (tx, ctx) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT * FROM "admission_form_definitions" WHERE "school_id" = ${ctx.schoolId}::uuid
        AND (${ctx.branchScopeId ?? null}::uuid IS NULL OR "branch_id" IS NULL OR "branch_id" = ${ctx.branchScopeId ?? null}::uuid)
      ORDER BY "academic_session" DESC, "version" DESC
    `;
  });
}

export async function createAdmissionFormDefinitionVersion(rawBody: unknown) {
  const input = admissionFormDefinitionSchema.parse(rawBody);
  const fieldSafety = assertSafeAdmissionFormFields(input.fields.map((f) => f.key));
  if (!fieldSafety.safe) {
    throw new CmsServiceError(`Restricted sensitive field keys blocked: ${fieldSafety.blockedKeys.join(", ")}`, 400, "SENSITIVE_FIELD_BLOCKED");
  }
  return runSchoolCmsTransaction("school.admission_applications.manage", async (tx, ctx) => {
    const ent = await assertWebsiteBuilderWriteEntitlement(tx, ctx.schoolId);
    if (ctx.branchScopeId && input.branchId && input.branchId !== ctx.branchScopeId) {
      throw new CmsServiceError("Admission forms must use the active branch.", 403, "BRANCH_SCOPE_DENIED");
    }
    const branchId = ctx.branchScopeId ?? input.branchId ?? null;
    if (branchId) {
      const branch = await tx.branch.findFirst({
        where: { id: branchId, schoolId: ctx.schoolId, isActive: true },
        select: { id: true },
      });
      if (!branch) throw new CmsServiceError("The selected branch is not available.", 400, "BRANCH_UNAVAILABLE");
    }
    const vRows = await tx.$queryRaw<Array<{ max_v: number | null; cnt: bigint }>>`
      SELECT
        (SELECT MAX("version")::int FROM "admission_form_definitions"
          WHERE "school_id" = ${ctx.schoolId}::uuid AND "academic_session" = ${input.academicSession}
            AND "branch_id" IS NOT DISTINCT FROM ${branchId}::uuid) AS max_v,
        (SELECT COUNT(*)::bigint FROM "admission_form_definitions" WHERE "school_id" = ${ctx.schoolId}::uuid) AS cnt
    `;
    if (ent.maxPublicForms !== null && Number(vRows[0]?.cnt ?? 0) >= ent.maxPublicForms) {
      throw new CmsServiceError("Form definition limit reached for subscription plan.", 403, "QUOTA_EXCEEDED");
    }
    const nextVersion = (vRows[0]?.max_v ?? 0) + 1;
    const id = randomUUID();
    await tx.$executeRaw`
      UPDATE "admission_form_definitions" SET "is_active" = false
      WHERE "school_id" = ${ctx.schoolId}::uuid AND "academic_session" = ${input.academicSession}
        AND "branch_id" IS NOT DISTINCT FROM ${branchId}::uuid
    `;
    await tx.$executeRaw`
      INSERT INTO "admission_form_definitions" (
        "id", "school_id", "branch_id", "version", "form_name", "academic_session",
        "available_classes", "instructions", "is_active", "success_message", "fields", "allowed_document_types"
      ) VALUES (
        ${id}::uuid, ${ctx.schoolId}::uuid, ${branchId}::uuid, ${nextVersion},
        ${input.formName}, ${input.academicSession}, ${JSON.stringify(input.availableClasses)}::jsonb,
        ${input.instructions ?? null}, ${input.isActive}, ${input.successMessage},
        ${JSON.stringify(input.fields)}::jsonb, ${JSON.stringify(input.allowedDocumentTypes)}::jsonb
      )
    `;
    return { id, version: nextVersion };
  });
}

export async function uploadPublicCmsPrivateFile(params: {
  schoolId: string;
  bucket: WebsiteCmsPrivateBucket;
  file: File;
  clientIp: string;
}) {
  const rl = checkPublicSubmissionRateLimit(`upload:${params.schoolId}:${params.clientIp}`, 10, 60_000);
  if (!rl.allowed) throw new CmsServiceError("Too many rapid upload requests.", 429, "RATE_LIMITED");

  if (!PUBLIC_UPLOAD_ALLOWED_MIME.has(params.file.type)) {
    throw new CmsServiceError("Only PDF, JPEG, PNG, and WEBP files are accepted.", 400, "UNSUPPORTED_FILE_TYPE");
  }
  const bytes = Buffer.from(await params.file.arrayBuffer());
  assertUploadSize(bytes.byteLength, 10);

  const magic = inspectUploadedFileSignature(params.file.type, bytes);
  if (!magic.valid) {
    throw new CmsServiceError(magic.reason ?? "Invalid or unsafe file signature.", 400, "MALICIOUS_OR_INVALID_FILE");
  }

  const root = getStorageRoot();
  const { storageKey, fileId } = createWebsiteCmsPrivateStorageKey(params.schoolId, params.bucket);
  const absPath = resolveWebsiteCmsPrivateStoragePath(root, params.schoolId, params.bucket, fileId);
  const dir = resolveSafeStoragePath(root, "private", "schools", params.schoolId, "website-cms", params.bucket);
  await ensureStorageDirectory(dir, root);

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const safeName = sanitizeFilename(params.file.name);

  try {
    return await withTenantTransaction(
      getPrismaClient(),
      { schoolId: params.schoolId, requestId: randomUUID() },
      async (tx) => {
        await assertWebsiteStorageQuota(tx, params.schoolId, BigInt(bytes.byteLength));
        await writeFile(absPath, bytes, { mode: 0o600 });
        await tx.fileAsset.create({
          data: {
            id: fileId,
            schoolId: params.schoolId,
            originalFilename: safeName,
            storageKey,
            mimeType: params.file.type,
            sizeBytes: BigInt(bytes.byteLength),
            checksumSha256: sha256,
            visibility: "PRIVATE",
            category: "DOCUMENTS",
            lifecycleStatus: "ACTIVE",
          },
        });
        return { assetId: fileId, filename: safeName };
      },
    );
  } catch (err) {
    await unlink(absPath).catch(() => undefined);
    throw err;
  }
}

export async function submitPublicIntakeForm(params: {
  schoolId: string;
  formKey: string;
  rawBody: unknown;
  clientIp: string;
}) {
  const rl = checkPublicSubmissionRateLimit(`form:${params.schoolId}:${params.formKey}:${params.clientIp}`, 12, 60_000);
  if (!rl.allowed) throw new CmsServiceError("Too many form requests; please wait briefly.", 429, "RATE_LIMITED");

  const bodyObj = (typeof params.rawBody === "object" && params.rawBody !== null ? params.rawBody : {}) as Record<string, unknown>;
  if (!assertHoneypotEmpty(bodyObj.website_hp)) {
    throw new CmsServiceError("Submission blocked by anti-spam protection.", 400, "SPAM_DETECTED");
  }

  const prisma = getPrismaClient();
  const year = new Date().getUTCFullYear();

  if (params.formKey === "admission-enquiry") {
    const input = admissionEnquiryIntakeSchema.parse(bodyObj);
    return withTenantTransaction(prisma, { schoolId: params.schoolId, requestId: randomUUID() }, async (tx) => {
      const ref = await nextTenantNumber(tx, { schoolId: params.schoolId }, { seriesKey: "ADMISSION_ENQUIRY", prefix: `ENQ-${year}-`, padding: 6 });
      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "admission_enquiries" ("id", "school_id", "preferred_branch_id", "reference_code", "guardian_name", "email", "phone", "interested_class", "message")
        VALUES (${id}::uuid, ${params.schoolId}::uuid, ${input.preferredBranchId ?? null}::uuid, ${ref}, ${input.guardianName}, ${input.email ?? null}, ${input.phone ?? null}, ${input.interestedClass}, ${input.message ?? null})
      `;
      await writeAuditEvent(tx, { schoolId: params.schoolId, action: "PUBLIC_ADMISSION_ENQUIRY_SUBMITTED", entityType: "admission_enquiries", entityId: id });
      return { id, referenceCode: ref };
    });
  }

  if (params.formKey === "contact-enquiry") {
    const input = contactEnquiryIntakeSchema.parse(bodyObj);
    return withTenantTransaction(prisma, { schoolId: params.schoolId, requestId: randomUUID() }, async (tx) => {
      const ref = await nextTenantNumber(tx, { schoolId: params.schoolId }, { seriesKey: "CONTACT_ENQUIRY", prefix: `CNT-${year}-`, padding: 6 });
      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "contact_enquiries" ("id", "school_id", "reference_code", "sender_name", "email", "phone", "category", "subject", "message")
        VALUES (${id}::uuid, ${params.schoolId}::uuid, ${ref}, ${input.senderName}, ${input.email ?? null}, ${input.phone ?? null}, ${input.category}, ${input.subject}, ${input.message})
      `;
      await writeAuditEvent(tx, { schoolId: params.schoolId, action: "PUBLIC_CONTACT_ENQUIRY_SUBMITTED", entityType: "contact_enquiries", entityId: id });
      return { id, referenceCode: ref };
    });
  }

  if (params.formKey === "admission-application") {
    const input = admissionApplicationIntakeSchema.parse(bodyObj);
    const idempotencyHash = buildSubmissionIdempotencyKey(params.schoolId, "admission-application", {
      studentName: input.studentName.trim().toLowerCase(),
      dateOfBirth: input.dateOfBirth ?? null,
      guardianName: input.guardianName.trim().toLowerCase(),
      guardianPhone: input.guardianPhone,
      guardianEmail: input.guardianEmail?.trim().toLowerCase() ?? null,
      academicSession: input.academicSession,
      applyingClass: input.applyingClass,
      preferredBranchId: input.preferredBranchId ?? null,
    });
    const { rawToken, tokenHash } = generateApplicationTrackingToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000);

    const created = await withTenantTransaction(prisma, { schoolId: params.schoolId, requestId: randomUUID() }, async (tx) => {
      const admissionConfigs = await tx.$queryRaw<Array<{
        is_open: boolean;
        available_classes: unknown;
        opens_on: Date | string | null;
        closes_on: Date | string | null;
        branch_id: string | null;
        school_today: string;
      }>>`
        SELECT ac."is_open", ac."available_classes", ac."opens_on", ac."closes_on", ac."branch_id"::text,
          to_char((CURRENT_TIMESTAMP AT TIME ZONE s."default_timezone")::date, 'YYYY-MM-DD') AS "school_today"
        FROM "admission_configurations" ac
        JOIN "schools" s ON s."id" = ac."school_id"
        WHERE ac."school_id" = ${params.schoolId}::uuid
          AND ac."academic_session" = ${input.academicSession}
          AND (${input.preferredBranchId ?? null}::uuid IS NULL OR ac."branch_id" IS NULL OR ac."branch_id" = ${input.preferredBranchId ?? null}::uuid)
        ORDER BY CASE WHEN ac."branch_id" = ${input.preferredBranchId ?? null}::uuid THEN 0 ELSE 1 END, ac."updated_at" DESC
        LIMIT 1
        FOR SHARE OF ac
      `;
      const admissionConfig = admissionConfigs[0];
      if (!admissionConfig) {
        throw new CmsServiceError("Admissions are not configured for this session and branch.", 409, "ADMISSIONS_UNAVAILABLE");
      }

      const classes = Array.isArray(admissionConfig.available_classes)
        ? admissionConfig.available_classes.filter((value): value is string => typeof value === "string")
        : [];
      const availability = getAdmissionIntakeAvailability(
        {
          isOpen: admissionConfig.is_open,
          opensOn: admissionConfig.opens_on,
          closesOn: admissionConfig.closes_on,
          availableClasses: classes,
        },
        admissionConfig.school_today,
        input.applyingClass,
      );
      if (availability === "CLOSED" || availability === "NOT_YET_OPEN" || availability === "DEADLINE_PASSED") {
        throw new CmsServiceError("Applications are closed for this admission session.", 409, "ADMISSIONS_CLOSED");
      }
      if (availability === "CLASS_UNAVAILABLE") {
        throw new CmsServiceError("The selected class is not available for this admission session.", 400, "CLASS_UNAVAILABLE");
      }

      const preferredBranchId = input.preferredBranchId ?? admissionConfig.branch_id;
      if (preferredBranchId) {
        const branch = await tx.branch.findFirst({
          where: { id: preferredBranchId, schoolId: params.schoolId, isActive: true },
          select: { id: true },
        });
        if (!branch) throw new CmsServiceError("The selected branch is not available.", 400, "BRANCH_UNAVAILABLE");
      }

      await tx.$queryRaw<Array<{ locked: null }>>`
        SELECT pg_advisory_xact_lock(hashtextextended(${params.schoolId} || ':' || ${idempotencyHash}, 0)) AS locked
      `;
      const existingDup = await tx.$queryRaw<Array<{ id: string; reference_number: string }>>`
        SELECT "id", "reference_number" FROM "admission_applications"
        WHERE "school_id" = ${params.schoolId}::uuid AND "idempotency_hash" = ${idempotencyHash}
      `;
      if (existingDup[0]) {
        throw new CmsServiceError("Duplicate submission detected for this applicant.", 409, "DUPLICATE_SUBMISSION");
      }

      if (input.documentAssetIds.length > 0) {
        const ownedAssets = await tx.fileAsset.findMany({
          where: { id: { in: input.documentAssetIds }, schoolId: params.schoolId, visibility: "PRIVATE" },
          select: { id: true, originalFilename: true },
        });
        if (ownedAssets.length !== input.documentAssetIds.length) {
          throw new CmsServiceError("One or more referenced application documents are invalid.", 400, "INVALID_ASSET_REFERENCE");
        }
      }

      const ref = await nextTenantNumber(tx, { schoolId: params.schoolId }, { seriesKey: "ADMISSION_APPLICATION", prefix: `APP-${year}-`, padding: 6 });
      const appId = randomUUID();
      const addressSummary = `${input.addressLine}, ${input.city}, ${input.stateProvince} ${input.postalCode}`;
      const prevEdu = JSON.stringify({ previousSchool: input.previousSchool ?? null, previousClass: input.previousClass ?? null });
      const customResp = JSON.stringify(input.customResponses);

      await tx.$executeRaw`
        INSERT INTO "admission_applications" (
          "id", "school_id", "preferred_branch_id", "reference_number", "tracking_token_hash", "tracking_expires_at",
          "idempotency_hash", "form_definition_id", "form_version", "academic_session", "applying_class",
          "student_name", "date_of_birth", "guardian_name", "relationship", "guardian_phone", "guardian_email",
          "contact_preference", "address_summary", "previous_education", "custom_responses", "status", "enrollment_converted"
        ) VALUES (
          ${appId}::uuid, ${params.schoolId}::uuid, ${preferredBranchId ?? null}::uuid, ${ref}, ${tokenHash}, ${expiresAt}::timestamptz,
          ${idempotencyHash}, ${input.formDefinitionId ?? null}::uuid, ${input.formVersion}, ${input.academicSession}, ${input.applyingClass},
          ${input.studentName}, ${input.dateOfBirth ?? null}::date, ${input.guardianName}, ${input.relationship},
          ${input.guardianPhone}, ${input.guardianEmail ?? null}, ${input.contactPreference}, ${addressSummary},
          ${prevEdu}::jsonb, ${customResp}::jsonb, 'SUBMITTED'::"AdmissionApplicationStatus", false
        )
      `;

      for (const assetId of input.documentAssetIds) {
        await tx.$executeRaw`
          INSERT INTO "admission_application_documents" ("id", "school_id", "application_id", "file_asset_id", "label")
          VALUES (${randomUUID()}::uuid, ${params.schoolId}::uuid, ${appId}::uuid, ${assetId}::uuid, 'Submitted Supporting Document')
        `;
      }

      await tx.$executeRaw`
        INSERT INTO "admission_application_history" ("id", "school_id", "application_id", "to_status", "internal_note")
        VALUES (${randomUUID()}::uuid, ${params.schoolId}::uuid, ${appId}::uuid, 'SUBMITTED'::"AdmissionApplicationStatus", 'Received via public admission portal')
      `;
      await writeAuditEvent(tx, { schoolId: params.schoolId, action: "PUBLIC_ADMISSION_APPLICATION_SUBMITTED", entityType: "admission_applications", entityId: appId });
      return { id: appId, referenceNumber: ref, trackingToken: rawToken };
    });

    const emailDispatch = await executeCmsBackgroundJob("cms.send-application-confirmation", {
      schoolId: params.schoolId,
      entityId: created.id,
    });
    return { ...created, notificationStatus: emailDispatch.status };
  }

  if (params.formKey === "career-application") {
    const input = careerApplicationIntakeSchema.parse(bodyObj);
    return withTenantTransaction(prisma, { schoolId: params.schoolId, requestId: randomUUID() }, async (tx) => {
      const openJob = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "job_openings" WHERE "id" = ${input.jobOpeningId}::uuid AND "school_id" = ${params.schoolId}::uuid AND "status" = 'APPROVED' AND "is_open" = true AND "archived_at" IS NULL
      `;
      if (!openJob[0]) throw new CmsServiceError("Job opening is closed or unavailable.", 404, "NOT_FOUND");
      const ref = await nextTenantNumber(tx, { schoolId: params.schoolId }, { seriesKey: "CAREER_APPLICATION", prefix: `JOB-${year}-`, padding: 6 });
      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "career_applications" ("id", "school_id", "job_opening_id", "reference_code", "applicant_name", "email", "phone", "qualifications", "experience_summary", "cover_letter", "resume_asset_id")
        VALUES (${id}::uuid, ${params.schoolId}::uuid, ${input.jobOpeningId}::uuid, ${ref}, ${input.applicantName}, ${input.email}, ${input.phone}, ${input.qualifications}, ${input.experienceSummary}, ${input.coverLetter ?? null}, ${input.resumeAssetId ?? null}::uuid)
      `;
      return { id, referenceCode: ref };
    });
  }

  if (params.formKey === "alumni-registration") {
    const input = alumniRegistrationIntakeSchema.parse(bodyObj);
    return withTenantTransaction(prisma, { schoolId: params.schoolId, requestId: randomUUID() }, async (tx) => {
      const ref = await nextTenantNumber(tx, { schoolId: params.schoolId }, { seriesKey: "ALUMNI_REG", prefix: `ALM-${year}-`, padding: 6 });
      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "alumni_registrations" ("id", "school_id", "reference_code", "full_name", "graduation_year", "email", "phone", "profession_or_achievement", "story_note")
        VALUES (${id}::uuid, ${params.schoolId}::uuid, ${ref}, ${input.fullName}, ${input.graduationYear}::smallint, ${input.email}, ${input.phone ?? null}, ${input.professionOrAchievement ?? null}, ${input.storyNote ?? null})
      `;
      return { id, referenceCode: ref };
    });
  }

  throw new CmsServiceError("Unknown form identifier.", 404, "FORM_NOT_FOUND");
}

export async function verifyPublicAdmissionStatus(params: {
  schoolId: string;
  referenceNumber: string;
  trackingToken: string;
  clientIp: string;
}) {
  const rl = checkPublicSubmissionRateLimit(`status:${params.schoolId}:${params.clientIp}`, 8, 60_000);
  if (!rl.allowed) throw new CmsServiceError("Too many status attempts.", 429, "RATE_LIMITED");
  if (!params.referenceNumber.trim() || params.trackingToken.trim().length < 16) {
    throw new CmsServiceError("Application reference or access token could not be verified.", 404, "NOT_FOUND");
  }

  const submittedHash = hashTrackingToken(params.trackingToken);
  return withTenantTransaction(getPrismaClient(), { schoolId: params.schoolId, requestId: randomUUID() }, async (tx) => {
    const rows = await tx.$queryRaw<Array<{ status: string; applying_class: string; updated_at: Date; tracking_token_hash: string; tracking_expires_at: Date }>>`
      SELECT "status", "applying_class", "updated_at", "tracking_token_hash", "tracking_expires_at"
      FROM "admission_applications"
      WHERE "school_id" = ${params.schoolId}::uuid AND "reference_number" = ${params.referenceNumber.trim()}
      LIMIT 1
    `;
    const row = rows[0];
    if (!row || new Date(row.tracking_expires_at).getTime() < Date.now()) {
      throw new CmsServiceError("Application reference or access token could not be verified.", 404, "NOT_FOUND");
    }
    const a = Buffer.from(row.tracking_token_hash, "utf8");
    const b = Buffer.from(submittedHash, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new CmsServiceError("Application reference or access token could not be verified.", 404, "NOT_FOUND");
    }
    return { status: row.status, applyingClass: row.applying_class, updatedAt: row.updated_at.toISOString() };
  });
}

export async function listAdmissionApplications() {
  return runSchoolCmsTransaction("school.admission_applications.view", async (tx, ctx) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT * FROM "admission_applications" WHERE "school_id" = ${ctx.schoolId}::uuid
        AND (${ctx.branchScopeId ?? null}::uuid IS NULL OR "preferred_branch_id" = ${ctx.branchScopeId ?? null}::uuid)
      ORDER BY "submitted_at" DESC LIMIT 200
    `;
  });
}

export async function getAdmissionApplicationDetail(applicationId: string) {
  return runSchoolCmsTransaction("school.admission_applications.view", async (tx, ctx) => {
    const apps = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT * FROM "admission_applications" WHERE "id" = ${applicationId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
        AND (${ctx.branchScopeId ?? null}::uuid IS NULL OR "preferred_branch_id" = ${ctx.branchScopeId ?? null}::uuid)
      LIMIT 1
    `;
    if (!apps[0]) throw new CmsServiceError("Application not found.", 404, "NOT_FOUND");
    const [documents, history] = await Promise.all([
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT d."id", d."file_asset_id" AS asset_id, d."label", f."original_filename" AS filename
        FROM "admission_application_documents" d
        JOIN "file_assets" f ON f."id" = d."file_asset_id" AND f."school_id" = d."school_id"
        WHERE d."application_id" = ${applicationId}::uuid AND d."school_id" = ${ctx.schoolId}::uuid
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT * FROM "admission_application_history" WHERE "application_id" = ${applicationId}::uuid AND "school_id" = ${ctx.schoolId}::uuid ORDER BY "created_at" DESC
      `,
    ]);
    return {
      application: apps[0],
      documents,
      history,
      handoffPreview: buildPhase17AdmissionHandoffPayload({
        id: String(apps[0].id),
        schoolId: ctx.schoolId,
        branchId: apps[0].preferred_branch_id ? String(apps[0].preferred_branch_id) : null,
        referenceNumber: String(apps[0].reference_number),
        academicSession: String(apps[0].academic_session),
        applyingClass: String(apps[0].applying_class),
        studentName: String(apps[0].student_name),
        guardianName: String(apps[0].guardian_name),
        guardianEmail: apps[0].guardian_email ? String(apps[0].guardian_email) : null,
        guardianPhone: String(apps[0].guardian_phone),
        status: String(apps[0].status) as AdmissionApplicationStatus,
        formVersion: Number(apps[0].form_version ?? 1),
      }),
    };
  });
}

export async function reviewAdmissionApplication(applicationId: string, rawBody: unknown) {
  const input = applicationReviewUpdateSchema.parse(rawBody);
  return runSchoolCmsTransaction("school.admission_applications.review", async (tx, ctx) => {
    const rows = await tx.$queryRaw<Array<{ status: AdmissionApplicationStatus }>>`
      SELECT "status" FROM "admission_applications" WHERE "id" = ${applicationId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
        AND (${ctx.branchScopeId ?? null}::uuid IS NULL OR "preferred_branch_id" = ${ctx.branchScopeId ?? null}::uuid)
      FOR UPDATE
    `;
    const current = rows[0];
    if (!current) throw new CmsServiceError("Application not found.", 404, "NOT_FOUND");
    if (!isValidAdmissionStatusTransition(current.status, input.status)) {
      throw new CmsServiceError(`Invalid status transition from ${current.status} to ${input.status}.`, 400, "INVALID_TRANSITION");
    }
    await tx.$executeRaw`
      UPDATE "admission_applications"
      SET "status" = ${input.status}::"AdmissionApplicationStatus", "reviewer_user_id" = COALESCE(${input.reviewerUserId ?? null}::uuid, "reviewer_user_id"), "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${applicationId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
        AND (${ctx.branchScopeId ?? null}::uuid IS NULL OR "preferred_branch_id" = ${ctx.branchScopeId ?? null}::uuid)
    `;
    await tx.$executeRaw`
      INSERT INTO "admission_application_history" ("id", "school_id", "application_id", "from_status", "to_status", "actor_user_id", "internal_note")
      VALUES (${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${applicationId}::uuid, ${current.status}::"AdmissionApplicationStatus", ${input.status}::"AdmissionApplicationStatus", ${ctx.userId}::uuid, ${input.internalNote ?? null})
    `;
    await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.userId, action: "ADMISSION_APPLICATION_REVIEWED", entityType: "admission_applications", entityId: applicationId, metadata: { nextStatus: input.status } });
    return { id: applicationId, status: input.status };
  });
}

export async function exportAdmissionApplicationsCsv() {
  return runSchoolCmsTransaction("school.admission_applications.export", async (tx, ctx) => {
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT "reference_number", "academic_session", "applying_class", "student_name", "guardian_name", "guardian_phone", "status", "submitted_at"
      FROM "admission_applications" WHERE "school_id" = ${ctx.schoolId}::uuid
        AND (${ctx.branchScopeId ?? null}::uuid IS NULL OR "preferred_branch_id" = ${ctx.branchScopeId ?? null}::uuid)
      ORDER BY "submitted_at" DESC LIMIT 1000
    `;
    await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.userId, action: "ADMISSION_APPLICATIONS_EXPORTED", entityType: "admission_applications", metadata: { rowCount: rows.length } });
    const header = ["Reference", "Session", "Class", "Student Name", "Guardian", "Phone", "Status", "Submitted At"].map(escapeCsvCell).join(",");
    const lines = rows.map((r) =>
      [r.reference_number, r.academic_session, r.applying_class, r.student_name, r.guardian_name, r.guardian_phone, r.status, String(r.submitted_at)].map((value) => escapeCsvCell(value == null ? "" : String(value))).join(","),
    );
    return [header, ...lines].join("\n");
  });
}

export async function listAdmissionEnquiries() {
  return runSchoolCmsTransaction("school.admission_enquiries.view", async (tx, ctx) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT * FROM "admission_enquiries" WHERE "school_id" = ${ctx.schoolId}::uuid
        AND (${ctx.branchScopeId ?? null}::uuid IS NULL OR "preferred_branch_id" = ${ctx.branchScopeId ?? null}::uuid)
      ORDER BY "created_at" DESC LIMIT 200
    `;
  });
}

export async function updateAdmissionEnquiryStatus(id: string, status: string, followUpNotes?: string) {
  return runSchoolCmsTransaction("school.admission_enquiries.manage", async (tx, ctx) => {
    const updated = await tx.$executeRaw`UPDATE "admission_enquiries" SET "status" = ${status}::"AdmissionEnquiryStatus", "follow_up_notes" = COALESCE(${followUpNotes ?? null}, "follow_up_notes"), "updated_at" = CURRENT_TIMESTAMP WHERE "id" = ${id}::uuid AND "school_id" = ${ctx.schoolId}::uuid AND (${ctx.branchScopeId ?? null}::uuid IS NULL OR "preferred_branch_id" = ${ctx.branchScopeId ?? null}::uuid)`;
    if (updated === 0) throw new CmsServiceError("Enquiry not found.", 404, "NOT_FOUND");
    return { id, status };
  });
}

export async function listContactEnquiries() {
  return runSchoolCmsTransaction("school.contact_enquiries.view", async (tx, { schoolId }) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "contact_enquiries" WHERE "school_id" = ${schoolId}::uuid ORDER BY "created_at" DESC LIMIT 200`.catch(() => []);
  });
}

export async function updateContactEnquiryStatus(id: string, status: string, internalNotes?: string) {
  return runSchoolCmsTransaction("school.contact_enquiries.manage", async (tx, ctx) => {
    await tx.$executeRaw`UPDATE "contact_enquiries" SET "status" = ${status}::"ContactEnquiryStatus", "internal_notes" = COALESCE(${internalNotes ?? null}, "internal_notes"), "updated_at" = CURRENT_TIMESTAMP WHERE "id" = ${id}::uuid AND "school_id" = ${ctx.schoolId}::uuid`;
    return { id, status };
  });
}

export async function listCareerApplications() {
  return runSchoolCmsTransaction("school.career_applications.view", async (tx, { schoolId }) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT ca.*, jo."title" AS job_title FROM "career_applications" ca
      JOIN "job_openings" jo ON jo."id" = ca."job_opening_id" AND jo."school_id" = ca."school_id"
      WHERE ca."school_id" = ${schoolId}::uuid ORDER BY ca."created_at" DESC LIMIT 200
    `.catch(() => []);
  });
}

export async function readPrivateCmsDocumentForStaff(assetId: string) {
  return runSchoolCmsTransaction("school.admission_applications.view_documents", async (tx, ctx) => {
    if (ctx.branchScopeId) {
      const belongsToBranch = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT d."id" FROM "admission_application_documents" d
        JOIN "admission_applications" a ON a."id" = d."application_id" AND a."school_id" = d."school_id"
        WHERE d."school_id" = ${ctx.schoolId}::uuid AND d."file_asset_id" = ${assetId}::uuid
          AND a."preferred_branch_id" = ${ctx.branchScopeId}::uuid
        LIMIT 1
      `;
      if (!belongsToBranch[0]) throw new CmsServiceError("Protected document not found.", 404, "NOT_FOUND");
    }
    const asset = await tx.fileAsset.findFirst({
      where: { id: assetId, schoolId: ctx.schoolId, visibility: "PRIVATE", lifecycleStatus: "ACTIVE" },
    });
    if (!asset) throw new CmsServiceError("Protected document not found.", 404, "NOT_FOUND");
    const root = getStorageRoot();
    const parts = asset.storageKey.split("/");
    const absPath = resolveSafeStoragePath(root, ...parts);
    const bytes = await readFile(absPath);
    await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.userId, action: "PRIVATE_APPLICATION_DOCUMENT_ACCESSED", entityType: "file_assets", entityId: assetId });
    return { bytes, filename: asset.originalFilename, mimeType: asset.mimeType };
  });
}

export async function createInternalAdmissionEnquiry(rawBody: unknown) {
  const obj = (typeof rawBody === "object" && rawBody !== null ? rawBody : {}) as Record<string, unknown>;
  const input = admissionEnquiryIntakeSchema.parse({
    ...obj,
    privacyAccepted: true,
  });
  return runSchoolCmsTransaction("school.admission_enquiries.manage", async (tx, ctx) => {
    if (input.phone || input.email) {
      const dup = await tx.$queryRaw<Array<{ id: string; reference_code: string }>>`
        SELECT "id"::text, "reference_code" FROM "admission_enquiries"
        WHERE "school_id" = ${ctx.schoolId}::uuid
          AND "status" != 'CLOSED'::"AdmissionEnquiryStatus"
          AND LOWER("guardian_name") = LOWER(${input.guardianName})
          AND LOWER("interested_class") = LOWER(${input.interestedClass})
          AND (
            (${input.phone ?? null}::text IS NOT NULL AND "phone" = ${input.phone ?? null})
            OR (${input.email ?? null}::text IS NOT NULL AND LOWER("email") = LOWER(${input.email ?? ""}))
          )
        LIMIT 1
      `;
      if (dup[0]) {
        throw new CmsServiceError(
          `Active enquiry ${dup[0].reference_code} already exists for ${input.guardianName} (${input.interestedClass}).`,
          409,
          "DUPLICATE_ENQUIRY",
        );
      }
    }
    const year = new Date().getUTCFullYear();
    const ref = await nextTenantNumber(tx, { schoolId: ctx.schoolId }, { seriesKey: "ADMISSION_ENQUIRY", prefix: `ENQ-${year}-`, padding: 6 });
    const id = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "admission_enquiries" ("id", "school_id", "preferred_branch_id", "reference_code", "guardian_name", "email", "phone", "interested_class", "message")
      VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${input.preferredBranchId ?? null}::uuid, ${ref}, ${input.guardianName}, ${input.email ?? null}, ${input.phone ?? null}, ${input.interestedClass}, ${input.message ?? null})
    `;
    await writeAuditEvent(tx, {
      schoolId: ctx.schoolId,
      actorId: ctx.userId,
      action: "INTERNAL_ADMISSION_ENQUIRY_CREATED",
      entityType: "admission_enquiries",
      entityId: id,
      metadata: { referenceCode: ref, interestedClass: input.interestedClass },
    });
    return { id, referenceCode: ref, guardianName: input.guardianName, interestedClass: input.interestedClass, status: "NEW" };
  });
}

export async function createInternalContactEnquiry(rawBody: unknown) {
  const obj = (typeof rawBody === "object" && rawBody !== null ? rawBody : {}) as Record<string, unknown>;
  const input = contactEnquiryIntakeSchema.parse({
    ...obj,
    privacyAccepted: true,
  });
  return runSchoolCmsTransaction("school.contact_enquiries.manage", async (tx, ctx) => {
    const year = new Date().getUTCFullYear();
    const ref = await nextTenantNumber(tx, { schoolId: ctx.schoolId }, { seriesKey: "CONTACT_ENQUIRY", prefix: `CNT-${year}-`, padding: 6 });
    const id = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "contact_enquiries" ("id", "school_id", "reference_code", "sender_name", "email", "phone", "category", "subject", "message")
      VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${ref}, ${input.senderName}, ${input.email ?? null}, ${input.phone ?? null}, ${input.category}, ${input.subject}, ${input.message})
    `;
    await writeAuditEvent(tx, {
      schoolId: ctx.schoolId,
      actorId: ctx.userId,
      action: "INTERNAL_CONTACT_ENQUIRY_CREATED",
      entityType: "contact_enquiries",
      entityId: id,
      metadata: { referenceCode: ref, category: input.category },
    });
    return { id, referenceCode: ref, senderName: input.senderName, category: input.category, status: "NEW" };
  });
}
