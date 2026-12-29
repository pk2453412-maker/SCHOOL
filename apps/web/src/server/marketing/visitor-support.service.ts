import "server-only";
import { reserve } from "./visitor-usage.service";
import { visitorControls } from "./visitor-controls";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { sanitizeSupportText } from "@arclivo/support";
import { z } from "zod";
import {
  departmentCodes,
  type Department,
} from "@/features/marketing/product-assistant/visitor-departments";

const contactField = (max: number) =>
  z
    .string()
    .trim()
    .min(2)
    .max(max)
    .regex(/^[^<>\p{Cc}]*$/u);
export const visitorSalesContact = z
  .object({
    consent: z.literal(true),
    name: contactField(120),
    role: contactField(80),
    school: contactField(160),
    city: contactField(80),
    state: contactField(80),
    phone: z
      .string()
      .trim()
      .max(32)
      .regex(/^[+0-9() -]+$/)
      .refine((value) => /^\d{7,15}$/.test(value.replace(/\D/g, ""))),
  })
  .strict();
export const replyBody = z
  .string()
  .max(1500)
  .transform((value) => sanitizeSupportText(value))
  .pipe(
    z
      .string()
      .min(2)
      .max(1500)
      .regex(/^[^<>\p{Cc}]*$/u),
  );
export const followupInput = z
  .object({
    ticketNumber: z.string().regex(/^ARC-V-[A-F0-9]{16}$/),
    revision: z.number().int().nonnegative().max(2147483647),
    body: replyBody,
  })
  .strict();

export const visitorInput = z
  .object({
    email: z.string().trim().max(254).email().toLowerCase(),
    message: z
      .string()
      .max(1500)
      .transform((value) => sanitizeSupportText(value))
      .pipe(
        z
          .string()
          .min(10)
          .max(1500)
          .regex(/^[^<>\p{Cc}]*$/u)
          .refine((text) => Array.from(text).length >= 10),
      ),
    language: z.enum(["en", "hi", "hinglish"]),
    department: z.enum(departmentCodes),
    companyUrl: z.literal("").optional(),
    salesContact: visitorSalesContact.optional(),
    consent: z.literal(true),
  })
  .strict()
  .refine((input) => !input.salesContact || ["SALES", "PARTNERSHIPS"].includes(input.department));

type Receipt = { ticketNumber: string; status: string; department: Department };

async function withReceipt<T>(
  requestHash: string,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.visitor_support_request', ${requestHash}, true)`;
    return operation(tx);
  });
}

async function readReceipt(tx: Prisma.TransactionClient, requestHash: string, recentOnly = false) {
  const [receipt] = await tx.$queryRaw<Receipt[]>`
    SELECT ticket_number AS "ticketNumber", department, status
    FROM visitor_support_tickets WHERE request_hash = ${requestHash}
      AND (NOT ${recentOnly} OR created_at > CURRENT_TIMESTAMP - INTERVAL '24 hours')`;
  if (!receipt) return null;
  if (recentOnly) {
    const rows = await tx.$queryRaw<
      { revision: number; support: boolean; body: string; createdAt: Date }[]
    >`
      SELECT t.revision, m.author_membership_id IS NOT NULL AS support, m.body,m.created_at AS "createdAt"
      FROM visitor_support_tickets t JOIN visitor_support_messages m ON t.id=m.ticket_id
      WHERE t.request_hash=${requestHash} ORDER BY m.created_at,m.id`;
    if (rows[0])
      return {
        ...receipt,
        revision: rows[0].revision,
        messages: rows.map(({ support, body, createdAt }) => ({ support, body, createdAt })),
      };
  }
  return receipt;
}

export function getVisitorReceipt(requestHash: string) {
  return withReceipt(requestHash, (tx) => readReceipt(tx, requestHash, true));
}

export function answerVisitorTicket(proof: string, input: z.infer<typeof followupInput>) {
  return withReceipt(proof, async (tx) => {
    const [result] = await tx.$queryRaw<
      { ok: boolean }[]
    >`SELECT public.visitor_support_followup(${input.ticketNumber},${input.revision}::integer,${input.body}) AS ok`;
    return result?.ok ? readReceipt(tx, proof, true) : null;
  });
}

export function submitVisitorTicket(input: z.infer<typeof visitorInput>, key: string) {
  const { email, message, department, language } = input;
  // Bind retries to a random per-form secret AND the exact normalized payload.
  // A reused key with different contact details cannot disclose another receipt.
  const requestHash = createHash("sha256")
    .update(
      JSON.stringify([
        "visitor-v1",
        key,
        email,
        message,
        department,
        language,
        ...(input.salesContact ? [input.salesContact] : []),
      ]),
    )
    .digest("hex");
  return withReceipt(requestHash, async (tx) => {
    const number = "ARC-V-" + randomBytes(8).toString("hex").toUpperCase();
    const inserted = await tx.$executeRaw`
      INSERT INTO visitor_support_tickets
        (id, ticket_number, request_hash, department, email, message, language, consent_version, consent_at,sales_contact,sales_consent_at)
      VALUES (${randomUUID()}::uuid, ${number}, ${requestHash}, ${department}, ${email}, ${message}, ${language}, 'visitor-v1', CURRENT_TIMESTAMP,${input.salesContact ? JSON.stringify(input.salesContact) : null}::jsonb, CASE WHEN ${!!input.salesContact} THEN CURRENT_TIMESTAMP END)
      ON CONFLICT (request_hash) DO NOTHING`;
    if (inserted === 1) {
      // Roll back the new row on exhaustion. Identical retries do not spend capacity.
      await reserve(tx, "sender", 3, email);
      await reserve(tx, "tickets", visitorControls().tickets);
    }
    const receipt = await readReceipt(tx, requestHash);
    if (!receipt) throw new Error("Ticket receipt unavailable");
    return { receipt, requestHash, created: inserted === 1 };
  });
}
