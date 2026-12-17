// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  buildCertificateScene,
  CERTIFICATE_TEMPLATE_PRESETS,
} from "../src/documents/certificate-templates";
import {
  buildIdCardScenes,
  ID_CARD_TEMPLATE_PRESETS,
} from "../src/documents/id-card-templates";
import {
  buildStudentDocumentsZip,
  generateBulkCertificatesPdf,
  generateStudentCertificatePdf,
  generateStudentIdCardPrintSheetPdf,
  generateStudentIdCardsPdf,
  renderDocumentSceneToPng,
} from "../src/documents/pdf";
import {
  calculatePrintSheetGrid,
  composeA4PrintSheetPreviewScene,
} from "../src/documents/print-sheet";
import { mmToPt, renderDocumentSceneToSvg } from "../src/documents/scene";
import {
  CERTIFICATE_TYPE_CATALOG,
  interpolateCertificateText,
  sanitizeCertificatePlainText,
} from "../src/documents/variables";
import type { StudentCertificateSnapshot } from "../src/types/index";

function parseFirstPdfMediaBox(pdfBuffer: Buffer): { widthPt: number; heightPt: number } {
  const raw = pdfBuffer.toString("latin1");
  const match = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(raw);
  if (!match) {
    throw new Error("PDF missing /MediaBox");
  }
  return {
    widthPt: Number(match[1]),
    heightPt: Number(match[2]),
  };
}

