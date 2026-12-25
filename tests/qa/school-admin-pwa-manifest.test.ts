import { describe, expect, it } from "vitest";
import { GET } from "../../apps/web/src/app/manifest.webmanifest/route";

describe("school portal PWA manifest", () => {
  it("opens the role-aware portal entry point for school admins and self-service users", async () => {
    const response = GET();
    const manifest = await response.json();

    expect(response.headers.get("content-type")).toContain("application/manifest+json");
    expect(manifest.id).toBe("/portal/");
    expect(manifest.start_url).toBe("/portal/");
    expect(manifest.scope).toBe("/portal/");
    expect(manifest.start_url.startsWith(manifest.scope)).toBe(true);
    expect(manifest.display).toBe("standalone");
  });
});
