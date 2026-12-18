import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { createMobileApiClient } from "@/api/session-client";
import { mobileQueryClient } from "@/api/query-client";
import {
  clearRefreshTokenSecurely,
  readRefreshTokenSecurely,
  readSelectedSchoolCode,
  saveRefreshTokenSecurely,
  saveSelectedSchoolCode,
} from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { THREE_DEMO_SCHOOLS } from "@/features/demo/three-school-fixtures";

describe("mobile authentication and refresh token lifecycle", () => {
  beforeEach(async () => {
    useAuthStore.getState().resetAll();
    useOfflineQueueStore.getState().purgeAllOperations();
    mobileQueryClient.clear();
    await clearRefreshTokenSecurely();
  });

  it("coalesces concurrent 401 refresh calls into one single-flight refresh and rotates refresh token", async () => {
    await saveRefreshTokenSecurely("initial_refresh_token_secret_123456");
    useAuthStore.getState().setAccessToken("expired-jwt-token");

    let refreshCount = 0;
    const fetcher = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url.endsWith(MOBILE_ENDPOINTS.refresh)) {
        refreshCount += 1;
        return new Response(
          JSON.stringify({
            data: {
              authenticated: true,
              tokens: {
                accessToken: "fresh-rotated-access-token",
                refreshToken: "rotated_refresh_token_secret_789012",
                expiresAt: "2027-01-01T00:00:00.000Z",
                absoluteExpiresAt: "2027-02-01T00:00:00.000Z",
              },
            },
            error: null,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      const authHeader = (init?.headers as Record<string, string>)?.authorization;
      if (authHeader === "Bearer expired-jwt-token") {
        return new Response(
          JSON.stringify({ data: null, error: { code: "UNAUTHENTICATED", message: "Token expired" } }),
          { status: 401, headers: { "content-type": "application/json" } },
        );
      }

      return new Response(JSON.stringify({ data: { ok: true, path: url }, error: null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const client = createMobileApiClient(fetcher);
    const [a, b] = await Promise.all([
      client.get<{ ok: boolean }>(MOBILE_ENDPOINTS.me),
      client.get<{ ok: boolean }>(MOBILE_ENDPOINTS.notificationsMe),
    ]);

    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(refreshCount).toBe(1);
    expect(useAuthStore.getState().accessToken).toBe("fresh-rotated-access-token");
    await expect(readRefreshTokenSecurely()).resolves.toBe("rotated_refresh_token_secret_789012");
  });

  it("purges session state cleanly when refresh token has been revoked", async () => {
    await saveRefreshTokenSecurely("revoked_refresh_token_secret_123456");
    useAuthStore.getState().setAccessToken("expired-access-token");
    useAuthStore.getState().setBootstrap(THREE_DEMO_SCHOOLS.SUNRISE.bootstrap);
    mobileQueryClient.setQueryData(["private-student-data"], { confidential: true });

    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith(MOBILE_ENDPOINTS.refresh)) {
        return new Response(
          JSON.stringify({ data: null, error: { code: "TOKEN_REVOKED", message: "Revoked session" } }),
          { status: 401, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ data: null, error: { code: "UNAUTHENTICATED", message: "Expired" } }),
        { status: 401, headers: { "content-type": "application/json" } },
      );
    });

    const client = createMobileApiClient(fetcher);
    await expect(client.get(MOBILE_ENDPOINTS.me)).rejects.toMatchObject({
      status: 401,
      code: "SESSION_EXPIRED",
    });
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().bootstrap).toBeNull();
    expect(mobileQueryClient.getQueryData(["private-student-data"])).toBeUndefined();
    await expect(readRefreshTokenSecurely()).resolves.toBeNull();
  });

  it("prevents client-side escalation to unauthorized roles or unverified children", () => {
    useAuthStore.getState().setBootstrap(THREE_DEMO_SCHOOLS.GVA.bootstrap);
    expect(useAuthStore.getState().activeRole).toBe("PARENT");

    // Attempt to escalate into ADMIN/TEACHER on a PARENT-only membership must ignore the change
    useAuthStore.getState().setActiveRole("ADMIN");
    expect(useAuthStore.getState().activeRole).toBe("PARENT");

    // Attempt to select another school's or unrelated student's ID must be rejected
    useAuthStore.getState().setSelectedChildId("stu-aarav-unauthorized");
    expect(useAuthStore.getState().selectedChildId).toBe("stu-ananya");
  });

  it("parses the public discovery response and preserves a no-match result", async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          school: {
            name: "Sunrise Public School",
            schoolCode: "SUNRISE",
            logoUrl: null,
            supportedLoginMethods: ["school-code", "email"],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createMobileApiClient(fetcher);

    await expect(client.discoverSchool("SUNRISE")).resolves.toMatchObject({
      schoolCode: "SUNRISE",
      name: "Sunrise Public School",
    });

    fetcher.mockResolvedValueOnce(
      new Response(JSON.stringify({ school: null }), {
        status: 404,
        headers: { "content-type": "application/json" },
      }),
    );
    await expect(client.discoverSchool("UNKNOWN")).resolves.toBeNull();
  });

  it("returns actionable discovery errors for backend and network failures", async () => {
    const unavailable = createMobileApiClient(
      vi.fn<typeof fetch>(async () =>
        new Response(JSON.stringify({ error: "School discovery is unavailable" }), {
          status: 503,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    await expect(unavailable.discoverSchool("SUNRISE")).rejects.toMatchObject({
      status: 503,
      message: "School discovery is unavailable",
    });

    const network = createMobileApiClient(
      vi.fn<typeof fetch>(async () => {
        throw new TypeError("network down");
      }),
    );
    await expect(network.discoverSchool("SUNRISE")).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_UNREACHABLE",
    });
  });

  it("preserves the selected school code across an auth reset", async () => {
    await saveSelectedSchoolCode("sunrise");
    useAuthStore.getState().setAccessToken("access-token");
    useAuthStore.getState().setBootstrap(THREE_DEMO_SCHOOLS.SUNRISE.bootstrap);

    useAuthStore.getState().resetAll();

    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().bootstrap).toBeNull();
    await expect(readSelectedSchoolCode()).resolves.toBe("SUNRISE");
  });
});
