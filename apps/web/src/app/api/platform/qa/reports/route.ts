import { z } from "zod";
import { getQaDashboard, getQaCoverage } from "@/server/qa/control-center/dashboard.service";
import { listQaBugs, listQaResults } from "@/server/qa/control-center/data.service";
import { listQaRuns } from "@/server/qa/control-center/runs.service";
import { withQaApi } from "@/server/qa/control-center/qa-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reportTypes = ["summary", "roles", "modules", "coverage", "failed-tests", "visual", "documents", "accessibility", "bugs", "run-history", "release-readiness"] as const;

export const GET = (request: Request) => withQaApi(async (actor) => {
  const type = z.enum(reportTypes).parse(new URL(request.url).searchParams.get("type") ?? "summary");
  const dashboard = await getQaDashboard(actor);
  const report: Record<string, unknown> = {
    reportType: type,
    generatedAt: new Date().toISOString(),
    sourceRevision: dashboard.currentBuildRevision,
    environment: dashboard.environment.targetLabel,
    limitations: dashboard.releaseReadiness.blockers,
  };
  if (type === "summary") report.data = dashboard;
  if (type === "roles") report.data = dashboard.roleHealth;
  if (type === "modules") report.data = dashboard.moduleHealth;
  if (type === "coverage") report.data = await getQaCoverage(actor);
  if (type === "release-readiness") report.data = dashboard.releaseReadiness;
  if (type === "run-history") {
    const result = await listQaRuns({ actor, page: 0, pageSize: 100 });
    report.data = result.items;
    report.total = result.total;
    report.truncated = result.total > result.items.length;
  }
  if (type === "bugs") {
    const result = await listQaBugs(actor, { page: 0, pageSize: 100 });
    report.data = result.items;
    report.total = result.total;
    report.truncated = result.total > result.items.length;
  }
  if (["failed-tests", "visual", "documents", "accessibility"].includes(type)) {
    const testType = type === "visual" ? "VISUAL_FOUNDATION" : type === "documents" ? "DOCUMENT" : type === "accessibility" ? "ACCESSIBILITY_SOURCE" : undefined;
    const limit = 5_000;
    const first = await listQaResults(actor, { ...(testType ? { testType } : {}), ...(type === "failed-tests" ? { status: "FAILED" } : {}), page: 0, pageSize: 100 });
    const pages = Math.min(Math.ceil(first.total / 100), Math.ceil(limit / 100));
    const all = [...first.items];
    for (let page = 1; page < pages; page += 1) {
      const next = await listQaResults(actor, { ...(testType ? { testType } : {}), ...(type === "failed-tests" ? { status: "FAILED" } : {}), page, pageSize: 100 });
      all.push(...next.items);
    }
    report.data = all;
    report.total = first.total;
    report.truncated = first.total > all.length;
  }
  const fileName = `arclivo-qa-${type}-${new Date().toISOString().slice(0, 10)}.json`;
  return new Response(JSON.stringify(report, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${fileName}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}, request);
