import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSchoolStorageKey, createStudentPrivateStorageKey } from "@arclivo/storage";
import pg from "pg";
import sharp from "sharp";
import { ensureSharpFontConfig } from "../src/documents/fonts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");

function assertDevelopmentSafety() {
  if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEVELOPMENT_SEED !== "true") {
    throw new Error(
      "Refusing to run demo document studio fixture seed: set NODE_ENV=development and ALLOW_DEVELOPMENT_SEED=true.",
    );
  }
  const dbHost = process.env.DATABASE_HOST ?? "127.0.0.1";
  const dbUrl = process.env.DATABASE_URL ?? "";
  if (!dbHost.includes("127.0.0.1") && !dbHost.includes("localhost") && !dbUrl.includes("127.0.0.1")) {
    throw new Error("Refusing to seed demo fixtures against a non-local database.");
  }
}

async function createSignaturePng(): Promise<Buffer> {
  ensureSharpFontConfig();
  // Clean calligraphic cursive flourish stroke clearly marked for fictional signatory Dr. Meera Deshmukh
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="160" viewBox="0 0 520 160">
    <path d="M 38 118 C 52 54, 92 32, 108 82 C 118 112, 92 128, 72 112 C 62 104, 118 68, 148 84 C 166 94, 152 112, 178 92 C 204 74, 212 104, 240 84 C 258 72, 266 98, 294 82 C 330 62, 344 102, 386 78 C 414 62, 434 84, 474 72" fill="none" stroke="#0F2A5A" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M 86 126 Q 248 106 436 116" fill="none" stroke="#0F2A5A" stroke-width="3.0" stroke-linecap="round"/>
  </svg>`;
  return sharp(Buffer.from(svg, "utf8")).png({ compressionLevel: 9 }).toBuffer();
}

async function createSchoolSealPng(): Promise<Buffer> {
  ensureSharpFontConfig();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <circle cx="200" cy="200" r="186" fill="none" stroke="#1E3A8A" stroke-width="10"/>
    <circle cx="200" cy="200" r="170" fill="none" stroke="#B45309" stroke-width="4" stroke-dasharray="10 6"/>
    <circle cx="200" cy="200" r="102" fill="#1E3A8A" fill-opacity="0.06" stroke="#1E3A8A" stroke-width="4"/>
    <polygon points="200,130 218,176 266,178 228,208 242,254 200,226 158,254 172,208 134,178 182,176" fill="#B45309" fill-opacity="0.86"/>
    <text x="200" y="74" text-anchor="middle" font-family="Inter, sans-serif" font-size="16" font-weight="700" fill="#1E3A8A">SUNRISE PUBLIC</text>
    <text x="200" y="94" text-anchor="middle" font-family="Inter, sans-serif" font-size="14" font-weight="700" fill="#1E3A8A">SCHOOL</text>
    <text x="200" y="330" text-anchor="middle" font-family="Inter, sans-serif" font-size="15" font-weight="700" fill="#1E3A8A">OFFICIAL SEAL · DEMO</text>
  </svg>`;
  return sharp(Buffer.from(svg, "utf8")).png({ compressionLevel: 9 }).toBuffer();
}

