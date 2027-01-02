import "server-only";
import { Prisma } from "@arclivo/database/client";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { platformTx } from "@/server/marketing/sales-crm.service";
import { getPlatformProfile } from "./platform-reporting.service";
import { z } from "zod";
export class OverviewDenied extends Error {}
export class InvalidSchoolFilter extends Error {}
export const overviewFilter = z.object({
  days: z.enum(["1", "7", "30"]).catch("7"),
  audience: z.enum(["all", "visitor", "owner", "admin"]).catch("all"),
  evidence: z.enum(["all", "server", "client"]).catch("all"),
  school: z.union([z.uuid(), z.literal("")]).default(""),
  page: z.coerce.number().int().min(0).max(10000).catch(0),
  conversation: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional()
    .catch(undefined),
});
export type ActivityRow = {
  id: string;
  conversation: string;
  audience: string;
  school_id: string | null;
  evidence: string;
  kind: string;
  outcome: string;
  source: string;
  topic: string;
  turn: string;
  role_guide: string;
  language: string;
  duration: number;
  question: string;
  answer: string;
  created_at: Date;
};
export async function aiOverview(query: unknown) {
  const actor = await getVerifiedPlatformActor();
  if (!actor || (await getPlatformProfile(actor)).role !== "Admin") throw new OverviewDenied();
  const parsed = overviewFilter.safeParse(query);
  if (!parsed.success) throw new InvalidSchoolFilter();
  const filter = parsed.data;
  return platformTx(actor, async (tx) => {
    const permission = await authorizePlatformPermissionInTransaction(tx, {
      actor,
      permission: "platform.support.view_analytics",
    });
    if (!permission.allowed || permission.scope !== "PLATFORM") throw new OverviewDenied();
    const where = Prisma.sql`created_at>=now()-make_interval(days=>${Number(filter.days)})
   AND (${filter.audience}='all' OR audience=${filter.audience})
   AND (${filter.evidence}='all' OR evidence=${filter.evidence})
   AND (${filter.school}='' OR school_id::text=${filter.school})`;
    const [stats] = await tx.$queryRaw<
      {
        conversations: number;
        questions: number;
        answers: number;
        gemini: number;
        fallback: number;
        actions: number;
        failed: number;
        helpful: number;
        unresolved: number;
        response: number | null;
      }[]
    >(Prisma.sql`
   SELECT count(distinct conversation)::int conversations,
   count(*) FILTER(WHERE evidence='client' AND kind IN ('question','image'))::int questions,
   count(*) FILTER(WHERE evidence='client' AND kind='answer')::int answers,
   count(*) FILTER(WHERE evidence='server' AND kind='gemini' AND outcome='answered')::int gemini,
   count(*) FILTER(WHERE evidence='server' AND kind='gemini' AND source='fallback')::int fallback,
   count(*) FILTER(WHERE evidence='server' AND kind='confirm' AND outcome='completed')::int actions,
   count(*) FILTER(WHERE evidence='server' AND outcome='failed')::int failed,
   count(*) FILTER(WHERE kind='feedback' AND outcome='helpful')::int helpful,
   count(*) FILTER(WHERE kind='feedback' AND outcome IN ('unresolved','unmatched'))::int unresolved,
   round(avg(duration) FILTER(WHERE evidence='server' AND kind='gemini'))::int response
   FROM assistant_activity WHERE ${where}`);
    const conversations = await tx.$queryRaw<
      {
        conversation: string;
        audience: string;
        school: string | null;
        events: number;
        questions: number;
        updated: Date;
        topic: string;
      }[]
    >(Prisma.sql`
   SELECT conversation,max(audience) audience,max(school_id::text) school,count(*)::int events,
    count(*) FILTER(WHERE kind IN ('question','image') AND evidence='client')::int questions,
    max(created_at) updated,(array_agg(topic ORDER BY created_at DESC) FILTER(WHERE topic<>''))[1] topic
   FROM assistant_activity WHERE ${where} GROUP BY conversation
   ORDER BY max(created_at) DESC,conversation LIMIT 26 OFFSET ${filter.page * 25}`);
    const events = filter.conversation
      ? await tx.$queryRaw<ActivityRow[]>(Prisma.sql`
   WITH recent AS (
     SELECT * FROM assistant_activity WHERE ${where} AND conversation=${filter.conversation}
     ORDER BY created_at DESC,id DESC LIMIT 200
   )
   SELECT * FROM recent
   -- Requests for a turn can reach the server in any order. Leave tools and feedback independent.
   ORDER BY min(created_at) OVER (PARTITION BY CASE
     WHEN turn<>'' AND kind IN ('question','image','gemini','answer') THEN turn
     ELSE 'event:' || id::text END),
     CASE kind WHEN 'question' THEN 0 WHEN 'image' THEN 0 WHEN 'gemini' THEN 1 ELSE 2 END,
     created_at,id`)
      : [];
    const recent = await tx.$queryRaw<ActivityRow[]>(Prisma.sql`
   SELECT * FROM assistant_activity WHERE ${where} AND evidence='server'
   ORDER BY created_at DESC,id DESC LIMIT 12`);
    return {
      stats,
      conversations: conversations.slice(0, 25),
      more: conversations.length > 25,
      events,
      recent,
      filter,
    };
  });
}
