import { randomUUID } from "node:crypto";

export const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
export const SCHOOL_B = "22222222-2222-4222-8222-222222222222";
export const SCHOOL_C = "33333333-3333-4333-8333-333333333333";
export const BRANCH_A = "aaaa1111-1111-4111-8111-111111111111";
export const BRANCH_B = "aaaa2222-2222-4222-8222-222222222222";
export const SESSION_A = "bbbb1111-1111-4111-8111-111111111111";
export const SESSION_B = "bbbb2222-2222-4222-8222-222222222222";

export const ALL_AUTO_OWNER_PERMISSIONS = [
  "school.view",
  "school.automation.view",
  "school.automation.create",
  "school.automation.edit",
  "school.automation.publish",
  "school.automation.activate",
  "school.automation.pause",
  "school.automation.execute",
  "school.automation.approve",
  "school.automation.executions.view",
  "school.automation.view_execution_payloads",
  "school.automation.cancel_execution",
  "school.automation.retry_execution",
  "school.automation.templates.use",
  "school.automation.manage_variables",
  "school.automation.manage_schedules",
  "school.automation.manage_limits",
  "school.automation.reports.view",
  "school.automation.reports.export",
  "school.communication.view",
  "school.communication.send",
  "school.communication.send_bulk",
  "school.announcements.publish",
  "notifications.send",
  "school.fees.view",
  "school.fees.assign",
  "school.admission_applications.review",
  "attendance.view",
  "employees.view",
  "leave.view",
  "timetable.manage_substitutions",
  "examinations.view",
  "results.view",
  "school.lms.view",
  "transport.view",
  "library.view",
  "hostel.view",
  "inventory.view",
  "procurement.view",
  "procurement.create",
  "assets.view",
  "assets.manage_work_orders",
];

export const mockState = {
  userId: "00000000-0000-4000-8000-000000000101",
  schoolId: SCHOOL_A,
  membershipId: "00000000-0000-4000-8000-000000000201",
  platformMembershipId: "00000000-0000-4000-8000-000000000901",
  roleKeys: ["SCHOOL_OWNER"] as string[],
  schoolPermissions: [...ALL_AUTO_OWNER_PERMISSIONS],
  branchPermissions: [] as string[],
  activeBranchId: BRANCH_A as string | null,
  schoolStatus: "ACTIVE" as "ACTIVE" | "TRIAL" | "SUSPENDED",
  auditEvents: [] as Array<{ schoolId: string; action: string; entityType: string; entityId?: string; metadata: Record<string, unknown> }>,
  platformAuditEvents: [] as Array<{ action: string; entityType: string; metadata: Record<string, unknown> }>,
};

const TABLES = [
  "automationWorkflows",
  "automationWorkflowVersions",
  "automationNodes",
  "automationEdges",
  "automationTriggers",
  "automationSchedules",
  "automationServiceIdentities",
  "automationExecutions",
  "automationNodeExecutions",
  "automationExecutionCheckpoints",
  "automationExecutionEvents",
  "automationWaitStates",
  "automationApprovalRequests",
  "automationApprovalDecisions",
  "automationExecutionAttempts",
  "automationTemplates",
  "automationTemplateVersions",
  "automationVariables",
  "automationExecutionLimits",
  "automationUsageRecords",
  "automationFailureRecords",
  "automationDeadLetters",
  "automationTasks",
  "automationAuditEvents",
  "outboundMessages",
  "communicationOutboxEvents",
  "communicationSuppressions",
  "communicationChannelConfigs",
  "communicationBudgets",
  "communicationUsages",
  "communicationProviderAccounts",
  "communicationCredentials",
  "messageDeliveryAttempts",
  "messageStatusEvents",
  "communicationCostRecords",
  "schoolNotifications",
  "studentFeeInvoices",
  "schoolProfiles",
  "platformMemberships",
  "schools",
] as const;

type TableName = (typeof TABLES)[number];
export const dbStore: Record<TableName, Array<Record<string, unknown>>> = Object.fromEntries(
  TABLES.map((t) => [t, []]),
) as Record<TableName, Array<Record<string, unknown>>>;

