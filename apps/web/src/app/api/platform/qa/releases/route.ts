import { withQaApi } from "@/server/qa/control-center/qa-api";
import { createQaReleaseReport, getQaReleaseReadiness } from "@/server/qa/control-center/dashboard.service";
import { listQaReleaseReports } from "@/server/qa/control-center/data.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = (request: Request) => withQaApi(async (actor) => ({ readiness: await getQaReleaseReadiness(actor), reports: await listQaReleaseReports(actor) }), request);
export const POST = (request: Request) => withQaApi((actor) => createQaReleaseReport(actor), request);
