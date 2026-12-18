import { describe, expect, it } from "vitest";
import { sanitizeQaText } from "./sanitization";

describe("QA evidence sanitization", () => {
  it("redacts common credentials before evidence can reach prompts or reports", () => {
    const value = sanitizeQaText("Bearer abc.def password=secret123 https://school:credential@example.invalid/path token:private", 500);
    expect(value).toContain("Bearer [REDACTED]");
    expect(value).toContain("password=[REDACTED]");
    expect(value).toContain("https://[REDACTED]@host");
    expect(value).toContain("token:[REDACTED]");
    expect(value).not.toContain("secret123");
    expect(value).not.toContain("credential");
    expect(value).not.toContain("private");
  });

  it("bounds stored evidence text", () => {
    expect(sanitizeQaText("x".repeat(100), 12)).toHaveLength(12);
  });
});
