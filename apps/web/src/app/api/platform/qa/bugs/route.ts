import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { createBugSchema, createQaBug, listQaBugs } from "@/server/qa/control-center/data.service";

export const runtime = "nodejs";
const querySchema = z.object({ status: z.string().max(32).optional(), severity: z.string().max(4).optional(), page: z.coerce.number().int().min(0).default(0), pageSize: z.coerce.number().int().min(1).max(100).default(50) });
export const GET = (request: Request) => withQaApi((actor) => {
  const query = new URL(request.url).searchParams;
  return listQaBugs(actor, querySchema.parse({ status: query.get("status") ?? undefined, severity: query.get("severity") ?? undefined, page: query.get("page") ?? undefined, pageSize: query.get("pageSize") ?? undefined }));
}, request);
export const POST = (request: Request) => withQaApi(async (actor, req) => createQaBug(actor, await parseJsonRequest(req, createBugSchema)), request);