async function createNeutralAvatarBadgePng(initials: string, bgTop: string, bgBottom: string, accent: string): Promise<Buffer> {
  ensureSharpFontConfig();
  // Fictional neutral monogram graphic clearly labeled DEMO SAMPLE (never synthesizes a human face)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBottom}"/>
      </linearGradient>
    </defs>
    <rect width="600" height="720" fill="url(#bg)"/>
    <circle cx="300" cy="245" r="108" fill="#FFFFFF" fill-opacity="0.22" stroke="${accent}" stroke-width="8"/>
    <path d="M 118 650 C 118 485 482 485 482 650 Z" fill="#FFFFFF" fill-opacity="0.22" stroke="${accent}" stroke-width="8"/>
    <text x="300" y="275" text-anchor="middle" font-family="Inter, sans-serif" font-size="96" font-weight="700" fill="#FFFFFF">${initials}</text>
    <rect x="135" y="645" width="330" height="44" rx="22" fill="#0F172A" fill-opacity="0.55"/>
    <text x="300" y="675" text-anchor="middle" font-family="Inter, sans-serif" font-size="22" font-weight="600" fill="#F8FAFC">DEMO STUDENT BADGE</text>
  </svg>`;
  return sharp(Buffer.from(svg, "utf8")).png({ compressionLevel: 9 }).toBuffer();
}

async function main() {
  assertDevelopmentSafety();

  const pool = new pg.Pool({
    host: "127.0.0.1",
    port: 55432,
    user: process.env.POSTGRES_USER ?? "postgres",
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.POSTGRES_DB ?? "arclivo_school",
  });

  const storageRoot = path.resolve(repoRoot, "storage");
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const schoolRes = await client.query<{ id: string; name: string; school_code: string }>(
      `SELECT id::text, name, school_code FROM schools WHERE school_code = 'SPS-DEMO-001' LIMIT 1`,
    );
    const school = schoolRes.rows[0];
    if (!school) {
      throw new Error("Isolated demo school SPS-DEMO-001 not found in local database.");
    }

    const [branchRes, sessionRes, brandingRes] = await Promise.all([
      client.query<{ id: string; name: string; is_primary: boolean }>(
        `SELECT id::text, name, is_primary FROM branches WHERE school_id = $1::uuid ORDER BY is_primary DESC, name ASC`,
        [school.id],
      ),
      client.query<{ id: string; name: string }>(
        `SELECT id::text, name FROM academic_sessions WHERE school_id = $1::uuid ORDER BY is_current DESC, start_date DESC LIMIT 1`,
        [school.id],
      ),
      client.query<{ id: string }>(
        `SELECT id::text FROM file_assets
         WHERE school_id = $1::uuid AND visibility = 'PUBLIC' AND lifecycle_status = 'ACTIVE' AND category IN ('BRANDING', 'WEBSITE')
         ORDER BY CASE WHEN original_filename LIKE '%logo%' THEN 0 ELSE 1 END, created_at DESC LIMIT 1`,
        [school.id],
      ),
    ]);

    const mainBranch = branchRes.rows[0];
    const secondBranch = branchRes.rows[1] ?? mainBranch;
    const session = sessionRes.rows[0];
    if (!mainBranch || !session) {
      throw new Error("SPS-DEMO-001 missing branch or academic session.");
    }

    // Enrich Sunrise Demo school_profiles without clobbering existing fields
    await client.query(
      `UPDATE school_profiles
       SET legal_name = COALESCE(legal_name, 'Sunrise Educational Trust (Demo)'),
           education_board = COALESCE(education_board, 'CBSE'),
           affiliation_number = COALESCE(affiliation_number, 'DEMO-CBSE-2730198'),
           email = COALESCE(email, 'office@sunriseschool.demo'),
           phone = COALESCE(phone, '+91 11 4000 1200'),
           address_line_1 = COALESCE(address_line_1, '14 Institutional Campus, Sector 9'),
           city = COALESCE(city, 'New Delhi'),
           state_province = COALESCE(state_province, 'Delhi'),
           postal_code = COALESCE(postal_code, '110075'),
           country_code = COALESCE(country_code, 'IN'),
           logo_asset_id = COALESCE(logo_asset_id, $2::uuid),
           updated_at = CURRENT_TIMESTAMP
       WHERE school_id = $1::uuid`,
      [school.id, brandingRes.rows[0]?.id ?? null],
    );

    // Save private signature & seal assets
    const [sigPng, sealPng] = await Promise.all([createSignaturePng(), createSchoolSealPng()]);

    const savePrivateDocAsset = async (filename: string, data: Buffer) => {
      const storageKey = createSchoolStorageKey("private", school.id, "documents");
      const fileId = storageKey.split("/").pop()!;
      const absPath = path.resolve(storageRoot, ...storageKey.split("/"));
      await fs.promises.mkdir(path.dirname(absPath), { recursive: true });
      await fs.promises.writeFile(absPath, data);
      const sha = createHash("sha256").update(data).digest("hex");
      await client.query(
        `INSERT INTO file_assets (
           id, school_id, original_filename, storage_key, mime_type, size_bytes,
           checksum_sha256, visibility, category, lifecycle_status, updated_at
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, 'image/png', $5, $6,
           'PRIVATE'::"FileVisibility", 'DOCUMENTS'::"FileCategory", 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
         )`,
        [fileId, school.id, filename, storageKey, data.byteLength, sha],
      );
      return fileId;
    };

    const existingSettingsRes = await client.query<{ settings: Record<string, unknown> }>(
      `SELECT settings FROM school_settings WHERE school_id = $1::uuid LIMIT 1`,
      [school.id],
    );
    const prevSettings = existingSettingsRes.rows[0]?.settings ?? {};
    const prevDocStudio = (prevSettings.documentStudio as Record<string, unknown> | undefined) ?? {};

    const sigAssetId = await savePrivateDocAsset("demo-principal-signature.png", sigPng);
    const sealAssetId = await savePrivateDocAsset("demo-school-seal.png", sealPng);

    const nextSettings = {
      ...prevSettings,
      documentStudio: {
        ...prevDocStudio,
        primaryColorHex: "#172554",
        secondaryColorHex: "#3156D8",
        accentColorHex: "#D4A853",
        signatoryName: "Dr. Meera Deshmukh",
        signatoryTitle: "Principal",
        signatureFileAssetId: sigAssetId,
        sealFileAssetId: sealAssetId,
      },
    };

    await client.query(
      `INSERT INTO school_settings (id, school_id, settings, updated_at)
       VALUES ($1::uuid, $2::uuid, $3::jsonb, CURRENT_TIMESTAMP)
       ON CONFLICT (school_id)
       DO UPDATE SET settings = EXCLUDED.settings, updated_at = CURRENT_TIMESTAMP`,
      [randomUUID(), school.id, JSON.stringify(nextSettings)],
    );

    const demoStudents = [
      {
        admissionNumber: "DEMO-STD-01",
        firstName: "Om",
        lastName: "Roy",
        displayName: "Om Roy",
        className: "Grade 4",
        sectionName: "A",
        rollNumber: "04",
        branchId: mainBranch.id,
        status: "ACTIVE",
        enrollmentStatus: "ACTIVE",
        photoColors: ["#1E3A8A", "#2563EB", "#F59E0B", "OR"] as const,
        guardianName: "Sandeep Roy",
        guardianPhone: "+919810000101",
      },
      {
        admissionNumber: "DEMO-STD-02",
        firstName: "Aishwarya",
        lastName: "Venkataraman Subramanian",
        displayName: "Aishwarya Venkataraman Subramanian",
        className: "Grade 12",
        sectionName: "B",
        rollNumber: "42",
        branchId: mainBranch.id,
        status: "ACTIVE",
        enrollmentStatus: "ACTIVE",
        photoColors: ["#7F1D1D", "#B91C1C", "#FBBF24", "AS"] as const,
        guardianName: "Venkataraman Subramanian",
        guardianPhone: "+919810000102",
      },
      {
        admissionNumber: "DEMO-STD-03",
        firstName: "आर्यन",
        lastName: "शर्मा",
        displayName: "आर्यन शर्मा",
        className: "Grade 10",
        sectionName: "A",
        rollNumber: "19",
        branchId: mainBranch.id,
        status: "ACTIVE",
        enrollmentStatus: "ACTIVE",
        photoColors: ["#064E3B", "#059669", "#FCD34D", "AS"] as const,
        guardianName: "राजेश शर्मा",
        guardianPhone: "+919810000103",
      },
      {
        admissionNumber: "DEMO-STD-04",
        firstName: "प्रिया",
        lastName: "कुमारी",
        displayName: "प्रिया कुमारी",
        className: "Grade 8",
        sectionName: "C",
        rollNumber: "07",
        branchId: secondBranch.id,
        status: "ACTIVE",
        enrollmentStatus: "ACTIVE",
        photoColors: null, // Explicitly no photograph to verify neutral placeholder!
        guardianName: "अनिल कुमार",
        guardianPhone: "+919810000104",
      },
      {
        admissionNumber: "DEMO-STD-05",
        firstName: "Kabir",
        lastName: "Malhotra",
        displayName: "Kabir Malhotra",
        className: "Grade 10",
        sectionName: "B",
        rollNumber: "23",
        branchId: mainBranch.id,
        status: "ACTIVE",
        enrollmentStatus: "ACTIVE",
        photoColors: ["#0F172A", "#4338CA", "#38BDF8", "KM"] as const,
        guardianName: "Ritu Malhotra",
        guardianPhone: "+919810000105",
      },
      {
        admissionNumber: "DEMO-STD-06",
        firstName: "Neha",
        lastName: "Kulkarni",
        displayName: "Neha Kulkarni",
        className: "Grade 9",
        sectionName: "A",
        rollNumber: "12",
        branchId: mainBranch.id,
        status: "WITHDRAWN",
        enrollmentStatus: "WITHDRAWN",
        photoColors: null,
        guardianName: "Prakash Kulkarni",
        guardianPhone: "+919810000106",
      },
    ];

    for (const ds of demoStudents) {
      const existingStu = await client.query<{ id: string; photo_asset_id: string | null }>(
        `SELECT id::text, photo_asset_id::text FROM students WHERE school_id = $1::uuid AND admission_number = $2 LIMIT 1`,
        [school.id, ds.admissionNumber],
      );
      const studentId = existingStu.rows[0]?.id ?? randomUUID();
      let photoAssetId = existingStu.rows[0]?.photo_asset_id ?? null;

      if (ds.photoColors && !photoAssetId) {
        const [c1, c2, acc, init] = ds.photoColors;
        const avatarPng = await createNeutralAvatarBadgePng(init, c1, c2, acc);
        const slot = createStudentPrivateStorageKey(school.id, studentId, "profile");
        const absPath = path.resolve(storageRoot, ...slot.storageKey.split("/"));
        await fs.promises.mkdir(path.dirname(absPath), { recursive: true });
        await fs.promises.writeFile(absPath, avatarPng);
        const sha = createHash("sha256").update(avatarPng).digest("hex");

        await client.query(
          `INSERT INTO file_assets (
             id, school_id, branch_id, original_filename, storage_key, mime_type,
             size_bytes, checksum_sha256, visibility, category, lifecycle_status, updated_at
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, $5, 'image/png', $6, $7,
             'PRIVATE'::"FileVisibility", 'STUDENTS'::"FileCategory", 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
           )`,
          [slot.fileId, school.id, ds.branchId, `${ds.admissionNumber}-demo.png`, slot.storageKey, avatarPng.byteLength, sha],
        );
        photoAssetId = slot.fileId;
      }

      if (existingStu.rows[0]) {
        await client.query(
          `UPDATE students
           SET first_name = $2, last_name = $3, preferred_display_name = $4,
               normalized_name = $5, photo_asset_id = $6::uuid, status = $7::"StudentLifecycleStatus",
               current_branch_id = $8::uuid, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1::uuid`,
          [
            studentId,
            ds.firstName,
            ds.lastName,
            ds.displayName,
            ds.displayName.toLowerCase(),
            photoAssetId,
            ds.status,
            ds.branchId,
          ],
        );
      } else {
        await client.query(
          `INSERT INTO students (
             id, school_id, admission_number, first_name, last_name, preferred_display_name,
             normalized_name, date_of_birth, gender, photo_asset_id, admission_date,
             status, current_branch_id, updated_at
           ) VALUES (
             $1::uuid, $2::uuid, $3, $4, $5, $6, $7, '2011-05-12'::date, 'UNSPECIFIED',
             $8::uuid, '2022-04-01'::date, $9::"StudentLifecycleStatus", $10::uuid, CURRENT_TIMESTAMP
           )`,
          [
            studentId,
            school.id,
            ds.admissionNumber,
            ds.firstName,
            ds.lastName,
            ds.displayName,
            ds.displayName.toLowerCase(),
            photoAssetId,
            ds.status,
            ds.branchId,
          ],
        );
      }

      const enrExist = await client.query<{ id: string }>(
        `SELECT id::text FROM student_enrollments WHERE school_id = $1::uuid AND student_id = $2::uuid AND academic_session_id = $3::uuid LIMIT 1`,
        [school.id, studentId, session.id],
      );
      if (!enrExist.rows[0]) {
        await client.query(
          `INSERT INTO student_enrollments (
             id, school_id, student_id, branch_id, academic_session_id,
             class_name, section_name, roll_number, enrollment_date, status, updated_at
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6, $7, $8, '2026-04-01'::date, $9::"StudentEnrollmentStatus", CURRENT_TIMESTAMP
           )`,
          [
            randomUUID(),
            school.id,
            studentId,
            ds.branchId,
            session.id,
            ds.className,
            ds.sectionName,
            ds.rollNumber,
            ds.enrollmentStatus,
          ],
        );
      }

      const gExist = await client.query<{ id: string }>(
        `SELECT guardian_id::text AS id FROM student_guardian_relationships WHERE school_id = $1::uuid AND student_id = $2::uuid LIMIT 1`,
        [school.id, studentId],
      );
      if (!gExist.rows[0]) {
        const gId = randomUUID();
        await client.query(
          `INSERT INTO student_guardians (id, school_id, full_name, normalized_name, phone, normalized_phone, updated_at)
           VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
          [gId, school.id, ds.guardianName, ds.guardianName.toLowerCase(), ds.guardianPhone, ds.guardianPhone],
        );
        await client.query(
          `INSERT INTO student_guardian_relationships (id, school_id, student_id, guardian_id, relationship_type, is_primary_contact, updated_at)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'PARENT'::"StudentGuardianRelationshipType", true, CURRENT_TIMESTAMP)`,
          [randomUUID(), school.id, studentId, gId],
        );
      }
    }

    await client.query("COMMIT");
    console.log(
      `Seeded ${demoStudents.length} fictional Document Studio demo records + signature/seal assets for ${school.school_code}.`,
    );
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
