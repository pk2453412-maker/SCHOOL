import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { getRecentSafeApiDiagnostics, isSessionAuthError } from "@/api/http-core";
import {
  createMobileApiClient,
  MobileApiError,
  refreshMobileSessionSingleFlight,
  runWithSessionTransitionLock,
  subscribeSessionInvalidated,
} from "@/api/session-client";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import {
  clearSelectedSchoolSummary,
  readRefreshTokenSecurely,
  readSelectedSchoolSummary,
  saveRefreshTokenSecurely,
  saveSelectedSchoolSummary,
} from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";

describe("mobile centralized API client and auth state machine", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    useAuthStore.getState().resetAll({ preserveSelectedSchool: false });
    await clearPrivateMobileQueryCache();
    await clearSelectedSchoolSummary();
  });

  it("attaches correlation IDs, classifies errors cleanly, and avoids retrying non-idempotent POST", async () => {
    let callCount = 0;
    const seenHeaders: Array<Headers | Record<string, string>> = [];
    const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      callCount += 1;
      seenHeaders.push((init?.headers ?? {}) as Record<string, string>);
      if (callCount === 1) {
        return new Response(JSON.stringify({ data: null, error: { code: "BAD_GATEWAY", message: "Upstream busy" } }), {
          status: 502,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ data: { ok: true }, error: null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const client = createMobileApiClient(fetcher as unknown as typeof fetch);
    const ok = await client.get<{ ok: boolean }>("/api/health", { skipAuth: true });
    expect(ok.ok).toBe(true);
    expect(callCount).toBe(2);
    expect((seenHeaders[0] as Record<string, string>)["x-request-id"]).toMatch(/^mob_/);

    // Non-idempotent POST must NOT retry on 502
    callCount = 0;
    await expect(
      client.post("/api/v1/school/leave/applications", { days: 1 }, { skipAuth: true }),
    ).rejects.toMatchObject({ status: 502, category: "server" });
    expect(callCount).toBe(1);

    // Diagnostics strip tokens and query parameters
    const diags = getRecentSafeApiDiagnostics();
    expect(diags[0]?.path).toBe("/api/v1/school/leave/applications");
    expect(JSON.stringify(diags)).not.toMatch(/Bearer|token|password/i);
  });

  it("preserves refresh token on transient 502/network outage during refresh instead of logging out", async () => {
    await saveSelectedSchoolSummary({
      schoolCode: "SPS-DEMO-001",
      schoolName: "Sunrise Public School",
      logoUrl: null,
      supportedLoginMethods: ["school-code", "email"],
    });
    useAuthStore.getState().setSelectedSchool({
      schoolCode: "SPS-DEMO-001",
      schoolName: "Sunrise Public School",
      logoUrl: null,
      supportedLoginMethods: ["school-code", "email"],
    });
    useAuthStore.getState().setAccessToken("access-live-0001");
    await saveRefreshTokenSecurely("refresh-valid-000000000001");

    const outageFetcher = vi.fn(async () =>
      new Response(JSON.stringify({ data: null, error: { code: "SERVER_ERROR", message: "DB rebooting" } }), {
        status: 503,
        headers: { "content-type": "application/json" },
      }),
    );

    await expect(refreshMobileSessionSingleFlight(outageFetcher as unknown as typeof fetch)).rejects.toMatchObject({
      status: 503,
      category: "server",
    });

    // Token must NOT be wiped on transient 503
    expect(await readRefreshTokenSecurely()).toBe("refresh-valid-000000000001");
    expect(useAuthStore.getState().selectedSchool?.schoolCode).toBe("SPS-DEMO-001");
  });

  it("notifies listeners, clears tokens/cache, and preserves selectedSchool on 401 session revocation", async () => {
    const selected = {
      schoolCode: "SPS-DEMO-001",
      schoolName: "Sunrise Public School",
      logoUrl: null,
      supportedLoginMethods: ["school-code", "email"],
    };
    await saveSelectedSchoolSummary(selected);
    useAuthStore.getState().setSelectedSchool(selected);
    useAuthStore.getState().setAccessToken("access-revoked-0001");
    await saveRefreshTokenSecurely("refresh-revoked-000000001");

    const listener = vi.fn();
    const unsub = subscribeSessionInvalidated(listener);

    const revokedFetcher = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: null,
          error: { code: "SESSION_REVOKED", message: "Session was revoked." },
        }),
        { status: 401, headers: { "content-type": "application/json" } },
      ),
    );

    const client = createMobileApiClient(revokedFetcher as unknown as typeof fetch);
    await expect(client.get(MOBILE_ENDPOINTS.me)).rejects.toSatisfy((err: unknown) => isSessionAuthError(err));

    expect(listener).toHaveBeenCalledWith("revoked");
    expect(useAuthStore.getState().authState).toBe("session_revoked");
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().selectedSchool?.schoolCode).toBe("SPS-DEMO-001");
    expect((await readSelectedSchoolSummary())?.schoolCode).toBe("SPS-DEMO-001");
    expect(await readRefreshTokenSecurely()).toBeNull();
    unsub();
  });

  it("serializes stale 401 retries against concurrent branch switch transitions without revoking the new session", async () => {
    useAuthStore.getState().setAccessToken("token-before-switch");
    await saveRefreshTokenSecurely("refresh-before-switch-000001");

    let sawNewToken = false;
    const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      if (headers.authorization === "Bearer token-before-switch") {
        // Simulate branch switch completing concurrently right as the stale request failed with 401
        await runWithSessionTransitionLock(async () => {
          useAuthStore.getState().setAccessToken("token-after-branch-switch");
          useAuthStore.getState().bumpWorkspaceEpoch();
          await saveRefreshTokenSecurely("refresh-after-branch-switch-0001");
        });
        return new Response(JSON.stringify({ data: null, error: { code: "UNAUTHORIZED" } }), {
          status: 401,
          headers: { "content-type": "application/json" },
        });
      }
      if (headers.authorization === "Bearer token-after-branch-switch") {
        sawNewToken = true;
        return new Response(JSON.stringify({ data: { items: [] }, error: null }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      throw new Error(`Unexpected refresh/request call with headers: ${JSON.stringify(headers)}`);
    });

    const client = createMobileApiClient(fetcher as unknown as typeof fetch);
    const data = await client.get<{ items: unknown[] }>("/api/v1/school/students");
    expect(data.items).toEqual([]);
    expect(sawNewToken).toBe(true);
    expect(await readRefreshTokenSecurely()).toBe("refresh-after-branch-switch-0001");
  });

  it("handles caller AbortController cancellation with REQUEST_ABORTED without retry", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetcher = vi.fn();
    const client = createMobileApiClient(fetcher as unknown as typeof fetch);

    await expect(
      client.get("/api/v1/school/students", { signal: controller.signal, skipAuth: true }),
    ).rejects.toMatchObject({ status: 499, code: "REQUEST_ABORTED", category: "aborted" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("exposes structured classification on forbidden vs timeout errors", () => {
    const forbidden = new MobileApiError("Forbidden", 403, "FORBIDDEN");
    expect(forbidden.category).toBe("forbidden");
    expect(forbidden.retryable).toBe(false);

    const timeout = new MobileApiError("Timed out", 408, "REQUEST_TIMEOUT");
    expect(timeout.category).toBe("timeout");
    expect(timeout.retryable).toBe(true);
  });
});
