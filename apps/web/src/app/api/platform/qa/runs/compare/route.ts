import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { compareQaRuns } from "@/server/qa/control-center/runs.service";

export const runtime = "nodejs";
const schema = z.object({ before: z.string().uuid(), after: z.string().uuid() });
export const GET = (request: Request) => withQaApi((actor) => {
  const query = new URL(request.url).searchParams;
  const input = schema.parse({ before: query.get("before"), after: query.get("after") });
  return compareQaRuns({ actor, beforeRunId: input.before, afterRunId: input.after });
}, request);
