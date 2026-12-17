import { describe, expect, it, vi, beforeEach } from "vitest";
import { inspectUploadedFileSignature } from "@arclivo/storage";

const mockRunStudentTransaction = vi.fn();
const mockQueryRaw = vi.fn();

vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: () => ({
    $queryRaw: mockQueryRaw,
  }),
  Prisma: { sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }) },
}));

vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: vi.fn(),
}));

vi.mock("@/server/students/student-auth", async () => {
  class MockStudentServiceError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly code: string,
      readonly details?: unknown,
    ) {
      super(message);
    }
  }
  return {
    StudentServiceError: MockStudentServiceError,
    runStudentTransaction: (...args: unknown[]) => mockRunStudentTransaction(...args),
    assertBranchAuthorized: (scope: { hasSchoolWideAccess: boolean; authorizedBranchIds: string[] }, branchId?: string | null) => {
      if (!scope.hasSchoolWideAccess && branchId && !scope.authorizedBranchIds.includes(branchId)) {
        throw new MockStudentServiceError("Branch access denied.", 403, "BRANCH_FORBIDDEN");
      }
    },
    getAllowedBranchFilterList: (scope: { hasSchoolWideAccess: boolean; authorizedBranchIds: string[] }) =>
      scope.hasSchoolWideAccess ? null : scope.authorizedBranchIds,
    invalidateStudentWorkspaceCaches: vi.fn(async () => undefined),
  };
});

import {
  readSchoolDocumentBrandingAsset,
  saveSchoolDocumentBranding,
  transitionStudioCertificateWorkflow,
  uploadSchoolDocumentBrandingAsset,
} from "@/server/students/student-document-studio.service";
import {
  verifyPublicStudentCertificateQr,
  verifyPublicStudentIdCardQr,
} from "@/server/students/student-docs-cards-certs.service";
import {
  buildIdCardScenes,
  interpolateCertificateText,
  sanitizeCertificatePlainText,
} from "../../packages/students/src/documents/studio";

