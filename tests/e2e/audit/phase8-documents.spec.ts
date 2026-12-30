import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { apiJson, assertSafeQaOrigin, getAuditEnvMap, getCachedRoleContext, visitPortalRouteAndVerify } from "./workflow-helpers";

const repoRoot = path.resolve(__dirname, "../../..");
const envMap = getAuditEnvMap();

interface DocAuditRecord {
  template: string;
  endpointOrRoute: string;
  httpStatus: number;
  contentType: string;
  bytes: number;
  isValidPdf: boolean;
  pdfPageCountEstimate: number;
  mediaBox?: string;
  savedFile?: string;
  status: "PASS" | "FAIL" | "EMPTY_FIXTURE";
  note?: string;
}

const docResults: DocAuditRecord[] = [];

function inspectPdfBuffer(buf: Buffer) {
  const head = buf.subarray(0, 5).toString("utf8");
  const isValidPdf = head === "%PDF-";
  const text = buf.toString("latin1");
  const pageMatches = text.match(/\/Type\s*\/Page\b(?!s)/g);
  const mediaBoxMatch = text.match(/\/MediaBox\s*\[([^\]]+)\]/);
  return {
    isValidPdf,
    pdfPageCountEstimate: pageMatches ? pageMatches.length : 0,
    mediaBox: mediaBoxMatch ? `[${mediaBoxMatch[1].trim()}]` : undefined,
  };
}

function saveDocFile(fileName: string, buf: Buffer): string {
  const out = path.resolve(repoRoot, "qa-reports/documents", fileName);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buf);
  return `qa-reports/documents/${fileName}`;
}

test.beforeAll(({ }, testInfo) => {
  assertSafeQaOrigin(testInfo.project.use.baseURL);
});

