import { randomUUID } from "node:crypto";

export const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
export const SCHOOL_B = "22222222-2222-4222-8222-222222222222";
export const BRANCH_A = "aaaa1111-1111-4111-8111-111111111111";
export const BRANCH_B = "aaaa2222-2222-4222-8222-222222222222";
export const SESSION_A = "bbbb1111-1111-4111-8111-111111111111";
export const SESSION_B = "bbbb2222-2222-4222-8222-222222222222";

export interface MockSessionState {
  userId: string;
  schoolId: string;
  membershipId: string;
  roleKeys: string[];
  schoolPermissions: string[];
  branchPermissions: string[];
  scopedPermissions: Array<{ permissionKey: string; scopes: ("OWN" | "LINKED")[] }>;
  authorizedBranchIds: string[];
  activeBranchId: string | null;
  schoolStatus: "ACTIVE" | "TRIAL" | "SUSPENDED";
  linkedGuardianStudentIds: string[];
  linkedEmployeeId: string | null;
  auditEvents: Array<{ schoolId: string; action: string; entityType: string; entityId?: string; metadata: Record<string, unknown> }>;
}

const ALL_OWNER_PERMISSIONS = [
  "school.finance.dashboard.view",
  "school.fees.view",
  "school.fees.structures.manage",
  "school.fees.assign",
  "school.fees.collect",
  "school.fees.verify_payment",
  "school.fees.issue_receipt",
  "school.fees.manage_discounts",
  "school.fees.approve_discounts",
  "school.fees.refund",
  "school.fees.approve_refund",
  "school.fees.reverse_payment",
  "school.accounting.view",
  "school.accounting.accounts.manage",
  "school.accounting.journals.create",
  "school.accounting.journals.approve",
  "school.accounting.journals.post",
  "school.accounting.journals.reverse",
  "school.accounting.periods.close",
  "school.accounting.periods.reopen",
  "school.finance.expenses.create",
  "school.finance.expenses.approve",
  "school.finance.expenses.pay",
  "school.finance.bank_accounts.manage",
  "school.finance.reconcile",
  "school.finance.reports.view",
  "school.finance.reports.export",
  "school.payroll.view",
  "school.payroll.calculate",
  "school.payroll.review",
  "school.payroll.approve",
  "school.payroll.post",
  "school.payroll.disburse",
  "school.payroll.manage_advances",
  "school.payroll.generate_payslips",
  "school.payroll.reports.export",
  "fees.view",
  "fees.collect",
  "accounts.view",
  "payroll.view",
  "payroll.prepare",
  "payroll.approve",
  "payroll.process",
  "payroll.export",
  "payroll.configure",
  "payments.reconcile",
  "accounts.export",
  "reports.view",
];

export const mockState: MockSessionState = {
  userId: "user-owner-a",
  schoolId: SCHOOL_A,
  membershipId: "mem-owner-a",
  roleKeys: ["SCHOOL_OWNER"],
  schoolPermissions: [...ALL_OWNER_PERMISSIONS],
  branchPermissions: [],
  scopedPermissions: [],
  authorizedBranchIds: [BRANCH_A],
  activeBranchId: BRANCH_A,
  schoolStatus: "ACTIVE",
  linkedGuardianStudentIds: [],
  linkedEmployeeId: null,
  auditEvents: [],
};

