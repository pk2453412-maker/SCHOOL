import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const BASE_URL = process.env.QA_APP_ORIGIN || "http://127.0.0.1:3001";
const K6_BIN = "C:\\Program Files\\k6\\k6.exe";
const STAGES = [5, 10, 25, 50, 100];

function readEnvFile(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx <= 0) continue;
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    map[trimmed.slice(0, idx).trim()] = val;
  }
  return map;
}

async function authenticateSchoolOwner() {
  const accEnv = {
    ...readEnvFile(path.join(repoRoot, ".env.test.mobile-accounts")),
    ...readEnvFile(path.join(repoRoot, ".env.test.qa-accounts")),
  };
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      context: "school",
      schoolCode: accEnv.SUNRISE_SCHOOL_OWNER_CODE || "SPS-DEMO-001",
      identifier: accEnv.SUNRISE_SCHOOL_OWNER_EMAIL,
      password: accEnv.SUNRISE_SCHOOL_OWNER_PASSWORD,
      deviceType: "WEB",
    }),
  });
  if (!res.ok) {
    throw new Error(`k6 auth login failed: ${res.status} ${await res.text()}`);
  }
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")].filter(Boolean);
  const cookieHeader = setCookie.map((c) => c.split(";")[0]).join("; ");
  if (!cookieHeader.includes("arclivo_")) {
    // Check fallback all cookie headers
    return cookieHeader || "";
  }
  return cookieHeader;
}

async function getPgConnections() {
  try {
    const out = execFileSync(
      "docker",
      ["exec", "arclivo-qa-qa-postgres-1", "psql", "-U", "postgres", "-d", "arclivo_qa", "-t", "-A", "-c", "SELECT count(*) FROM pg_stat_activity WHERE datname='arclivo_qa';"],
      { encoding: "utf8", timeout: 5000 },
    ).trim();
    return Number(out) || null;
  } catch {
    return null;
  }
}

async function sampleHostStats() {
  const totalMemMb = Math.round(os.totalmem() / (1024 * 1024));
  const freeMemMb = Math.round(os.freemem() / (1024 * 1024));
  const usedMemPct = Math.round(((totalMemMb - freeMemMb) / totalMemMb) * 1000) / 10;
  const pgConns = await getPgConnections();
  return { totalMemMb, freeMemMb, usedMemPct, pgActiveConns: pgConns };
}

