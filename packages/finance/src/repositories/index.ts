export interface TenantFinanceQueryScope {
  schoolId: string;
  branchId?: string | null;
  academicSessionId?: string | null;
}

export interface DefaultSchoolAccountSeed {
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE";
  normalSide: "DEBIT" | "CREDIT";
  isSystemProtected: boolean;
  roleKey: string;
}

export const DEFAULT_SCHOOL_CHART_OF_ACCOUNTS: readonly DefaultSchoolAccountSeed[] = [
  { code: "1010", name: "Cash in Hand", type: "ASSET", normalSide: "DEBIT", isSystemProtected: true, roleKey: "CASH" },
  { code: "1020", name: "School Main Bank Account", type: "ASSET", normalSide: "DEBIT", isSystemProtected: true, roleKey: "BANK" },
  { code: "1100", name: "Student Fee Receivables", type: "ASSET", normalSide: "DEBIT", isSystemProtected: true, roleKey: "FEE_RECEIVABLE" },
  { code: "1150", name: "Scholarship Sponsor Receivables", type: "ASSET", normalSide: "DEBIT", isSystemProtected: true, roleKey: "SPONSOR_RECEIVABLE" },
  { code: "1200", name: "Advances to Employees", type: "ASSET", normalSide: "DEBIT", isSystemProtected: true, roleKey: "EMPLOYEE_ADVANCE" },
  { code: "2010", name: "Student Advance Fee Liability", type: "LIABILITY", normalSide: "CREDIT", isSystemProtected: true, roleKey: "STUDENT_ADVANCE" },
  { code: "2020", name: "Refundable Security Deposits", type: "LIABILITY", normalSide: "CREDIT", isSystemProtected: true, roleKey: "SECURITY_DEPOSIT" },
  { code: "2100", name: "Employee Salary Payable", type: "LIABILITY", normalSide: "CREDIT", isSystemProtected: true, roleKey: "SALARY_PAYABLE" },
  { code: "2110", name: "Statutory & Deduction Payables", type: "LIABILITY", normalSide: "CREDIT", isSystemProtected: true, roleKey: "STATUTORY_PAYABLE" },
  { code: "2200", name: "Vendor Payables", type: "LIABILITY", normalSide: "CREDIT", isSystemProtected: true, roleKey: "VENDOR_PAYABLE" },
  { code: "3010", name: "Accumulated School Funds & Opening Equity", type: "EQUITY", normalSide: "CREDIT", isSystemProtected: true, roleKey: "OPENING_EQUITY" },
  { code: "4010", name: "Tuition Fee Income", type: "INCOME", normalSide: "CREDIT", isSystemProtected: true, roleKey: "TUITION_INCOME" },
  { code: "4020", name: "Admission & Registration Fee Income", type: "INCOME", normalSide: "CREDIT", isSystemProtected: true, roleKey: "ADMISSION_INCOME" },
  { code: "4030", name: "Annual, Exam, Lab & Activity Fee Income", type: "INCOME", normalSide: "CREDIT", isSystemProtected: true, roleKey: "OTHER_FEE_INCOME" },
  { code: "4040", name: "Transport & Hostel Fee Income", type: "INCOME", normalSide: "CREDIT", isSystemProtected: false, roleKey: "TRANSPORT_INCOME" },
  { code: "4100", name: "Grants, Donations & Misc School Income", type: "INCOME", normalSide: "CREDIT", isSystemProtected: false, roleKey: "MISC_INCOME" },
  { code: "5010", name: "Employee Salaries & Wages Expense", type: "EXPENSE", normalSide: "DEBIT", isSystemProtected: true, roleKey: "SALARY_EXPENSE" },
  { code: "5020", name: "Employer Statutory Contributions Expense", type: "EXPENSE", normalSide: "DEBIT", isSystemProtected: true, roleKey: "EMPLOYER_STATUTORY_EXPENSE" },
  { code: "5030", name: "Fee Concessions & Scholarships Granted", type: "EXPENSE", normalSide: "DEBIT", isSystemProtected: true, roleKey: "CONCESSION_EXPENSE" },
  { code: "5100", name: "Rent, Utilities & Campus Maintenance", type: "EXPENSE", normalSide: "DEBIT", isSystemProtected: false, roleKey: "FACILITY_EXPENSE" },
  { code: "5200", name: "Teaching Materials & Academic Operations", type: "EXPENSE", normalSide: "DEBIT", isSystemProtected: false, roleKey: "ACADEMIC_EXPENSE" },
  { code: "5300", name: "Administrative & General Expenses", type: "EXPENSE", normalSide: "DEBIT", isSystemProtected: false, roleKey: "ADMIN_EXPENSE" },
];