async function createSampleTestPngDataUri(color: { r: number; g: number; b: number }): Promise<string> {
  const png = await sharp({
    create: {
      width: 120,
      height: 140,
      channels: 3,
      background: color,
    },
  })
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

describe("@arclivo/students Document Studio rendering engine", () => {
  it("renders all 10 ID card templates in SVG, exact 300-DPI PNG pixels, and exact CR80 PDF points", async () => {
    const logoUri = await createSampleTestPngDataUri({ r: 23, g: 37, b: 84 });
    const photoUri = await createSampleTestPngDataUri({ r: 37, g: 99, b: 235 });
    const sigUri = await createSampleTestPngDataUri({ r: 15, g: 23, b: 42 });

    expect(ID_CARD_TEMPLATE_PRESETS).toHaveLength(10);

    for (const preset of ID_CARD_TEMPLATE_PRESETS) {
      const { front, back, design } = buildIdCardScenes(
        {
          cardNumber: `IDC-2026-${preset.key.slice(0, 4).toUpperCase()}`,
          studentName: "Aishwarya Venkataraman Subramanian (आर्यन)",
          admissionNumber: "SPS-2026-0042",
          rollNumber: "19",
          className: "Grade 10",
          sectionName: "A",
          academicSessionName: "2026-2027",
          branchName: "Main Campus",
          schoolName: "Sunrise Public School",
          schoolCode: "SPS-DEMO-001",
          schoolAddress: "14 Institutional Area, Sector 9, New Delhi",
          schoolPhone: "+91 11 4000 1200",
          schoolEmail: "office@sunriseschool.edu.in",
          schoolLogoSrc: logoUri,
          studentPhotoSrc: photoUri,
          signatureImageSrc: sigUri,
          signatoryName: "Dr. Meera Deshmukh",
          signatoryTitle: "Principal",
          qrVerifyUrl: "https://arclivo.school/verify/id-card?ref=IDC_OPQ_TEST_01",
          qrShortCode: "IDC_OPQ_TEST_01",
          issuedAt: "2026-04-01",
          expiresAt: "2027-03-31",
          isDraftSample: true,
        },
        { templateKey: preset.key },
      );

      const frontSvg = renderDocumentSceneToSvg(front);
      const backSvg = renderDocumentSceneToSvg(back);
      expect(frontSvg).toContain("<svg");
      expect(backSvg).toContain("<svg");
      // QR vector path renders on either front (e.g. Minimal White) or back depending on preset qrPosition
      expect(frontSvg + backSvg).toContain("<path d=\"M");

      const frontPng = await renderDocumentSceneToPng(front, 300);
      const frontMeta = await sharp(frontPng).metadata();
      if (design.orientation === "LANDSCAPE") {
        expect(frontMeta.width).toBe(1011);
        expect(frontMeta.height).toBe(638);
      } else {
        expect(frontMeta.width).toBe(638);
        expect(frontMeta.height).toBe(1011);
      }

      const pdfBuf = await generateStudentIdCardsPdf(
        [
          {
            cardNumber: "IDC-2026-TEST",
            studentName: "आर्यन शर्मा",
            admissionNumber: "SPS-2026-0099",
            className: "कक्षा १०",
            sectionName: "B",
            schoolName: "Sunrise Public School",
            schoolCode: "SPS-DEMO-001",
            schoolLogoSrc: logoUri,
            studentPhotoSrc: photoUri,
            signatureImageSrc: sigUri,
            qrVerifyUrl: "https://arclivo.school/verify/id-card?ref=IDC_OPQ_TEST_02",
            issuedAt: "2026-04-01",
            emergencyPhone: "+91 99999 00000",
          },
        ],
        {
          orientation: design.orientation,
          primaryColorHex: design.primaryColorHex,
          accentColorHex: design.accentColorHex,
          headerText: design.headerText,
          footerText: design.footerText,
          visibleFields: ["photo", "admissionNumber", "classSection", "signature", "qrCode", "emergencyPhone"],
          includeQrCode: true,
          design: { templateKey: preset.key },
        },
      );

      expect(pdfBuf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
      const mediaBox = parseFirstPdfMediaBox(pdfBuf);
      expect(Math.abs(mediaBox.widthPt - mmToPt(design.widthMm))).toBeLessThan(0.5);
      expect(Math.abs(mediaBox.heightPt - mmToPt(design.heightMm))).toBeLessThan(0.5);
    }
  }, 60_000);

  it("renders A4 print sheets without shrinking physical CR80 dimensions and mirrors duplex backs", async () => {
    const portraitGrid = calculatePrintSheetGrid(53.98, 85.6, {
      paperSize: "A4_PORTRAIT",
      marginTopMm: 10,
      marginRightMm: 10,
      marginBottomMm: 10,
      marginLeftMm: 10,
      gapXMm: 6,
      gapYMm: 6,
      bleedMm: 0,
      cropMarks: true,
      sideMode: "FRONT_AND_BACK",
    });
    expect(portraitGrid.fitsOnPaper).toBe(true);
    expect(portraitGrid.cols).toBe(3);
    expect(portraitGrid.rows).toBe(3);
    expect(portraitGrid.cardsPerSheet).toBe(9);
    expect(portraitGrid.cardWidthMm).toBe(53.98);
    expect(portraitGrid.cardHeightMm).toBe(85.6);

    const sampleItems = Array.from({ length: 4 }, (_, idx) => ({
      cardNumber: `IDC-2026-010${idx}`,
      studentName: idx === 1 ? "प्रिया कुमारी" : `Student Number ${idx + 1}`,
      admissionNumber: `ADM-010${idx}`,
      schoolName: "Sunrise Public School",
      schoolCode: "SPS-DEMO-001",
      qrVerifyUrl: `https://arclivo.school/verify/id-card?ref=REF_${idx}`,
      issuedAt: "2026-04-01",
    }));

    const { scene: backPreview } = composeA4PrintSheetPreviewScene(
      sampleItems.map((it) => {
        const pair = buildIdCardScenes(it, { templateKey: "classic-academic" });
        return { front: pair.front, back: pair.back };
      }),
      { paperSize: "A4_PORTRAIT", sideMode: "FRONT_AND_BACK" },
      "BACK",
    );
    expect(backPreview.widthMm).toBe(210);
    expect(backPreview.heightMm).toBe(297);

    const sheetPdf = await generateStudentIdCardPrintSheetPdf(
      sampleItems,
      { templateKey: "modern-cobalt", orientation: "LANDSCAPE", sides: "FRONT_AND_BACK" },
      { paperSize: "A4_PORTRAIT", sideMode: "FRONT_AND_BACK", cropMarks: true },
    );
    expect(sheetPdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    const box = parseFirstPdfMediaBox(sheetPdf);
    expect(Math.abs(box.widthPt - mmToPt(210))).toBeLessThan(0.5);
    expect(Math.abs(box.heightPt - mmToPt(297))).toBeLessThan(0.5);
  });

  it("renders all 12 certificate presets, validates safe variable interpolation, and builds ZIP bundles", async () => {
    const logoUri = await createSampleTestPngDataUri({ r: 23, g: 37, b: 84 });
    const sigUri = await createSampleTestPngDataUri({ r: 15, g: 23, b: 42 });
    const sealUri = await createSampleTestPngDataUri({ r: 180, g: 130, b: 30 });

    expect(CERTIFICATE_TEMPLATE_PRESETS).toHaveLength(12);
    expect(CERTIFICATE_TYPE_CATALOG.length).toBeGreaterThanOrEqual(15);

    const safeHtmlStripped = sanitizeCertificatePlainText("Awarded <script>alert(1)</script> to <b>Student</b>");
    expect(safeHtmlStripped).not.toContain("<script>");

    const interpolated = interpolateCertificateText(
      "This is to certify that {{student.fullName}} ({{student.admissionNumber}}) has excelled in {{certificate.achievement}}. {{unknown.var}}",
      {
        "student.fullName": "आर्यन शर्मा",
        "student.admissionNumber": "SPS-001",
        "school.name": "Sunrise Public School",
        "school.code": "SPS-DEMO-001",
        "certificate.number": "CERT-2026-0007",
        "certificate.issueDate": "2026-04-01",
        "certificate.achievement": "",
        "signatory.designation": "Principal",
      },
    );
    expect(interpolated.renderedText).toContain("आर्यन शर्मा");
    expect(interpolated.missingKeys).toContain("certificate.achievement");
    expect(interpolated.unknownKeys).toContain("unknown.var");

    const baseSnapshot: StudentCertificateSnapshot = {
      certificateNumber: "CERT-2026-0007",
      certificateType: "ACADEMIC_EXCELLENCE",
      schoolName: "Sunrise Public School",
      schoolLegalName: "Sunrise Educational Society",
      schoolCode: "SPS-DEMO-001",
      schoolAddress: "14 Institutional Area, Sector 9, New Delhi",
      branchName: "Main Campus",
      studentName: "Aishwarya Venkataraman Subramanian (आर्यन)",
      admissionNumber: "SPS-2026-0042",
      rollNumber: "19",
      dateOfBirth: "2010-08-14",
      academicSessionName: "2026-2027",
      className: "Grade 10",
      sectionName: "A",
      guardianPrimaryName: "Rajesh Subramanian",
      admissionDate: "2020-04-01",
      issuedAt: "2026-04-01",
      signatoryTitle: "Principal",
      signatoryName: "Dr. Meera Deshmukh",
      remarks: "Ranked First in Science Olympiad",
      bodyText: "For securing Distinction and First Place in Mathematics & Science Excellence Examination 2026-2027.",
      qrVerifyUrl: "https://arclivo.school/verify/certificate?ref=CRT_OPQ_TEST_07",
      qrShortCode: "CRT_OPQ_TEST_07",
      isDraftWatermark: true,
    };

    const bulkEntries: Array<{ snapshot: StudentCertificateSnapshot; assets: { schoolLogoSrc: string; signatureImageSrc: string; sealImageSrc: string } }> = [];

    for (const preset of CERTIFICATE_TEMPLATE_PRESETS) {
      const snap: StudentCertificateSnapshot = {
        ...baseSnapshot,
        templateKey: preset.key,
        design: { templateKey: preset.key },
      };
      const scene = buildCertificateScene(snap, {
        schoolLogoSrc: logoUri,
        signatureImageSrc: sigUri,
        sealImageSrc: sealUri,
      });
      const svg = renderDocumentSceneToSvg(scene);
      expect(svg).toContain("<svg");

      const png = await renderDocumentSceneToPng(scene, 120);
      const pngMeta = await sharp(png).metadata();
      expect(pngMeta.width).toBeGreaterThan(500);

      const pdf = await generateStudentCertificatePdf(snap, {
        schoolLogoSrc: logoUri,
        signatureImageSrc: sigUri,
        sealImageSrc: sealUri,
      });
      expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
      const box = parseFirstPdfMediaBox(pdf);
      expect(Math.abs(box.widthPt - mmToPt(scene.widthMm))).toBeLessThan(1);

      bulkEntries.push({
        snapshot: snap,
        assets: { schoolLogoSrc: logoUri, signatureImageSrc: sigUri, sealImageSrc: sealUri },
      });
    }

    const bulkPdf = await generateBulkCertificatesPdf(bulkEntries.slice(0, 3));
    expect(bulkPdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");

    const zip = buildStudentDocumentsZip([
      { name: "CERT-2026-0007.pdf", data: bulkPdf },
      { name: "README.txt", data: Buffer.from("Sample ZIP", "utf8") },
    ]);
    expect(zip.subarray(0, 4).toString("binary")).toBe("PK\x03\x04");
  }, 60_000);
});
