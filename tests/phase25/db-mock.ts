import { randomUUID } from "node:crypto";

export const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
export const SCHOOL_B = "22222222-2222-4222-8222-222222222222";
export const BRANCH_A = "aaaa1111-1111-4111-8111-111111111111";
export const BRANCH_B = "aaaa2222-2222-4222-8222-222222222222";
export const SESSION_A = "bbbb1111-1111-4111-8111-111111111111";
export const SESSION_B = "bbbb2222-2222-4222-8222-222222222222";

export const ALL_COMM_OWNER_PERMISSIONS = [
  "school.view",
  "communication.view",
  "communication.send",
  "communication.manage",
  "notifications.view",
  "notifications.send",
  "notifications.manage",
  "school.communication.view",
  "school.communication.send",
  "school.communication.send_bulk",
  "school.communication.send_school_wide",
  "school.communication.approve",
  "school.communication.schedule",
  "school.communication.cancel",
  "school.communication.send_emergency",
  "school.communication.templates.manage",
  "school.communication.templates.approve",
  "school.communication.inbox.view",
  "school.communication.inbox.reply",
  "school.communication.inbox.assign",
  "school.communication.inbox.manage",
  "school.communication.providers.manage",
  "school.communication.providers.test",
  "school.communication.consent.manage",
  "school.communication.preferences.manage",
  "school.communication.budgets.manage",
  "school.communication.reports.view",
  "school.communication.reports.export",
  "school.announcements.create",
  "school.announcements.publish",
];

export const mockState = {
  userId: "00000000-0000-4000-8000-000000000101",
  schoolId: SCHOOL_A,
  membershipId: "00000000-0000-4000-8000-000000000201",
  platformMembershipId: "00000000-0000-4000-8000-000000000901",
  roleKeys: ["SCHOOL_OWNER"] as string[],
  schoolPermissions: [...ALL_COMM_OWNER_PERMISSIONS],
  branchPermissions: [] as string[],
  scopedPermissions: [] as Array<{ permissionKey: string; scopes: string[] }>,
  authorizedBranchIds: [BRANCH_A],
  activeBranchId: BRANCH_A as string | null,
  schoolStatus: "ACTIVE" as "ACTIVE" | "TRIAL" | "SUSPENDED",
  linkedEmployeeId: null as string | null,
  selfStudentId: null as string | null,
  linkedGuardianStudentIds: [] as string[],
  auditEvents: [] as Array<{ schoolId: string; action: string; entityType: string; entityId?: string; metadata: Record<string, unknown> }>,
  platformAuditEvents: [] as Array<{ action: string; entityType: string; metadata: Record<string, unknown> }>,
};

const TABLES = [
  "communicationChannelConfigs",
  "communicationProviderAccounts",
  "communicationCredentials",
  "communicationSenders",
  "communicationPreferences",
  "communicationConsents",
  "consentHistories",
  "contactEndpoints",
  "recipientGroups",
  "recipientGroupMembers",
  "messageTemplates",
  "messageTemplateVersions",
  "providerTemplateMappings",
  "communicationCampaigns",
  "campaignAudiences",
  "campaignRecipients",
  "campaignApprovals",
  "scheduledCommunications",
  "outboundMessages",
  "inboundMessages",
  "messageDeliveryAttempts",
  "messageStatusEvents",
  "providerWebhookEvents",
  "communicationConversations",
  "conversationParticipants",
  "conversationAssignments",
  "conversationNotes",
  "messageAttachments",
  "schoolAnnouncements",
  "announcementAudiences",
  "announcementAcknowledgements",
  "pushSubscriptions",
  "mobileDeviceRegistrations",
  "communicationBudgets",
  "communicationUsages",
  "communicationCostRecords",
  "communicationSuppressions",
  "communicationOutboxEvents",
  "schoolNotifications",
  "students",
  "studentEnrollments",
  "studentGuardians",
  "studentGuardianRelationships",
  "guardianAccountLinks",
  "studentAccountLinks",
  "employeeAccountLinks",
  "branchMemberships",
  "fileAssets",
  "platformMemberships",
] as const;

type StoreKey = (typeof TABLES)[number] | "schools";

export const dbStore: Record<StoreKey, Map<string, Record<string, unknown>>> = {
  schools: new Map([
    [SCHOOL_A, { id: SCHOOL_A, name: "Sunrise International School", code: "SIS" }],
    [SCHOOL_B, { id: SCHOOL_B, name: "Oakridge Academy", code: "OAK" }],
  ]),
  ...(Object.fromEntries(TABLES.map((t) => [t, new Map<string, Record<string, unknown>>()])) as Record<
    (typeof TABLES)[number],
    Map<string, Record<string, unknown>>
  >),
};