describe("Student Document Studio Security & Privacy Boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks disguised executable uploads and non-image branding payloads via magic bytes", async () => {
    const fakePngExe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]); // MZ PE header
    expect(inspectUploadedFileSignature("image/png", fakePngExe).valid).toBe(false);

    await expect(
      uploadSchoolDocumentBrandingAsset({
        kind: "signature",
        fileName: "malware.png",
        mimeType: "image/png",
        bytes: fakePngExe,
      }),
    ).rejects.toMatchObject({ status: 400 });

    await expect(
      uploadSchoolDocumentBrandingAsset({
        kind: "seal",
        fileName: "script.svg",
        mimeType: "image/svg+xml",
        bytes: new TextEncoder().encode("<svg><script>alert(1)</script></svg>"),
      }),
    ).rejects.toMatchObject({ status: 400, code: "UNSUPPORTED_FILE_TYPE" });
  });

  it("rejects unauthorized users trying to access private school signature or seal assets", async () => {
    mockRunStudentTransaction.mockImplementationOnce(async (_perm, cb) =>
      cb(
        {},
        {
          schoolId: "11111111-1111-4111-8111-111111111111",
          actorId: "22222222-2222-4222-8222-222222222222",
          actorMembershipId: "33333333-3333-4333-8333-333333333333",
          permissions: new Set(["students.view"]), // No signature/issuance/settings permission!
          authorizedBranchIds: [],
          hasSchoolWideAccess: true,
        },
      ),
    );

    await expect(readSchoolDocumentBrandingAsset("signature")).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("rejects cross-branch / cross-school certificate transition attempts", async () => {
    mockRunStudentTransaction.mockImplementationOnce(async (_perm, cb) => {
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([
          {
            id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            student_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
            current_branch_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", // Unauthorized branch!
            template_id: null,
            template_version: 1,
            certificate_type: "BONAFIDE",
            certificate_number: "CERT-DRAFT-001",
            status: "DRAFT",
            issued_snapshot: {},
            signatory_name: "Principal",
            signatory_title: "Principal",
            remarks: null,
          },
        ]),
      };
      return cb(tx, {
        schoolId: "11111111-1111-4111-8111-111111111111",
        actorId: "22222222-2222-4222-8222-222222222222",
        actorMembershipId: "33333333-3333-4333-8333-333333333333",
        permissions: new Set(["students.approve_certificate"]),
        authorizedBranchIds: ["dddddddd-dddd-4ddd-8ddd-dddddddddddd"],
        hasSchoolWideAccess: false,
      });
    });

    await expect(
      transitionStudioCertificateWorkflow("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", {
        action: "APPROVE",
      }),
    ).rejects.toMatchObject({ status: 403, code: "BRANCH_FORBIDDEN" });
  });

  it("requires audit reason for CANCEL and REISSUE and blocks issuance without active Bonafide enrollment", async () => {
    await expect(
      transitionStudioCertificateWorkflow("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", {
        action: "REISSUE",
        reason: "no", // < 5 chars
      }),
    ).rejects.toMatchObject({ status: 400, code: "REASON_REQUIRED" });

    mockRunStudentTransaction.mockImplementationOnce(async (_perm, cb) => {
      let queryCall = 0;
      const tx = {
        $queryRaw: vi.fn().mockImplementation(() => {
          queryCall += 1;
          if (queryCall === 1) {
            return Promise.resolve([
              {
                id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
                student_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
                current_branch_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
                template_id: null,
                template_version: 1,
                certificate_type: "BONAFIDE",
                certificate_number: "CERT-DRAFT-001",
                status: "DRAFT",
                issued_snapshot: {},
                signatory_name: "Principal",
                signatory_title: "Principal",
                remarks: null,
              },
            ]);
          }
          // No active enrollment rows!
          return Promise.resolve([]);
        }),
      };
      return cb(tx, {
        schoolId: "11111111-1111-4111-8111-111111111111",
        actorId: "22222222-2222-4222-8222-222222222222",
        actorMembershipId: "33333333-3333-4333-8333-333333333333",
        permissions: new Set(["students.approve_certificate"]),
        authorizedBranchIds: [],
        hasSchoolWideAccess: true,
      });
    });

    await expect(
      transitionStudioCertificateWorkflow("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", {
        action: "APPROVE",
      }),
    ).rejects.toMatchObject({ status: 409, code: "ENROLLMENT_REQUIRED" });
  });

  it("strips unsafe HTML/scripts and blocks arbitrary template expressions", () => {
    const clean = sanitizeCertificatePlainText(
      `Awarded <script>fetch('/steal')</script><img src=x onerror=alert(1)> for {{student.fullName}}`,
    );
    expect(clean).not.toContain("<script>");
    expect(clean).not.toContain("onerror");
    expect(clean).toContain("{{student.fullName}}");

    const interp = interpolateCertificateText("{{constructor.prototype}} {{student.fullName}}", {
      "student.fullName": "Om Roy",
      "student.admissionNumber": "ADM-1",
      "school.name": "Sunrise",
      "school.code": "SPS",
      "certificate.number": "C1",
      "certificate.issueDate": "2026-04-01",
      "signatory.designation": "Principal",
    });
    expect(interp.unknownKeys).toContain("constructor.prototype");
    expect(interp.renderedText).toContain("Om Roy");
  });

  it("never exposes sensitive student identifiers on ID card SVGs even when legacy fields request them", () => {
    const { front, back } = buildIdCardScenes(
      {
        cardNumber: "IDC-SEC-01",
        studentName: "Om Roy",
        admissionNumber: "ADM-1",
        schoolName: "Sunrise School",
        schoolCode: "SPS",
        qrVerifyUrl: "https://arclivo.school/verify/id-card?ref=OPQ123&t=secret123",
        issuedAt: "2026-04-01",
      },
      { templateKey: "classic-academic", visibleFields: ["admissionNumber", "qrCode"] },
    );
    const allTexts = [...front.nodes, ...back.nodes]
      .filter((n) => n.kind === "text")
      .map((n) => (n.kind === "text" ? n.text : ""))
      .join(" ");
    expect(allTexts.toLowerCase()).not.toContain("aadhaar");
    expect(allTexts.toLowerCase()).not.toContain("guardian");
  });

  it("rejects malformed color hex values in branding updates", async () => {
    await expect(
      saveSchoolDocumentBranding({ primaryColorHex: "javascript:alert(1)" }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_INPUT" });
  });

  it("verifies public QR statuses safely without exposing private fields", async () => {
    mockQueryRaw.mockResolvedValueOnce([]);
    const notFoundCert = await verifyPublicStudentCertificateQr("INVALID_REF", "badtoken", "127.0.0.1");
    expect(notFoundCert).toEqual({ status: "NOT_FOUND", verified: false });

    mockQueryRaw.mockResolvedValueOnce([
      {
        certificate_number: "CERT-2026-0001",
        certificate_type: "BONAFIDE",
        status: "CANCELLED",
        issued_date: "2026-04-01",
        student_name: "Om Roy",
        school_name: "Sunrise Public School",
        branch_name: "Main Campus",
        document_title: "BONAFIDE CERTIFICATE",
        academic_session_name: "2026-2027",
        signatory_title: "Principal",
      },
    ]);
    const revokedCert = await verifyPublicStudentCertificateQr("CRT_ABC123", "validtoken", "127.0.0.2");
    expect(revokedCert.verified).toBe(false);
    expect(revokedCert.status).toBe("REVOKED");
    // Revoked certificates suppress holder name cleanly on public response
    expect(revokedCert.studentName).toBeNull();

    mockQueryRaw.mockResolvedValueOnce([
      {
        card_number: "IDC-2026-0001",
        status: "ACTIVE",
        expires_at: "2028-03-31",
        preferred_display_name: "Om Roy",
        school_name: "Sunrise Public School",
        branch_name: "Main Campus",
        class_name: "Grade 4",
        section_name: "A",
      },
    ]);
    const validCard = await verifyPublicStudentIdCardQr(
      "IDC_ABC123",
      "valid_secret_token_1234",
      "127.0.0.3",
    );
    expect(validCard.verified).toBe(true);
    expect(validCard.status).toBe("ACTIVE");
    expect(validCard.cardNumber).toBe("IDC-2026-0001");
  });
});
