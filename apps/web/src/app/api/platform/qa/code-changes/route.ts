import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { getQaChangePlan, queueQaChangePlan } from "@/server/qa/control-center/continuous.service";
import { QA_EXECUTION_LEVELS } from "@/server/qa/control-center/change-selection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const shaSchema = z.string().regex(/^[a-f0-9]{7,40}$/i);
const querySchema = z.object({ base: shaSchema.optional(), head: shaSchema.optional(), level: z.enum(QA_EXECUTION_LEVELS) })
  .refine((value) => Boolean(value.base) === Boolean(value.head), "Base and head commit IDs must be supplied together.");

function queryInput(request: Request) {
  const query = new URL(request.url).searchParams;
  const input = querySchema.parse({ base: query.get("base") ?? undefined, head: query.get("head") ?? undefined, level: query.get("level") ?? "CHANGED_MODULE" });
  return { ...(input.base ? { baseSha: input.base, headSha: input.head } : {}), level: input.level };
}

export const GET = (request: Request) => withQaApi((actor) => getQaChangePlan(actor, queryInput(request)), request);

export const POST = (request: Request) => withQaApi((actor) => queueQaChangePlan(actor, queryInput(request)), request);
