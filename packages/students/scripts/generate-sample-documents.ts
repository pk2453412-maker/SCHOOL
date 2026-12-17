import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import sharp from "sharp";
import {
  buildCertificateScene,
  CERTIFICATE_TEMPLATE_PRESETS,
} from "../src/documents/certificate-templates";
import { getCertificateCatalogEntry } from "../src/documents/variables";
import { buildIdCardScenes, ID_CARD_TEMPLATE_PRESETS } from "../src/documents/id-card-templates";
import {
  generateBulkCertificatesPdf,
  generateStudentCertificatePdf,
  generateStudentIdCardPairPdf,
  generateStudentIdCardPrintSheetPdf,
  renderDocumentSceneToPng,
} from "../src/documents/pdf";
import { composeA4PrintSheetPreviewScene } from "../src/documents/print-sheet";
import type { StudentCertificateSnapshot } from "../src/types/index";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");

async function readStorageDataUri(storageRoot: string, storageKey: string | null, mimeType: string | null): Promise<string | null> {
  if (!storageKey) return null;
  const fullPath = path.resolve(storageRoot, ...storageKey.split("/"));
  if (!fs.existsSync(fullPath)) return null;
  const bytes = await fs.promises.readFile(fullPath);
  return `data:${mimeType ?? "image/png"};base64,${bytes.toString("base64")}`;
}

