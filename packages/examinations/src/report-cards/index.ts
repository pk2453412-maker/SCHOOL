import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import PDFDocument from "pdfkit";
import { z } from "zod";
import type { ReportCardTemplatePreset } from "../types/index";

/** All 10 Section 45 structured report card templates sharing unified result & PDF engines. */
export const REPORT_CARD_TEMPLATE_PRESETS: readonly ReportCardTemplatePreset[] = [
  {
    templateKey: "MODERN_ACADEMIC",
    name: "Modern Academic",
    description: "Balanced indigo-accented academic layout showing marks, grades, and attendance summary.",
    pageSize: "A4",
    orientation: "PORTRAIT",
    themeColorHex: "#4F46E5",
    layoutConfig: {
      showStudentPhoto: true,
      showAttendanceSummary: true,
      showTheoryPracticalSplit: true,
      showGradePoints: false,
      showCoCurricular: true,
      showRank: false,
      showRemarks: true,
      headerStyle: "BANNER",
      columns: ["Subject", "Max", "Theory", "Practical", "Total", "Percentage", "Grade"],
    },
  },
  {
    templateKey: "CLASSIC_SCHOOL",
    name: "Classic School",
    description: "Formal bordered school transcript with classic tabular layout and signatories.",
    pageSize: "A4",
    orientation: "PORTRAIT",
    themeColorHex: "#1E293B",
    layoutConfig: {
      showStudentPhoto: true,
      showAttendanceSummary: true,
      showTheoryPracticalSplit: false,
      showGradePoints: false,
      showCoCurricular: false,
      showRank: false,
      showRemarks: true,
      headerStyle: "BORDERED",
      columns: ["Subject", "Max", "Obtained", "Percentage", "Grade", "Status"],
    },
  },
  {
    templateKey: "MINIMAL_PROFESSIONAL",
    name: "Minimal Professional",
    description: "High-clarity minimal transcript prioritizing tabular numerical legibility.",
    pageSize: "A4",
    orientation: "PORTRAIT",
    themeColorHex: "#312E81",
    layoutConfig: {
      showStudentPhoto: false,
      showAttendanceSummary: false,
      showTheoryPracticalSplit: false,
      showGradePoints: false,
      showCoCurricular: false,
      showRank: false,
      showRemarks: true,
      headerStyle: "CLEAN",
      columns: ["Subject", "Max", "Obtained", "Percentage", "Grade"],
    },
  },
  {
    templateKey: "PRIMARY_SCHOOL",
    name: "Primary School Progress",
    description: "Warm primary progress card highlighting foundational subjects and co-curricular growth.",
    pageSize: "A4",
    orientation: "PORTRAIT",
    themeColorHex: "#4338CA",
    layoutConfig: {
      showStudentPhoto: true,
      showAttendanceSummary: true,
      showTheoryPracticalSplit: false,
      showGradePoints: false,
      showCoCurricular: true,
      showRank: false,
      showRemarks: true,
      headerStyle: "BANNER",
      columns: ["Learning Domain", "Max", "Obtained", "Grade"],
    },
  },
  {
    templateKey: "KINDERGARTEN_PROGRESS",
    name: "Kindergarten Descriptive Progress",
    description: "Descriptive early-childhood milestones with teacher narrative remarks and zero numeric ranks.",
    pageSize: "A4",
    orientation: "PORTRAIT",
    themeColorHex: "#6366F1",
    layoutConfig: {
      showStudentPhoto: true,
      showAttendanceSummary: true,
      showTheoryPracticalSplit: false,
      showGradePoints: false,
      showCoCurricular: true,
      showRank: false,
      showRemarks: true,
      headerStyle: "CLEAN",
      columns: ["Milestone Area", "Evaluation", "Remarks"],
    },
  },
  {
    templateKey: "SECONDARY_SCHOOL",
    name: "Secondary School Transcript",
    description: "Middle/Secondary format detailing theory, internal assessment, and overall passing criteria.",
    pageSize: "A4",
    orientation: "PORTRAIT",
    themeColorHex: "#3730A3",
    layoutConfig: {
      showStudentPhoto: true,
      showAttendanceSummary: true,
      showTheoryPracticalSplit: true,
      showGradePoints: false,
      showCoCurricular: true,
      showRank: false,
      showRemarks: true,
      headerStyle: "BORDERED",
      columns: ["Subject", "Max", "Theory", "Internal", "Total", "Grade", "Status"],
    },
  },
  {
    templateKey: "SENIOR_SECONDARY",
    name: "Senior Secondary Stream Transcript",
    description: "Stream-aware report showing practical breakdowns and optional GPA/credit weights.",
    pageSize: "A4",
    orientation: "PORTRAIT",
    themeColorHex: "#1E1B4B",
    layoutConfig: {
      showStudentPhoto: true,
      showAttendanceSummary: true,
      showTheoryPracticalSplit: true,
      showGradePoints: true,
      showCoCurricular: false,
      showRank: false,
      showRemarks: true,
      headerStyle: "BORDERED",
      columns: ["Subject", "Max", "Theory", "Practical", "Total", "Grade", "GP"],
    },
  },
  {
    templateKey: "COMPETENCY_BASED",
    name: "Competency-Based Assessment",
    description: "Outcome & rubric evaluation card excluding raw numerical ranking.",
    pageSize: "A4",
    orientation: "LANDSCAPE",
    themeColorHex: "#4F46E5",
    layoutConfig: {
      showStudentPhoto: true,
      showAttendanceSummary: true,
      showTheoryPracticalSplit: false,
      showGradePoints: false,
      showCoCurricular: true,
      showRank: false,
      showRemarks: true,
      headerStyle: "BANNER",
      columns: ["Competency Area", "Rubric Grade", "Status"],
    },
  },
  {
    templateKey: "TERM_WISE_PROGRESS",
    name: "Term-Wise Progress Sheet",
    description: "Multi-column term progress sheet displaying weighted assessment contributions.",
    pageSize: "A4",
    orientation: "LANDSCAPE",
    themeColorHex: "#312E81",
    layoutConfig: {
      showStudentPhoto: false,
      showAttendanceSummary: true,
      showTheoryPracticalSplit: false,
      showGradePoints: true,
      showCoCurricular: true,
      showRank: false,
      showRemarks: true,
      headerStyle: "BANNER",
      columns: ["Subject", "Max", "Weighted Score", "Percentage", "Grade"],
    },
  },
  {
    templateKey: "ANNUAL_CONSOLIDATED",
    name: "Annual Consolidated Result & Promotion Card",
    description: "Year-end official consolidated result sheet with promotion decision and signatures.",
    pageSize: "A4",
    orientation: "PORTRAIT",
    themeColorHex: "#1E293B",
    layoutConfig: {
      showStudentPhoto: true,
      showAttendanceSummary: true,
      showTheoryPracticalSplit: true,
      showGradePoints: true,
      showCoCurricular: true,
      showRank: false,
      showRemarks: true,
      headerStyle: "BORDERED",
      columns: ["Subject", "Max", "Obtained", "Percentage", "Grade", "Result"],
    },
  },
];

