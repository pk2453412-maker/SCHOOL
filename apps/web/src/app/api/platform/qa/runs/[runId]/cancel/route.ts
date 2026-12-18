import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { cancelQaRun } from "@/server/qa/control-center/runs.service";

export const runtime = "nodejs";
export const POST = (request: Request, { params }: { params: Promise<{ runId: string }> }) => withQaApi(async (actor) => {
  const { runId } = await params;
  return cancelQaRun({ actor, runId: z.string().uuid().parse(runId) });
}, request);