export const dbStore = {
  schools: new Map<string, Record<string, unknown>>([
    [SCHOOL_A, { id: SCHOOL_A, name: "Springfield Public School", phone: "020-555-0100" }],
    [SCHOOL_B, { id: SCHOOL_B, name: "Oakridge International Academy", phone: "020-555-0200" }],
  ]),
  branches: new Map<string, Record<string, unknown>>([
    [BRANCH_A, { id: BRANCH_A, schoolId: SCHOOL_A, name: "Main Branch", city: "Pune", state: "MH", addressLine1: "101 Oak Rd" }],
    [BRANCH_B, { id: BRANCH_B, schoolId: SCHOOL_B, name: "East Campus", city: "Bengaluru", state: "KA", addressLine1: "22 Pine Ave" }],
  ]),
  academicSessions: new Map<string, Record<string, unknown>>([
    [SESSION_A, { id: SESSION_A, schoolId: SCHOOL_A, name: "2026-2027" }],
    [SESSION_B, { id: SESSION_B, schoolId: SCHOOL_B, name: "2026-2027" }],
  ]),
  sequences: new Map<string, number>(),
  settings: new Map<string, Record<string, unknown>>(),
  financialYears: new Map<string, Record<string, unknown>>(),
  accountingPeriods: new Map<string, Record<string, unknown>>(),
  chartOfAccounts: new Map<string, Record<string, unknown>>(),
  accountingJournals: new Map<string, Record<string, unknown>>(),
  accountingJournalLines: new Map<string, Record<string, unknown>>(),
  accountingVouchers: new Map<string, Record<string, unknown>>(),
  feeCategories: new Map<string, Record<string, unknown>>(),
  feeStructures: new Map<string, Record<string, unknown>>(),
  feeStructureVersions: new Map<string, Record<string, unknown>>(),
  feeStructureItems: new Map<string, Record<string, unknown>>(),
  feeInstallmentPlans: new Map<string, Record<string, unknown>>(),
  feeInstallments: new Map<string, Record<string, unknown>>(),
  students: new Map<string, Record<string, unknown>>(),
  enrollments: new Map<string, Record<string, unknown>>(),
  studentFeeAssignments: new Map<string, Record<string, unknown>>(),
  studentFeeInvoices: new Map<string, Record<string, unknown>>(),
  studentFeeInvoiceItems: new Map<string, Record<string, unknown>>(),
  feePayments: new Map<string, Record<string, unknown>>(),
  feePaymentAllocations: new Map<string, Record<string, unknown>>(),
  feeReceipts: new Map<string, Record<string, unknown>>(),
  studentCredits: new Map<string, Record<string, unknown>>(),
  creditAllocations: new Map<string, Record<string, unknown>>(),
  feeDiscounts: new Map<string, Record<string, unknown>>(),
  studentFeeConcessions: new Map<string, Record<string, unknown>>(),
  scholarships: new Map<string, Record<string, unknown>>(),
  studentScholarships: new Map<string, Record<string, unknown>>(),
  feeRefunds: new Map<string, Record<string, unknown>>(),
  lateFeeRules: new Map<string, Record<string, unknown>>(),
  paymentGatewayAccounts: new Map<string, Record<string, unknown>>(),
  paymentOrders: new Map<string, Record<string, unknown>>(),
  schoolPaymentWebhookEvents: new Map<string, Record<string, unknown>>(),
  fileAssets: new Map<string, Record<string, unknown>>(),
  expenseCategories: new Map<string, Record<string, unknown>>(),
  expenses: new Map<string, Record<string, unknown>>(),
  expenseApprovals: new Map<string, Record<string, unknown>>(),
  incomeRecords: new Map<string, Record<string, unknown>>(),
  vendors: new Map<string, Record<string, unknown>>(),
  vendorBills: new Map<string, Record<string, unknown>>(),
  bankAccounts: new Map<string, Record<string, unknown>>(),
  bankTransfers: new Map<string, Record<string, unknown>>(),
  bankStatements: new Map<string, Record<string, unknown>>(),
  bankStatementTransactions: new Map<string, Record<string, unknown>>(),
  bankReconciliations: new Map<string, Record<string, unknown>>(),
  cashRegisters: new Map<string, Record<string, unknown>>(),
  cashRegisterSessions: new Map<string, Record<string, unknown>>(),
  cashRegisterTransactions: new Map<string, Record<string, unknown>>(),
  budgets: new Map<string, Record<string, unknown>>(),
  payrollPeriods: new Map<string, Record<string, unknown>>(),
  payrollRuns: new Map<string, Record<string, unknown>>(),
  payrollEmployeeSnapshots: new Map<string, Record<string, unknown>>(),
  payrollEntries: new Map<string, Record<string, unknown>>(),
  payrollComponents: new Map<string, Record<string, unknown>>(),
  payrollApprovals: new Map<string, Record<string, unknown>>(),
  payrollAdjustments: new Map<string, Record<string, unknown>>(),
  payrollAttendanceSnapshots: new Map<string, Record<string, unknown>>(),
  payslips: new Map<string, Record<string, unknown>>(),
  statutoryRules: new Map<string, Record<string, unknown>>(),
  employees: new Map<string, Record<string, unknown>>(),
  salaryAdvances: new Map<string, Record<string, unknown>>(),
  salaryAdvanceRecoveries: new Map<string, Record<string, unknown>>(),
  employeeLoans: new Map<string, Record<string, unknown>>(),
  employeeLoanRepayments: new Map<string, Record<string, unknown>>(),
  payrollDisbursements: new Map<string, Record<string, unknown>>(),
  payrollDisbursementItems: new Map<string, Record<string, unknown>>(),
};

export function resetMockDb() {
  for (const key of Object.keys(dbStore) as Array<keyof typeof dbStore>) {
    if (key === "schools" || key === "branches" || key === "academicSessions") continue;
    (dbStore[key] as Map<string, unknown>).clear();
  }
  mockState.userId = "user-owner-a";
  mockState.schoolId = SCHOOL_A;
  mockState.membershipId = "mem-owner-a";
  mockState.roleKeys = ["SCHOOL_OWNER"];
  mockState.schoolPermissions = [...ALL_OWNER_PERMISSIONS];
  mockState.branchPermissions = [];
  mockState.authorizedBranchIds = [BRANCH_A];
  mockState.activeBranchId = BRANCH_A;
  mockState.linkedGuardianStudentIds = [];
  mockState.linkedEmployeeId = null;
  mockState.scopedPermissions = [];
  mockState.auditEvents = [];
}

export function switchMockActor(input: {
  userId: string;
  schoolId: string;
  branchId?: string | null;
  roleKeys?: string[];
  permissions?: string[];
  scopedPermissions?: Array<{ permissionKey: string; scopes: ("OWN" | "LINKED")[] }>;
  linkedGuardianStudentIds?: string[];
  linkedEmployeeId?: string | null;
}) {
  mockState.userId = input.userId;
  mockState.schoolId = input.schoolId;
  mockState.activeBranchId = input.branchId === undefined ? (input.schoolId === SCHOOL_B ? BRANCH_B : BRANCH_A) : input.branchId;
  mockState.authorizedBranchIds = input.schoolId === SCHOOL_B ? [BRANCH_B] : [BRANCH_A];
  mockState.roleKeys = input.roleKeys ?? ["SCHOOL_OWNER"];
  mockState.schoolPermissions = input.permissions ?? [...ALL_OWNER_PERMISSIONS];
  mockState.scopedPermissions = input.scopedPermissions ?? [];
  mockState.linkedGuardianStudentIds = input.linkedGuardianStudentIds ?? [];
  mockState.linkedEmployeeId = input.linkedEmployeeId ?? null;
}

