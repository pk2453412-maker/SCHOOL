import { withQaApi } from "@/server/qa/control-center/qa-api";
import { requireQaPermission } from "@/server/qa/control-center/qa-access";
import { listQaExecutionProfiles } from "@/server/qa/control-center/profile-registry";

export const runtime = "nodejs";
export const GET = (request: Request) => withQaApi(async (actor) => {
  await requireQaPermission(actor, "view");
  return listQaExecutionProfiles();
}, request);
