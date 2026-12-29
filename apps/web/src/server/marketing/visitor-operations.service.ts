import "server-only";
import { reserve, visitorReport, VisitorLimit } from "./visitor-usage.service";
import { visitorControls } from "./visitor-controls";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getServerEnv } from "@arclivo/config/server-env";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import { activePlatformRoleKeys } from "@arclivo/permissions";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import type { Department } from "@/features/marketing/product-assistant/visitor-departments";
import {
  generateSalesReferenceCode,
  hasPlatformPermission,
  platformTx,
  SalesCrmError,
} from "./sales-crm.service";
import { replyBody, visitorSalesContact } from "./visitor-support.service";

type Tx = Prisma.TransactionClient;
type Actor = VerifiedPlatformActor;
const revision = z.number().int().nonnegative().max(2147483647);
export const visitorAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ASSIGN"), revision, agent: z.uuid().nullable() }).strict(),
  z.object({ action: z.literal("REPLY"), revision, body: replyBody, notify: z.boolean() }).strict(),
  z
    .object({
      action: z.literal("STATUS"),
      revision,
      status: z.enum(["IN_PROGRESS", "RESOLVED", "CLOSED"]),
    })
    .strict(),
  z.object({ action: z.literal("CRM"), revision }).strict(),
]);
type Summary = {
  id: string;
  ticketNumber: string;
  status: string;
  department: Department;
  updatedAt: Date;
  agent: string | null;
  email: string;
};
type Detail = Summary & {
  message: string;
  language: string;
  revision: number;
  createdAt: Date;
  active: boolean;
  leadId: string | null;
  optedIn: boolean;
  assignee: string | null;
};
type Message = {
  id: string;
  body: string;
  delivery: string;
  author: string | null;
  createdAt: Date;
};
const forbidden = () => new SalesCrmError("Support permission required.", 403, "FORBIDDEN");
const conflict = (message = "This ticket changed. Refresh before continuing.") =>
  new SalesCrmError(message, 409, "CONFLICT");
async function permissions(tx: Tx, actor: Actor) {
  const can = (key: string) => hasPlatformPermission(tx, actor, key);
  if (!(await can("platform.support.view"))) throw forbidden();
  const [allowed] = await tx.$queryRaw<
    { ok: boolean }[]
  >`SELECT public.visitor_support_operator() AS ok`;
  if (!allowed?.ok) throw forbidden();
  const assign = await can("platform.support.assign");
  const reply = await can("platform.support.reply");
  const resolve = await can("platform.support.resolve");
  const crm =
    (await can("platform.sales.leads.manage")) && (await can("platform.sales.leads.assign"));
  const controls = visitorControls();
  return {
    assign,
    reply: reply && controls.mode !== "faq",
    resolve,
    crm: crm && controls.mode !== "faq",
  };
}

function agents(tx: Tx, id?: string) {
  return tx.$queryRaw<{ id: string; name: string }[]>`
 SELECT m.id,u.display_name AS name FROM platform_memberships m JOIN users u ON u.id=m.user_id
 WHERE m.status='ACTIVE' AND u.status='ACTIVE' AND m.type::text IN ('SUPER_ADMIN','PLATFORM_ADMIN','SUPPORT_EXECUTIVE')
 AND (${id ?? null}::uuid IS NULL OR m.id=${id ?? null}::uuid)
 AND (SELECT count(DISTINCT p.key) FROM platform_role_assignments a
 JOIN roles r ON r.id=a.role_id JOIN role_permissions rp ON r.id=rp.role_id
 JOIN permissions p ON p.id=rp.permission_id
 WHERE a.membership_id=m.id AND a.status='ACTIVE' AND a.revoked_at IS NULL AND a.starts_at<=CURRENT_TIMESTAMP
 AND (a.expires_at IS NULL OR a.expires_at>CURRENT_TIMESTAMP)
 AND r.context='PLATFORM' AND r.school_id IS NULL AND r.key=ANY(${[...activePlatformRoleKeys]}::text[])
 AND r.is_active AND r.is_system AND r.archived_at IS NULL
 AND p.status='IMPLEMENTED' AND 'PLATFORM'=ANY(rp.allowed_scopes)
 AND p.key IN ('platform.support.view','platform.support.reply'))=2
 ORDER BY u.display_name,m.id`;
}

