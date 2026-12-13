import { describe, expect, it, vi } from "vitest";
import {
  buildQueryPath,
  compareSemverVersions,
  createIdempotencyKey,
  createPortalApiClient,
  MOBILE_ENDPOINTS,
  PortalApiError,
} from "./index";

describe("same-origin portal API client", () => {
  it("unwraps the shared API envelope and disables private response caching", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ data: { items: [1] }, error: null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const client = createPortalApiClient(fetcher);
    await expect(client.get<{ items: number[] }>("/api/v1/school/self-service")).resolves.toEqual({
      items: [1],
    });
    expect(fetcher).toHaveBeenCalledWith(
      "/api/v1/school/self-service",
      expect.objectContaining({ cache: "no-store", credentials: "same-origin" }),
    );
  });

  it("preserves server authorization errors", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ data: null, error: { code: "FORBIDDEN", message: "Access denied." } }),
        {
          status: 403,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    const client = createPortalApiClient(fetcher);
    const error = await client
      .get("/api/v1/school/self-service/parent/results")
      .catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(PortalApiError);
    expect(error).toMatchObject({
      status: 403,
      code: "FORBIDDEN",
      message: "Access denied.",
    });
  });

  it("sends explicit PATCH mutations without retrying or changing the request origin", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ data: { status: "COMPLETED" }, error: null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const client = createPortalApiClient(fetcher);
    await expect(
      client.patch<{ status: string }>("/api/v1/school/self-service/employee/tasks/task-id", {
        status: "COMPLETED",
      }),
    ).resolves.toEqual({ status: "COMPLETED" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      "/api/v1/school/self-service/employee/tasks/task-id",
      expect.objectContaining({
        method: "PATCH",
        cache: "no-store",
        credentials: "same-origin",
        body: JSON.stringify({ status: "COMPLETED" }),
      }),
    );
  });

  it("rejects absolute and protocol-relative paths before sending a request", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const client = createPortalApiClient(fetcher);
    await expect(client.get("https://example.invalid/api/v1/data")).rejects.toThrow(/same-origin/);
    await expect(client.get("//example.invalid/api/v1/data")).rejects.toThrow(/same-origin/);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("generates portable idempotency keys, query URLs, and compares semver versions", () => {
    const key = createIdempotencyKey("sync");
    expect(key.startsWith("sync_")).toBe(true);
    expect(key.length).toBeGreaterThanOrEqual(12);
    expect(
      buildQueryPath(MOBILE_ENDPOINTS.config, { platform: "ANDROID", channel: "preview", skip: undefined }),
    ).toBe("/api/v1/mobile/config?platform=ANDROID&channel=preview");
    expect(compareSemverVersions("0.1.0", "0.2.0")).toBe(-1);
    expect(compareSemverVersions("1.2.3", "1.2.3")).toBe(0);
    expect(compareSemverVersions("2.0.0", "1.9.9")).toBe(1);
    expect(MOBILE_ENDPOINTS.studentHomeworkUpload("a b")).toBe(
      "/api/v1/mobile/student/homework/a%20b/upload",
    );
  });
});
