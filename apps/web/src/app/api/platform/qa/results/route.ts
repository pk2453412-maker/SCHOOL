import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { listQaResults } from "@/server/qa/control-center/data.service";

export const runtime = "nodejs";
const querySchema = z.object({
  runId: z.string().uuid().optional(), status: z.string().max(24).optional(), testType: z.string().max(48).optional(),
  roleKey: z.string().max(80).optional(), moduleKey: z.string().max(120).optional(), browser: z.string().max(48).optional(),
  deviceProfile: z.string().max(80).optional(), search: z.string().max(160).optional(),
  severity: z.enum(["P0", "P1", "P2", "P3", "P4"]).optional(),
  minDurationMs: z.coerce.number().int().min(0).optional(), maxDurationMs: z.coerce.number().int().min(0).optional(),
  from: z.coerce.date().optional(), to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(0).default(0), pageSize: z.coerce.number().int().min(1).max(100).default(50),
}).refine((value) => value.minDurationMs === undefined || value.maxDurationMs === undefined || value.minDurationMs <= value.maxDurationMs);
export const GET = (request: Request) => withQaApi((actor) => {
  const query = new URL(request.url).searchParams;
  return listQaResults(actor, querySchema.parse(Object.fromEntries(query.entries())));
}, request);