export function visitorDashboard(
  actor: Actor,
  filter: { ticket?: string; q?: string; queue?: string; department?: Department },
) {
  return platformTx(actor, async (tx) => {
    const rights = await permissions(tx, actor);
    const q = filter.q?.trim().slice(0, 120) ?? "";
    const queue = filter.queue ?? "";
    const [counts] = await tx.$queryRaw<
      { open: number; unassigned: number; mine: number; waiting: number }[]
    >`
 SELECT count(*) FILTER(WHERE status IN ('NEW','IN_PROGRESS'))::int AS open,
 count(*) FILTER(WHERE assigned_membership_id IS NULL)::int AS unassigned,
 count(*) FILTER(WHERE assigned_membership_id=${actor.platformMembershipId}::uuid)::int AS mine,
 count(*) FILTER(WHERE status='WAITING_FOR_VISITOR')::int AS waiting
 FROM visitor_support_tickets WHERE status NOT IN ('RESOLVED','CLOSED')`;
    const rows = await tx.$queryRaw<Summary[]>`
 SELECT id,ticket_number AS "ticketNumber",department,status,email,updated_at AS "updatedAt",assigned_membership_id AS agent
 FROM visitor_support_tickets
 WHERE (${filter.department ?? null}::text IS NULL OR department=${filter.department ?? null})
 AND strpos(lower(concat_ws(' ',ticket_number,email,message)),lower(${q}))>0
 AND CASE ${queue}
 WHEN 'open' THEN status IN ('NEW','IN_PROGRESS')
 WHEN 'mine' THEN assigned_membership_id=${actor.platformMembershipId}::uuid AND status NOT IN ('RESOLVED','CLOSED')
 WHEN 'unassigned' THEN assigned_membership_id IS NULL AND status NOT IN ('RESOLVED','CLOSED')
 WHEN 'waiting' THEN status='WAITING_FOR_VISITOR'
 WHEN 'done' THEN status IN ('RESOLVED','CLOSED') ELSE true END
 ORDER BY updated_at DESC,id LIMIT 100`;
    const id = filter.ticket ? z.uuid().safeParse(filter.ticket).data : rows[0]?.id;
    const [ticket] = id
      ? await tx.$queryRaw<Detail[]>`
 SELECT t.id,t.ticket_number AS "ticketNumber",t.department,t.email,t.message,t.language,t.status,t.revision,t.updated_at AS "updatedAt",
 t.created_at AS "createdAt",t.created_at>CURRENT_TIMESTAMP-INTERVAL '24 hours' AS active,
 t.assigned_membership_id AS agent,u.display_name AS assignee,t.sales_consent_at IS NOT NULL AS "optedIn",
 CASE WHEN ${rights.crm} THEN t.lead_id END AS "leadId"
 FROM visitor_support_tickets t LEFT JOIN platform_memberships m ON m.id=t.assigned_membership_id
 LEFT JOIN users u ON u.id=m.user_id WHERE t.id=${id}::uuid`
      : [];
    const messages = ticket
      ? await tx.$queryRaw<Message[]>`
 SELECT r.id,r.body,r.delivery,r.created_at AS "createdAt",CASE WHEN r.author_membership_id IS NOT NULL THEN coalesce(u.display_name,'Support') END AS author
 FROM visitor_support_messages r LEFT JOIN platform_memberships m ON m.id=r.author_membership_id LEFT JOIN users u ON u.id=m.user_id
 WHERE r.ticket_id=${ticket.id}::uuid ORDER BY r.created_at,r.id`
      : [];
    const available = rights.assign && ticket ? await agents(tx) : [];
    const report = await visitorReport(tx);
    return {
      rows,
      ticket,
      messages,
      counts,
      available,
      rights,
      report,
      me: actor.platformMembershipId!,
    };
  });
}

