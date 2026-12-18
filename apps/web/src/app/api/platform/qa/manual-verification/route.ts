import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { getQaManualVerifications, updateQaManualVerification } from "@/server/qa/control-center/manual-verification.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const updateSchema = z.object({
  itemKey: z.string().min(1).max(80),
  status: z.enum(["PENDING", "BLOCKED", "VERIFIED"]),
  evidence: z.string().max(1_500).optional(),
  notes: z.string().max(1_500).optional(),
  reviewed: z.boolean().optional(),
}).strict();

export const GET = (request: Request) => withQaApi((actor) => getQaManualVerifications(actor), request);
export const POST = (request: Request) => withQaApi(async (actor, req) => updateQaManualVerification(actor, await parseJsonRequest(req, updateSchema)), request);
