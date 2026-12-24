import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { hasPlatformPermission, platformTx, SalesCrmError } from "./sales-crm.service";
import { sanitizeSalesText } from "./marketing-schemas";

const categories = [
  "ACCOUNT", "TECHNICAL", "SALES", "PAYMENT",
  "LEAD_OWNERSHIP", "DUPLICATE_LEAD", "DEMO_SUPPORT", "SCHOOL_ONBOARDING",
  "MISSING_COMMISSION", "INCORRECT_COMMISSION", "WITHDRAWAL_DELAY", "PAYMENT_FAILURE",
  "ACCOUNT_VERIFICATION", "PARTNER_AGREEMENT", "TRAINING",
] as const;
export const salesPartnerSupportCreateSchema = z.object({ category: z.enum(categories), subject: z.string().trim().min(5).max(180), message: z.string().trim().min(10).max(4000) }).strict();
export const salesPartnerSupportMessageSchema = z.object({ message: z.string().trim().min(2).max(4000), action: z.enum(["REPLY", "REOPEN"]).default("REPLY") }).strict();
export const salesPartnerSupportAdminReplySchema = z.object({ message: z.string().trim().min(2).max(4000), status: z.enum(["WAITING_FOR_PARTNER", "RESOLVED", "CLOSED"]).default("WAITING_FOR_PARTNER") }).strict();

async function requirePartner(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor) {
  if (!await hasPlatformPermission(tx, actor, "platform.sales.leads.view")) throw new SalesCrmError("Partner support access is forbidden.", 403, "FORBIDDEN");
}
async function requireAdmin(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor) {
  if (!await hasPlatformPermission(tx, actor, "platform.sales.leads.assign")) throw new SalesCrmError("Partner support administration is forbidden.", 403, "FORBIDDEN");
}

function ticketNumber() { return `ARC-PS-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(4).toString("hex").toUpperCase()}`; }

export function listMyPartnerSupportTickets(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    return tx.$queryRaw<Array<Record<string, unknown>>>`SELECT t.id, t.ticket_number, t.category, t.subject, t.status, t.created_at, t.updated_at,
      latest.body AS latest_message, latest.created_at AS latest_message_at
      FROM sales_partner_support_tickets t
      LEFT JOIN LATERAL (SELECT m.body, m.created_at FROM sales_partner_support_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) latest ON true
      WHERE t.partner_user_id = ${actor.userId}::uuid ORDER BY t.updated_at DESC, t.id DESC LIMIT 100`;
  });
}

export async function createPartnerSupportTicket(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = salesPartnerSupportCreateSchema.safeParse(rawInput);
  if (!parsed.success) throw new SalesCrmError(parsed.error.issues[0]?.message ?? "Enter a valid support request.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const id = randomUUID();
    const number = ticketNumber();
    await tx.$executeRaw`INSERT INTO sales_partner_support_tickets(id, ticket_number, partner_user_id, category, subject)
      VALUES (${id}::uuid, ${number}, ${actor.userId}::uuid, ${parsed.data.category}, ${sanitizeSalesText(parsed.data.subject)})`;
    await tx.$executeRaw`INSERT INTO sales_partner_support_messages(id, ticket_id, author_user_id, body)
      VALUES (${randomUUID()}::uuid, ${id}::uuid, ${actor.userId}::uuid, ${sanitizeSalesText(parsed.data.message)})`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_support.created", entityType: "SalesPartnerSupportTicket", entityId: id,
      metadata: { ticketNumber: number, category: parsed.data.category },
    });
    return { id, ticketNumber: number, status: "OPEN" };
  });
}

export async function getMyPartnerSupportThread(actor: VerifiedPlatformActor, ticketId: string) {
  const id = z.uuid().safeParse(ticketId);
  if (!id.success) throw new SalesCrmError("Ticket not found.", 404, "NOT_FOUND");
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [ticket] = await tx.$queryRaw<Array<{ id: string; ticket_number: string; category: string; subject: string; status: string; created_at: Date; updated_at: Date }>>`
      SELECT id, ticket_number, category, subject, status, created_at, updated_at FROM sales_partner_support_tickets
      WHERE id = ${id.data}::uuid AND partner_user_id = ${actor.userId}::uuid`;
    if (!ticket) throw new SalesCrmError("Ticket not found.", 404, "NOT_FOUND");
    const messages = await tx.$queryRaw<Array<{ id: string; author_user_id: string; body: string; created_at: Date }>>`
      SELECT id, author_user_id, body, created_at FROM sales_partner_support_messages WHERE ticket_id = ${id.data}::uuid ORDER BY created_at, id`;
    return { ticket, messages: messages.map((message) => ({ ...message, isYou: message.author_user_id === actor.userId })) };
  });
}