export function resetMockCommDb() {
  for (const t of TABLES) dbStore[t].clear();
  mockState.userId = "00000000-0000-4000-8000-000000000101";
  mockState.schoolId = SCHOOL_A;
  mockState.membershipId = "00000000-0000-4000-8000-000000000201";
  mockState.roleKeys = ["SCHOOL_OWNER"];
  mockState.schoolPermissions = [...ALL_COMM_OWNER_PERMISSIONS];
  mockState.branchPermissions = [];
  mockState.scopedPermissions = [];
  mockState.authorizedBranchIds = [BRANCH_A];
  mockState.activeBranchId = BRANCH_A;
  mockState.schoolStatus = "ACTIVE";
  mockState.linkedEmployeeId = null;
  mockState.selfStudentId = null;
  mockState.linkedGuardianStudentIds = [];
  mockState.auditEvents = [];
  mockState.platformAuditEvents = [];
  dbStore.platformMemberships.set(mockState.platformMembershipId, {
    id: mockState.platformMembershipId,
    userId: mockState.userId,
    status: "ACTIVE",
  });
}

function matchesWhere(row: Record<string, unknown>, where?: Record<string, unknown>): boolean {
  if (!where) return true;
  for (const [k, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (k === "NOT" && cond && typeof cond === "object") {
      if (matchesWhere(row, cond as Record<string, unknown>)) return false;
      continue;
    }
    if (k === "schoolId_channel_endpoint" && cond && typeof cond === "object") {
      const c = cond as Record<string, unknown>;
      if (row.schoolId !== c.schoolId || row.channel !== c.channel || row.endpoint !== c.endpoint) return false;
      continue;
    }
    if (k === "schoolId_idempotencyKey" && cond && typeof cond === "object") {
      const c = cond as Record<string, unknown>;
      if (row.schoolId !== c.schoolId || row.idempotencyKey !== c.idempotencyKey) return false;
      continue;
    }
    if (k === "schoolId_resultVersionId" && cond && typeof cond === "object") {
      const c = cond as Record<string, unknown>;
      if (row.schoolId !== c.schoolId || row.resultVersionId !== c.resultVersionId) return false;
      continue;
    }
    if (k === "schoolId_providerAccountId_providerEventId" && cond && typeof cond === "object") {
      const c = cond as Record<string, unknown>;
      if (
        row.schoolId !== c.schoolId ||
        row.providerAccountId !== c.providerAccountId ||
        row.providerEventId !== c.providerEventId
      )
        return false;
      continue;
    }
    if (k === "schoolId_announcementId_userId" && cond && typeof cond === "object") {
      const c = cond as Record<string, unknown>;
      if (
        row.schoolId !== c.schoolId ||
        row.announcementId !== c.announcementId ||
        row.userId !== c.userId
      )
        return false;
      continue;
    }
    if (k === "campaign" && cond && typeof cond === "object") {
      const c = cond as Record<string, unknown>;
      const camp = dbStore.communicationCampaigns.get(String(row.campaignId));
      if (!camp || !matchesWhere(camp, c)) return false;
      continue;
    }
    const val = row[k];
    if (cond && typeof cond === "object" && !(cond instanceof Date)) {
      const op = cond as Record<string, unknown>;
      if ("in" in op && Array.isArray(op.in) && !op.in.includes(val)) return false;
      if ("lte" in op && op.lte instanceof Date && val instanceof Date && val.getTime() > op.lte.getTime())
        return false;
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function hydrateRow(table: StoreKey, raw: Record<string, unknown>): Record<string, unknown> {
  const row = { ...raw };
  if (table === "communicationProviderAccounts") {
    row.credentials = [...dbStore.communicationCredentials.values()].filter(
      (c) => c.providerAccountId === row.id && !c.revokedAt,
    );
  } else if (table === "messageTemplates") {
    row.versions = [...dbStore.messageTemplateVersions.values()].filter(
      (v) => v.templateId === row.id,
    );
  } else if (table === "communicationCampaigns") {
    const recs = [...dbStore.campaignRecipients.values()].filter((r) => r.campaignId === row.id);
    row.recipients = recs;
    row.approvals = [...dbStore.campaignApprovals.values()].filter((a) => a.campaignId === row.id);
    row._count = { recipients: recs.length };
  } else if (table === "outboundMessages") {
    row.attempts = [...dbStore.messageDeliveryAttempts.values()].filter(
      (a) => a.outboundMessageId === row.id,
    );
    row.costRecords = [...dbStore.communicationCostRecords.values()].filter(
      (c) => c.outboundMessageId === row.id,
    );
  } else if (table === "communicationConversations") {
    row.participants = [...dbStore.conversationParticipants.values()].filter(
      (p) => p.conversationId === row.id,
    );
    row.assignments = [...dbStore.conversationAssignments.values()].filter(
      (a) => a.conversationId === row.id,
    );
    const inMsgs = [...dbStore.inboundMessages.values()].filter((m) => m.conversationId === row.id);
    const outMsgs = [...dbStore.outboundMessages.values()].filter((m) => m.conversationId === row.id);
    const notes = [...dbStore.conversationNotes.values()].filter((n) => n.conversationId === row.id);
    row.inboundMessages = inMsgs;
    row.outboundMessages = outMsgs;
    row.notes = notes;
    row._count = {
      inboundMessages: inMsgs.length,
      outboundMessages: outMsgs.length,
      notes: notes.length,
    };
  } else if (table === "schoolAnnouncements") {
    row.audiences = [...dbStore.announcementAudiences.values()].filter(
      (a) => a.announcementId === row.id,
    );
    const acks = [...dbStore.announcementAcknowledgements.values()].filter(
      (a) => a.announcementId === row.id,
    );
    row._count = { acknowledgements: acks.length };
  } else if (table === "studentEnrollments") {
    const student = dbStore.students.get(String(row.studentId));
    if (student) {
      const rels = [...dbStore.studentGuardianRelationships.values()]
        .filter((r) => r.studentId === student.id)
        .map((rel) => {
          const g = dbStore.studentGuardians.get(String(rel.guardianId));
          const links = [...dbStore.guardianAccountLinks.values()].filter(
            (l) => l.guardianId === rel.guardianId,
          );
          return { ...rel, guardian: g ? { ...g, accountLinks: links } : null };
        });
      row.student = { ...student, guardians: rels };
    }
  }
  return row;
}

function makeModel(table: StoreKey, activeSchoolId: string | null) {
  const enforceTenant = (where?: Record<string, unknown>) => {
    if (!activeSchoolId || table === "schools" || table === "platformMemberships") return where;
    return { ...(where ?? {}), schoolId: activeSchoolId };
  };

  return {
    findMany: async (args?: { where?: Record<string, unknown>; take?: number }) => {
      const scopedWhere = enforceTenant(args?.where);
      const list = [...dbStore[table].values()]
        .filter((r) => matchesWhere(r, scopedWhere))
        .map((r) => hydrateRow(table, r));
      return args?.take ? list.slice(0, args.take) : list;
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const scopedWhere = enforceTenant(args?.where);
      const found = [...dbStore[table].values()].find((r) => matchesWhere(r, scopedWhere));
      return found ? hydrateRow(table, found) : null;
    },
    findUnique: async (args?: { where?: Record<string, unknown> }) => {
      const scopedWhere = enforceTenant(args?.where);
      const found = [...dbStore[table].values()].find((r) => matchesWhere(r, scopedWhere));
      return found ? hydrateRow(table, found) : null;
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      const scopedWhere = enforceTenant(args?.where);
      return [...dbStore[table].values()].filter((r) => matchesWhere(r, scopedWhere)).length;
    },
    aggregate: async (args?: { where?: Record<string, unknown> }) => {
      const scopedWhere = enforceTenant(args?.where);
      const rows = [...dbStore[table].values()].filter((r) => matchesWhere(r, scopedWhere));
      const sumUnread = rows.reduce((s, r) => s + Number(r.unreadCount ?? 0), 0);
      return { _count: { _all: rows.length }, _sum: { unreadCount: sumUnread, sizeBytes: 0n } };
    },
    groupBy: async (args: { by: string[]; where?: Record<string, unknown> }) => {
      const scopedWhere = enforceTenant(args?.where);
      const rows = [...dbStore[table].values()].filter((r) => matchesWhere(r, scopedWhere));
      const groups = new Map<string, Record<string, unknown>>();
      for (const r of rows) {
        const key = args.by.map((b) => String(r[b])).join("|");
        if (!groups.has(key)) {
          const obj: Record<string, unknown> = { _count: { _all: 0 } };
          for (const b of args.by) obj[b] = r[b];
          groups.set(key, obj);
        }
        const entry = groups.get(key)!;
        (entry._count as { _all: number })._all += 1;
      }
      return [...groups.values()];
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const id = String(args.data.id ?? randomUUID());
      const now = new Date();
      const row: Record<string, unknown> = {
        createdAt: now,
        updatedAt: now,
        recordedAt: now,
        suppressedAt: now,
        receivedAt: now,
        decidedAt: now,
        assignedAt: now,
        lastMessageAt: now,
        lastSyncedAt: now,
        rotatedAt: now,
        unreadCount: 0,
        attempts: 0,
        ...args.data,
        id,
      };
      if (table === "messageTemplates" && row.versions && typeof row.versions === "object") {
        const nested = (row.versions as { create?: Record<string, unknown> }).create;
        if (nested) {
          const vid = String(nested.id ?? randomUUID());
          dbStore.messageTemplateVersions.set(vid, {
            ...nested,
            id: vid,
            schoolId: row.schoolId,
            templateId: id,
            createdAt: now,
          });
        }
        delete row.versions;
      }
      if (table === "schoolAnnouncements" && row.audiences && typeof row.audiences === "object") {
        const nestedList = (row.audiences as { create?: Array<Record<string, unknown>> }).create ?? [];
        for (const aud of nestedList) {
          const aid = String(aud.id ?? randomUUID());
          dbStore.announcementAudiences.set(aid, {
            ...aud,
            id: aid,
            schoolId: row.schoolId,
            announcementId: id,
          });
        }
        delete row.audiences;
      }
      dbStore[table].set(id, row);
      return hydrateRow(table, row);
    },
    createMany: async (args: { data: Array<Record<string, unknown>> }) => {
      for (const item of args.data) {
        const id = String(item.id ?? randomUUID());
        dbStore[table].set(id, { ...item, id, createdAt: new Date() });
      }
      return { count: args.data.length };
    },
    update: async (args: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const found = [...dbStore[table].values()].find((r) => matchesWhere(r, args.where));
      if (!found) throw new Error(`Mock ${table}.update row not found`);
      const next = { ...found };
      for (const [k, v] of Object.entries(args.data)) {
        if (v && typeof v === "object" && "increment" in (v as Record<string, unknown>)) {
          const inc = (v as { increment: number | bigint }).increment;
          if (typeof next[k] === "bigint" || typeof inc === "bigint") {
            next[k] = BigInt((next[k] as bigint | undefined) ?? 0n) + BigInt(inc);
          } else {
            next[k] = Number(next[k] ?? 0) + Number(inc);
          }
        } else {
          next[k] = v;
        }
      }
      next.updatedAt = new Date();
      dbStore[table].set(String(found.id), next);
      return hydrateRow(table, next);
    },
    updateMany: async (args: { where?: Record<string, unknown>; data: Record<string, unknown> }) => {
      const scopedWhere = enforceTenant(args.where);
      let count = 0;
      for (const [id, r] of dbStore[table].entries()) {
        if (matchesWhere(r, scopedWhere)) {
          dbStore[table].set(id, { ...r, ...args.data, updatedAt: new Date() });
          count += 1;
        }
      }
      return { count };
    },
    upsert: async (args: {
      where: Record<string, unknown>;
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    }) => {
      const found = [...dbStore[table].values()].find((r) => matchesWhere(r, args.where));
      if (found) {
        const next = { ...found, ...args.update, updatedAt: new Date() };
        dbStore[table].set(String(found.id), next);
        return hydrateRow(table, next);
      }
      const id = String(args.create.id ?? randomUUID());
      const created = { ...args.create, id, createdAt: new Date(), updatedAt: new Date() };
      dbStore[table].set(id, created);
      return hydrateRow(table, created);
    },
  };
}

export function buildTx(activeSchoolId: string | null) {
  const tx: Record<string, unknown> = {
    $queryRaw: async () => [],
    $transaction: async (op: (t: unknown) => Promise<unknown>) => op(buildTx(null)),
  };
  tx.communicationChannelConfig = makeModel("communicationChannelConfigs", activeSchoolId);
  tx.communicationProviderAccount = makeModel("communicationProviderAccounts", activeSchoolId);
  tx.communicationCredential = makeModel("communicationCredentials", activeSchoolId);
  tx.communicationSender = makeModel("communicationSenders", activeSchoolId);
  tx.communicationPreference = makeModel("communicationPreferences", activeSchoolId);
  tx.communicationConsent = makeModel("communicationConsents", activeSchoolId);
  tx.consentHistory = makeModel("consentHistories", activeSchoolId);
  tx.contactEndpoint = makeModel("contactEndpoints", activeSchoolId);
  tx.recipientGroup = makeModel("recipientGroups", activeSchoolId);
  tx.recipientGroupMember = makeModel("recipientGroupMembers", activeSchoolId);
  tx.messageTemplate = makeModel("messageTemplates", activeSchoolId);
  tx.messageTemplateVersion = makeModel("messageTemplateVersions", activeSchoolId);
  tx.providerTemplateMapping = makeModel("providerTemplateMappings", activeSchoolId);
  tx.communicationCampaign = makeModel("communicationCampaigns", activeSchoolId);
  tx.campaignAudience = makeModel("campaignAudiences", activeSchoolId);
  tx.campaignRecipient = makeModel("campaignRecipients", activeSchoolId);
  tx.campaignApproval = makeModel("campaignApprovals", activeSchoolId);
  tx.scheduledCommunication = makeModel("scheduledCommunications", activeSchoolId);
  tx.outboundMessage = makeModel("outboundMessages", activeSchoolId);
  tx.inboundMessage = makeModel("inboundMessages", activeSchoolId);
  tx.messageDeliveryAttempt = makeModel("messageDeliveryAttempts", activeSchoolId);
  tx.messageStatusEvent = makeModel("messageStatusEvents", activeSchoolId);
  tx.providerWebhookEvent = makeModel("providerWebhookEvents", activeSchoolId);
  tx.communicationConversation = makeModel("communicationConversations", activeSchoolId);
  tx.conversationParticipant = makeModel("conversationParticipants", activeSchoolId);
  tx.conversationAssignment = makeModel("conversationAssignments", activeSchoolId);
  tx.conversationNote = makeModel("conversationNotes", activeSchoolId);
  tx.messageAttachment = makeModel("messageAttachments", activeSchoolId);
  tx.schoolAnnouncement = makeModel("schoolAnnouncements", activeSchoolId);
  tx.announcementAudience = makeModel("announcementAudiences", activeSchoolId);
  tx.announcementAcknowledgement = makeModel("announcementAcknowledgements", activeSchoolId);
  tx.pushSubscription = makeModel("pushSubscriptions", activeSchoolId);
  tx.mobileDeviceRegistration = makeModel("mobileDeviceRegistrations", activeSchoolId);
  tx.communicationBudget = makeModel("communicationBudgets", activeSchoolId);
  tx.communicationUsage = makeModel("communicationUsages", activeSchoolId);
  tx.communicationCostRecord = makeModel("communicationCostRecords", activeSchoolId);
  tx.communicationSuppression = makeModel("communicationSuppressions", activeSchoolId);
  tx.communicationOutboxEvent = makeModel("communicationOutboxEvents", activeSchoolId);
  tx.schoolNotification = makeModel("schoolNotifications", activeSchoolId);
  tx.student = makeModel("students", activeSchoolId);
  tx.studentEnrollment = makeModel("studentEnrollments", activeSchoolId);
  tx.studentGuardian = makeModel("studentGuardians", activeSchoolId);
  tx.studentGuardianRelationship = makeModel("studentGuardianRelationships", activeSchoolId);
  tx.guardianAccountLink = makeModel("guardianAccountLinks", activeSchoolId);
  tx.studentAccountLink = makeModel("studentAccountLinks", activeSchoolId);
  tx.employeeAccountLink = makeModel("employeeAccountLinks", activeSchoolId);
  tx.branchMembership = makeModel("branchMemberships", activeSchoolId);
  tx.fileAsset = makeModel("fileAssets", activeSchoolId);
  tx.platformMembership = makeModel("platformMemberships", null);
  tx.school = makeModel("schools", null);
  return tx;
}

export function getPrismaClient() {
  // For unauthenticated webhook lookup (`findUnique({ where: { webhookEndpointId } })`) and platform stats, pass null school filter at lookup root.
  return buildTx(null);
}

export async function withTenantTransaction<T>(
  _prisma: unknown,
  ctx: { schoolId: string },
  op: (tx: unknown) => Promise<T>,
): Promise<T> {
  return op(buildTx(ctx.schoolId));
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
    { key: "communication", name: "Communication", enabled: true, source: "MOCK" },
    { key: "notifications", name: "Notifications", enabled: true, source: "MOCK" },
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
    enabledFeatures: ["communication", "notifications"],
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

export const $Enums = {};
export const PrismaClient = class {};