export const reportCardTemplateConfigSchema = z
  .object({
    templateKey: z.string().trim().min(2).max(48),
    name: z.string().trim().min(2).max(140),
    pageSize: z.enum(["A4"]).default("A4"),
    orientation: z.enum(["PORTRAIT", "LANDSCAPE"]).default("PORTRAIT"),
    themeColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#4F46E5"),
    layoutConfig: z
      .object({
        showStudentPhoto: z.boolean().default(true),
        showAttendanceSummary: z.boolean().default(true),
        showTheoryPracticalSplit: z.boolean().default(true),
        showGradePoints: z.boolean().default(false),
        showCoCurricular: z.boolean().default(true),
        showRank: z.boolean().default(false),
        showRemarks: z.boolean().default(true),
        headerStyle: z.enum(["BANNER", "BORDERED", "CLEAN"]).default("BANNER"),
        columns: z.array(z.string().trim().max(40)).min(2).max(10),
      })
      .strict(),
  })
  .strict();

export interface ReportCardRenderSnapshot {
  schoolName: string;
  branchName: string;
  academicSessionName: string;
  examinationName: string;
  reportCardNumber: string;
  resultVersionNumber: number;
  revisionNumber: number;
  issuedDateIso: string;
  studentName: string;
  admissionNumber: string;
  examRollNumber: string | null;
  className: string;
  sectionName: string | null;
  maxMarksTotal: number;
  obtainedMarksTotal: number;
  percentage: number;
  overallGrade: string | null;
  gpa: number | null;
  overallStatus: string;
  attendanceSummaryText: string | null;
  teacherRemark: string | null;
  principalRemark: string | null;
  promotionStatusLabel: string | null;
  coCurricularItems: ReadonlyArray<{ area: string; rating: string }>;
  subjects: ReadonlyArray<{
    subjectName: string;
    maxMarks: number;
    obtainedMarks: number;
    percentage: number;
    grade: string | null;
    gradePoint: number | null;
    status: string;
  }>;
  template: ReportCardTemplatePreset;
}

