import { beforeEach, describe, expect, it, vi } from "vitest";
import { refreshSchoolAccess } from "../src/features/workspace/access-sync";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  cache: vi.fn(),
  offline: vi.fn(),
  token: vi.fn(),
  state: vi.fn(),
  go: vi.fn(),
}));
vi.mock("@/api/session-client", () => ({ mobileApi: { get: mocks.get } }));
vi.mock("@/api/query-client", () => ({ clearPrivateMobileQueryCache: mocks.cache }));
vi.mock("@/offline/safe-cache", () => ({ purgeAllSafeOfflineCache: mocks.offline }));
vi.mock("@/stores/auth.store", () => ({ useAuthStore: { getState: mocks.state } }));
vi.mock("@/features/workspace/role-routes", () => ({ homeRouteForRole: () => "/(teacher)" }));
vi.mock("@/navigation/route-policy", () => ({
  getFallbackRouteForUnauthenticated: () => "/(auth)/login",
}));
vi.mock("@/security/secure-storage", () => ({ clearRefreshTokenSecurely: mocks.token }));
const bootstrap = {
  user: { id: "u" },
  school: { id: "s" },
  branch: {},
  capabilities: {
    enabledFeatures: ["mobile-app", "library"],
    permissions: ["library.view"],
    planVersion: 4,
  },
  workspaces: { availableRoles: ["TEACHER"] },
};
const state = {
  bootstrap,
  accessToken: "token",
  workspaceEpoch: 5,
  setBootstrap: vi.fn(),
  bumpWorkspaceEpoch: vi.fn(),
  resetAll: vi.fn(),
};
describe("School plan changes on mobile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.mockReturnValue(state);
  });
  it("rechecks access once for concurrent requests and lets unchanged sessions sync", async () => {
    mocks.get.mockResolvedValue(bootstrap);
    expect(
      await Promise.all([refreshSchoolAccess(mocks.go), refreshSchoolAccess(mocks.go)]),
    ).toEqual([true, true]);
    expect(mocks.get).toHaveBeenCalledTimes(1);
    expect(mocks.cache).not.toHaveBeenCalled();
  });
  it("purges stale data and resets navigation after a downgrade", async () => {
    const next = {
      ...bootstrap,
      capabilities: { ...bootstrap.capabilities, enabledFeatures: ["mobile-app"] },
    };
    mocks.get.mockResolvedValue(next);
    expect(await refreshSchoolAccess(mocks.go)).toBe(false);
    expect(mocks.cache).toHaveBeenCalled();
    expect(mocks.offline).toHaveBeenCalled();
    expect(state.setBootstrap).toHaveBeenCalledWith(next);
    expect(state.bumpWorkspaceEpoch).toHaveBeenCalled();
    expect(mocks.go).toHaveBeenCalledWith("/(teacher)");
  });
  it("ignores a response for another school and preserves the session on network failure", async () => {
    mocks.get
      .mockResolvedValueOnce({ ...bootstrap, school: { id: "other" } })
      .mockRejectedValueOnce({ status: 503 });
    expect(await refreshSchoolAccess(mocks.go)).toBe(false);
    expect(await refreshSchoolAccess(mocks.go)).toBe(false);
    expect(state.setBootstrap).not.toHaveBeenCalled();
    expect(state.resetAll).not.toHaveBeenCalled();
  });
  it("clears the revoked session and prevents offline replay on a denial", async () => {
    mocks.get.mockRejectedValue({ status: 403 });
    expect(await refreshSchoolAccess(mocks.go)).toBe(false);
    expect(state.resetAll).toHaveBeenCalled();
    expect(mocks.token).toHaveBeenCalled();
    expect(mocks.go).toHaveBeenCalledWith("/(auth)/login");
  });
});
