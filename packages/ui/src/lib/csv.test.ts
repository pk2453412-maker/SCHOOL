import { describe, expect, it } from "vitest";
import { createCsvContent } from "./csv";

describe("createCsvContent", () => {
  it("quotes CSV values and neutralizes spreadsheet formulas", () => {
    const csv = createCsvContent(
      [{ name: '=SUM(1,1)', note: 'Sample "quoted" value' }],
      [
        { id: "name", header: "Name", value: (row) => row.name },
        { id: "note", header: "Note", value: (row) => row.note },
      ],
    );

    expect(csv).toBe('"Name","Note"\r\n"\'=SUM(1,1)","Sample ""quoted"" value"');
  });

  it("rejects exports without columns", () => {
    expect(() => createCsvContent([{ name: "sample" }], [])).toThrow(
      "CSV export requires at least one column",
    );
  });
});
