import { withQaApi } from "@/server/qa/control-center/qa-api";
import { getQaDashboard } from "@/server/qa/control-center/dashboard.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = (request: Request) => withQaApi((actor) => getQaDashboard(actor), request);