export function seedMockStudent(input: {
  schoolId: string;
  studentId: string;
  admissionNumber: string;
  name: string;
  status?: string;
  branchId?: string;
  sessionId?: string;
  enrollmentDate?: Date;
  completionDate?: Date | null;
}) {
  const bId = input.branchId ?? (input.schoolId === SCHOOL_B ? BRANCH_B : BRANCH_A);
  const sId = input.sessionId ?? (input.schoolId === SCHOOL_B ? SESSION_B : SESSION_A);
  const enrollment = {
    id: randomUUID(),
    schoolId: input.schoolId,
    studentId: input.studentId,
    branchId: bId,
    academicSessionId: sId,
    className: "Class VIII",
    sectionName: "A",
    enrollmentDate: input.enrollmentDate ?? new Date("2026-04-01"),
    completionDate: input.completionDate ?? null,
    status: input.status ?? "ACTIVE",
    branch: dbStore.branches.get(bId),
    academicSession: dbStore.academicSessions.get(sId),
  };
  dbStore.enrollments.set(enrollment.id, enrollment);
  dbStore.students.set(input.studentId, {
    id: input.studentId,
    schoolId: input.schoolId,
    admissionNumber: input.admissionNumber,
    preferredDisplayName: input.name,
    status: input.status ?? "ACTIVE",
    currentBranchId: bId,
    enrollments: [enrollment],
    feeAssignments: [],
  });
}

export function seedMockEmployee(input: {
  schoolId: string;
  employeeId: string;
  code: string;
  name: string;
  branchId?: string;
  joiningDate?: Date;
  status?: string;
  compensations: Array<{
    id?: string;
    effectiveFrom: Date;
    effectiveTo?: Date | null;
    basicMinor: bigint;
    hraMinor: bigint;
    allowancesMinor: bigint;
  }>;
}) {
  const bId = input.branchId ?? (input.schoolId === SCHOOL_B ? BRANCH_B : BRANCH_A);
  dbStore.employees.set(input.employeeId, {
    id: input.employeeId,
    schoolId: input.schoolId,
    employeeCode: input.code,
    displayName: input.name,
    currentBranchId: bId,
    joiningDate: input.joiningDate ?? new Date("2025-04-01"),
    status: input.status ?? "ACTIVE",
    currentDepartment: { id: "dept-1", name: "Academics" },
    currentDesignation: { id: "desg-1", name: "Senior Teacher" },
    bankDetails: [],
    compensations: input.compensations.map((c) => ({
      id: c.id ?? randomUUID(),
      schoolId: input.schoolId,
      employeeId: input.employeeId,
      salaryStructureId: `ss-${input.employeeId}`,
      effectiveFrom: c.effectiveFrom,
      effectiveTo: c.effectiveTo ?? null,
      earningsTotalMinor: c.basicMinor + c.hraMinor + c.allowancesMinor,
      componentsSnapshot: {
        basicMinor: c.basicMinor.toString(),
        hraMinor: c.hraMinor.toString(),
        travelAllowanceMinor: "0",
        specialAllowanceMinor: c.allowancesMinor.toString(),
      },
    })),
  });
}

export function seedMockGatewayAndStudent(input: {
  schoolId: string;
  studentId: string;
  gatewayId: string;
  invoiceId: string;
  invoiceAmountMinor: bigint;
  webhookSecret: string;
  provider?: "RAZORPAY" | "CASHFREE";
}) {
  seedMockStudent({
    schoolId: input.schoolId,
    studentId: input.studentId,
    admissionNumber: "ADM-1001",
    name: "Aarav Sharma",
  });
  const bId = input.schoolId === SCHOOL_B ? BRANCH_B : BRANCH_A;
  const sId = input.schoolId === SCHOOL_B ? SESSION_B : SESSION_A;

  dbStore.studentFeeInvoices.set(input.invoiceId, {
    id: input.invoiceId,
    schoolId: input.schoolId,
    studentId: input.studentId,
    assignmentId: randomUUID(),
    academicSessionId: sId,
    branchId: bId,
    invoiceNumber: "INV-2026-000001",
    billingPeriodKey: "2026-Q1",
    currency: "INR",
    issueDate: new Date("2026-04-01"),
    dueDate: new Date("2026-04-15"),
    subtotalMinor: input.invoiceAmountMinor,
    discountMinor: 0n,
    adjustmentMinor: 0n,
    totalMinor: input.invoiceAmountMinor,
    status: "ISSUED",
    paymentAllocations: [],
    creditAllocations: [],
    items: [{ id: randomUUID(), feeCategoryId: randomUUID(), amountMinor: input.invoiceAmountMinor, feeCategory: { name: "Tuition" } }],
  });

  dbStore.paymentGatewayAccounts.set(input.gatewayId, {
    id: input.gatewayId,
    schoolId: input.schoolId,
    provider: input.provider ?? "RAZORPAY",
    merchantAccountId: "merch_school_a",
    webhookSecretRef: input.webhookSecret,
    mode: "SANDBOX",
    enabled: true,
  });

  const fyId = randomUUID();
  dbStore.financialYears.set(fyId, {
    id: fyId,
    schoolId: input.schoolId,
    code: "FY26-27",
    name: "FY 2026-27",
    startDate: new Date("2026-04-01"),
    endDate: new Date("2027-03-31"),
    currency: "INR",
    status: "OPEN",
  });
  const pId = randomUUID();
  dbStore.accountingPeriods.set(pId, {
    id: pId,
    schoolId: input.schoolId,
    financialYearId: fyId,
    periodNumber: 1,
    name: "Apr 2026 - Open",
    startDate: new Date("2026-01-01"),
    endDate: new Date("2030-12-31"),
    status: "OPEN",
  });
}

