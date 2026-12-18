import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { retryQaRun } from "@/server/qa/control-center/runs.service";

export const runtime = "nodejs";
const retrySchema = z.object({ idempotencyKey: z.string().uuid() });
export const POST = (request: Request, { params }: { params: Promise<{ runId: string }> }) => withQaApi(async (actor, req) => {
  const { runId } = await params;
  const body = await parseJsonRequest(req, retrySchema);
  return retryQaRun({ actor, runId: z.string().uuid().parse(runId), idempotencyKey: body.idempotencyKey });
}, request);