export function resetMockAutoDb() {
  for (const t of TABLES) dbStore[t] = [];
  mockState.userId = "00000000-0000-4000-8000-000000000101";
  mockState.schoolId = SCHOOL_A;
  mockState.membershipId = "00000000-0000-4000-8000-000000000201";
  mockState.roleKeys = ["SCHOOL_OWNER"];
  mockState.schoolPermissions = [...ALL_AUTO_OWNER_PERMISSIONS];
  mockState.branchPermissions = [];
  mockState.activeBranchId = BRANCH_A;
  mockState.schoolStatus = "ACTIVE";
  mockState.auditEvents = [];
  mockState.platformAuditEvents = [];
  dbStore.platformMemberships.push({
    id: mockState.platformMembershipId,
    userId: mockState.userId,
    status: "ACTIVE",
  });
  dbStore.schools.push({ id: SCHOOL_A }, { id: SCHOOL_B }, { id: SCHOOL_C });
}

function matchesWhere(row: Record<string, unknown>, where?: Record<string, unknown>): boolean {
  if (!where) return true;
  for (const [k, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (k === "OR" && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesWhere(row, sub as Record<string, unknown>))) return false;
      continue;
    }
    if (k === "workflow" && typeof cond === "object" && cond) {
      const wf = dbStore.automationWorkflows.find((w) => w.id === row.workflowId);
      if (!wf || !matchesWhere(wf, cond as Record<string, unknown>)) return false;
      continue;
    }
    const actual = row[k];
    if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date)) {
      const c = cond as Record<string, unknown>;
      for (const [ck, cv] of Object.entries(c)) {
        if (ck === "in" && Array.isArray(cv) && !cv.includes(actual)) return false;
        if (ck === "not" && actual === cv) return false;
        if (ck === "lte" && cv instanceof Date) {
          const d = actual instanceof Date ? actual : new Date(String(actual ?? ""));
          if (Number.isNaN(d.getTime()) || d.getTime() > cv.getTime()) return false;
        }
      }
      if ("schoolId_code" in c) {
        const sub = c.schoolId_code as Record<string, unknown>;
        if (!matchesWhere(row, sub)) return false;
      }
      if ("schoolId_variableKey" in c) {
        const sub = c.schoolId_variableKey as Record<string, unknown>;
        if (!matchesWhere(row, sub)) return false;
      }
      if ("schoolId_billingPeriod" in c) {
        const sub = c.schoolId_billingPeriod as Record<string, unknown>;
        if (!matchesWhere(row, sub)) return false;
      }
      if ("schoolId_idempotencyKey" in c) {
        const sub = c.schoolId_idempotencyKey as Record<string, unknown>;
        if (!matchesWhere(row, sub)) return false;
      }
      if ("schoolId_businessKey" in c) {
        const sub = c.schoolId_businessKey as Record<string, unknown>;
        if (!matchesWhere(row, sub)) return false;
      }
      if ("schoolId_executionId_nodeKey_iterationKey" in c) {
        const sub = c.schoolId_executionId_nodeKey_iterationKey as Record<string, unknown>;
        if (!matchesWhere(row, sub)) return false;
      }
      if ("schoolId_executionId_checkpointSeq" in c) {
        const sub = c.schoolId_executionId_checkpointSeq as Record<string, unknown>;
        if (!matchesWhere(row, sub)) return false;
      }
      continue;
    }
    if ((actual === undefined ? null : actual) !== cond) return false;
  }
  return true;
}

function resolveWhere(where?: Record<string, unknown>): Record<string, unknown> {
  if (!where) return {};
  const flat: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(where)) {
    if (
      k.includes("_") &&
      v &&
      typeof v === "object" &&
      !(v instanceof Date) &&
      !Array.isArray(v)
    ) {
      Object.assign(flat, v);
    } else {
      flat[k] = v;
    }
  }
  return flat;
}