type Locked = {
  revision: number;
  agent: string | null;
  status: string;
  active: boolean;
  email: string;
  ticketNumber: string;
  leadId: string | null;
  contact: unknown;
  consent: Date | null;
  department: Department;
};
async function handoff(tx: Tx, actor: Actor, id: string, t: Locked) {
  const parsed = visitorSalesContact.safeParse(t.contact);
  if (!parsed.success || !t.consent || !["SALES", "PARTNERSHIPS"].includes(t.department))
    throw conflict("Sales consent and contact details are required.");
  if (t.leadId) throw conflict("This ticket already has a lead.");
  const c = parsed.data;
  const phone = c.phone.replace(/\D/g, "");
  const normalize = (value: string) => value.normalize("NFKC").trim().toLocaleLowerCase("en");
  const keys = [
    "email:" + t.email,
    "phone:" + phone,
    "school:" + normalize(c.school) + ":" + normalize(c.city),
  ].sort();
  for (const key of keys)
    await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${key},0))`;
  const matches = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM sales_leads WHERE status<>'LOST' AND
 (lower(email)=${t.email} OR regexp_replace(phone,'[^0-9]','','g')=${phone} OR
 (lower(school_name)=lower(${c.school}) AND lower(city)=lower(${c.city}))) LIMIT 1`;
  if (matches.length)
    throw conflict("A matching active lead exists. Review it in Sales before continuing.");
  const lead = randomUUID();
  await tx.$executeRaw`INSERT INTO sales_leads
 (id,reference_code,inquiry_type,status,contact_name,email,phone,contact_role,school_name,city,state_province,product_interests,preferred_contact_method,lead_source,source_page,privacy_notice_accepted,promotional_consent,idempotency_key,updated_at)
 VALUES (${lead}::uuid,${generateSalesReferenceCode("INQ")},'CONTACT_INQUIRY','NEW',${c.name},${t.email},${c.phone},${c.role},${c.school},${c.city},${c.state},ARRAY[${t.department}]::text[],'EMAIL','visitor-support','/customer-support',true,false,${"visitor:" + id},CURRENT_TIMESTAMP)`;
  await tx.$executeRaw`INSERT INTO sales_lead_activities(id,lead_id,actor_user_id,activity_type,new_status,summary)
 VALUES (${randomUUID()}::uuid,${lead}::uuid,${actor.userId}::uuid,'LEAD_CREATED','NEW',${"Visitor request " + t.ticketNumber})`;
  await tx.$executeRaw`INSERT INTO lead_consent_records(id,lead_id,email,purpose,granted,policy_version,captured_at)
 VALUES (${randomUUID()}::uuid,${lead}::uuid,${t.email},'CONSULTATION_PROCESSING',true,'visitor-sales-v1',${t.consent})`;
  return lead;
}

async function notifyVisitor(email: string, messageId: string) {
  try {
    if (
      process.env.QA_EXTERNAL_SERVICES === "disabled" ||
      process.env.COMMUNICATION_LIVE_DELIVERY_ENABLED === "false"
    )
      return "FAILED";
    const { RESEND_API_KEY, RESEND_FROM_EMAIL } = getServerEnv();
    if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) return "FAILED";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": messageId,
      },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: [email],
        subject: "Arclivo support has replied",
        text: "Open the Arclivo website in the browser you used to submit your request. Choose Product Guide → Create a ticket → Latest ticket. Replies are available for 24 hours from submission. If you did not submit a request, ignore this notice.",
      }),
    });
    return response.ok ? "ACCEPTED" : "FAILED";
  } catch {
    return "UNKNOWN";
  }
}

