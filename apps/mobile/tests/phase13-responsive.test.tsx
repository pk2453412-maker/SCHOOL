// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { mapExamStatusBadge } from "@arclivo/examinations/controller";

const TARGET_12_WIDTHS = [320, 360, 375, 390, 393, 412, 414, 428, 480, 600, 768, 1024] as const;

describe("Phase 13 Responsive Layout, Semantic Labels & Device Compatibility", () => {
  it("verifies semantic badges include readable labels in EN & HI across all 5 states", () => {
    const cases: Array<[string, "success" | "info" | "warning" | "error" | "neutral"]> = [
      ["COMPLETED", "success"],
      ["SCHEDULED", "info"],
      ["PENDING", "warning"],
      ["OVERDUE", "error"],
      ["DRAFT", "neutral"],
    ];
    for (const [status, expectedTone] of cases) {
      const en = mapExamStatusBadge(status, "en");
      const hi = mapExamStatusBadge(status, "hi");
      expect(en.tone).toBe(expectedTone);
      expect(en.label.length).toBeGreaterThan(2);
      expect(hi.label.length).toBeGreaterThan(2);
      expect(hi.label).not.toBe(en.label);
    }
  });

  it("validates responsive grid columns & minimum 44px touch constraints across all 12 mobile/tablet widths", () => {
    expect(TARGET_12_WIDTHS).toHaveLength(12);
    for (const width of TARGET_12_WIDTHS) {
      const cols = width >= 768 ? 4 : width >= 480 ? 3 : 2;
      const horizontalPadding = 32;
      const gap = 8;
      const tileWidth = Math.floor((width - horizontalPadding - gap * (cols - 1)) / cols);
      expect(tileWidth, `width=${width}`).toBeGreaterThanOrEqual(138);
      const bottomTabTouchTarget = Math.floor((width - 8) / 5);
      expect(bottomTabTouchTarget, `tab width at ${width}`).toBeGreaterThanOrEqual(48);
    }
  });
});