test.afterAll(() => {
  const out = path.resolve(repoRoot, "qa-reports/documents/phase8-document-audit.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), documents: docResults }, null, 2));
});

test.describe("Phase 8 — Document & Print Quality Verification", () => {
  test("[DOC-UI] Verify Document Studio UI pages", async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    test.skip(testInfo.project.name !== "chromium", "Document PDF generation verified on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const adminCtx = await getCachedRoleContext(browser, baseURL, "SCHOOL_ADMIN", envMap);
    try {
      const docRoutes = [
        "/portal/students/id-cards",
        "/portal/students/certificates",
        "/portal/hr/id-cards",
        "/portal/hr/certificates",
        "/portal/library/barcodes",
        "/portal/examinations/report-cards",
        "/portal/payroll/payslips",
        "/portal/finance/fees/collect",
      ];
      for (const route of docRoutes) {
        const p = await adminCtx.newPage();
        try {
          const r = await visitPortalRouteAndVerify(
            p,
            route,
            "phase8",
            `doc-ui-${route.replace(/[^a-z0-9]+/gi, "-")}`,
          );
          expect(r.hasRuntimeError, `Document page ${route} errored (${r.status})`).toBe(false);
        } finally {
          await p.close();
        }
      }
    } finally {
      await adminCtx.close();
    }
  });

  test("[PDF-EXPORTS] Verify real PDF generation across ID cards, certificates, barcodes, partner card, and report cards", async ({
    browser,
  }, testInfo) => {
    test.setTimeout(300_000);
    test.skip(testInfo.project.name !== "chromium", "Document PDF generation verified on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const adminCtx = await getCachedRoleContext(browser, baseURL, "SCHOOL_ADMIN", envMap);

    try {
      // Fetch real student, employee, library copy, fee receipt, report card IDs
      const stuList = await apiJson<{ data?: { students?: Array<{ id: string }>; items?: Array<{ id: string }> } }>(
        adminCtx,
        "GET",
        "/api/v1/school/students",
      );
      const students = stuList.json.data?.students ?? stuList.json.data?.items ?? [];
      const firstStudentId = students[0]?.id;

      // Student ID card PDF (Student self-service live PDF + Studio sample PDF)
      const stuCtx = await getCachedRoleContext(browser, baseURL, "STUDENT", envMap);
      try {
        const sr = await stuCtx.request.get("/api/v1/school/self-service/student/id-card/pdf", { timeout: 35_000 });
        const sbuf = await sr.body();
        const sinfo = inspectPdfBuffer(sbuf);
        const ssaved = sinfo.isValidPdf ? saveDocFile("student-self-service-id-card.pdf", sbuf) : undefined;
        docResults.push({
          template: "Student Self-Service ID Card PDF",
          endpointOrRoute: "/api/v1/school/self-service/student/id-card/pdf",
          httpStatus: sr.status(),
          contentType: sr.headers()["content-type"] || "",
          bytes: sbuf.length,
          ...sinfo,
          savedFile: ssaved,
          status: sr.status() === 200 && sinfo.isValidPdf ? "PASS" : "FAIL",
        });
      } finally {
        await stuCtx.close();
      }

      // Studio Sample Student ID Card PDF
      const studioSampleRes = await adminCtx.request.post("/api/v1/school/students/id-cards/export", {
        data: { action: "SAMPLE", templateKey: "MODERN_PORTRAIT" },
        timeout: 35_000,
      });
      const sampleBuf = await studioSampleRes.body();
      const sampleInfo = inspectPdfBuffer(sampleBuf);
      const sampleSaved = sampleInfo.isValidPdf ? saveDocFile("student-studio-sample-id-card.pdf", sampleBuf) : undefined;
      docResults.push({
        template: "Student Document Studio Sample ID Card",
        endpointOrRoute: "POST /api/v1/school/students/id-cards/export",
        httpStatus: studioSampleRes.status(),
        contentType: studioSampleRes.headers()["content-type"] || "",
        bytes: sampleBuf.length,
        ...sampleInfo,
        savedFile: sampleSaved,
        status: studioSampleRes.status() === 200 && sampleInfo.isValidPdf ? "PASS" : "FAIL",
      });

      // Certificate Sample PDF
      const certSampleRes = await adminCtx.request.post("/api/v1/school/students/certificates/export", {
        data: { action: "SAMPLE", templateKey: "BONAFIDE" },
        timeout: 35_000,
      });
      const certBuf = await certSampleRes.body();
      const certInfo = inspectPdfBuffer(certBuf);
      const certSaved = certInfo.isValidPdf ? saveDocFile("student-bonafide-certificate-sample.pdf", certBuf) : undefined;
      docResults.push({
        template: "Student Certificate Sample PDF",
        endpointOrRoute: "POST /api/v1/school/students/certificates/export",
        httpStatus: certSampleRes.status(),
        contentType: certSampleRes.headers()["content-type"] || "",
        bytes: certBuf.length,
        ...certInfo,
        savedFile: certSaved,
        status: certSampleRes.status() === 200 && certInfo.isValidPdf ? "PASS" : "FAIL",
      });

      // Library Barcodes Batch PDF via LIBRARIAN role
      const libCtx = await getCachedRoleContext(browser, baseURL, "LIBRARIAN", envMap);
      try {
        const libsRes = await apiJson<{ data?: { libraries?: Array<{ id: string }> } }>(
          libCtx,
          "GET",
          "/api/v1/school/library/libraries",
        );
        const firstLibId = libsRes.json.data?.libraries?.[0]?.id;
        if (firstLibId) {
          const copiesRes = await apiJson<{ data?: { copies?: Array<{ id: string }> } }>(
            libCtx,
            "GET",
            `/api/v1/school/library/copies?libraryId=${firstLibId}&limit=5`,
          );
          const copyIds = (copiesRes.json.data?.copies ?? []).map((c) => c.id);
          if (copyIds.length > 0) {
            const pdfRes = await libCtx.request.post("/api/v1/school/library/barcodes/pdf", {
              data: { libraryId: firstLibId, copyIds },
              timeout: 35_000,
            });
            const buf = await pdfRes.body();
            const info = inspectPdfBuffer(buf);
            const saved = info.isValidPdf ? saveDocFile("library-barcodes.pdf", buf) : undefined;
            docResults.push({
              template: "Library Barcodes Sheet",
              endpointOrRoute: "/api/v1/school/library/barcodes/pdf",
              httpStatus: pdfRes.status(),
              contentType: pdfRes.headers()["content-type"] || "",
              bytes: buf.length,
              ...info,
              savedFile: saved,
              status: pdfRes.status() === 200 && info.isValidPdf ? "PASS" : "FAIL",
            });
          }
        }
      } finally {
        await libCtx.close();
      }

      // Sales Partner ID Card PDF & Image (public/partner template)
      const partnerCtx = await getCachedRoleContext(browser, baseURL, "SALES_EXECUTIVE", envMap);
      try {
        const pr = await partnerCtx.request.get("/api/v1/partner/id-card/pdf");
        const buf = await pr.body();
        const info = inspectPdfBuffer(buf);
        const saved = info.isValidPdf ? saveDocFile("partner-id-card.pdf", buf) : undefined;
        docResults.push({
          template: "Sales Partner ID Card PDF",
          endpointOrRoute: "/api/v1/partner/id-card/pdf",
          httpStatus: pr.status(),
          contentType: pr.headers()["content-type"] || "",
          bytes: buf.length,
          ...info,
          savedFile: saved,
          status: pr.status() === 200 && info.isValidPdf ? "PASS" : "FAIL",
        });
      } finally {
        await partnerCtx.close();
      }

      // School Fee Receipts & Report Cards check
      const rcList = await apiJson<{ data?: { reportCards?: Array<{ id: string }> } }>(
        adminCtx,
        "GET",
        "/api/v1/school/examinations/report-cards",
      );
      const firstRc = rcList.json.data?.reportCards?.[0];
      if (firstRc) {
        const r = await adminCtx.request.get(`/api/v1/school/examinations/report-cards/${firstRc.id}/pdf`);
        const buf = await r.body();
        const info = inspectPdfBuffer(buf);
        const saved = info.isValidPdf ? saveDocFile("report-card.pdf", buf) : undefined;
        docResults.push({
          template: "Examination Report Card PDF",
          endpointOrRoute: `/api/v1/school/examinations/report-cards/${firstRc.id}/pdf`,
          httpStatus: r.status(),
          contentType: r.headers()["content-type"] || "",
          bytes: buf.length,
          ...info,
          savedFile: saved,
          status: r.status() === 200 && info.isValidPdf ? "PASS" : "FAIL",
        });
      } else {
        docResults.push({
          template: "Examination Report Card PDF",
          endpointOrRoute: "/api/v1/school/examinations/report-cards",
          httpStatus: rcList.status,
          contentType: "application/json",
          bytes: 0,
          isValidPdf: false,
          pdfPageCountEstimate: 0,
          status: "EMPTY_FIXTURE",
          note: "No generated reportCard rows in Sunrise fixture prior to publish+generate",
        });
      }
    } finally {
      await adminCtx.close();
    }
  });
});
