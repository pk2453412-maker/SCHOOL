import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { listQaNotifications, updateQaNotificationPreferences } from "@/server/qa/control-center/notifications.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const preferencesSchema = z.object({
  RUN_FAILED: z.boolean().optional(), RUN_INTERRUPTED: z.boolean().optional(), REGRESSION: z.boolean().optional(), RECURRING_ISSUE: z.boolean().optional(), RELEASE_BLOCKER: z.boolean().optional(),
  REPAIR_VERIFIED: z.boolean().optional(), SCHEDULED_COMPLETE: z.boolean().optional(), SCHEDULE_FAILED: z.boolean().optional(),
}).strict().refine((value) => Object.values(value).some((entry) => entry !== undefined));

export const GET = (request: Request) => withQaApi((actor) => listQaNotifications(actor), request);
export const PATCH = (request: Request) => withQaApi(async (actor, req) => updateQaNotificationPreferences(actor, await parseJsonRequest(req, preferencesSchema)), request);
