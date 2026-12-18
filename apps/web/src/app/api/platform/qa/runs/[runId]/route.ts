import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { getQaRun } from "@/server/qa/control-center/runs.service";

export const runtime = "nodejs";
export const GET = (request: Request, { params }: { params: Promise<{ runId: string }> }) => withQaApi(async (actor) => {
  const { runId } = await params;
  return getQaRun({ actor, runId: z.string().uuid().parse(runId) });
}, request);
