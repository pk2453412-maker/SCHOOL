import "server-only";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { QaControlCenterError, requireQaPermission, withQaPlatformTransaction } from "./qa-access";
import { sanitizeQaText } from "./sanitization";

export const QA_MANUAL_VERIFICATION_ITEMS = [
  { key: "android-device-install", title: "Real Android device installation", requiredEnvironment: "Disposable QA Android device", requiredEvidence: "Device model, app build identifier, install result, and a redacted screenshot or signed artifact reference." },
  { key: "iphone-pwa-install", title: "iPhone Safari PWA installation", requiredEnvironment: "Real iPhone with Safari", requiredEvidence: "iOS version, browser, fictional school identity, install result, and evidence reference." },
  { key: "id-card-print", title: "Physical ID card print", requiredEnvironment: "QA printer and synthetic student/employee records", requiredEvidence: "Printer model, stock size, scale setting, and measured alignment notes." },
  { key: "certificate-print", title: "Physical certificate print", requiredEnvironment: "QA printer and synthetic records", requiredEvidence: "Printer model, paper size, page scaling, and margin/page-break review." },
  { key: "payment-sandbox", title: "Payment provider sandbox", requiredEnvironment: "Authorized provider sandbox", requiredEvidence: "Sandbox transaction reference and verified reversal/refund result; never enter a live payment." },
  { key: "notification-sandbox", title: "Email/SMS/WhatsApp sandbox", requiredEnvironment: "Mock provider or approved sandbox", requiredEvidence: "Sanitized delivery result and provider sandbox identifier; never use a real recipient." },
  { key: "domain-ssl-review", title: "Domain ownership and SSL staging review", requiredEnvironment: "Authorized staging domain", requiredEvidence: "Staging hostname, certificate validity, ownership check, and reviewer notes." },
  { key: "backup-recovery", title: "Disposable backup and recovery rehearsal", requiredEnvironment: "Disposable QA database and synthetic backup", requiredEvidence: "Backup manifest hash, restore target identity, migration result, and integrity checks." },
  { key: "school-onboarding", title: "Fictional school onboarding acceptance", requiredEnvironment: "Isolated QA tenant", requiredEvidence: "Synthetic school and branch identifiers, completed workflow, and reviewer notes." },
  { key: "infrastructure-review", title: "Staging infrastructure configuration review", requiredEnvironment: "Authorized staging account", requiredEvidence: "Environment checklist covering isolation, secrets, logging, backups, and external service sandboxes." },
] as const;

export type QaManualVerificationKey = (typeof QA_MANUAL_VERIFICATION_ITEMS)[number]["key"];

function currentReleaseCandidate() {
  const value = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GIT_COMMIT_SHA ?? null;
  return value && /^[a-f0-9]{7,40}$/i.test(value) ? value : "unknown";
}

function configKey(revision: string, itemKey: string) {
  return `qa.manual:${revision.slice(0, 40)}:${itemKey}`;
}

export async function getQaManualVerifications(actor: VerifiedPlatformActor) {
  await requireQaPermission(actor, "view");
  const revision = currentReleaseCandidate();
  const prefix = `qa.manual:${revision.slice(0, 40)}:`;
  return withQaPlatformTransaction(actor, async (transaction) => {
    const rows = await transaction.qaControlConfig.findMany({ where: { key: { startsWith: prefix } }, select: { key: true, value: true, updatedAt: true } });
    const saved = new Map(rows.map((row) => [row.key.slice(prefix.length), row]));
    return {
      releaseCandidate: revision,
      items: QA_MANUAL_VERIFICATION_ITEMS.map((item) => {
        const row = saved.get(item.key);
        const value = row?.value && typeof row.value === "object" && !Array.isArray(row.value) ? row.value as Record<string, unknown> : {};
        return {
          ...item,
          status: typeof value.status === "string" ? value.status : "PENDING",
          evidence: typeof value.evidence === "string" ? value.evidence : "",
          notes: typeof value.notes === "string" ? value.notes : "",
          assignedReviewerId: typeof value.assignedReviewerId === "string" ? value.assignedReviewerId : null,
          reviewedByUserId: typeof value.reviewedByUserId === "string" ? value.reviewedByUserId : null,
          reviewedAt: typeof value.reviewedAt === "string" ? value.reviewedAt : null,
          updatedAt: row?.updatedAt ?? null,
        };
      }),
    };
  });
}

export async function updateQaManualVerification(actor: VerifiedPlatformActor, input: {
  itemKey: string; status: "PENDING" | "BLOCKED" | "VERIFIED"; evidence?: string; notes?: string; reviewed?: boolean;
}) {
  await requireQaPermission(actor, "manage");
  const item = QA_MANUAL_VERIFICATION_ITEMS.find((candidate) => candidate.key === input.itemKey);
  if (!item) throw new QaControlCenterError("The manual verification item is not in the reviewed checklist.", 400, "UNKNOWN_MANUAL_VERIFICATION_ITEM");
  const evidence = sanitizeQaText(input.evidence, 1_500) ?? "";
  const notes = sanitizeQaText(input.notes, 1_500) ?? "";
  if (input.status === "VERIFIED" && (!input.reviewed || evidence.trim().length < 20))
    throw new QaControlCenterError("A human reviewer must explicitly confirm completion and provide supporting evidence of at least 20 characters.", 400, "MANUAL_EVIDENCE_REQUIRED");
  const revision = currentReleaseCandidate();
  const key = configKey(revision, item.key);
  const value = {
    itemKey: item.key,
    releaseCandidate: revision,
    status: input.status,
    evidence,
    notes,
    assignedReviewerId: actor.userId,
    reviewedByUserId: input.status === "VERIFIED" ? actor.userId : null,
    reviewedAt: input.status === "VERIFIED" ? new Date().toISOString() : null,
  };
  const saved = await withQaPlatformTransaction(actor, async (transaction) => {
    await transaction.qaControlConfig.upsert({
      where: { key },
      create: { key, value, description: `Manual QA verification evidence for ${item.key}`, updatedBy: actor.userId },
      update: { value, updatedBy: actor.userId },
    });
    await transaction.auditLog.create({
      data: { actorId: actor.userId, action: input.status === "VERIFIED" ? "QA_MANUAL_CHECK_VERIFIED" : "QA_MANUAL_CHECK_UPDATED", entityType: "QaManualVerification", entityId: key, metadata: { itemKey: item.key, status: input.status, releaseCandidate: revision } },
    });
    return transaction.qaControlConfig.findUniqueOrThrow({ where: { key }, select: { key: true, value: true, updatedAt: true } });
  });
  return { itemKey: item.key, status: input.status, value: saved.value, updatedAt: saved.updatedAt, releaseCandidate: revision };
}
