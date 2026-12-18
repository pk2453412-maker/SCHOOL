import { z } from "zod";
import { withQaApi, parseJsonRequest } from "@/server/qa/control-center/qa-api";
import { updateBugSchema, updateQaBug } from "@/server/qa/control-center/data.service";

export const runtime = "nodejs";
export const PATCH = (request: Request, { params }: { params: Promise<{ bugId: string }> }) => withQaApi(async (actor, req) => {
  const { bugId } = await params;
  return updateQaBug(actor, z.string().uuid().parse(bugId), await parseJsonRequest(req, updateBugSchema));
}, request);
