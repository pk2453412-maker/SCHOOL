import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { deleteQaSchedule, updateQaSchedule } from "@/server/qa/control-center/schedules.service";
import { QA_PROFILE_IDS } from "@/server/qa/control-center/profile-registry";

export const runtime = "nodejs";
const paramsSchema = z.string().uuid();
const patchSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  profileId: z.enum(QA_PROFILE_IDS).optional(),
  cronExpression: z.string().trim().min(9).max(100).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  enabled: z.boolean().optional(),
  notifyOnFailure: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one schedule field is required.");

export const PATCH = (request: Request, context: { params: Promise<{ scheduleId: string }> }) => withQaApi(async (actor, req) => {
  const { scheduleId } = await context.params;
  return updateQaSchedule(actor, paramsSchema.parse(scheduleId), await parseJsonRequest(req, patchSchema));
}, request);

export const DELETE = (request: Request, context: { params: Promise<{ scheduleId: string }> }) => withQaApi(async (actor) => {
  const { scheduleId } = await context.params;
  return deleteQaSchedule(actor, paramsSchema.parse(scheduleId));
}, request);
