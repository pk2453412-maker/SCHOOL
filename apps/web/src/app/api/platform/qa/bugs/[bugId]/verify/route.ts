import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { verifyQaBug } from "@/server/qa/control-center/data.service";

export const runtime = "nodejs";
const schema = z.object({ runId: z.string().uuid() }).strict();
export const POST = (request: Request, { params }: { params: Promise<{ bugId: string }> }) => withQaApi(async (actor, req) => {
  const { bugId } = await params;
  const body = await parseJsonRequest(req, schema);
  return verifyQaBug(actor, z.string().uuid().parse(bugId), body.runId);
}, request);