function hydrateRow(table: keyof typeof dbStore, row: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...row };
  if (table === "students") {
    copy.enrollments = [...dbStore.enrollments.values()].filter((e) => e.studentId === copy.id);
    copy.feeAssignments = [...dbStore.studentFeeAssignments.values()].filter((a) => a.studentId === copy.id);
  } else if (table === "feeStructures") {
    copy.items = [...dbStore.feeStructureItems.values()]
      .filter((i) => i.structureId === copy.id)
      .map((i) => ({ ...i, feeCategory: dbStore.feeCategories.get(String(i.feeCategoryId)) }));
    copy.installments = [...dbStore.feeInstallments.values()].filter((i) => i.structureId === copy.id);
    copy.branch = dbStore.branches.get(String(copy.branchId));
  } else if (table === "studentFeeAssignments") {
    copy.student = dbStore.students.get(String(copy.studentId));
    copy.enrollment = dbStore.enrollments.get(String(copy.enrollmentId));
    const st = dbStore.feeStructures.get(String(copy.structureId));
    copy.structure = st ? hydrateRow("feeStructures", st) : undefined;
    copy.concessions = [...dbStore.studentFeeConcessions.values()]
      .filter((c) => c.assignmentId === copy.id)
      .map((c) => ({ ...c, discount: dbStore.feeDiscounts.get(String(c.discountId)) }));
  } else if (table === "studentFeeInvoices") {
    copy.student = dbStore.students.get(String(copy.studentId));
    copy.branch = dbStore.branches.get(String(copy.branchId));
    copy.items = [...dbStore.studentFeeInvoiceItems.values()]
      .filter((it) => it.invoiceId === copy.id)
      .map((it) => ({ ...it, feeCategory: dbStore.feeCategories.get(String(it.feeCategoryId)) }));
    copy.paymentAllocations = [...dbStore.feePaymentAllocations.values()]
      .filter((a) => a.invoiceId === copy.id)
      .map((a) => ({ ...a, payment: dbStore.feePayments.get(String(a.paymentId)) }));
    copy.creditAllocations = [...dbStore.creditAllocations.values()].filter((c) => c.invoiceId === copy.id);
  } else if (table === "feePayments") {
    copy.student = dbStore.students.get(String(copy.studentId));
    copy.allocations = [...dbStore.feePaymentAllocations.values()]
      .filter((a) => a.paymentId === copy.id)
      .map((a) => ({ ...a, invoice: dbStore.studentFeeInvoices.get(String(a.invoiceId)) }));
    copy.receipt = [...dbStore.feeReceipts.values()].find((r) => r.paymentId === copy.id) ?? null;
    copy.refunds = [...dbStore.feeRefunds.values()].filter((r) => r.paymentId === copy.id);
    copy.studentCredit = [...dbStore.studentCredits.values()].find((c) => c.sourcePaymentId === copy.id) ?? null;
    const pj = copy.postedJournalId ? dbStore.accountingJournals.get(String(copy.postedJournalId)) : null;
    copy.postedJournal = pj ? hydrateRow("accountingJournals", pj) : null;
  } else if (table === "feeReceipts") {
    const p = dbStore.feePayments.get(String(copy.paymentId));
    copy.payment = p ? hydrateRow("feePayments", p) : null;
  } else if (table === "feeRefunds") {
    const p = dbStore.feePayments.get(String(copy.paymentId));
    copy.payment = p ? hydrateRow("feePayments", p) : null;
  } else if (table === "accountingJournals") {
    copy.lines = [...dbStore.accountingJournalLines.values()].filter((l) => l.journalId === copy.id);
    copy.accountingPeriod = dbStore.accountingPeriods.get(String(copy.accountingPeriodId));
  } else if (table === "accountingJournalLines") {
    copy.journal = dbStore.accountingJournals.get(String(copy.journalId));
  } else if (table === "financialYears") {
    copy.periods = [...dbStore.accountingPeriods.values()].filter((p) => p.financialYearId === copy.id);
  } else if (table === "studentCredits") {
    copy.allocations = [...dbStore.creditAllocations.values()].filter((a) => a.creditId === copy.id);
    copy.refunds = [...dbStore.feeRefunds.values()].filter((r) => r.creditId === copy.id);
  } else if (table === "expenses") {
    copy.category = dbStore.expenseCategories.get(String(copy.categoryId));
    copy.vendor = copy.vendorId ? dbStore.vendors.get(String(copy.vendorId)) : null;
    copy.approvals = [...dbStore.expenseApprovals.values()].filter((a) => a.expenseId === copy.id);
  } else if (table === "payrollRuns") {
    copy.period = dbStore.payrollPeriods.get(String(copy.periodId));
    copy.entries = [...dbStore.payrollEntries.values()]
      .filter((e) => e.runId === copy.id)
      .map((e) => hydrateRow("payrollEntries", e));
  } else if (table === "payrollEntries") {
    copy.run = dbStore.payrollRuns.get(String(copy.runId));
    copy.employee = dbStore.employees.get(String(copy.employeeId));
    copy.branch = dbStore.branches.get(String(copy.branchId));
    copy.components = [...dbStore.payrollComponents.values()].filter((c) => c.entryId === copy.id);
    copy.advanceRecoveries = [...dbStore.salaryAdvanceRecoveries.values()].filter((r) => r.payrollEntryId === copy.id);
    copy.loanRepayments = [...dbStore.employeeLoanRepayments.values()].filter((r) => r.payrollEntryId === copy.id);
  } else if (table === "salaryAdvances") {
    copy.employee = dbStore.employees.get(String(copy.employeeId));
    copy.recoveries = [...dbStore.salaryAdvanceRecoveries.values()]
      .filter((r) => r.advanceId === copy.id)
      .map((r) => ({ ...r, payrollEntry: dbStore.payrollEntries.get(String(r.payrollEntryId)) ? hydrateRow("payrollEntries", dbStore.payrollEntries.get(String(r.payrollEntryId))!) : null }));
  } else if (table === "employeeLoans") {
    copy.employee = dbStore.employees.get(String(copy.employeeId));
    copy.repayments = [...dbStore.employeeLoanRepayments.values()].filter((r) => r.loanId === copy.id);
  } else if (table === "payslips") {
    copy.employee = dbStore.employees.get(String(copy.employeeId));
    copy.period = dbStore.payrollPeriods.get(String(copy.periodId));
  } else if (table === "payrollDisbursements") {
    copy.items = [...dbStore.payrollDisbursementItems.values()].filter((i) => i.disbursementId === copy.id);
  } else if (table === "paymentOrders") {
    copy.gatewayAccount = dbStore.paymentGatewayAccounts.get(String(copy.gatewayAccountId)) ?? null;
  }
  return copy;
}

