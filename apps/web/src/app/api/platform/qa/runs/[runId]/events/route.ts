import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { getQaRunEvents } from "@/server/qa/control-center/runs.service";

export const runtime = "nodejs";
export const GET = (request: Request, { params }: { params: Promise<{ runId: string }> }) => withQaApi(async (actor) => {
  const { runId } = await params;
  const query = new URL(request.url).searchParams;
  const afterSequence = z.coerce.number().int().min(0).default(0).parse(query.get("after") ?? undefined);
  return getQaRunEvents({ actor, runId: z.string().uuid().parse(runId), afterSequence });
}, request);
