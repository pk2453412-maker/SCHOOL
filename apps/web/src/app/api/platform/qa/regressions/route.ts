import { withQaApi } from "@/server/qa/control-center/qa-api";
import { getQaRegressions } from "@/server/qa/control-center/continuous.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: Request) => withQaApi((actor) => getQaRegressions(actor), request);