function hydrateRelations(table: TableName, row: Record<string, unknown>): Record<string, unknown> {
  const clone = { ...row };
  if (table === "automationWorkflows") {
    const versions = dbStore.automationWorkflowVersions
      .filter((v) => v.workflowId === row.id)
      .sort((a, b) => Number(b.versionNumber) - Number(a.versionNumber));
    clone.versions = versions.map((v) => ({
      ...v,
      nodes: dbStore.automationNodes.filter((n) => n.workflowVersionId === v.id),
      edges: dbStore.automationEdges.filter((e) => e.workflowVersionId === v.id),
    }));
    clone.triggers = dbStore.automationTriggers.filter((t) => t.workflowId === row.id);
    clone.schedules = dbStore.automationSchedules.filter((s) => s.workflowId === row.id);
    clone._count = {
      executions: dbStore.automationExecutions.filter((e) => e.workflowId === row.id).length,
    };
  } else if (table === "automationTemplates") {
    clone.versions = dbStore.automationTemplateVersions
      .filter((v) => v.templateId === row.id)
      .sort((a, b) => Number(b.versionNumber) - Number(a.versionNumber));
  } else if (table === "automationExecutions") {
    clone.workflow = dbStore.automationWorkflows.find((w) => w.id === row.workflowId) ?? null;
    clone.workflowVersion =
      dbStore.automationWorkflowVersions.find((v) => v.id === row.workflowVersionId) ?? null;
    clone.nodeExecutions = dbStore.automationNodeExecutions.filter((n) => n.executionId === row.id);
    clone.checkpoints = dbStore.automationExecutionCheckpoints
      .filter((c) => c.executionId === row.id)
      .sort((a, b) => Number(b.checkpointSeq) - Number(a.checkpointSeq));
    clone.events = dbStore.automationExecutionEvents.filter((e) => e.executionId === row.id);
    clone.waitStates = dbStore.automationWaitStates.filter((w) => w.executionId === row.id);
    clone.approvalRequests = dbStore.automationApprovalRequests
      .filter((a) => a.executionId === row.id)
      .map((a) => ({
        ...a,
        decisions: dbStore.automationApprovalDecisions.filter((d) => d.approvalRequestId === a.id),
      }));
    clone.deadLetters = dbStore.automationDeadLetters.filter((d) => d.executionId === row.id);
    clone._count = {
      nodeExecutions: (clone.nodeExecutions as unknown[]).length,
      deadLetters: (clone.deadLetters as unknown[]).length,
    };
  } else if (table === "automationApprovalRequests") {
    const exec = dbStore.automationExecutions.find((e) => e.id === row.executionId);
    clone.execution = exec
      ? {
          ...exec,
          workflow: dbStore.automationWorkflows.find((w) => w.id === exec.workflowId),
          workflowVersion: dbStore.automationWorkflowVersions.find((v) => v.id === exec.workflowVersionId),
          checkpoints: dbStore.automationExecutionCheckpoints
            .filter((c) => c.executionId === exec.id)
            .sort((a, b) => Number(b.checkpointSeq) - Number(a.checkpointSeq)),
        }
      : null;
    clone.decisions = dbStore.automationApprovalDecisions.filter((d) => d.approvalRequestId === row.id);
  } else if (table === "automationDeadLetters") {
    clone.failureRecord =
      dbStore.automationFailureRecords.find((f) => f.id === row.failureRecordId) ?? null;
    clone.execution = dbStore.automationExecutions.find((e) => e.id === row.executionId) ?? null;
  } else if (table === "automationSchedules") {
    clone.workflow = dbStore.automationWorkflows.find((w) => w.id === row.workflowId) ?? null;
  }
  return clone;
}