function matchesCondition(row: Record<string, unknown>, cond: Record<string, unknown>, table: keyof typeof dbStore): boolean {
  const hydrated = hydrateRow(table, row);
  for (const [k, v] of Object.entries(cond)) {
    if (k === "OR" && Array.isArray(v)) {
      if (!v.some((sub) => matchesCondition(hydrated, sub as Record<string, unknown>, table))) return false;
      continue;
    }
    if (k === "AND" && Array.isArray(v)) {
      if (!v.every((sub) => matchesCondition(hydrated, sub as Record<string, unknown>, table))) return false;
      continue;
    }
    const val = hydrated[k];
    if (v !== null && typeof v === "object" && !(v instanceof Date)) {
      const obj = v as Record<string, unknown>;
      if ("in" in obj && Array.isArray(obj.in)) {
        if (!obj.in.includes(val)) return false;
        continue;
      }
      if ("not" in obj) {
        if (obj.not === null ? val === null : val === obj.not) return false;
        continue;
      }
      if ("lte" in obj || "gte" in obj) {
        const cmp = val instanceof Date ? val.getTime() : Number(val);
        if ("lte" in obj && cmp > (obj.lte instanceof Date ? obj.lte.getTime() : Number(obj.lte))) return false;
        if ("gte" in obj && cmp < (obj.gte instanceof Date ? obj.gte.getTime() : Number(obj.gte))) return false;
        continue;
      }
      if ("is" in obj && obj.is && typeof obj.is === "object") {
        if (!val || typeof val !== "object") return false;
        const relObj = val as Record<string, unknown>;
        for (const [rk, rv] of Object.entries(obj.is as Record<string, unknown>)) {
          if (rv && typeof rv === "object" && "in" in rv && Array.isArray((rv as { in: unknown[] }).in)) {
            if (!(rv as { in: unknown[] }).in.includes(relObj[rk])) return false;
          } else if (relObj[rk] !== rv) {
            return false;
          }
        }
        continue;
      }
      continue;
    }
    if (val !== v) return false;
  }
  return true;
}