async function main() {
  const storageRoot = path.resolve(repoRoot, "storage");
  const samplesRoot = path.resolve(repoRoot, "docs/student-documents/samples");
  const idCardsDir = path.join(samplesRoot, "id-cards");
  const sheetsDir = path.join(samplesRoot, "print-sheets");
  const certsDir = path.join(samplesRoot, "certificates");

  await Promise.all([
    fs.promises.mkdir(idCardsDir, { recursive: true }),
    fs.promises.mkdir(sheetsDir, { recursive: true }),
    fs.promises.mkdir(certsDir, { recursive: true }),
  ]);

  const pool = new pg.Pool({
    host: "127.0.0.1",
    port: 55432,
    user: process.env.POSTGRES_USER ?? "postgres",
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.POSTGRES_DB ?? "arclivo_school",
  });

  const client = await pool.connect();
  const manifest: {
    generatedAt: string;
    schoolCode: string;
    idCards: Array<{ templateKey: string; orientation: string; widthPx: number; heightPx: number; pdfPath: string; frontPngPath: string; backPngPath: string }>;
    printSheets: Array<{ name: string; pdfPath: string; previewPngPath: string; cols: number; rows: number }>;
    certificates: Array<{ name: string; templateKey: string; widthPx: number; heightPx: number; pdfPath: string; pngPath: string }>;
  } = {
    generatedAt: new Date().toISOString(),
    schoolCode: "SPS-DEMO-001",
    idCards: [],
    printSheets: [],
    certificates: [],
  };

  try {
    const schRes = await client.query<{ id: string; name: string; school_code: string }>(
      `SELECT id::text, name, school_code FROM schools WHERE school_code = 'SPS-DEMO-001' LIMIT 1`,
    );
    const school = schRes.rows[0];
    if (!school) throw new Error("SPS-DEMO-001 not found");

    const [profileRes, settingsRes, studentsRes] = await Promise.all([
      client.query<{
        legal_name: string | null;
        education_board: string | null;
        affiliation_number: string | null;
        email: string | null;
        phone: string | null;
        address_line_1: string | null;
        city: string | null;
        state_province: string | null;
        postal_code: string | null;
        logo_storage_key: string | null;
        logo_mime: string | null;
      }>(
        `SELECT sp.legal_name, sp.education_board, sp.affiliation_number, sp.email, sp.phone,
                sp.address_line_1, sp.city, sp.state_province, sp.postal_code,
                fa.storage_key AS logo_storage_key, fa.mime_type AS logo_mime
         FROM school_profiles sp
         LEFT JOIN file_assets fa ON fa.id = sp.logo_asset_id
         WHERE sp.school_id = $1::uuid LIMIT 1`,
        [school.id],
      ),
      client.query<{ settings: Record<string, unknown> }>(
        `SELECT settings FROM school_settings WHERE school_id = $1::uuid LIMIT 1`,
        [school.id],
      ),
      client.query<{
        id: string;
        admission_number: string;
        preferred_display_name: string;
        branch_name: string;
        class_name: string | null;
        section_name: string | null;
        roll_number: string | null;
        session_name: string | null;
        admission_date: string;
        photo_storage_key: string | null;
        photo_mime: string | null;
      }>(
        `SELECT s.id::text, s.admission_number, s.preferred_display_name, b.name AS branch_name,
                e.class_name, e.section_name, e.roll_number, sess.name AS session_name,
                s.admission_date::text, fa.storage_key AS photo_storage_key, fa.mime_type AS photo_mime
         FROM students s
         INNER JOIN branches b ON b.id = s.current_branch_id
         LEFT JOIN file_assets fa ON fa.id = s.photo_asset_id
         LEFT JOIN LATERAL (
           SELECT class_name, section_name, roll_number, academic_session_id
           FROM student_enrollments WHERE student_id = s.id AND school_id = s.school_id
           ORDER BY created_at DESC LIMIT 1
         ) e ON true
         LEFT JOIN academic_sessions sess ON sess.id = e.academic_session_id
         WHERE s.school_id = $1::uuid AND s.admission_number LIKE 'DEMO-STD-%'
         ORDER BY s.admission_number ASC`,
        [school.id],
      ),
    ]);

    const prof = profileRes.rows[0];
    const docStudio = (settingsRes.rows[0]?.settings?.documentStudio as Record<string, unknown> | undefined) ?? {};
    const sigAssetId = typeof docStudio.signatureFileAssetId === "string" ? docStudio.signatureFileAssetId : null;
    const sealAssetId = typeof docStudio.sealFileAssetId === "string" ? docStudio.sealFileAssetId : null;

    const [sigAssetRow, sealAssetRow] = await Promise.all([
      sigAssetId
        ? client.query<{ storage_key: string; mime_type: string }>(`SELECT storage_key, mime_type FROM file_assets WHERE id = $1::uuid`, [sigAssetId])
        : Promise.resolve({ rows: [] }),
      sealAssetId
        ? client.query<{ storage_key: string; mime_type: string }>(`SELECT storage_key, mime_type FROM file_assets WHERE id = $1::uuid`, [sealAssetId])
        : Promise.resolve({ rows: [] }),
    ]);

    const logoUri = await readStorageDataUri(storageRoot, prof?.logo_storage_key ?? null, prof?.logo_mime ?? null);
    const sigUri = await readStorageDataUri(storageRoot, sigAssetRow.rows[0]?.storage_key ?? null, sigAssetRow.rows[0]?.mime_type ?? null);
    const sealUri = await readStorageDataUri(storageRoot, sealAssetRow.rows[0]?.storage_key ?? null, sealAssetRow.rows[0]?.mime_type ?? null);

    const students = await Promise.all(
      studentsRes.rows.map(async (r) => ({
        ...r,
        photoUri: await readStorageDataUri(storageRoot, r.photo_storage_key, r.photo_mime),
      })),
    );
    if (students.length < 5) {
      throw new Error("Run seed-document-studio-demo.ts before generating samples.");
    }

    const address = [prof?.address_line_1, prof?.city, prof?.state_province, prof?.postal_code]
      .filter(Boolean)
      .join(", ");

    // 1) All 10 ID Card templates across our demo showcase students (short, long, Hindi, photo, no-photo)
    const idItemsForSheetPortrait = [];
    const idItemsForSheetLandscape = [];

    for (let i = 0; i < ID_CARD_TEMPLATE_PRESETS.length; i += 1) {
      const preset = ID_CARD_TEMPLATE_PRESETS[i]!;
      const stu = students[i % 5]!; // cycles through Om Roy, Aishwarya Long Name, आर्यन शर्मा, प्रिया कुमारी (no photo!), Kabir Malhotra
      const cardData = {
        cardNumber: `SAMPLE-IDC-${String(i + 1).padStart(2, "0")}`,
        studentName: stu.preferred_display_name,
        admissionNumber: stu.admission_number,
        rollNumber: stu.roll_number,
        className: stu.class_name,
        sectionName: stu.section_name,
        classSection: stu.class_name ? `${stu.class_name} - ${stu.section_name ?? ""}` : null,
        academicSessionName: stu.session_name ?? "2026-2027",
        branchName: stu.branch_name,
        schoolName: school.name,
        schoolCode: school.school_code,
        schoolAddress: address,
        schoolPhone: prof?.phone ?? "+91 11 4000 1200",
        schoolEmail: prof?.email ?? "office@sunriseschool.demo",
        schoolLogoSrc: logoUri,
        studentPhotoSrc: stu.photoUri,
        signatureImageSrc: sigUri,
        signatoryName: "Dr. Meera Deshmukh",
        signatoryTitle: "Principal",
        qrVerifyUrl: `http://localhost:3000/verify/id-card?sample=1&tpl=${preset.key}`,
        qrShortCode: `SAMPLE-${i + 1}`,
        issuedAt: "2026-04-01",
        expiresAt: "2027-03-31",
        isDraftSample: true,
      };

      const { front, back, design } = buildIdCardScenes(cardData, { templateKey: preset.key });
      const [pdfBuf, frontPng, backPng] = await Promise.all([
        generateStudentIdCardPairPdf([{ ...cardData, design }], design),
        renderDocumentSceneToPng(front, 300),
        renderDocumentSceneToPng(back, 300),
      ]);

      const base = `${String(i + 1).padStart(2, "0")}-${preset.key}`;
      const pdfRel = `docs/student-documents/samples/id-cards/${base}.pdf`;
      const fRel = `docs/student-documents/samples/id-cards/${base}-front-300dpi.png`;
      const bRel = `docs/student-documents/samples/id-cards/${base}-back-300dpi.png`;
      await Promise.all([
        fs.promises.writeFile(path.join(repoRoot, pdfRel), pdfBuf),
        fs.promises.writeFile(path.join(repoRoot, fRel), frontPng),
        fs.promises.writeFile(path.join(repoRoot, bRel), backPng),
      ]);
      const meta = await sharp(frontPng).metadata();
      manifest.idCards.push({
        templateKey: preset.key,
        orientation: design.orientation,
        widthPx: meta.width ?? 0,
        heightPx: meta.height ?? 0,
        pdfPath: pdfRel,
        frontPngPath: fRel,
        backPngPath: bRel,
      });

      if (design.orientation === "PORTRAIT") {
        idItemsForSheetPortrait.push({ ...cardData, design });
      } else {
        idItemsForSheetLandscape.push({ ...cardData, design });
      }
    }

    // 2) A4 Print Sheets (Portrait cards on A4 + Landscape cards on A4)
    const portraitSheetDesign = { templateKey: "classic-academic" as const, orientation: "PORTRAIT" as const };
    const landscapeSheetDesign = { templateKey: "modern-cobalt" as const, orientation: "LANDSCAPE" as const };

    const portraitPairInputs = Array.from({ length: 9 }, (_, idx) => {
      const stu = students[idx % 5]!;
      return {
        cardNumber: `SAMPLE-PS-${idx + 1}`,
        studentName: stu.preferred_display_name,
        admissionNumber: stu.admission_number,
        rollNumber: stu.roll_number,
        className: stu.class_name,
        sectionName: stu.section_name,
        academicSessionName: stu.session_name ?? "2026-2027",
        branchName: stu.branch_name,
        schoolName: school.name,
        schoolCode: school.school_code,
        schoolAddress: address,
        schoolPhone: prof?.phone ?? "+91 11 4000 1200",
        schoolEmail: prof?.email ?? "office@sunriseschool.demo",
        schoolLogoSrc: logoUri,
        studentPhotoSrc: stu.photoUri,
        signatureImageSrc: sigUri,
        signatoryName: "Dr. Meera Deshmukh",
        signatoryTitle: "Principal",
        qrVerifyUrl: `http://localhost:3000/verify/id-card?sample=1&idx=${idx + 1}`,
        issuedAt: "2026-04-01",
        expiresAt: "2027-03-31",
        isDraftSample: true,
        design: portraitSheetDesign,
      };
    });

    const pSheetPdf = await generateStudentIdCardPrintSheetPdf(
      portraitPairInputs,
      portraitSheetDesign,
      { paperSize: "A4_PORTRAIT", sideMode: "FRONT_AND_BACK", cropMarks: true },
    );
    const pComposed = composeA4PrintSheetPreviewScene(
      portraitPairInputs.map((d) => {
        const s = buildIdCardScenes(d, portraitSheetDesign);
        return { front: s.front, back: s.back };
      }),
      { paperSize: "A4_PORTRAIT", sideMode: "FRONT_AND_BACK", cropMarks: true },
      "FRONT",
    );
    const pPreviewPng = await renderDocumentSceneToPng(pComposed.scene, 150);
    await Promise.all([
      fs.promises.writeFile(path.join(sheetsDir, "a4-portrait-9cards-sheet.pdf"), pSheetPdf),
      fs.promises.writeFile(path.join(sheetsDir, "a4-portrait-9cards-front.png"), pPreviewPng),
    ]);
    manifest.printSheets.push({
      name: "A4 Portrait 9-Card Bulk Duplex Sheet",
      pdfPath: "docs/student-documents/samples/print-sheets/a4-portrait-9cards-sheet.pdf",
      previewPngPath: "docs/student-documents/samples/print-sheets/a4-portrait-9cards-front.png",
      cols: pComposed.grid.cols,
      rows: pComposed.grid.rows,
    });

    const lInputs = portraitPairInputs.slice(0, 8).map((d) => ({ ...d, design: landscapeSheetDesign }));
    const lSheetPdf = await generateStudentIdCardPrintSheetPdf(
      lInputs,
      landscapeSheetDesign,
      { paperSize: "A4_PORTRAIT", sideMode: "FRONT_AND_BACK", cropMarks: true },
    );
    const lComposed = composeA4PrintSheetPreviewScene(
      lInputs.map((d) => {
        const s = buildIdCardScenes(d, landscapeSheetDesign);
        return { front: s.front, back: s.back };
      }),
      { paperSize: "A4_PORTRAIT", sideMode: "FRONT_AND_BACK", cropMarks: true },
      "FRONT",
    );
    const lPreviewPng = await renderDocumentSceneToPng(lComposed.scene, 150);
    await Promise.all([
      fs.promises.writeFile(path.join(sheetsDir, "a4-landscape-cards-sheet.pdf"), lSheetPdf),
      fs.promises.writeFile(path.join(sheetsDir, "a4-landscape-cards-front.png"), lPreviewPng),
    ]);
    manifest.printSheets.push({
      name: "A4 Portrait 8-Card Landscape CR80 Sheet",
      pdfPath: "docs/student-documents/samples/print-sheets/a4-landscape-cards-sheet.pdf",
      previewPngPath: "docs/student-documents/samples/print-sheets/a4-landscape-cards-front.png",
      cols: lComposed.grid.cols,
      rows: lComposed.grid.rows,
    });

    // 3) All 12 Certificate templates + Key Statutory/Achievement Workflow Samples
    const certAssets = {
      schoolLogoSrc: logoUri,
      signatureImageSrc: sigUri,
      sealImageSrc: sealUri,
    };

    const certTypeCycle = [
      "ACADEMIC_EXCELLENCE",
      "BONAFIDE",
      "COURSE_COMPLETION",
      "ACHIEVEMENT",
      "MERIT",
      "TRANSFER",
      "APPRECIATION",
      "SPORTS_ACHIEVEMENT",
      "PARTICIPATION",
      "CHARACTER",
      "CONDUCT",
      "ATTENDANCE",
    ] as const;

    const bulkCertSnapshots: Array<{ snapshot: StudentCertificateSnapshot; assets: typeof certAssets }> = [];

    for (let i = 0; i < CERTIFICATE_TEMPLATE_PRESETS.length; i += 1) {
      const preset = CERTIFICATE_TEMPLATE_PRESETS[i]!;
      const cType = certTypeCycle[i % certTypeCycle.length]!;
      const cat = getCertificateCatalogEntry(cType);
      const stu = students[i % 5]!;
      const snap: StudentCertificateSnapshot = {
        certificateNumber: `SAMPLE-CERT-${String(i + 1).padStart(2, "0")}`,
        certificateType: cType,
        schoolName: school.name,
        schoolLegalName: prof?.legal_name ?? null,
        schoolCode: school.school_code,
        schoolAddress: address,
        schoolPhone: prof?.phone ?? null,
        schoolEmail: prof?.email ?? null,
        educationBoard: prof?.education_board ?? "CBSE",
        affiliationNumber: prof?.affiliation_number ?? "DEMO-CBSE-2730198",
        branchName: stu.branch_name,
        studentName: stu.preferred_display_name,
        admissionNumber: stu.admission_number,
        rollNumber: stu.roll_number,
        dateOfBirth: "2011-05-12",
        academicSessionName: stu.session_name ?? "2026-2027",
        className: stu.class_name,
        sectionName: stu.section_name,
        guardianPrimaryName: "Rajesh Sharma / Subramanian",
        admissionDate: stu.admission_date.slice(0, 10),
        issuedAt: "2026-04-01",
        signatoryTitle: "Principal",
        signatoryName: "Dr. Meera Deshmukh",
        remarks: "Demonstration sample generated for institutional visual inspection.",
        title: cat.defaultTitle,
        introText: cat.defaultIntro,
        bodyText: `${stu.preferred_display_name} (${stu.admission_number}) of ${stu.class_name} (${stu.section_name}) at ${school.name} is awarded ${cat.label} in recognition of verified academic and co-curricular record for session 2026-2027.`,
        closingText: cat.defaultClosing,
        achievement: "First Distinction in Inter-School STEM & Humanities Symposium",
        eventName: "Annual Institutional Honors 2026",
        eventDate: "2026-03-25",
        purpose: "Passport & Academic Scholarship Verification",
        qrVerifyUrl: `http://localhost:3000/verify/certificate?sample=1&tpl=${preset.key}`,
        qrShortCode: `SAMPLE-${i + 1}`,
        templateKey: preset.key,
        design: { templateKey: preset.key },
        isDraftWatermark: true,
      };

      const scene = buildCertificateScene(snap, certAssets);
      const [pdfBuf, pngBuf] = await Promise.all([
        generateStudentCertificatePdf(snap, certAssets),
        renderDocumentSceneToPng(scene, 140),
      ]);

      const base = `${String(i + 1).padStart(2, "0")}-${preset.key}`;
      const pdfRel = `docs/student-documents/samples/certificates/${base}.pdf`;
      const pngRel = `docs/student-documents/samples/certificates/${base}.png`;
      await Promise.all([
        fs.promises.writeFile(path.join(repoRoot, pdfRel), pdfBuf),
        fs.promises.writeFile(path.join(repoRoot, pngRel), pngBuf),
      ]);
      const meta = await sharp(pngBuf).metadata();
      manifest.certificates.push({
        name: preset.name,
        templateKey: preset.key,
        widthPx: meta.width ?? 0,
        heightPx: meta.height ?? 0,
        pdfPath: pdfRel,
        pngPath: pngRel,
      });

      if (i < 5) {
        bulkCertSnapshots.push({ snapshot: snap, assets: certAssets });
      }
    }

    // Specific Named Workflow Samples requested in Section 58
    const namedSamples: Array<{ file: string; type: (typeof certTypeCycle)[number]; tpl: (typeof CERTIFICATE_TEMPLATE_PRESETS)[number]["key"]; stuIdx: number }> = [
      { file: "workflow-bonafide-certificate", type: "BONAFIDE", tpl: "classic-institutional", stuIdx: 2 },
      { file: "workflow-transfer-certificate", type: "TRANSFER", tpl: "formal-letterhead", stuIdx: 1 },
      { file: "workflow-achievement-certificate", type: "ACHIEVEMENT", tpl: "navy-gold", stuIdx: 0 },
      { file: "workflow-participation-certificate", type: "PARTICIPATION", tpl: "creative-participation", stuIdx: 3 },
      { file: "workflow-academic-excellence", type: "ACADEMIC_EXCELLENCE", tpl: "royal-academic", stuIdx: 2 },
    ];
    for (const ns of namedSamples) {
      const cat = getCertificateCatalogEntry(ns.type);
      const stu = students[ns.stuIdx]!;
      const snap: StudentCertificateSnapshot = {
        certificateNumber: `SAMPLE-${ns.type}`,
        certificateType: ns.type,
        schoolName: school.name,
        schoolLegalName: prof?.legal_name ?? null,
        schoolCode: school.school_code,
        schoolAddress: address,
        schoolPhone: prof?.phone ?? null,
        schoolEmail: prof?.email ?? null,
        educationBoard: prof?.education_board ?? "CBSE",
        affiliationNumber: prof?.affiliation_number ?? "DEMO-CBSE-2730198",
        branchName: stu.branch_name,
        studentName: stu.preferred_display_name,
        admissionNumber: stu.admission_number,
        rollNumber: stu.roll_number,
        dateOfBirth: "2011-05-12",
        academicSessionName: stu.session_name ?? "2026-2027",
        className: stu.class_name,
        sectionName: stu.section_name,
        guardianPrimaryName: "Authorized Parent Record",
        admissionDate: stu.admission_date.slice(0, 10),
        issuedAt: "2026-04-01",
        signatoryTitle: "Principal",
        signatoryName: "Dr. Meera Deshmukh",
        remarks: null,
        title: cat.defaultTitle,
        introText: cat.defaultIntro,
        bodyText: `Certified record for ${stu.preferred_display_name} (${stu.admission_number}), ${stu.class_name ?? ""} ${stu.section_name ?? ""}, Academic Session ${stu.session_name ?? "2026-2027"}.`,
        closingText: cat.defaultClosing,
        achievement: "Distinguished Honors",
        eventName: "Annual School Honors",
        eventDate: "2026-03-28",
        purpose: "Higher Studies & Verification",
        qrVerifyUrl: `http://localhost:3000/verify/certificate?sample=1&type=${ns.type}`,
        qrShortCode: `SAMPLE-${ns.type}`,
        templateKey: ns.tpl,
        design: { templateKey: ns.tpl },
        isDraftWatermark: true,
      };
      const pdfBuf = await generateStudentCertificatePdf(snap, certAssets);
      await fs.promises.writeFile(path.join(certsDir, `${ns.file}.pdf`), pdfBuf);
    }

    const bulkPdf = await generateBulkCertificatesPdf(bulkCertSnapshots);
    await fs.promises.writeFile(path.join(certsDir, "bulk-certificates-combined.pdf"), bulkPdf);

    await fs.promises.writeFile(
      path.join(samplesRoot, "manifest.json"),
      JSON.stringify(manifest, null, 2),
      "utf8",
    );

    console.log(
      `Generated ${manifest.idCards.length} ID cards, ${manifest.printSheets.length} print sheets, ${manifest.certificates.length} certificate presets + 6 named workflow/bulk PDFs.`,
    );
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
