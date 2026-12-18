import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { getQaQualityTrends } from "@/server/qa/control-center/continuous.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const querySchema = z.object({
  days: z.coerce.number().int().min(7).max(365).default(90),
  groupBy: z.enum(["day", "week", "month"]).default("week"),
  profileId: z.string().max(80).optional(),
  moduleKey: z.string().max(120).optional(),
  roleKey: z.string().max(80).optional(),
  buildIdentifier: z.string().max(80).optional(),
});

export const GET = (request: Request) => withQaApi((actor) => {
  const query = new URL(request.url).searchParams;
  return getQaQualityTrends(actor, querySchema.parse({
    days: query.get("days") ?? undefined,
    groupBy: query.get("groupBy") ?? undefined,
    profileId: query.get("profileId") ?? undefined,
    moduleKey: query.get("moduleKey") ?? undefined,
    roleKey: query.get("roleKey") ?? undefined,
    buildIdentifier: query.get("buildIdentifier") ?? undefined,
  }));
}, request);