export async function updateVisitorTicket(
  actor: Actor,
  id: string,
  action: z.infer<typeof visitorAction>,
) {
  const result = await platformTx(actor, async (tx) => {
    const rights = await permissions(tx, actor);
    const [ticket] = await tx.$queryRaw<
      Locked[]
    >`SELECT status, revision,assigned_membership_id AS agent,email,department,ticket_number AS "ticketNumber",
 created_at>CURRENT_TIMESTAMP-INTERVAL '24 hours' AS active,lead_id AS "leadId",sales_contact AS contact,sales_consent_at AS consent
 FROM visitor_support_tickets WHERE id=${id}::uuid FOR UPDATE`;
    if (!ticket) throw new SalesCrmError("Ticket not found.", 404, "NOT_FOUND");
    if (ticket.revision !== action.revision) throw conflict();
    let { agent, status, leadId } = ticket;
    let notice: string | undefined;
    let suppressed = false;
    const done = status === "CLOSED" || status === "RESOLVED";
    if (action.action === "ASSIGN") {
      if (!rights.assign) throw forbidden();
      if (action.agent && !(await agents(tx, action.agent)).length)
        throw conflict("Select an active support agent.");
      agent = action.agent;
      if (agent && status === "NEW") status = "IN_PROGRESS";
    } else if (action.action === "CRM") {
      if (!rights.crm) throw forbidden();
      leadId = await handoff(tx, actor, id, ticket);
    } else {
      if (agent && agent !== actor.platformMembershipId && !rights.assign) throw forbidden();
      if (action.action === "REPLY") {
        if (!rights.reply) throw forbidden();
        if (done || !ticket.active)
          throw conflict("This conversation is closed or the browser receipt expired.");
        const messageId = randomUUID();
        if (action.notify) {
          const limit = visitorControls().notices;
          if (
            !limit ||
            process.env.QA_EXTERNAL_SERVICES === "disabled" ||
            process.env.COMMUNICATION_LIVE_DELIVERY_ENABLED === "false"
          ) {
            suppressed = true;
          } else {
            try {
              await reserve(tx, "recipient", 3, ticket.email);
              await reserve(tx, "notices", limit);
              notice = messageId;
            } catch (error) {
              if (!(error instanceof VisitorLimit)) throw error;
              suppressed = true;
            }
          }
        }
        agent ??= actor.platformMembershipId!;
        status = "WAITING_FOR_VISITOR";
        await tx.$executeRaw`INSERT INTO visitor_support_messages(id,ticket_id,author_membership_id,body,delivery,created_at)
 VALUES(${messageId}::uuid,${id}::uuid,${actor.platformMembershipId}::uuid,${action.body},${notice ? "SENDING" : suppressed ? "FAILED" : "IN_APP"},clock_timestamp())`;
      } else {
        if (!rights.resolve) throw forbidden();
        if (
          status === action.status ||
          (action.status === "CLOSED" && status !== "RESOLVED") ||
          (action.status === "RESOLVED" && done)
        )
          throw conflict("Invalid ticket transition.");
        status = action.status;
      }
    }
    await tx.$executeRaw`UPDATE visitor_support_tickets SET status=${status},assigned_membership_id=${agent}::uuid,lead_id=${leadId}::uuid,
 revision=revision+1,updated_at=clock_timestamp() WHERE id=${id}::uuid`;
    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "visitor_support." + action.action.toLowerCase(),
        entityType: "VisitorSupportTicket",
        entityId: id,
        metadata: {
          revision: ticket.revision + 1,
          status,
          assignee: agent ?? "none",
          notification: !!notice,
          suppressed,
          ...(leadId ? { leadId } : {}),
        },
      },
    );
    return { notice, suppressed, email: ticket.email };
  });
  if (!result.notice) return { delivery: result.suppressed ? "SKIPPED" : "IN_APP" };
  // Commit the reply before contacting the provider. Never retry a saved reply on email failure.
  const delivery = await notifyVisitor(result.email, result.notice);
  try {
    const saved = await platformTx(
      actor,
      (tx) =>
        tx.$executeRaw`UPDATE visitor_support_messages SET delivery=${delivery} WHERE id=${result.notice}::uuid AND delivery='SENDING'`,
    );
    return { delivery: saved === 1 ? delivery : "UNKNOWN" };
  } catch {
    return { delivery: "UNKNOWN" };
  }
}