export async function replyToPartnerSupportTicket(actor: VerifiedPlatformActor, ticketId: string, rawInput: unknown) {
  const id = z.uuid().safeParse(ticketId);
  const parsed = salesPartnerSupportMessageSchema.safeParse(rawInput);
  if (!id.success || !parsed.success) throw new SalesCrmError("Enter a valid reply.", 400, "INVALID_INPUT");
  const reopen = parsed.data.action === "REOPEN";
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [ticket] = await tx.$queryRaw<Array<{ id: string; status: string }>>`SELECT id, status FROM sales_partner_support_tickets
      WHERE id = ${id.data}::uuid AND partner_user_id = ${actor.userId}::uuid FOR UPDATE`;
    if (!ticket) throw new SalesCrmError("Ticket not found.", 404, "NOT_FOUND");
    if (ticket.status === "CLOSED" && !reopen) throw new SalesCrmError("Reopen this ticket before replying.", 409, "CONFLICT");
    if (reopen && !["RESOLVED", "CLOSED"].includes(ticket.status)) throw new SalesCrmError("Only a resolved or closed ticket can be reopened.", 409, "CONFLICT");
    await tx.$executeRaw`INSERT INTO sales_partner_support_messages(id, ticket_id, author_user_id, body)
      VALUES (${randomUUID()}::uuid, ${id.data}::uuid, ${actor.userId}::uuid, ${sanitizeSalesText(parsed.data.message)})`;
    await tx.$executeRaw`UPDATE sales_partner_support_tickets SET status = 'WAITING_FOR_ADMIN', updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: reopen ? "sales.partner_support.reopened" : "sales.partner_support.replied", entityType: "SalesPartnerSupportTicket", entityId: id.data,
      metadata: { previousStatus: ticket.status },
    });
    return { id: id.data, status: "WAITING_FOR_ADMIN" };
  });
}

export async function listAdminPartnerSupportTickets(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    return tx.$queryRaw<Array<Record<string, unknown>>>`SELECT t.id, t.ticket_number, t.category, t.subject, t.status, t.created_at, t.updated_at,
      p.partner_id, u.display_name AS partner_name, u.email AS partner_email,
      latest.body AS latest_message, latest.created_at AS latest_message_at
      FROM sales_partner_support_tickets t JOIN users u ON u.id = t.partner_user_id
      LEFT JOIN sales_partner_profiles p ON p.user_id = t.partner_user_id
      LEFT JOIN LATERAL (SELECT m.body, m.created_at FROM sales_partner_support_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) latest ON true
      ORDER BY (t.status IN ('OPEN','WAITING_FOR_ADMIN')) DESC, t.updated_at DESC, t.id DESC LIMIT 200`;
  });
}

export async function getAdminPartnerSupportThread(actor: VerifiedPlatformActor, ticketId: string) {
  const id = z.uuid().safeParse(ticketId);
  if (!id.success) throw new SalesCrmError("Ticket not found.", 404, "NOT_FOUND");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const [ticket] = await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT t.id, t.ticket_number, t.category, t.subject, t.status, t.created_at, t.updated_at,
      p.partner_id, u.display_name AS partner_name, u.email AS partner_email
      FROM sales_partner_support_tickets t JOIN users u ON u.id = t.partner_user_id LEFT JOIN sales_partner_profiles p ON p.user_id = t.partner_user_id
      WHERE t.id = ${id.data}::uuid`;
    if (!ticket) throw new SalesCrmError("Ticket not found.", 404, "NOT_FOUND");
    const messages = await tx.$queryRaw<Array<{ id: string; author_user_id: string; body: string; created_at: Date }>>`
      SELECT id, author_user_id, body, created_at FROM sales_partner_support_messages WHERE ticket_id = ${id.data}::uuid ORDER BY created_at, id`;
    return { ticket, messages: messages.map((message) => ({ ...message, isYou: message.author_user_id === actor.userId })) };
  });
}

export async function replyAsPartnerAdmin(actor: VerifiedPlatformActor, ticketId: string, rawInput: unknown) {
  const id = z.uuid().safeParse(ticketId);
  const parsed = salesPartnerSupportAdminReplySchema.safeParse(rawInput);
  if (!id.success || !parsed.success) throw new SalesCrmError("Enter a valid support reply and status.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const [ticket] = await tx.$queryRaw<Array<{ id: string; status: string }>>`SELECT id, status FROM sales_partner_support_tickets WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!ticket) throw new SalesCrmError("Ticket not found.", 404, "NOT_FOUND");
    if (ticket.status === "CLOSED") throw new SalesCrmError("A closed ticket must be reopened by the partner before another reply.", 409, "CONFLICT");
    await tx.$executeRaw`INSERT INTO sales_partner_support_messages(id, ticket_id, author_user_id, body)
      VALUES (${randomUUID()}::uuid, ${id.data}::uuid, ${actor.userId}::uuid, ${sanitizeSalesText(parsed.data.message)})`;
    await tx.$executeRaw`UPDATE sales_partner_support_tickets SET status = ${parsed.data.status}, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_support.admin_replied", entityType: "SalesPartnerSupportTicket", entityId: id.data,
      metadata: { previousStatus: ticket.status, nextStatus: parsed.data.status },
    });
    return { id: id.data, status: parsed.data.status };
  });
}
