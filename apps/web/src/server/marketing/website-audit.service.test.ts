import { describe, expect, it, vi } from "vitest";
import { executeSafePublicWebsiteAudit } from "./website-audit.service";

describe("Website Audit Service — Server SSRF Protection & HTML Hygiene", () => {
  it("blocks localhost, cloud metadata IMDS, private RFC1918 DNS resolution, loopback IPv6, and unsafe schemes", async () => {
    await expect(executeSafePublicWebsiteAudit("http://localhost:3000")).rejects.toMatchObject({
      code: "SSRF_BLOCKED",
    });

    await expect(
      executeSafePublicWebsiteAudit("http://169.254.169.254/latest/meta-data/"),
    ).rejects.toMatchObject({ code: "SSRF_BLOCKED" });

    await expect(executeSafePublicWebsiteAudit("file:///etc/passwd")).rejects.toMatchObject({
      code: "SSRF_BLOCKED",
    });

    await expect(executeSafePublicWebsiteAudit("http://[::1]/")).rejects.toMatchObject({
      code: "SSRF_BLOCKED",
    });

    await expect(
      executeSafePublicWebsiteAudit("https://public-rebind.example.org", {
        resolveHostIps: async () => ["10.0.2.15"],
      }),
    ).rejects.toMatchObject({ code: "SSRF_BLOCKED" });
  });

  it("blocks redirects targeting loopback or internal network destinations", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "http://127.0.0.1/internal-admin" },
      }),
    );

    await expect(
      executeSafePublicWebsiteAudit("https://school-example.org", {
        resolveHostIps: async (host) =>
          host === "school-example.org" ? ["93.184.216.34"] : ["127.0.0.1"],
        fetchFn: fetchMock as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: "SSRF_BLOCKED" });
  });

  it("inspects valid public school HTML metadata cleanly with honest unavailable telemetry", async () => {
    const sampleHtml = `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <title>St. Xavier Model School</title>
          <meta name="description" content="Official admissions and curriculum information for parents." />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
        </head>
        <body>
          <h1>St. Xavier Model School</h1>
          <nav><a href="/admissions">Admissions</a></nav>
          <img src="/library.webp" alt="Reading room" />
        </body>
      </html>
    `;

    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200 });
      }
      return new Response(sampleHtml, {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    });

    const report = await executeSafePublicWebsiteAudit("https://www.stxavier-demo.org", {
      resolveHostIps: async () => ["93.184.216.34"],
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    expect(report.mode).toBe("LIVE_FETCH");
    expect(report.httpStatus).toBe(200);
    expect(report.checks.find((c) => c.id === "https")?.status).toBe("PASS");
    expect(report.checks.find((c) => c.id === "mobile-viewport")?.status).toBe("PASS");
    expect(report.checks.find((c) => c.id === "performance-telemetry")?.status).toBe(
      "UNAVAILABLE",
    );
  });
});
