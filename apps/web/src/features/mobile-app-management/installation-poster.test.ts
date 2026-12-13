// @vitest-environment node
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { createInstallationPoster } from "@/server/school-app-print";

describe("school installation poster", () => {
  it("renders a PDF with an A4 page and embedded QR image", async () => {
    const target = "https://sunrise.example.test/download-app";
    const logo = await sharp({ create: { width: 58, height: 58, channels: 3, background: "#372780" } }).png().toBuffer();
    const pdf = await createInstallationPoster({ name: "Sunrise Test School", url: target,
      contact: "support@sunrise.example.test", logo });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.toString("latin1")).toContain("/MediaBox [0 0 595.28 841.89]");
    expect(pdf.toString("latin1")).toContain("/Subtype /Image");
    expect(pdf.toString("latin1")).toContain(target);
    if (process.env.MOBILE_POSTER_FIXTURE_DIR) {
      await writeFile(join(process.env.MOBILE_POSTER_FIXTURE_DIR, "sunrise-test-poster.pdf"), pdf, { flag: "wx" });
    }
  });
});