async function main() {
  if (!BASE_URL.includes("127.0.0.1") && !BASE_URL.includes("localhost")) {
    throw new Error(`Refusing non-local k6 target: ${BASE_URL}`);
  }
  const k6OutDir = path.join(repoRoot, "qa-reports/k6");
  fs.mkdirSync(k6OutDir, { recursive: true });

  const cookieHeader = await authenticateSchoolOwner();
  const stageReports = [];
  let stopTriggered = false;
  let stopReason = "";

  for (const vus of STAGES) {
    if (stopTriggered) {
      stageReports.push({
        vus,
        status: "STOPPED_SKIPPED",
        reason: stopReason,
      });
      continue;
    }

    const summaryPath = path.join(k6OutDir, `stage-${vus}vu.json`);
    const beforeStats = await sampleHostStats();
    let exitCode = 0;
    let stderr = "";
    try {
      execFileSync(
        K6_BIN,
        [
          "run",
          "--summary-export",
          summaryPath,
          "-e",
          `BASE_URL=${BASE_URL}`,
          "-e",
          `TARGET_VUS=${vus}`,
          "-e",
          "STAGE_DURATION=12s",
          "-e",
          `COOKIE_HEADER=${cookieHeader}`,
          path.join(repoRoot, "scripts/k6/audit-staged.js"),
        ],
        { encoding: "utf8", timeout: 120_000, stdio: "pipe" },
      );
    } catch (err) {
      exitCode = typeof err.status === "number" ? err.status : 1;
      stderr = String(err.stderr || err.message || "");
    }
    const afterStats = await sampleHostStats();

    let metrics = {};
    if (fs.existsSync(summaryPath)) {
      metrics = JSON.parse(fs.readFileSync(summaryPath, "utf8")).metrics || {};
    }
    const dur = metrics.http_req_duration || {};
    const failed = metrics.http_req_failed || {};
    const reqs = metrics.http_reqs || {};
    const biz = metrics.business_check_ok || {};

    const failedRate = typeof failed.value === "number" ? failed.value : (failed.passes != null ? failed.value : null);
    const bizRate = typeof biz.value === "number" ? biz.value : null;
    const p95 = typeof dur["p(95)"] === "number" ? dur["p(95)"] : null;
    const avg = typeof dur.avg === "number" ? dur.avg : null;
    const p90 = typeof dur["p(90)"] === "number" ? dur["p(90)"] : null;
    const max = typeof dur.max === "number" ? dur.max : null;
    const rps = typeof reqs.rate === "number" ? reqs.rate : null;

    // Health check & stop condition evaluation (abort progression if failed > 5% or k6 hard aborted or p95 > 10000ms)
    const healthRes = await fetch(`${BASE_URL}/api/health`).catch(() => null);
    const serverHealthy = Boolean(healthRes && healthRes.ok);
    const hardDegradation =
      !serverHealthy ||
      (failedRate !== null && failedRate > 0.05) ||
      exitCode === 108 ||
      (p95 !== null && p95 > 10_000);

    stageReports.push({
      vus,
      exitCode,
      serverHealthy,
      rps: rps !== null ? Number(rps.toFixed(2)) : null,
      avgMs: avg !== null ? Number(avg.toFixed(2)) : null,
      p90Ms: p90 !== null ? Number(p90.toFixed(2)) : null,
      p95Ms: p95 !== null ? Number(p95.toFixed(2)) : null,
      maxMs: max !== null ? Number(max.toFixed(2)) : null,
      failedPct: failedRate !== null ? Number((failedRate * 100).toFixed(2)) : null,
      businessCheckPct: bizRate !== null ? Number((bizRate * 100).toFixed(2)) : null,
      targetP95Passed: p95 !== null ? p95 < 500 : false,
      targetFailedPassed: failedRate !== null ? failedRate < 0.01 : false,
      targetBizPassed: bizRate !== null ? bizRate > 0.99 : false,
      beforeStats,
      afterStats,
      note: stderr ? stderr.slice(0, 300) : undefined,
    });

    if (hardDegradation) {
      stopTriggered = true;
      stopReason = `Auto-stop triggered after ${vus} VUs: serverHealthy=${serverHealthy}, failedRate=${failedRate}, p95=${p95}ms, exitCode=${exitCode}`;
    }
  }

  const outJson = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, stages: stageReports, stopTriggered, stopReason };
  fs.writeFileSync(path.join(k6OutDir, "phase11-k6-summary.json"), JSON.stringify(outJson, null, 2));

  const htmlRows = stageReports
    .map((s) =>
      s.status === "STOPPED_SKIPPED"
        ? `<tr><td>${s.vus} VUs</td><td colspan="9">STOPPED BY AUTO-GUARD (${s.reason})</td></tr>`
        : `<tr><td>${s.vus} VUs</td><td>${s.rps ?? "-"}</td><td>${s.avgMs ?? "-"} ms</td><td>${s.p90Ms ?? "-"} ms</td><td>${s.p95Ms ?? "-"} ms</td><td>${s.maxMs ?? "-"} ms</td><td>${s.failedPct ?? "-"}%</td><td>${s.businessCheckPct ?? "-"}%</td><td>${s.afterStats?.usedMemPct ?? "-"}%</td><td>${s.afterStats?.pgActiveConns ?? "-"}</td></tr>`,
    )
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Arclivo QA - k6 Performance Report</title>
<style>body{font-family:system-ui,sans-serif;max-width:1100px;margin:2rem auto;padding:0 1rem;color:#111}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f4f6f8}</style>
</head>
<body>
<h1>Phase 11 — Grafana k6 Controlled Load Test Report</h1>
<p><strong>Target:</strong> ${BASE_URL} (Isolated QA Server &amp; Database) | <strong>Generated:</strong> ${outJson.generatedAt}</p>
<p><strong>Provisional Targets:</strong> API p95 &lt; 500ms | Failed requests &lt; 1% | Business checks &gt; 99%</p>
<table>
<thead><tr><th>Stage</th><th>RPS</th><th>Avg</th><th>p90</th><th>p95</th><th>Max</th><th>Failed %</th><th>Checks %</th><th>Host RAM %</th><th>PG Conns</th></tr></thead>
<tbody>${htmlRows}</tbody>
</table>
</body></html>`;
  fs.writeFileSync(path.join(k6OutDir, "phase11-performance-report.html"), html);
  console.log(JSON.stringify(outJson, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
