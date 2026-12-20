import { describe, expect, it } from "vitest";
import { normalizeLibraryScan } from "@/features/librarian/scan-input";

describe("Library Desk identifier modes", () => {
  it("uses a physical copy code and strips the supported copy prefix", () => {
    expect(normalizeLibraryScan(" LIB:ARC-0042 ", "copy")).toBe("ARC-0042");
    expect(normalizeLibraryScan("00012345", "copy")).toBe("00012345");
    expect(normalizeLibraryScan("9780306406157", "copy")).toBeNull();
  });

  it("normalizes ISBN editions and rejects invalid check digits", () => {
    expect(normalizeLibraryScan("978-0-306-40615-7", "isbn")).toBe("9780306406157");
    expect(normalizeLibraryScan("0-8044-2957-X", "isbn")).toBe("080442957X");
    expect(normalizeLibraryScan("9780306406158", "isbn")).toBeNull();
    expect(normalizeLibraryScan("ARC-0042", "isbn")).toBeNull();
  });

  it("passes official card payloads only to the separate server verification flow", () => {
    const card = "/api/v1/public/id-cards/verify?ref=VRF-DEMO&t=FictionalCardToken";
    expect(normalizeLibraryScan(card, "card")).toBe(card);
    expect(normalizeLibraryScan(card, "copy")).toBeNull();
    for (const value of ["STUDENT:001", "https://school.example/other", "javascript:alert(1)", card + "#extra"]) {
      expect(normalizeLibraryScan(value, "card")).toBeNull();
    }
  });
});