function makeModelDelegate(table: TableName) {
  return {
    async findMany(args?: { where?: Record<string, unknown>; take?: number }) {
      const flat = resolveWhere(args?.where);
      const list = dbStore[table]
        .filter((r) => matchesWhere(r, flat))
        .map((r) => hydrateRelations(table, r));
      return args?.take ? list.slice(0, args.take) : list;
    },
    async findFirst(args?: { where?: Record<string, unknown> }) {
      const flat = resolveWhere(args?.where);
      const hit = dbStore[table].find((r) => matchesWhere(r, flat));
      return hit ? hydrateRelations(table, hit) : null;
    },
    async findUnique(args: { where: Record<string, unknown> }) {
      const flat = resolveWhere(args.where);
      const hit = dbStore[table].find((r) => matchesWhere(r, flat));
      return hit ? hydrateRelations(table, hit) : null;
    },
    async count(args?: { where?: Record<string, unknown> }) {
      const flat = resolveWhere(args?.where);
      return dbStore[table].filter((r) => matchesWhere(r, flat)).length;
    },
    async create(args: { data: Record<string, unknown> }) {
      const defaults: Record<string, unknown> =
        table === "automationWorkflows"
          ? { archivedAt: null, isPaused: false, activeVersionId: null, latestVersionNumber: 1 }
          : table === "automationServiceIdentities"
            ? { isRevoked: false, revokedAt: null }
            : table === "automationApprovalRequests"
              ? { currentApprovals: 0, requiredApprovals: 1, status: "PENDING" }
              : {};
      const row: Record<string, unknown> = {
        id: args.data.id ?? randomUUID(),
        createdAt: args.data.createdAt ?? new Date(),
        updatedAt: new Date(),
        ...defaults,
        ...args.data,
      };
      dbStore[table].push(row);
      return hydrateRelations(table, row);
    },
    async createMany(args: { data: Array<Record<string, unknown>> }) {
      for (const item of args.data) {
        dbStore[table].push({
          id: item.id ?? randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...item,
        });
      }
      return { count: args.data.length };
    },
    async update(args: { where: Record<string, unknown>; data: Record<string, unknown> }) {
      const flat = resolveWhere(args.where);
      const hit = dbStore[table].find((r) => matchesWhere(r, flat));
      if (!hit) throw new Error(`Record not found in ${table}`);
      for (const [k, v] of Object.entries(args.data)) {
        if (v && typeof v === "object" && "increment" in v) {
          hit[k] = Number(hit[k] ?? 0) + Number((v as { increment: number }).increment);
        } else {
          hit[k] = v;
        }
      }
      hit.updatedAt = new Date();
      return hydrateRelations(table, hit);
    },
    async updateMany(args: { where?: Record<string, unknown>; data: Record<string, unknown> }) {
      const flat = resolveWhere(args?.where);
      let count = 0;
      for (const r of dbStore[table]) {
        if (matchesWhere(r, flat)) {
          for (const [k, v] of Object.entries(args.data)) {
            if (v && typeof v === "object" && "increment" in v) {
              r[k] = Number(r[k] ?? 0) + Number((v as { increment: number }).increment);
            } else {
              r[k] = v;
            }
          }
          count += 1;
        }
      }
      return { count };
    },
    async upsert(args: {
      where: Record<string, unknown>;
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    }) {
      const flat = resolveWhere(args.where);
      const hit = dbStore[table].find((r) => matchesWhere(r, flat));
      if (hit) {
        for (const [k, v] of Object.entries(args.update)) {
          if (v && typeof v === "object" && "increment" in v) {
            hit[k] = Number(hit[k] ?? 0) + Number((v as { increment: number }).increment);
          } else {
            hit[k] = v;
          }
        }
        return hydrateRelations(table, hit);
      }
      const created = {
        id: args.create.id ?? randomUUID(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...args.create,
      };
      dbStore[table].push(created);
      return hydrateRelations(table, created);
    },
    async deleteMany(args?: { where?: Record<string, unknown> }) {
      const flat = resolveWhere(args?.where);
      const before = dbStore[table].length;
      dbStore[table] = dbStore[table].filter((r) => !matchesWhere(r, flat));
      return { count: before - dbStore[table].length };
    },
    async groupBy() {
      return [];
    },
  };
}

const delegateMap: Record<string, TableName> = {
  automationWorkflow: "automationWorkflows",
  automationWorkflowVersion: "automationWorkflowVersions",
  automationNode: "automationNodes",
  automationEdge: "automationEdges",
  automationTrigger: "automationTriggers",
  automationSchedule: "automationSchedules",
  automationServiceIdentity: "automationServiceIdentities",
  automationExecution: "automationExecutions",
  automationNodeExecution: "automationNodeExecutions",
  automationExecutionCheckpoint: "automationExecutionCheckpoints",
  automationExecutionEvent: "automationExecutionEvents",
  automationWaitState: "automationWaitStates",
  automationApprovalRequest: "automationApprovalRequests",
  automationApprovalDecision: "automationApprovalDecisions",
  automationExecutionAttempt: "automationExecutionAttempts",
  automationTemplate: "automationTemplates",
  automationTemplateVersion: "automationTemplateVersions",
  automationVariable: "automationVariables",
  automationExecutionLimit: "automationExecutionLimits",
  automationUsageRecord: "automationUsageRecords",
  automationFailureRecord: "automationFailureRecords",
  automationDeadLetter: "automationDeadLetters",
  automationTask: "automationTasks",
  automationAuditEvent: "automationAuditEvents",
  outboundMessage: "outboundMessages",
  communicationOutboxEvent: "communicationOutboxEvents",
  communicationSuppression: "communicationSuppressions",
  communicationChannelConfig: "communicationChannelConfigs",
  communicationBudget: "communicationBudgets",
  communicationUsage: "communicationUsages",
  communicationProviderAccount: "communicationProviderAccounts",
  communicationCredential: "communicationCredentials",
  messageDeliveryAttempt: "messageDeliveryAttempts",
  messageStatusEvent: "messageStatusEvents",
  communicationCostRecord: "communicationCostRecords",
  schoolNotification: "schoolNotifications",
  studentFeeInvoice: "studentFeeInvoices",
  schoolProfile: "schoolProfiles",
  platformMembership: "platformMemberships",
  school: "schools",
};

export function getPrismaClient() {
  const tx: Record<string, unknown> = {
    $queryRaw: async () => [],
    $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
  };
  for (const [prop, tbl] of Object.entries(delegateMap)) {
    tx[prop] = makeModelDelegate(tbl);
  }
  return tx;
}

export async function withTenantTransaction<T>(
  prisma: ReturnType<typeof getPrismaClient>,
  _ctx: unknown,
  fn: (tx: ReturnType<typeof getPrismaClient>) => Promise<T>,
): Promise<T> {
  return fn(prisma);
}

export async function writeAuditEvent(
  _tx: unknown,
  ctx: { schoolId: string },
  payload: { action: string; entityType: string; entityId?: string; metadata: Record<string, unknown> },
) {
  mockState.auditEvents.push({ schoolId: ctx.schoolId, ...payload });
}

export async function writePlatformAuditEvent(
  _tx: unknown,
  _ctx: unknown,
  payload: { action: string; entityType: string; metadata: Record<string, unknown> },
) {
  mockState.platformAuditEvents.push(payload);
}

export async function getSchoolFeatureEntitlements() {
  return [
    { key: "automation", name: "Automation", enabled: true, source: "MOCK" },
    { key: "communication", name: "Communication", enabled: true, source: "MOCK" },
    { key: "notifications", name: "Notifications", enabled: true, source: "MOCK" },
    { key: "finance", name: "Finance", enabled: true, source: "MOCK" },
    { key: "attendance", name: "Attendance", enabled: true, source: "MOCK" },
    { key: "inventory", name: "Inventory", enabled: true, source: "MOCK" },
    { key: "academics", name: "Academics", enabled: true, source: "MOCK" },
    { key: "admissions", name: "Admissions", enabled: true, source: "MOCK" },
    { key: "assets", name: "Assets", enabled: true, source: "MOCK" },
  ];
}

export async function authorizeSchoolPermissionInTransaction(
  _tx: unknown,
  input: { permission: string },
) {
  const allowed =
    mockState.schoolPermissions.includes(input.permission) ||
    mockState.branchPermissions.includes(input.permission);
  return { allowed, reason: allowed ? "allowed" : "forbidden" };
}

export async function authorizePlatformPermissionInTransaction() {
  return { allowed: true, scope: "PLATFORM" };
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
    ],
    scopedGrants: [],
    denies: [],
    enabledFeatures: ["automation", "communication", "finance", "attendance", "inventory"],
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
  };
}

