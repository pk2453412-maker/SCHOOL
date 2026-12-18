import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { reviewQaReleaseReport } from "@/server/qa/control-center/dashboard.service";

export const runtime = "nodejs";
const reportIdSchema = z.string().uuid();
const reviewSchema = z.object({ decision: z.enum(["APPROVE", "REJECT"]), notes: z.string().trim().min(10).max(2_000) }).strict();

export const POST = (request: Request, context: { params: Promise<{ reportId: string }> }) => withQaApi(async (actor, req) => {
  const { reportId } = await context.params;
  const input = await parseJsonRequest(req, reviewSchema);
  return reviewQaReleaseReport(actor, reportIdSchema.parse(reportId), input);
}, request);