export function createReportCardQrHash(input: {
  schoolId: string;
  reportCardNumber: string;
  issuedDateIso: string;
  overallStatus: string;
  secret: string;
}): string {
  return createHmac("sha256", input.secret)
    .update(`${input.schoolId}:${input.reportCardNumber}:${input.issuedDateIso.slice(0, 10)}:${input.overallStatus}`)
    .digest("hex");
}

export function verifyReportCardQrHash(input: {
  schoolId: string;
  reportCardNumber: string;
  issuedDateIso: string;
  overallStatus: string;
  digest: string;
  secret: string;
}): boolean {
  const expected = createReportCardQrHash(input);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(input.digest.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Generates a print-ready A4 Report Card PDF buffer bound to the exact template config and result snapshot. */
export async function renderReportCardPdfBuffer(data: ReportCardRenderSnapshot): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: data.template.orientation === "LANDSCAPE" ? "landscape" : "portrait",
      margin: 36,
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(16).text(data.schoolName, { align: "center" });
    doc.fontSize(10).text(`${data.branchName} • ${data.academicSessionName}`, { align: "center" });
    doc.moveDown(0.3);
    doc.fontSize(12).text(`PROGRESS REPORT CARD — ${data.examinationName} (${data.template.name})`, { align: "center" });
    doc.moveDown(0.6);

    doc.fontSize(9.5);
    doc.text(`Report Card No: ${data.reportCardNumber} (v${data.resultVersionNumber}.${data.revisionNumber})   Issued: ${data.issuedDateIso.slice(0, 10)}`);
    doc.text(`Student: ${data.studentName}   |   Admission No: ${data.admissionNumber}${data.examRollNumber ? `   |   Roll No: ${data.examRollNumber}` : ""}`);
    doc.text(`Class: ${data.className}${data.sectionName ? ` - ${data.sectionName}` : ""}`);
    if (data.template.layoutConfig.showAttendanceSummary && data.attendanceSummaryText) {
      doc.text(`Attendance: ${data.attendanceSummaryText}`);
    }
    doc.moveDown(0.6);

    doc.fontSize(10).text("Academic Assessment Breakdown", { underline: true });
    doc.moveDown(0.3);
    for (const s of data.subjects) {
      const gpPart = data.template.layoutConfig.showGradePoints && s.gradePoint !== null ? `  |  GP: ${s.gradePoint}` : "";
      doc.fontSize(9).text(
        `${s.subjectName}:  ${s.obtainedMarks} / ${s.maxMarks}  (${s.percentage}%)  |  Grade: ${s.grade ?? "-"}${gpPart}  |  ${s.status}`,
      );
    }

    doc.moveDown(0.6);
    doc.fontSize(10).text(
      `Grand Total: ${data.obtainedMarksTotal} / ${data.maxMarksTotal} (${data.percentage}%)   |   Result: ${data.overallStatus}${data.overallGrade ? `   |   Overall Grade: ${data.overallGrade}` : ""}${data.gpa !== null ? `   |   GPA: ${data.gpa}` : ""}`,
    );

    if (data.template.layoutConfig.showCoCurricular && data.coCurricularItems.length > 0) {
      doc.moveDown(0.5);
      doc.fontSize(9.5).text("Co-Curricular Assessment:", { underline: true });
      for (const c of data.coCurricularItems) {
        doc.fontSize(9).text(`• ${c.area}: ${c.rating}`);
      }
    }

    if (data.template.layoutConfig.showRemarks) {
      doc.moveDown(0.5);
      if (data.teacherRemark) doc.fontSize(9).text(`Class Teacher Remark: ${data.teacherRemark}`);
      if (data.principalRemark) doc.fontSize(9).text(`Principal Remark: ${data.principalRemark}`);
    }

    if (data.promotionStatusLabel) {
      doc.moveDown(0.4);
      doc.fontSize(9.5).text(`Promotion Decision: ${data.promotionStatusLabel}`);
    }

    doc.moveDown(1.2);
    doc.fontSize(9).text("Class Teacher                    Controller of Examinations                    Principal", { align: "center" });
    doc.end();
  });
}

export function hashReportCardSnapshot(data: ReportCardRenderSnapshot): string {
  return createHash("sha256").update(JSON.stringify(data)).digest("hex");
}
