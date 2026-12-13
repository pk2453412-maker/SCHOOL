import { formatMinorUnits, type CurrencyCode } from "@arclivo/finance/money";
import { buildFinanceXlsxBuffer, serializeFinanceCsv } from "@arclivo/finance/policies";

export interface PayrollRegisterRow {
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  branchName: string;
  payableUnits: number;
  denominatorUnits: number;
  grossEarningsMinor: bigint;
  totalDeductionsMinor: bigint;
  netSalaryMinor: bigint;
  employerContributionMinor: bigint;
  status: string;
}

export function buildPayrollSummaryByDepartment(rows: readonly PayrollRegisterRow[]) {
  const map = new Map<
    string,
    {
      departmentName: string;
      employeeCount: number;
      grossMinor: bigint;
      deductionsMinor: bigint;
      netMinor: bigint;
      employerMinor: bigint;
    }
  >();

  for (const row of rows) {
    const cur = map.get(row.departmentName) ?? {
      departmentName: row.departmentName,
      employeeCount: 0,
      grossMinor: 0n,
      deductionsMinor: 0n,
      netMinor: 0n,
      employerMinor: 0n,
    };
    cur.employeeCount += 1;
    cur.grossMinor += row.grossEarningsMinor;
    cur.deductionsMinor += row.totalDeductionsMinor;
    cur.netMinor += row.netSalaryMinor;
    cur.employerMinor += row.employerContributionMinor;
    map.set(row.departmentName, cur);
  }
  return [...map.values()].sort((a, b) => a.departmentName.localeCompare(b.departmentName));
}

export function exportPayrollRegisterCsv(
  rows: readonly PayrollRegisterRow[],
  currency: CurrencyCode = "INR",
): string {
  return serializeFinanceCsv(
    [
      "EMPLOYEE_CODE",
      "EMPLOYEE_NAME",
      "DEPARTMENT",
      "BRANCH",
      "PAYABLE_DAYS",
      "DENOMINATOR",
      "GROSS_EARNINGS",
      "DEDUCTIONS",
      "NET_PAYABLE",
      "EMPLOYER_CONTRIBUTION",
      "STATUS",
    ],
    rows.map((r) => [
      r.employeeCode,
      r.employeeName,
      r.departmentName,
      r.branchName,
      r.payableUnits,
      r.denominatorUnits,
      formatMinorUnits(r.grossEarningsMinor, currency),
      formatMinorUnits(r.totalDeductionsMinor, currency),
      formatMinorUnits(r.netSalaryMinor, currency),
      formatMinorUnits(r.employerContributionMinor, currency),
      r.status,
    ]),
  );
}

export function exportPayrollRegisterXlsx(
  rows: readonly PayrollRegisterRow[],
  currency: CurrencyCode = "INR",
): Buffer {
  return buildFinanceXlsxBuffer(
    "SalaryRegister",
    [
      "Employee Code",
      "Employee Name",
      "Department",
      "Branch",
      "Payable Days",
      "Gross Earnings",
      "Total Deductions",
      "Net Salary",
      "Employer Contribution",
      "Status",
    ],
    rows.map((r) => [
      r.employeeCode,
      r.employeeName,
      r.departmentName,
      r.branchName,
      `${r.payableUnits}/${r.denominatorUnits}`,
      formatMinorUnits(r.grossEarningsMinor, currency),
      formatMinorUnits(r.totalDeductionsMinor, currency),
      formatMinorUnits(r.netSalaryMinor, currency),
      formatMinorUnits(r.employerContributionMinor, currency),
      r.status,
    ]),
  );
}
