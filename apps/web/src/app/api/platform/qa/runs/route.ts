import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { startQaRun, listQaRuns } from "@/server/qa/control-center/runs.service";
import { qaProfileRequestSchema } from "@/server/qa/control-center/profile-registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const querySchema = z.object({ page: z.coerce.number().int().min(0).default(0), pageSize: z.coerce.number().int().min(1).max(100).default(30), status: z.string().max(40).optional(), profileId: z.string().max(80).optional() });

export const GET = (request: Request) => withQaApi((actor) => {
  const query = new URL(request.url).searchParams;
  return listQaRuns({ actor, ...querySchema.parse({ page: query.get("page") ?? undefined, pageSize: query.get("pageSize") ?? undefined, status: query.get("status") ?? undefined, profileId: query.get("profileId") ?? undefined }) });
}, request);

export const POST = (request: Request) => withQaApi(async (actor, req) => {
  const body = await parseJsonRequest(req, qaProfileRequestSchema);
  return startQaRun({ actor, ...body });
}, request);
