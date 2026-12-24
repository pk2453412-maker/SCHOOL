import "server-only";
import { getServerEnv } from "@arclivo/config/server-env";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { getSchoolSubscription } from "./school-control-operations.service";
import { lockSchool, schoolControl } from "./school-control.service";
import { PlatformReportingError } from "./platform-reporting.service";

const permission = "platform.schools.communicate";
export const schoolEmailTemplates = ["onboarding", "trial", "renewal", "installation"] as const;
const templateInput = z.enum(schoolEmailTemplates);
const sendInput = z.object({
  template: templateInput, recipient: z.email(), subject: z.string().max(200),
  text: z.string().max(2000), messageId: z.uuid(), confirm: z.literal(true),
}).strict();

function reject(message: string): never {
  throw new PlatformReportingError(message, "INVALID_INPUT");
}

async function loadEmail(tx: Prisma.TransactionClient, id: string, template: (typeof schoolEmailTemplates)[number]) {
  const [contact, [management], sub, website] = await Promise.all([
    tx.school.findUnique({ where: { id }, select: { name: true, status: true, schoolCode: true, profile: { select: { email: true } } } }),
    tx.$queryRaw<Array<{ verified: boolean }>>`SELECT (onboarding->'contactVerified') = 'true'::jsonb AS verified
      FROM company_school_management WHERE school_id = ${id}::uuid`,
    getSchoolSubscription(tx, id),
    template === "installation" ? tx.domain.findFirst({ where: { schoolId: id, isPrimary: true, isActive: true,
      OR: [{ verificationStatus: "VERIFIED" }, { type: "PLATFORM_SUBDOMAIN" }] }, select: { hostname: true } }) : null,
  ]);
  if (!contact || !["PENDING", "TRIAL", "ACTIVE"].includes(contact.status)) return reject("School email is unavailable in this lifecycle state.");
  const address = z.email().max(254).safeParse(contact.profile?.email);
  if (!address.success || !management?.verified) return reject("Verify the school's official email in its onboarding checklist first.");
  const name = contact.name.replace(/[\r\n\t]+/g, " ");
  const date = (value: Date) => value.toISOString().slice(0, 10) + " (UTC)";
  const signIn = new URL("/login", getServerEnv().APP_URL).href;
  let subject: string;
  let note: string;
  switch (template) {
    case "onboarding":
      subject = "Arclivo school onboarding";
      note = "Your school code is " + contact.schoolCode + ". Use this code on the school sign-in page when your owner or administrator access is ready: " + signIn;
      break;
    case "trial":
      if (sub?.status !== "TRIALING" || !sub.trialEndsAt || sub.trialEndsAt <= new Date()) return reject("Select a school with a current trial.");
      subject = "Arclivo trial reminder";
      note = "Your trial is scheduled to end on " + date(sub.trialEndsAt) + ". Reply to your account contact if you need help reviewing your options.";
      break;
    case "renewal":
      if (!sub?.renewalAt || !["ACTIVE", "PAST_DUE", "GRACE_PERIOD"].includes(sub.status) || sub.cancelAtPeriodEnd) return reject("This school has no renewable paid subscription.");
      subject = "Arclivo subscription renewal";
      note = "Your subscription renewal is scheduled for " + date(sub.renewalAt) + ". Contact your account representative to review your subscription.";
      break;
    case "installation": {
      const releases = await tx.schoolApplicationRelease.count({ where: { schoolId: id, status: "PUBLISHED" } });
      if (!website || !releases || !/^[a-z0-9.-]+$/i.test(website.hostname)) return reject("Configure a school domain and publish an application before sharing instructions.");
      subject = "Arclivo school application installation";
      note = "Open https://" + website.hostname + "/download-app for the available school installation options.";
      break;
    }
  }
  return { recipient: address.data.toLowerCase(), subject, text: "Hello " + name + ",\n\n" + note + "\n\nArclivo School Cloud" };
}

export function previewSchoolEmail(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = z.object({ template: templateInput }).strict().safeParse(input);
  if (!parsed.success) return reject("Select a school email template.");
  return schoolControl(actor, schoolId, permission, (tx, id) => loadEmail(tx, id, parsed.data.template));
}

export function getSchoolEmailHistory(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, permission, (tx, id) => tx.$queryRaw<Array<{
    id: string; recipient: string; subject: string; status: string; created_at: Date;
  }>>`SELECT id, recipient, subject, status, created_at FROM company_school_emails
    WHERE school_id = ${id}::uuid ORDER BY created_at DESC, id DESC LIMIT 30`);
}

export async function sendSchoolEmail(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = sendInput.safeParse(input);
  if (!parsed.success) return reject("Preview the message and confirm the recipient before sending.");
  if (process.env.QA_EXTERNAL_SERVICES === "disabled" || process.env.COMMUNICATION_LIVE_DELIVERY_ENABLED === "false") {
    return reject("Live communication is disabled in this environment.");
  }
  const { RESEND_API_KEY, RESEND_FROM_EMAIL } = getServerEnv();
  if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) return reject("School email delivery requires a configured provider.");
  const { messageId, template, recipient, subject, text } = parsed.data;
  const prepared = await schoolControl(actor, schoolId, permission, async (tx, id, membershipId) => {
    await lockSchool(tx, id);
    const [record] = await tx.$queryRaw<Array<{ status: string; actor_membership_id: string }>>`
      SELECT status, actor_membership_id FROM company_school_emails WHERE school_id = ${id}::uuid AND id = ${messageId}::uuid`;
    if (record) {
      if (record.actor_membership_id !== membershipId) return reject("Create a new preview before sending.");
      return { proceed: false as const, status: record.status };
    }
    const current = await loadEmail(tx, id, template);
    if (current.recipient !== recipient || current.subject !== subject || current.text !== text) return reject("The recipient or school details changed. Preview the message again.");
    await tx.$executeRaw`
      INSERT INTO company_school_emails (id, school_id, actor_membership_id, recipient, subject, template, status)
      VALUES (${messageId}::uuid, ${id}::uuid, ${membershipId}::uuid, ${recipient}, ${subject}, ${template}, 'SENDING')`;
    return { proceed: true as const };
  });
  if (!prepared.proceed) return { status: prepared.status };
  let status: "PROVIDER_ACCEPTED" | "PROVIDER_REJECTED" | "UNKNOWN" = "UNKNOWN";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: "Bearer " + RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ from: RESEND_FROM_EMAIL, to: [recipient], subject, text }),
    });
    status = response.ok ? "PROVIDER_ACCEPTED" : response.status < 500 ? "PROVIDER_REJECTED" : "UNKNOWN";
  } catch {
    // Delivery may have reached the provider before the connection failed.
  }
  await schoolControl(actor, schoolId, permission, async (tx, id, membershipId) => {
    await tx.$executeRaw`UPDATE company_school_emails SET status = ${status}
      WHERE school_id = ${id}::uuid AND id = ${messageId}::uuid AND actor_membership_id = ${membershipId}::uuid AND status = 'SENDING'`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.email." + status.toLowerCase(), entityType: "School", entityId: id, metadata: { messageId, template, status },
    });
  });
  return { status };
}