function makeModelDelegate(table: keyof typeof dbStore, tenantSchoolId?: string) {
  const map = dbStore[table] as Map<string, Record<string, unknown>>;
  const applyInclude = (row: Record<string, unknown>, include?: Record<string, unknown>) => {
    if (table === "studentFeeInvoices" && include?.paymentAllocations && typeof include.paymentAllocations === "object") {
      const paWhere = (include.paymentAllocations as { where?: { payment?: { is?: { status?: string }; status?: string } } }).where;
      const reqStatus = paWhere?.payment?.is?.status ?? paWhere?.payment?.status;
      if (reqStatus && Array.isArray(row.paymentAllocations)) {
        return {
          ...row,
          paymentAllocations: (row.paymentAllocations as Array<{ payment?: { status?: string } }>).filter(
            (a) => a.payment?.status === reqStatus,
          ),
        };
      }
    }
    return row;
  };

  const filterByTenant = (where: Record<string, unknown> = {}, include?: Record<string, unknown>) => {
    return [...map.values()]
      .filter((row) => (!tenantSchoolId || !row.schoolId || row.schoolId === tenantSchoolId))
      .filter((row) => matchesCondition(row, where, table))
      .map((row) => applyInclude(hydrateRow(table, row), include));
  };

  const findFirst = async ({ where, include }: { where?: Record<string, unknown>; include?: Record<string, unknown> } = {}) =>
    filterByTenant(where, include)[0] ?? null;
  const findUnique = async ({ where, include }: { where: Record<string, unknown>; include?: Record<string, unknown> }) => {
    if (where.id) {
      const row = map.get(String(where.id));
      if (!row) return null;
      if (tenantSchoolId && row.schoolId && row.schoolId !== tenantSchoolId) return null;
      return applyInclude(hydrateRow(table, row), include);
    }
    const entries = [...map.values()].filter((r) => !tenantSchoolId || !r.schoolId || r.schoolId === tenantSchoolId);
    for (const val of Object.values(where)) {
      if (val && typeof val === "object") {
        const hit = entries.find((r) => Object.entries(val as Record<string, unknown>).every(([k, v]) => r[k] === v));
        if (hit) return applyInclude(hydrateRow(table, hit), include);
      }
    }
    const direct = entries.find((r) => Object.entries(where).every(([k, v]) => r[k] === v));
    return direct ? applyInclude(hydrateRow(table, direct), include) : null;
  };

  return {
    findFirst,
    findFirstOrThrow: async (args?: { where?: Record<string, unknown>; include?: Record<string, unknown> }) => {
      const hit = await findFirst(args);
      if (!hit) throw new Error(`Record not found in ${String(table)}`);
      return hit;
    },
    findUnique,
    findUniqueOrThrow: async (args: { where: Record<string, unknown>; include?: Record<string, unknown> }) => {
      const hit = await findUnique(args);
      if (!hit) throw new Error(`Record not found in ${String(table)}`);
      return hit;
    },
    findMany: async ({ where, include }: { where?: Record<string, unknown>; include?: Record<string, unknown> } = {}) =>
      filterByTenant(where, include),
    count: async ({ where }: { where?: Record<string, unknown> } = {}) => filterByTenant(where).length,
    aggregate: async ({ where }: { where?: Record<string, unknown> } = {}) => {
      const rows = filterByTenant(where);
      const sumField = (field: string) => rows.reduce((s, r) => s + (typeof r[field] === "bigint" ? (r[field] as bigint) : 0n), 0n);
      return {
        _sum: {
          amountMinor: sumField("amountMinor"),
          totalMinor: sumField("totalMinor"),
          paidMinor: sumField("paidMinor"),
          debitMinor: sumField("debitMinor"),
          creditMinor: sumField("creditMinor"),
        },
      };
    },
    groupBy: async ({ by, where }: { by: string[]; where?: Record<string, unknown> }) => {
      const rows = filterByTenant(where);
      const keyField = by[0] ?? "accountId";
      const buckets = new Map<string, { debitMinor: bigint; creditMinor: bigint; amountMinor: bigint }>();
      for (const r of rows) {
        const key = String(r[keyField] ?? "");
        const prev = buckets.get(key) ?? { debitMinor: 0n, creditMinor: 0n, amountMinor: 0n };
        prev.debitMinor += typeof r.debitMinor === "bigint" ? r.debitMinor : 0n;
        prev.creditMinor += typeof r.creditMinor === "bigint" ? r.creditMinor : 0n;
        prev.amountMinor += typeof r.amountMinor === "bigint" ? r.amountMinor : 0n;
        buckets.set(key, prev);
      }
      return [...buckets.entries()].map(([k, sum]) => ({ [keyField]: k, _sum: sum }));
    },
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const id = (data.id as string) || randomUUID();
      const row: Record<string, unknown> = {
        ...data,
        id,
        createdAt: data.createdAt ?? new Date(),
        ...(table === "chartOfAccounts"
          ? {
              openingDebitMinor: (data.openingDebitMinor as bigint | undefined) ?? 0n,
              openingCreditMinor: (data.openingCreditMinor as bigint | undefined) ?? 0n,
              isActive: data.isActive ?? true,
            }
          : {}),
        ...(table === "feeReceipts" ? { reprintCount: (data.reprintCount as number | undefined) ?? 0 } : {}),
        ...(table === "salaryAdvances" || table === "employeeLoans"
          ? { recoveredMinor: (data.recoveredMinor as bigint | undefined) ?? 0n }
          : {}),
        ...(table === "studentCredits" ? { remainingMinor: (data.remainingMinor as bigint | undefined) ?? data.amountMinor ?? 0n } : {}),
      };
      map.set(id, row);

      const nestedAlloc = (data as { allocations?: { create?: Array<Record<string, unknown>> } }).allocations?.create;
      if (Array.isArray(nestedAlloc)) {
        for (const a of nestedAlloc) {
          const aid = randomUUID();
          dbStore.feePaymentAllocations.set(aid, { ...a, id: aid, paymentId: id });
        }
      }
      const nestedLines = (data as { lines?: { create?: Array<Record<string, unknown>> } }).lines?.create;
      if (Array.isArray(nestedLines)) {
        for (const l of nestedLines) {
          const lid = randomUUID();
          dbStore.accountingJournalLines.set(lid, { ...l, id: lid, journalId: id });
        }
      }
      const nestedPeriods = (data as { periods?: { create?: Array<Record<string, unknown>> } }).periods?.create;
      if (Array.isArray(nestedPeriods)) {
        for (const p of nestedPeriods) {
          const pid = (p.id as string) || randomUUID();
          dbStore.accountingPeriods.set(pid, { ...p, id: pid, financialYearId: id });
        }
      }
      const nestedInvItems = (data as { items?: { create?: Array<Record<string, unknown>> } }).items?.create;
      if (Array.isArray(nestedInvItems) && table === "studentFeeInvoices") {
        for (const it of nestedInvItems) {
          const itId = randomUUID();
          dbStore.studentFeeInvoiceItems.set(itId, { ...it, id: itId, invoiceId: id });
        }
      }
      const nestedComps = (data as { components?: { create?: Array<Record<string, unknown>> } }).components?.create;
      if (Array.isArray(nestedComps)) {
        for (const c of nestedComps) {
          const cid = randomUUID();
          dbStore.payrollComponents.set(cid, { ...c, id: cid, entryId: id });
        }
      }
      const nestedApprovals = (data as { approvals?: { create?: Array<Record<string, unknown>> } }).approvals?.create;
      if (Array.isArray(nestedApprovals)) {
        for (const a of nestedApprovals) {
          const aid = randomUUID();
          dbStore.expenseApprovals.set(aid, { ...a, id: aid, expenseId: id });
        }
      }
      return hydrateRow(table, row);
    },
    createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
      for (const item of data) {
        const id = (item.id as string) || randomUUID();
        map.set(id, {
          ...item,
          id,
          ...(table === "accountingPeriods" ? { status: item.status ?? "OPEN" } : {}),
        });
      }
      return { count: data.length };
    },
    update: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const id = String(where.id);
      const prev = map.get(id) ?? {};
      const next: Record<string, unknown> = { ...prev };
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === "object" && !(v instanceof Date) && "increment" in (v as Record<string, unknown>)) {
          const inc = (v as { increment: number | bigint }).increment;
          next[k] = typeof inc === "bigint" || typeof prev[k] === "bigint"
            ? BigInt((prev[k] as bigint | number | undefined) ?? 0) + BigInt(inc)
            : Number(prev[k] ?? 0) + Number(inc);
        } else {
          next[k] = v;
        }
      }
      map.set(id, next);
      return hydrateRow(table, next);
    },
    updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const matches = filterByTenant(where);
      for (const r of matches) {
        const id = String(r.id);
        map.set(id, { ...map.get(id), ...data });
      }
      return { count: matches.length };
    },
    upsert: async ({ create }: { where: Record<string, unknown>; create: Record<string, unknown>; update: Record<string, unknown> }) => {
      const id = (create.id as string) || randomUUID();
      const row = { ...create, id };
      map.set(id, row);
      return hydrateRow(table, row);
    },
  };
}

