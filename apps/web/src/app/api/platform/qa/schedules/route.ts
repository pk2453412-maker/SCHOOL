import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { createQaSchedule, listQaSchedules } from "@/server/qa/control-center/schedules.service";
import { QA_PROFILE_IDS } from "@/server/qa/control-center/profile-registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const scheduleSchema = z.object({
  name: z.string().trim().min(3).max(160),
  profileId: z.enum(QA_PROFILE_IDS),
  cronExpression: z.string().trim().min(9).max(100),
  timezone: z.string().trim().min(1).max(80),
  enabled: z.boolean().optional(),
  notifyOnFailure: z.boolean().optional(),
}).strict();

export const GET = (request: Request) => withQaApi((actor) => listQaSchedules(actor), request);

export const POST = (request: Request) => withQaApi(async (actor, req) => {
  const body = await parseJsonRequest(req, scheduleSchema);
  return createQaSchedule(actor, body);
}, request);
