// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultRoleTemplates } from "../../packages/permissions/src/registry/role-registry";

const state = vi.hoisted(() => ({
  publicCtx: null as { schoolId: string; hostname: string } | null,
  submitCalls: [] as Array<Record<string, unknown>>,
}));

const prismaMock = vi.hoisted(() => ({
  getPrismaClient: () => ({
    $transaction: async (op: (tx: unknown) => Promise<unknown>) =>
      op({
        $executeRaw: vi.fn().mockResolvedValue(1),
        fileAsset: { findFirst: vi.fn().mockResolvedValue(null) },
      }),
  }),
}));

vi.mock("server-only", () => ({}));
vi.mock("@arclivo/database/client", () => prismaMock);
vi.mock("../../packages/database/src/client", () => prismaMock);
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("@/server/cms/cms-auth", () => ({
  resolveVerifiedPublicSchoolContext: vi.fn(async () => state.publicCtx),
}));
vi.mock("@/server/cms/admissions-intake.service", () => ({
  submitPublicIntakeForm: vi.fn(async (arg: Record<string, unknown>) => {
    state.submitCalls.push(arg);
    return { referenceCode: "ENQ-2026-99" };
  }),
}));
vi.mock("@/server/cms/cms-api-helpers", () => ({
  getClientIp: () => "127.0.0.1",
  parseSafeJson: async (req: Request) => req.json(),
  handleCmsApiError: (err: unknown) =>
    Response.json({ error: { message: String(err) } }, { status: 400 }),
}));

import { loadPublicWebsiteMediaBytes } from "@/server/school/website-media.service";
import { POST as submitPublicFormRoute } from "@/app/api/v1/public/forms/[formKey]/submit/route";

describe("Phase 25 Backend Website RBAC, Media Isolation & Public Intake Routing", () => {
  beforeEach(() => {
    state.publicCtx = null;
    state.submitCalls = [];
  });

  it("verifies WEBSITE_MANAGER separation of duties vs Admin/Owner publication approval", () => {
    const template = defaultRoleTemplates.find((r) => r.key === "WEBSITE_MANAGER")!;
    const perms = new Set(template.permissions.map((g) => g.permissionKey));

    expect(perms.has("school.website.edit_content")).toBe(true);
    expect(perms.has("school.website.request_publication")).toBe(true);
    expect(perms.has("school.website.apply_template")).toBe(true);
    expect(perms.has("school.cms.notices.manage")).toBe(true);

    // Publication final approval / rollback / unpublish and PII remain restricted
    expect(perms.has("school.website.publish")).toBe(false);
    expect(perms.has("school.website.approve_publication")).toBe(false);
    expect(perms.has("school.website.rollback")).toBe(false);
    expect(perms.has("school.website.unpublish")).toBe(false);
    expect(perms.has("students.view")).toBe(false);
    expect(perms.has("platform.websites.publish")).toBe(false);
  });

  it("blocks invalid or unapproved/cross-tenant public website media reads", async () => {
    expect(await loadPublicWebsiteMediaBytes("not-a-uuid", "bad-id")).toBeNull();
    expect(
      await loadPublicWebsiteMediaBytes(
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
      ),
    ).toBeNull();
  });

  it("isolates public enquiry submission to verified school host and rejects unknown domains", async () => {
    const req = new Request("https://public.school.test/api/v1/public/forms/admission-enquiry/submit", {
      method: "POST",
      body: JSON.stringify({ guardianName: "Asha Rao", phone: "+919999888877" }),
    });
    const unknownRes = await submitPublicFormRoute(req, {
      params: Promise.resolve({ formKey: "admission-enquiry" }),
    });
    expect(unknownRes.status).toBe(404);
    expect(state.submitCalls).toHaveLength(0);

    state.publicCtx = { schoolId: "school-abc-123", hostname: "sunrise.arclivo.test" };
    const req2 = new Request("https://sunrise.arclivo.test/api/v1/public/forms/admission-enquiry/submit", {
      method: "POST",
      body: JSON.stringify({ guardianName: "Asha Rao", phone: "+919999888877" }),
    });
    const okRes = await submitPublicFormRoute(req2, {
      params: Promise.resolve({ formKey: "admission-enquiry" }),
    });
    expect(okRes.status).toBe(201);
    expect(state.submitCalls[0]).toMatchObject({
      schoolId: "school-abc-123",
      formKey: "admission-enquiry",
    });
  });
});