export function getPrismaClient() {
  return buildTx(mockState.schoolId);
}

function buildTx(schoolId: string) {
  return {
    $executeRaw: async () => 1,
    $queryRaw: async () => [],
    school: makeModelDelegate("schools"),
    branch: makeModelDelegate("branches", schoolId),
    branchMembership: makeModelDelegate("schools"),
    guardianAccountLink: {
      findFirst: async () => (mockState.linkedGuardianStudentIds.length > 0 ? { guardianId: "guard-1" } : null),
    },
    studentGuardianRelationship: {
      findMany: async () => mockState.linkedGuardianStudentIds.map((studentId) => ({ studentId })),
    },
    employeeAccountLink: {
      findFirst: async () => (mockState.linkedEmployeeId ? { employeeId: mockState.linkedEmployeeId } : null),
    },
    user: {
      findUnique: async () => ({ email: "guardian@sunrise.edu.invalid", phone: "+910000000000" }),
    },
    schoolNotification: {
      upsert: async () => ({}),
    },
    schoolFinanceSettings: makeModelDelegate("settings", schoolId),
    financialYear: makeModelDelegate("financialYears", schoolId),
    accountingPeriod: makeModelDelegate("accountingPeriods", schoolId),
    chartOfAccount: makeModelDelegate("chartOfAccounts", schoolId),
    accountingJournal: makeModelDelegate("accountingJournals", schoolId),
    accountingJournalLine: makeModelDelegate("accountingJournalLines", schoolId),
    accountingVoucher: makeModelDelegate("accountingVouchers", schoolId),
    feeCategory: makeModelDelegate("feeCategories", schoolId),
    feeStructure: makeModelDelegate("feeStructures", schoolId),
    feeStructureVersion: makeModelDelegate("feeStructureVersions", schoolId),
    feeStructureItem: makeModelDelegate("feeStructureItems", schoolId),
    feeInstallmentPlan: makeModelDelegate("feeInstallmentPlans", schoolId),
    feeInstallment: makeModelDelegate("feeInstallments", schoolId),
    student: makeModelDelegate("students", schoolId),
    studentFeeAssignment: makeModelDelegate("studentFeeAssignments", schoolId),
    studentFeeInvoice: makeModelDelegate("studentFeeInvoices", schoolId),
    feePayment: makeModelDelegate("feePayments", schoolId),
    feePaymentAllocation: makeModelDelegate("feePaymentAllocations", schoolId),
    feeReceipt: makeModelDelegate("feeReceipts", schoolId),
    studentCredit: makeModelDelegate("studentCredits", schoolId),
    creditAllocation: makeModelDelegate("creditAllocations", schoolId),
    feeDiscount: makeModelDelegate("feeDiscounts", schoolId),
    studentFeeConcession: makeModelDelegate("studentFeeConcessions", schoolId),
    scholarship: makeModelDelegate("scholarships", schoolId),
    studentScholarship: makeModelDelegate("studentScholarships", schoolId),
    feeRefund: makeModelDelegate("feeRefunds", schoolId),
    lateFeeRule: makeModelDelegate("lateFeeRules", schoolId),
    paymentGatewayAccount: makeModelDelegate("paymentGatewayAccounts"),
    paymentOrder: makeModelDelegate("paymentOrders", schoolId),
    schoolPaymentWebhookEvent: makeModelDelegate("schoolPaymentWebhookEvents", schoolId),
    fileAsset: makeModelDelegate("fileAssets", schoolId),
    expenseCategory: makeModelDelegate("expenseCategories", schoolId),
    expenseRecord: makeModelDelegate("expenses", schoolId),
    expenseApproval: makeModelDelegate("expenseApprovals", schoolId),
    incomeRecord: makeModelDelegate("incomeRecords", schoolId),
    vendor: makeModelDelegate("vendors", schoolId),
    vendorBill: makeModelDelegate("vendorBills", schoolId),
    bankAccount: makeModelDelegate("bankAccounts", schoolId),
    bankTransfer: makeModelDelegate("bankTransfers", schoolId),
    bankStatement: makeModelDelegate("bankStatements", schoolId),
    bankStatementTransaction: makeModelDelegate("bankStatementTransactions", schoolId),
    bankReconciliation: makeModelDelegate("bankReconciliations", schoolId),
    cashRegister: makeModelDelegate("cashRegisters", schoolId),
    cashRegisterSession: makeModelDelegate("cashRegisterSessions", schoolId),
    cashRegisterTransaction: makeModelDelegate("cashRegisterTransactions", schoolId),
    budget: makeModelDelegate("budgets", schoolId),
    payrollPeriod: makeModelDelegate("payrollPeriods", schoolId),
    payrollRun: makeModelDelegate("payrollRuns", schoolId),
    payrollEmployeeSnapshot: makeModelDelegate("payrollEmployeeSnapshots", schoolId),
    payrollEntry: makeModelDelegate("payrollEntries", schoolId),
    payrollApproval: makeModelDelegate("payrollApprovals", schoolId),
    payrollAdjustment: makeModelDelegate("payrollAdjustments", schoolId),
    payrollAttendanceSnapshot: makeModelDelegate("payrollAttendanceSnapshots", schoolId),
    payslip: makeModelDelegate("payslips", schoolId),
    statutoryPayrollRuleVersion: makeModelDelegate("statutoryRules", schoolId),
    employee: makeModelDelegate("employees", schoolId),
    salaryAdvance: makeModelDelegate("salaryAdvances", schoolId),
    salaryAdvanceRecovery: makeModelDelegate("salaryAdvanceRecoveries", schoolId),
    employeeLoan: makeModelDelegate("employeeLoans", schoolId),
    employeeLoanRepayment: makeModelDelegate("employeeLoanRepayments", schoolId),
    payrollDisbursement: makeModelDelegate("payrollDisbursements", schoolId),
    payrollDisbursementItem: makeModelDelegate("payrollDisbursementItems", schoolId),
  };
}

