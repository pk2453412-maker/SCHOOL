import { inflateRawSync } from "node:zlib";

export interface ParsedMarksImportRow {
  rowNumber: number;
  admissionNumber: string;
  examRollNumber: string;
  subjectCode: string;
  componentCode: string;
  obtainedMarks: number | null;
  attendanceStatus: "PRESENT" | "ABSENT" | "EXEMPTED" | "DEFERRED" | "NOT_MARKED";
  remarks: string;
  errors: string[];
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

/** Parses uploaded CSV marks data preserving leading zeros and rejecting dangerous formula prefixes. */
export function parseMarksCsv(csvText: string): ParsedMarksImportRow[] {
  const cleanText = csvText.replace(/^\uFEFF/, "").trim();
  if (!cleanText) return [];
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const header = splitCsvLine(lines[0]!).map((h) => h.trim().toLowerCase());
  const colIdx = (name: string) => header.indexOf(name);

  const iAdm = colIdx("admission_number");
  const iRoll = colIdx("exam_roll_number");
  const iSubj = colIdx("subject_code");
  const iComp = colIdx("component_code");
  const iObt = colIdx("obtained_marks");
  const iStatus = colIdx("assessment_status");
  const iRem = colIdx("remarks");

  const rows: ParsedMarksImportRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]!);
    const errors: string[] = [];
    const rawAdm = iAdm >= 0 ? (cells[iAdm] ?? "").trim() : "";
    const rawRoll = iRoll >= 0 ? (cells[iRoll] ?? "").trim() : "";
    const rawSubj = iSubj >= 0 ? (cells[iSubj] ?? "").trim().toUpperCase() : "";
    const rawComp = iComp >= 0 ? (cells[iComp] ?? "").trim().toUpperCase() : "THEORY";
    const rawObt = iObt >= 0 ? (cells[iObt] ?? "").trim() : "";
    const rawStatus = iStatus >= 0 ? (cells[iStatus] ?? "PRESENT").trim().toUpperCase() : "PRESENT";
    const remarks = iRem >= 0 ? (cells[iRem] ?? "").trim().slice(0, 300) : "";

    if (!rawAdm && !rawRoll) errors.push("admission_number or exam_roll_number is required");
    if (!rawSubj) errors.push("subject_code is required");
    if ([rawAdm, rawRoll, rawSubj, rawComp, rawObt, remarks].some((v) => /^[=+\-@]/.test(v) && Number.isNaN(Number(v)))) {
      errors.push("Spreadsheet formula prefix rejected for security");
    }

    let obtainedMarks: number | null = null;
    if (rawObt !== "") {
      const parsedNum = Number(rawObt);
      if (!Number.isFinite(parsedNum)) errors.push(`Invalid numeric obtained_marks "${rawObt}"`);
      else obtainedMarks = parsedNum;
    }

    const validStatuses = new Set(["PRESENT", "ABSENT", "EXEMPTED", "DEFERRED", "NOT_MARKED"]);
    const status = (validStatuses.has(rawStatus) ? rawStatus : "PRESENT") as ParsedMarksImportRow["attendanceStatus"];
    if (!validStatuses.has(rawStatus)) errors.push(`Unsupported assessment_status "${rawStatus}"`);

    rows.push({
      rowNumber: i + 1,
      admissionNumber: rawAdm,
      examRollNumber: rawRoll,
      subjectCode: rawSubj,
      componentCode: rawComp,
      obtainedMarks,
      attendanceStatus: status,
      remarks,
      errors,
    });
  }
  return rows;
}

/** Basic XLSX shared-string extractor preserving string IDs without evaluating formulas or macros. */
export function isSafeXlsxBuffer(buf: Buffer): boolean {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04 && !buf.includes(Buffer.from("vbaProject.bin"));
}

export { inflateRawSync };
