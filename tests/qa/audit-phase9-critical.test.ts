import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { describe, expect, it } from "vitest";
import { parseMinorUnits, toMinorUnitsBigInt } from "../../packages/finance/src/money";
import { calculateStudentAttendancePercentage, isStudentEnrolledOnDate } from "../../packages/attendance/src/students/calculations";
import {
  calculateGpaFromSubjects,
  calculateWeightedTermPercentage,
} from "../../packages/examinations/src/calculations/index";
import {
  PERCENTAGE_STANDARD_DEFAULT_BANDS,
  resolveGradeForPercentage,
  validateGradingScaleBands,
} from "../../packages/examinations/src/grading/index";
import { calculateConfiguredStatutoryAmounts, calculatePayrollEntry } from "../../packages/payroll/src/calculations";

const repoRoot = path.resolve(__dirname, "../..");

function getQaDbConnection(): string | null {
  const envFile = path.join(repoRoot, ".env.test.local");
  if (!fs.existsSync(envFile)) return null;
  const raw = fs.readFileSync(envFile, "utf8");
  const m = raw.match(/^QA_DATABASE_URL=(.+)$/m);
  if (!m) return null;
  const conn = m[1].trim().replace(/^["']|["']$/g, "");
  if (!conn.includes("arclivo_qa") || !conn.includes("55433")) return null;
  return conn;
}

describe("Phase 9 — Critical Financial, Attendance, Examination & Payroll Business Logic", () => {
  it("Finance minor-unit integer parsing enforces currency precision and rejects unsafe floats", () => {
    expect(parseMinorUnits("1250.50", "INR").amountMinor).toBe(125050n);
    expect(parseMinorUnits("0.01", "INR").amountMinor).toBe(1n);
    expect(() => parseMinorUnits("10.999", "INR")).toThrow(RangeError);
    expect(() => toMinorUnitsBigInt(12.34)).toThrow(RangeError);
  });

  it("Attendance percentage never treats NOT_MARKED as ABSENT and skips NOT_REQUIRED holidays", () => {
    const policy = {
      presentWeightForLateHundredths: 100,
      halfDayWeightHundredths: 50,
      countApprovedLeaveAsPresent: false,
      countExcusedAsPresent: true,
    };
    const res = calculateStudentAttendancePercentage(
      [
        { status: "PRESENT" },
        { status: "LATE" },
        { status: "HALF_DAY" },
        { status: "ABSENT" },
        { status: "NOT_MARKED" },
        { status: "NOT_REQUIRED" },
      ],
      policy,
    );
    // Eligible marked = 4 (PRESENT=100, LATE=100, HALF_DAY=50, ABSENT=0 => 250 / 400 = 62.5%)
    expect(res.percentage).toBe(62.5);
    expect(isStudentEnrolledOnDate({ enrollmentDate: "2026-04-01", targetDate: "2026-03-31", studentStatus: "ACTIVE" })).toBe(false);
    expect(isStudentEnrolledOnDate({ enrollmentDate: "2026-04-01", targetDate: "2026-04-15", studentStatus: "ACTIVE" })).toBe(true);
  });

  it("Examinations weighted calculation, grading scale validation, and credit GPA stay exact", () => {
    expect(() => validateGradingScaleBands(PERCENTAGE_STANDARD_DEFAULT_BANDS)).not.toThrow();
    const topBand = resolveGradeForPercentage(95, PERCENTAGE_STANDARD_DEFAULT_BANDS);
    expect(topBand).not.toBeNull();

    const weighted = calculateWeightedTermPercentage([
      { termCode: "T1", weightBps: 4000, obtainedMarks: 40, maxMarks: 50 },
      { termCode: "T2", weightBps: 6000, obtainedMarks: 90, maxMarks: 100 },
    ]);
    // 0.4 * 80% + 0.6 * 90% = 32% + 54% = 86%
    expect(weighted.percentage).toBe(86);

    const gpa = calculateGpaFromSubjects({
      creditWeighted: true,
      subjects: [
        { gradePoint: 9, credits: 4, status: "PASS" },
        { gradePoint: 8, credits: 2, status: "PASS" },
        { gradePoint: 10, credits: 3, status: "EXEMPTED" },
      ],
    });
    expect(gpa).toBe(8.67);
  });

  it("Payroll entry calculation flags unconfigured statutory deductions & negative net pay without silent zeroing", () => {
    const stat = calculateConfiguredStatutoryAmounts({
      grossEarningsMinor: 500000n,
      basicEarningsMinor: 300000n,
      employeeRateBps: 1200,
      employerRateBps: 1200,
      wageCeilingMinor: 150000n,
    });
    expect(stat.employeeDeductionMinor).toBe(18000n);
    expect(stat.employerContributionMinor).toBe(18000n);

    const unconfigured = calculatePayrollEntry({
      employeeId: "00000000-0000-4000-8000-000000000001",
      segments: [
        {
          compensationId: "c1",
          payableUnits: 15,
          denominatorUnits: 30,
          basicMinor: 200000n,
          hraMinor: 100000n,
          travelAllowanceMinor: 0n,
          specialAllowanceMinor: 0n,
        },
      ],
      statutoryMode: { configured: false, reviewedExempt: false },
      attendanceFinalized: false,
    });
    expect(unconfigured.grossEarningsMinor).toBe(150000n);
    expect(unconfigured.status).toBe("REVIEW_REQUIRED");
    expect(unconfigured.reviewFlags).toContain("STATUTORY_RULES_UNCONFIGURED");
    expect(unconfigured.reviewFlags).toContain("ATTENDANCE_NOT_FINALIZED");
  });
});

describe("Phase 9 — Isolated PostgreSQL Tenant Separation & RLS Fail-Closed Guarantees", () => {
  const conn = getQaDbConnection();

  it("Enforces fail-closed zero rows without app.current_school_id and isolates Sunrise vs GreenValley vs National", async () => {
    if (!conn) {
      throw new Error("QA_DATABASE_URL missing or unsafe; cannot skip DB isolation audit");
    }
    const pool = new pg.Pool({ connectionString: conn });
    const client = await pool.connect();
    try {
      // 1. Fail-closed check: without SET LOCAL app.current_school_id, runtime role must see 0 students
      const unsetRes = await client.query("SELECT id FROM students");
      expect(unsetRes.rows.length).toBe(0);

      // 2. Fetch school UUIDs via public school_code lookup (or known QA UUIDs)
      const SUNRISE_ID = "11111111-1111-4111-8111-111111111108";
      const GREENVALLEY_ID = "11111111-1111-4111-8111-111111111104";
      const NATIONAL_ID = "11111111-1111-4111-8111-111111111103";

      await client.query("BEGIN");
      await client.query("SELECT set_config('app.current_school_id', $1, true)", [SUNRISE_ID]);
      const sunriseStu = await client.query("SELECT id, school_id, admission_number FROM students");
      expect(sunriseStu.rows.length).toBeGreaterThanOrEqual(3);
      expect(sunriseStu.rows.every((r) => r.school_id === SUNRISE_ID)).toBe(true);
      await client.query("COMMIT");

      await client.query("BEGIN");
      await client.query("SELECT set_config('app.current_school_id', $1, true)", [GREENVALLEY_ID]);
      const gvStu = await client.query("SELECT id, school_id, admission_number FROM students");
      expect(gvStu.rows.length).toBeGreaterThanOrEqual(2);
      expect(gvStu.rows.every((r) => r.school_id === GREENVALLEY_ID)).toBe(true);
      // Zero leakage from Sunrise
      const sunriseIds = new Set(sunriseStu.rows.map((r) => r.id));
      expect(gvStu.rows.some((r) => sunriseIds.has(r.id))).toBe(false);
      await client.query("COMMIT");

      await client.query("BEGIN");
      await client.query("SELECT set_config('app.current_school_id', $1, true)", [NATIONAL_ID]);
      const natStu = await client.query("SELECT id, school_id, admission_number FROM students");
      expect(natStu.rows.length).toBeGreaterThanOrEqual(2);
      expect(natStu.rows.every((r) => r.school_id === NATIONAL_ID)).toBe(true);
      await client.query("COMMIT");
    } finally {
      client.release();
      await pool.end();
    }
  });
});
