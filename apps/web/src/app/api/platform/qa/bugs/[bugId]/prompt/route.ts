import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { getQaBugRepairPrompt } from "@/server/qa/control-center/data.service";

export const runtime = "nodejs";
export const POST = (request: Request, { params }: { params: Promise<{ bugId: string }> }) => withQaApi(async (actor) => {
  const { bugId } = await params;
  return getQaBugRepairPrompt(actor, z.string().uuid().parse(bugId));
}, request);
