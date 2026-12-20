import { describe, expect, it } from "vitest";
import {
  BARCODE_LABEL_PRESETS,
  decodeCode128B,
  encodeCode128B,
  getCode128Bars,
  isEncodableCode128B,
} from "./index";
import {
  BOOK_IMPORT_CSV_TEMPLATE,
  formatAccessionNumber,
  neutralizeCsvCell,
  parseBookImportCsv,
} from "../catalog/index";

describe("ISO/IEC 15417 Code 128B barcode encoder & decoder", () => {
  it.each([
    "LIB000001",
    "LIB-000142",
    "SPS-SCI-2026-0009",
    "ACC 42 / A-1",
    "9788177091878",
  ])("round-trips %s through encode -> bars -> decode", (value) => {
    const encoded = encodeCode128B(value);
    expect(encoded.totalModules).toBeGreaterThan(30);
    expect(getCode128Bars(encoded).length).toBeGreaterThan(10);
    expect(decodeCode128B(encoded.modules)).toBe(value);
  });

  it("rejects corrupted module stream and non-ASCII characters", () => {
    const encoded = encodeCode128B("LIB000001");
    const flipped =
      encoded.modules.slice(0, 12) +
      (encoded.modules[12] === "1" ? "0" : "1") +
      encoded.modules.slice(13);
    expect(() => decodeCode128B(flipped)).toThrow();
    expect(isEncodableCode128B("पुस्तक")).toBe(false);
    expect(() => encodeCode128B("")).toThrow(RangeError);
    expect(Object.keys(BARCODE_LABEL_PRESETS)).toContain("A4_3x8");
  });
});

describe("Accession numbering & CSV bulk import helpers", () => {
  it("formats accession numbers cleanly without mutating existing conventions", () => {
    expect(formatAccessionNumber("{PREFIX}-{SEQ:6}", 42, { prefix: "lib" })).toBe("LIB-000042");
    expect(formatAccessionNumber("{PREFIX}-{YEAR}-{SEQ:4}", 7, { prefix: "sci", year: 2026 })).toBe("SCI-2026-0007");
  });

  it("parses valid CSV template and reports row-level ISBN/title errors", () => {
    const ok = parseBookImportCsv(BOOK_IMPORT_CSV_TEMPLATE);
    expect(ok.errors).toHaveLength(0);
    expect(ok.rows).toHaveLength(1);
    expect(ok.rows[0]?.title).toBe("Introduction to Physics");
    expect(ok.rows[0]?.isbn).toBe("9788177091878");
    expect(ok.rows[0]?.quantity).toBe(2);

    const bad = parseBookImportCsv(
      "title,isbn,quantity\n,9788177091878,1\nBad ISBN Book,1234567890,1\nGood No ISBN,,3\n",
    );
    expect(bad.rows).toHaveLength(1);
    expect(bad.rows[0]?.title).toBe("Good No ISBN");
    expect(bad.errors).toHaveLength(2);
    expect(neutralizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
  });
});
