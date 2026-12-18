import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { getQaRunStatus } from "@/server/qa/control-center/runs.service";

export const runtime = "nodejs";
export const GET = (request: Request, { params }: { params: Promise<{ runId: string }> }) => withQaApi(async (actor) => {
  const { runId } = await params;
  return getQaRunStatus({ actor, runId: z.string().uuid().parse(runId) });
}, request);
