import { describe, expect, it } from "vitest";
import { sanitizeExternalResourceUrl } from "./index";

describe("sanitizeExternalResourceUrl", () => {
  it("rejects URLs containing embedded credentials", () => {
    expect(sanitizeExternalResourceUrl("https://student:secret@example.com/resource")).toBeNull();
  });

  it("keeps safe HTTPS and internal relative links", () => {
    expect(sanitizeExternalResourceUrl("https://example.com/resource")).toBe(
      "https://example.com/resource",
    );
    expect(sanitizeExternalResourceUrl("/api/v1/school/lms/materials")).toBe(
      "/api/v1/school/lms/materials",
    );
  });
});
