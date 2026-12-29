// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { loadSchoolPwaRelease } from "../school-pwa-release";
import { getVerifiedRequestSession } from "../authorization-context";
const stub = vi.hoisted(() => ({
  plan: vi.fn(),
  cookie: vi.fn(),
  releases: vi.fn(),
  session: { schoolId: "one", membershipId: "member", userId: "user" },
}));
vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (key: string) => (key === "authorization" ? "Bearer token" : "one.example.test"),
  }),
  cookies: async () => ({ get: stub.cookie }),
}));
vi.mock("@arclivo/auth", () => ({
  SESSION_COOKIE_NAME: "school",
  getAuthSessionFromRawToken: async () => stub.session,
  getAuthSessionFromBearerToken: async () => stub.session,
}));
vi.mock("@arclivo/database/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: async (
    _db: unknown,
    scope: { schoolId: string },
    fn: (tx: unknown) => unknown,
  ) => {
    expect(scope.schoolId).toBe("one");
    return fn({ $queryRaw: stub.releases });
  },
}));
vi.mock("@arclivo/database/school-plan", () => ({ effectivePlan: stub.plan }));
vi.mock("@/server/mobile-app-distribution.service", () => ({
  resolveDistributionDomain: async () => ({
    schoolSlug: "first",
    schoolId: "one",
    hostname: "one.example.test",
    schoolName: "First",
  }),
}));
describe("School plan channel permissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stub.cookie.mockReturnValue(undefined);
    stub.plan.mockResolvedValue({ features: [] });
    stub.releases.mockResolvedValue([
      {
        id: "release",
        version: "1",
        schoolCode: "ONE",
        manifest: {
          id: "/app/first/",
          scope: "/app/first/",
          start_url: "/app/first/launch",
          name: "First School",
          short_name: "First",
          description: "School app",
          display: "standalone",
          background_color: "#ffffff",
          theme_color: "#116655",
          icons: [
            {
              src: "/app/first/icons/icon-192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
          ],
        },
      },
    ]);
  });
  it("blocks a disabled school app on bearer sessions and PWA release lookup", async () => {
    expect(await getVerifiedRequestSession()).toBeNull();
    expect(await loadSchoolPwaRelease("first")).toBeNull();
    expect(stub.releases).not.toHaveBeenCalled();
    stub.cookie.mockReturnValue({ value: "valid-cookie" });
    expect(await getVerifiedRequestSession()).toMatchObject({ authMode: "COOKIE" });
  });
  it("allows the matching release only, preserving schools without a custom plan", async () => {
    for (const plan of [{ features: ["mobile-app"] }, null]) {
      stub.plan.mockResolvedValue(plan);
      expect(await getVerifiedRequestSession()).toMatchObject({ authMode: "BEARER" });
      expect(await loadSchoolPwaRelease("first")).toMatchObject({ schoolId: "one", id: "release" });
      expect(await loadSchoolPwaRelease("another")).toBeNull();
    }
  });
});
