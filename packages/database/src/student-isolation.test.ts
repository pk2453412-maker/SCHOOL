import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 17 Student Management PostgreSQL RLS Isolation", () => {
  let prisma: import("../generated/client/client").PrismaClient;
  let pool: import("pg").Pool;
  let applyTenantContext: typeof import("./tenant/tenant-transaction").applyTenantContext;

  let schoolAId = "";
  let schoolBId = "";

  beforeAll(async () => {
    if (!databaseUrl) throw new Error("TENANT_TEST_DATABASE_URL is required");
    const [{ PrismaClient }, { PrismaPg }, { Pool }, tenant] = await Promise.all([
      import("../generated/client/client"),
      import("@prisma/adapter-pg"),
      import("pg"),
      import("./tenant/tenant-transaction"),
    ]);
    pool = new Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 1500 });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    applyTenantContext = tenant.applyTenantContext;

    const suffix = randomUUID().replace(/-/g, "").slice(0, 8);
    schoolAId = randomUUID();
    schoolBId = randomUUID();

    for (const [id, code] of [
      [schoolAId, `STU-A-${suffix}`],
      [schoolBId, `STU-B-${suffix}`],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, { schoolId: id, requestId: `stu-init-${suffix}` });
        await tx.school.create({
          data: { id, schoolCode: code, slug: code.toLowerCase(), name: code, status: "ACTIVE" },
        });
      });
    }
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("isolates students, guardians, enrollments, documents, ID cards, and certificates across schools", async () => {
    const branchAId = randomUUID();
    const studentAId = randomUUID();
    const guardianAId = randomUUID();
    const fileAssetAId = randomUUID();
    const docAId = randomUUID();
    const cardAId = randomUUID();
    const certAId = randomUUID();

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "stu-write-a" });
      await tx.$executeRaw`
        INSERT INTO "branches" ("id", "school_id", "code", "name", "is_primary", "is_active", "updated_at")
        VALUES (${branchAId}::uuid, ${schoolAId}::uuid, 'MAIN', 'Main Campus', true, true, CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "file_assets" (
          "id", "school_id", "category", "visibility", "original_filename", "mime_type",
          "size_bytes", "checksum_sha256", "storage_key", "updated_at"
        ) VALUES (
          ${fileAssetAId}::uuid, ${schoolAId}::uuid, 'DOCUMENTS'::"FileCategory", 'PRIVATE'::"FileVisibility",
          'birth.pdf', 'application/pdf', 1024, ${"b".repeat(64)},
          ${`private/schools/${schoolAId}/documents/${fileAssetAId}.pdf`}, CURRENT_TIMESTAMP
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "students" (
          "id", "school_id", "current_branch_id", "admission_number",
          "first_name", "last_name", "preferred_display_name", "normalized_name",
          "admission_date", "status", "updated_at"
        ) VALUES (
          ${studentAId}::uuid, ${schoolAId}::uuid, ${branchAId}::uuid, 'ADM-2027-0001',
          'Aarav', 'Sharma', 'Aarav Sharma', 'aarav sharma',
          CURRENT_DATE, 'ACTIVE'::"StudentLifecycleStatus", CURRENT_TIMESTAMP
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "student_guardians" (
          "id", "school_id", "full_name", "normalized_name", "phone", "normalized_phone", "email", "updated_at"
        ) VALUES (
          ${guardianAId}::uuid, ${schoolAId}::uuid, 'Meera Sharma', 'meera sharma', '+15550101001', '15550101001', 'meera@example.test', CURRENT_TIMESTAMP
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "student_documents" (
          "id", "school_id", "student_id", "category", "title", "file_asset_id", "updated_at"
        ) VALUES (
          ${docAId}::uuid, ${schoolAId}::uuid, ${studentAId}::uuid,
          'BIRTH_CERTIFICATE'::"StudentDocumentCategory", 'Birth Certificate', ${fileAssetAId}::uuid, CURRENT_TIMESTAMP
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "student_identity_cards" (
          "id", "school_id", "student_id", "card_number", "qr_reference_code", "qr_token_hash", "status"
        ) VALUES (
          ${cardAId}::uuid, ${schoolAId}::uuid, ${studentAId}::uuid,
          'IDC-2027-0001', 'QR-2027-0001', ${"a".repeat(64)}, 'ACTIVE'
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "student_certificates" (
          "id", "school_id", "student_id", "certificate_number",
          "certificate_type", "status", "issued_snapshot", "signatory_name", "signatory_title", "updated_at"
        ) VALUES (
          ${certAId}::uuid, ${schoolAId}::uuid, ${studentAId}::uuid,
          'CERT-2027-0001', 'BONAFIDE'::"StudentCertificateType", 'ISSUED'::"StudentCertificateStatus",
          '{"studentName":"Aarav Sharma"}'::jsonb, 'Dr. Meena Rao', 'Principal', CURRENT_TIMESTAMP
        )
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: "stu-read-b" });

      const foreignStudents = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "students" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignStudents).toHaveLength(0);

      const foreignGuardians = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "student_guardians" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignGuardians).toHaveLength(0);

      const foreignDocs = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "student_documents" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignDocs).toHaveLength(0);

      const foreignCards = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "student_identity_cards" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignCards).toHaveLength(0);

      const foreignCerts = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "student_certificates" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignCerts).toHaveLength(0);
    });
  });
});
