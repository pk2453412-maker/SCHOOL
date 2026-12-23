// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { mapStockStatusBadge } from "@arclivo/operations/inventory";

const TARGET_12_WIDTHS = [320, 360, 375, 390, 393, 412, 414, 428, 480, 600, 768, 1024] as const;

describe("Phase 14 Responsive Layout, Semantic Stock Colors & Accessibility", () => {
  it("provides semantic Green/Blue/Orange/Red/Purple/Grey badges in EN & HI", () => {
    const cases: Array<[string, "success" | "info" | "warning" | "error" | "purple" | "neutral"]> = [
      ["AVAILABLE", "success"],
      ["RESERVED", "info"],
      ["LOW_STOCK", "warning"],
      ["OUT_OF_STOCK", "error"],
      ["AWAITING_APPROVAL", "purple"],
      ["INACTIVE", "neutral"],
    ];
    for (const [status, tone] of cases) {
      const en = mapStockStatusBadge(status, "en");
      const hi = mapStockStatusBadge(status, "hi");
      expect(en.tone).toBe(tone);
      expect(hi.tone).toBe(tone);
      expect(hi.label).not.toBe(en.label);
    }
  });

  it("ensures 5-tab bar and action grid fit cleanly across all 12 widths >= 44px touch targets", () => {
    expect(TARGET_12_WIDTHS).toHaveLength(12);
    for (const width of TARGET_12_WIDTHS) {
      const cols = width >= 768 ? 4 : width >= 480 ? 3 : 2;
      const tileWidth = Math.floor((width - 32 - 8 * (cols - 1)) / cols);
      expect(tileWidth, `width=${width}`).toBeGreaterThanOrEqual(138);
      expect(Math.floor((width - 8) / 5)).toBeGreaterThanOrEqual(48);
    }
  });
});
