import "server-only";
import { currentLimits } from "./assistant-budgets";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { visitorControls, visitorFingerprint } from "./visitor-controls";

type Bucket = "tickets" | "notices" | "preview" | "sender" | "recipient" | "POST" | "GET" | "PATCH";
export class VisitorLimit extends Error {
  constructor(
    readonly retry: number,
    readonly bucket: Bucket,
  ) {
    super("Visitor support limit reached");
  }
}
export async function reserve(
  tx: Prisma.TransactionClient,
  kind: Bucket,
  max: number,
  subject?: string,
) {
  const fingerprint = subject ? visitorFingerprint(kind, subject) : "";
  if (kind === "tickets" || kind === "notices" || kind === "preview")
    max = Math.min(max, (await currentLimits(tx))[kind]);
  const [row] = await tx.$queryRaw<
    { retry: number }[]
  >`SELECT public.visitor_reserve(${kind},${fingerprint},${max}::integer) AS retry`;
  if (!row) throw new Error("Visitor budget unavailable");
  if (row.retry > 0) throw new VisitorLimit(row.retry, kind);
}
export function reserveClient(method: "GET" | "POST" | "PATCH", address: string) {
  return reserve(getPrismaClient(), method, method === "GET" ? 20 : 6, address);
}
export function reservePreview() {
  return reserve(getPrismaClient(), "preview", visitorControls().preview);
}

export async function visitorReport(tx: Prisma.TransactionClient) {
  const [summary] = await tx.$queryRaw<
    {
      received: number;
      answered: number;
      closed: number;
      leads: number;
      expired: number;
      failed: number;
      eligible: number;
    }[]
  >`
 SELECT
 count(*) FILTER (WHERE t.created_at>=CURRENT_TIMESTAMP-INTERVAL '7 days')::int AS received,
 count(*) FILTER (WHERE t.created_at>=CURRENT_TIMESTAMP-INTERVAL '7 days' AND EXISTS (
 SELECT 1 FROM visitor_support_messages m WHERE m.ticket_id=t.id AND m.author_membership_id IS NOT NULL))::int AS answered,
 count(*) FILTER (WHERE t.created_at>=CURRENT_TIMESTAMP-INTERVAL '7 days' AND status IN ('RESOLVED','CLOSED'))::int AS closed,
 count(*) FILTER (WHERE t.created_at>=CURRENT_TIMESTAMP-INTERVAL '7 days' AND lead_id IS NOT NULL)::int AS leads,
 count(*) FILTER (WHERE status NOT IN ('RESOLVED','CLOSED') AND t.created_at<=CURRENT_TIMESTAMP-INTERVAL '24 hours')::int AS expired,
 count(*) FILTER (WHERE status='CLOSED' AND updated_at<CURRENT_TIMESTAMP-INTERVAL '90 days')::int AS eligible,
 (SELECT count(*)::int FROM visitor_support_messages WHERE created_at>=CURRENT_TIMESTAMP-INTERVAL '7 days'
 AND (delivery IN ('FAILED','UNKNOWN') OR (delivery='SENDING' AND created_at<CURRENT_TIMESTAMP-INTERVAL '10 minutes'))) AS failed
 FROM visitor_support_tickets t`;
  const limits = { ...visitorControls(), ...(await currentLimits(tx)) };
  const used = await tx.$queryRaw<
    { dimension: string; used: number }[]
  >`SELECT dimension,used FROM visitor_support_usage WHERE subject='' AND resets_at>CURRENT_TIMESTAMP`;
  const budgets = (["tickets", "notices", "preview"] as const).map((key) => ({
    key,
    used: used.find((row) => row.dimension === key)?.used ?? 0,
    limit: limits[key],
  }));
  return { summary, mode: limits.mode, budgets };
}