export async function withTenantTransaction<T>(_prisma: unknown, ctx: { schoolId: string }, op: (tx: unknown) => Promise<T>): Promise<T> {
  return op(buildTx(ctx.schoolId));
}

export async function writeAuditEvent(_tx: unknown, ctx: { schoolId: string }, payload: { action: string; entityType: string; entityId?: string; metadata: Record<string, unknown> }) {
  for (const k of Object.keys(payload.metadata)) {
    if (/(password|secret|token|credential|payment|student|staff)/i.test(k)) {
      throw new Error(`Disallowed audit metadata key: ${k}`);
    }
  }
  mockState.auditEvents.push({ schoolId: ctx.schoolId, ...payload });
}

export async function nextTenantNumber(_tx: unknown, ctx: { schoolId: string }, cfg: { seriesKey: string; prefix: string; padding: number }) {
  const k = `${ctx.schoolId}:${cfg.seriesKey}`;
  const n = (dbStore.sequences.get(k) ?? 0) + 1;
  dbStore.sequences.set(k, n);
  return `${cfg.prefix}${String(n).padStart(cfg.padding, "0")}`;
}

export async function getSchoolFeatureEntitlements() {
  return [
    { key: "fees", name: "Fees", enabled: true, source: "MOCK" },
    { key: "payroll", name: "Payroll", enabled: true, source: "MOCK" },
  ];
}

export async function authorizeSchoolPermissionInTransaction(_tx: unknown, input: { permission: string }) {
  const allowed =
    mockState.schoolPermissions.includes(input.permission) ||
    mockState.branchPermissions.includes(input.permission);
  return { allowed, reason: allowed ? "allowed" : "forbidden" };
}

export async function getEffectiveSchoolAuthorizationSummaryInTransaction() {
  return {
    policyVersion: 1,
    requiresTwoFactor: false,
    roleIds: ["role-1"],
    roleKeys: mockState.roleKeys,
    roleNames: mockState.roleKeys,
    grants: [
      ...mockState.schoolPermissions.map((p) => ({
        permissionKey: p,
        scopes: ["SCHOOL"],
        schoolId: mockState.schoolId,
        branchId: null,
        restrictedResourceIds: [],
      })),
      ...mockState.branchPermissions.map((p) => ({
        permissionKey: p,
        scopes: ["BRANCH"],
        schoolId: mockState.schoolId,
        branchId: mockState.activeBranchId,
        restrictedResourceIds: [],
      })),
    ],
    scopedGrants: mockState.scopedPermissions.map((sp) => ({
      permissionKey: sp.permissionKey,
      scopes: sp.scopes,
      schoolId: mockState.schoolId,
      branchId: null,
      restrictedResourceIds: [],
    })),
    denies: [],
    enabledFeatures: ["fees", "payroll"],
  };
}

export async function getVerifiedSchoolActor() {
  return {
    userId: mockState.userId,
    schoolId: mockState.schoolId,
    membershipId: mockState.membershipId,
    branchMembershipId: null,
    twoFactorVerifiedAt: new Date(),
  };
}

export async function resolveSchoolWorkspaceContext() {
  return {
    status: "READY",
    context: {
      schoolId: mockState.schoolId,
      membershipId: mockState.membershipId,
      userId: mockState.userId,
      branchId: mockState.activeBranchId,
      branchScopeMode: "ALL_AUTHORIZED",
      academicSessionId: mockState.schoolId === SCHOOL_B ? SESSION_B : SESSION_A,
      schoolStatus: mockState.schoolStatus,
      timezone: "Asia/Kolkata",
      permissions: [...mockState.schoolPermissions, ...mockState.branchPermissions],
    },
    authorizedBranches: [
      mockState.schoolId === SCHOOL_B
        ? { id: BRANCH_B, name: "East Campus" }
        : { id: BRANCH_A, name: "Main Branch" },
    ],
  };
}
