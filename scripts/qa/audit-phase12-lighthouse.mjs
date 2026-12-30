import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const BASE_URL = process.env.QA_APP_ORIGIN || "http://127.0.0.1:3001";
const OUT_DIR = path.join(repoRoot, "qa-reports/lighthouse");

function readEnvFile(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i <= 0) continue;
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    map[t.slice(0, i).trim()] = v;
  }
  return map;
}

async function getSchoolOwnerCookieHeader() {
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
  if (!res.ok) throw new Error(`Lighthouse auth failed: ${res.status}`);
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")].filter(Boolean);
  return cookies.map((c) => c.split(";")[0]).join("; ");
}

async function runLighthouseForUrl(chromePath, route, extraHeaders) {
  const slug = route === "/" ? "home" : route.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  const baseOut = path.join(OUT_DIR, `lh-${slug}`);
  const args = [
    path.join(repoRoot, "node_modules/lighthouse/cli/index.js"),
    `${BASE_URL}${route}`,
    "--output=json",
    "--output=html",
    `--output-path=${baseOut}`,
    "--preset=desktop",
    "--chrome-flags=--headless=new --no-sandbox --disable-gpu",
    "--only-categories=performance,accessibility,best-practices,seo",
    "--quiet",
  ];
  if (extraHeaders) {
    args.push(`--extra-headers=${JSON.stringify(extraHeaders)}`);
  }

  let execError = null;
  try {
    execFileSync(process.execPath, args, {
      env: { ...process.env, CHROME_PATH: chromePath },
      stdio: "pipe",
      timeout: 120_000,
    });
  } catch (e) {
    execError = String(e.message || e);
  }

  const jsonPath = `${baseOut}.report.json`;
  if (!fs.existsSync(jsonPath)) {
    return { route, error: execError || "Report JSON missing" };
  }
  const lhr = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const cats = lhr.categories || {};
  const audits = lhr.audits || {};
  return {
    route,
    finalDisplayedUrl: lhr.finalDisplayedUrl,
    scores: {
      performance: cats.performance?.score != null ? Math.round(cats.performance.score * 100) : null,
      accessibility: cats.accessibility?.score != null ? Math.round(cats.accessibility.score * 100) : null,
      bestPractices: cats["best-practices"]?.score != null ? Math.round(cats["best-practices"].score * 100) : null,
      seo: cats.seo?.score != null ? Math.round(cats.seo.score * 100) : null,
    },
    metrics: {
      fcpMs: audits["first-contentful-paint"]?.numericValue ? Math.round(audits["first-contentful-paint"].numericValue) : null,
      lcpMs: audits["largest-contentful-paint"]?.numericValue ? Math.round(audits["largest-contentful-paint"].numericValue) : null,
      cls: audits["cumulative-layout-shift"]?.numericValue ?? null,
      tbtMs: audits["total-blocking-time"]?.numericValue ? Math.round(audits["total-blocking-time"].numericValue) : null,
    },
    htmlReport: `qa-reports/lighthouse/lh-${slug}.report.html`,
    jsonReport: `qa-reports/lighthouse/lh-${slug}.report.json`,
  };
}

async function main() {
  if (!BASE_URL.includes("127.0.0.1") && !BASE_URL.includes("localhost")) {
    throw new Error(`Refusing non-local Lighthouse target: ${BASE_URL}`);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const chromePath = chromium.executablePath();
  if (!fs.existsSync(chromePath)) {
    throw new Error(`Playwright Chromium binary not found at ${chromePath}`);
  }

  const cookieHeader = await getSchoolOwnerCookieHeader();
  const publicRoutes = ["/", "/features", "/pricing", "/login"];
  const authRoutes = ["/portal/dashboard", "/portal/students"];

  const results = [];
  for (const r of publicRoutes) {
    results.push({ surface: "public", ...(await runLighthouseForUrl(chromePath, r, null)) });
  }
  for (const r of authRoutes) {
    results.push({ surface: "portal", ...(await runLighthouseForUrl(chromePath, r, { Cookie: cookieHeader })) });
  }

  const summary = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, modeNote: "Measured against local isolated Next.js QA server (dev runtime due to Next.js production TSC >6GB heap OOM on 16GB host)", results };
  fs.writeFileSync(path.join(OUT_DIR, "phase12-lighthouse-summary.json"), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