export const $Enums = {
  AutomationWorkflowStatus: {
    DRAFT: "DRAFT",
    VALIDATION_FAILED: "VALIDATION_FAILED",
    PENDING_APPROVAL: "PENDING_APPROVAL",
    APPROVED: "APPROVED",
    PUBLISHED: "PUBLISHED",
    ACTIVE: "ACTIVE",
    PAUSED: "PAUSED",
    ARCHIVED: "ARCHIVED",
  },
  AutomationNodeCategory: {
    TRIGGER: "TRIGGER",
    CONDITION: "CONDITION",
    ACTION: "ACTION",
    APPROVAL: "APPROVAL",
    DELAY: "DELAY",
    WAIT_EVENT: "WAIT_EVENT",
    LOOP: "LOOP",
    TRANSFORM: "TRANSFORM",
    DATA_LOOKUP: "DATA_LOOKUP",
  },
  AutomationTriggerKind: {
    MANUAL: "MANUAL",
    SCHEDULED: "SCHEDULED",
    ERP_EVENT: "ERP_EVENT",
    THRESHOLD: "THRESHOLD",
    APPROVAL_COMPLETED: "APPROVAL_COMPLETED",
    RECORD_CREATED: "RECORD_CREATED",
    RECORD_UPDATED: "RECORD_UPDATED",
  },
  AutomationScheduleMissedPolicy: {
    SKIP_MISSED: "SKIP_MISSED",
    RUN_ONCE_AFTER_RECOVERY: "RUN_ONCE_AFTER_RECOVERY",
    CATCH_UP_BOUNDED: "CATCH_UP_BOUNDED",
    MANUAL_REVIEW: "MANUAL_REVIEW",
  },
  AutomationExecutionStatus: {
    QUEUED: "QUEUED",
    RUNNING: "RUNNING",
    WAITING: "WAITING",
    WAITING_FOR_APPROVAL: "WAITING_FOR_APPROVAL",
    RETRY_SCHEDULED: "RETRY_SCHEDULED",
    COMPLETED: "COMPLETED",
    PARTIALLY_COMPLETED: "PARTIALLY_COMPLETED",
    FAILED: "FAILED",
    CANCELLED: "CANCELLED",
    TIMED_OUT: "TIMED_OUT",
  },
  AutomationFailureClass: {
    TRANSIENT_INFRASTRUCTURE: "TRANSIENT_INFRASTRUCTURE",
    RATE_LIMIT: "RATE_LIMIT",
    INVALID_CONFIG: "INVALID_CONFIG",
    UNAUTHORIZED: "UNAUTHORIZED",
    RESOURCE_UNAVAILABLE: "RESOURCE_UNAVAILABLE",
    VALIDATION_ERROR: "VALIDATION_ERROR",
    PERMANENT_PROVIDER: "PERMANENT_PROVIDER",
    UNKNOWN_OUTCOME: "UNKNOWN_OUTCOME",
  },
  AutomationApprovalStatus: {
    PENDING: "PENDING",
    APPROVED: "APPROVED",
    REJECTED: "REJECTED",
    CHANGES_REQUESTED: "CHANGES_REQUESTED",
    ESCALATED: "ESCALATED",
    EXPIRED: "EXPIRED",
    CANCELLED: "CANCELLED",
  },
  CommChannelType: {
    WHATSAPP: "WHATSAPP",
    EMAIL: "EMAIL",
    SMS: "SMS",
    WEB_PUSH: "WEB_PUSH",
    MOBILE_PUSH: "MOBILE_PUSH",
    IN_APP: "IN_APP",
  },
  CommPurpose: {
    GENERAL_SUPPORT: "GENERAL_SUPPORT",
    ATTENDANCE: "ATTENDANCE",
    FEE_REMINDER: "FEE_REMINDER",
    FEE_FINANCE: "FEE_FINANCE",
    EXAMINATIONS: "EXAMINATIONS",
    OPERATIONS_TRANSPORT: "OPERATIONS_TRANSPORT",
    ANNOUNCEMENT: "ANNOUNCEMENT",
    EMERGENCY: "EMERGENCY",
  },
  CommDeliveryStatus: {
    QUEUED: "QUEUED",
    SIMULATED_ONLY: "SIMULATED_ONLY",
    SENT: "SENT",
    DELIVERED: "DELIVERED",
    READ: "READ",
    FAILED: "FAILED",
    SUPPRESSED: "SUPPRESSED",
  },
  CommProviderType: {
    IN_APP_ENGINE: "IN_APP_ENGINE",
    SMTP_CUSTOM: "SMTP_CUSTOM",
    META_WHATSAPP: "META_WHATSAPP",
    INDIA_DLT_SMS: "INDIA_DLT_SMS",
    WEB_PUSH_VAPID: "WEB_PUSH_VAPID",
    MOBILE_PUSH_FCM: "MOBILE_PUSH_FCM",
  },
  CommFailureClass: {
    NONE: "NONE",
    TRANSIENT: "TRANSIENT",
    PERMANENT: "PERMANENT",
    RATE_LIMITED: "RATE_LIMITED",
    AUTH_FAILED: "AUTH_FAILED",
    TEMPLATE_INVALID: "TEMPLATE_INVALID",
    WINDOW_EXPIRED: "WINDOW_EXPIRED",
    BUDGET_EXHAUSTED: "BUDGET_EXHAUSTED",
    SUPPRESSED: "SUPPRESSED",
    VALIDATION: "VALIDATION",
    QUIET_HOURS_DEFERRED: "QUIET_HOURS_DEFERRED",
    NOT_CONFIGURED: "NOT_CONFIGURED",
  },
};
export const PrismaClient = class {};
