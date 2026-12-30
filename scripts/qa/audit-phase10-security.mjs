import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const dbRequire = createRequire(path.resolve(repoRoot, "packages/database/package.json"));
const pg = dbRequire("pg");
const BASE_URL = process.env.QA_APP_ORIGIN || "http://127.0.0.1:3001";
const OUT_DIR = path.join(repoRoot, "qa-reports/security-review");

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

async function loginCookie(schoolCode, identifier, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ context: "school", schoolCode, identifier, password, deviceType: "WEB" }),
  });
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")].filter(Boolean);
  return { status: res.status, setCookies, cookieHeader: setCookies.map((c) => c.split(";")[0]).join("; ") };
}

async function main() {
  if (!BASE_URL.includes("127.0.0.1") && !BASE_URL.includes("localhost")) {
    throw new Error(`Refusing non-local target: ${BASE_URL}`);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const qaEnv = readEnvFile(path.join(repoRoot, ".env.test.local"));
  const accEnv = {
    ...readEnvFile(path.join(repoRoot, ".env.test.mobile-accounts")),
    ...readEnvFile(path.join(repoRoot, ".env.test.qa-accounts")),
  };

  // 1. Defensive HTTP Security Headers Audit (Public + Login + Auth API)
  const headerTargets = ["/", "/login", "/api/health"];
  const headerAudit = [];
  for (const p of headerTargets) {
    const r = await fetch(`${BASE_URL}${p}`);
    headerAudit.push({
      path: p,
      status: r.status,
      "x-frame-options": r.headers.get("x-frame-options"),
      "x-content-type-options": r.headers.get("x-content-type-options"),
      "content-security-policy": r.headers.get("content-security-policy"),
      "strict-transport-security": r.headers.get("strict-transport-security"),
      "referrer-policy": r.headers.get("referrer-policy"),
      "permissions-policy": r.headers.get("permissions-policy"),
      "x-powered-by": r.headers.get("x-powered-by"),
    });
  }

  // 2. Cookie Configuration & Auth Protection Audit (No raw tokens saved in report!)
  const sunriseAuth = await loginCookie(
    accEnv.SUNRISE_SCHOOL_ADMIN_CODE || "SPS-DEMO-001",
    accEnv.SUNRISE_SCHOOL_ADMIN_EMAIL,
    accEnv.SUNRISE_SCHOOL_ADMIN_PASSWORD,
  );
  const gvAuth = await loginCookie(
    accEnv.GREENVALLEY_SCHOOL_ADMIN_CODE || "DEMO-GREENVALLEY",
    accEnv.GREENVALLEY_SCHOOL_ADMIN_EMAIL,
    accEnv.GREENVALLEY_SCHOOL_ADMIN_PASSWORD,
  );

  const redactedCookies = sunriseAuth.setCookies.map((c) => {
    const parts = c.split(";").map((s) => s.trim());
    const [name] = parts[0].split("=");
    return { name, attributes: parts.slice(1) };
  });

  // 3. Unauthenticated Access Denial & Cross-Tenant Authorization Probes (Defensive)
  const unauthStudents = await fetch(`${BASE_URL}/api/v1/school/students`);
  const unauthAdmin = await fetch(`${BASE_URL}/api/v1/platform/company/schools`);
  const unauthPartner = await fetch(`${BASE_URL}/api/v1/partner/profile`);

  // Cross-tenant check: fetch Sunrise students, verify GreenValley admin gets 404/403 when requesting Sunrise student ID
  let crossTenantDeniedStatus = null;
  let crossTenantLeak = false;
  if (sunriseAuth.status === 200 && gvAuth.status === 200) {
    const srListRes = await fetch(`${BASE_URL}/api/v1/school/students`, {
      headers: { Cookie: sunriseAuth.cookieHeader },
    });
    const srJson = await srListRes.json().catch(() => ({}));
    const srStu = (srJson.data?.students || srJson.data?.items || [])[0];
    if (srStu?.id) {
      const probeRes = await fetch(`${BASE_URL}/api/v1/school/students/${srStu.id}`, {
        headers: { Cookie: gvAuth.cookieHeader },
      });
      crossTenantDeniedStatus = probeRes.status;
      crossTenantLeak = probeRes.status === 200;
    }
  }

  // Student RBAC check: student trying admin/finance route
  const stuAuth = await loginCookie(
    accEnv.SUNRISE_STUDENT_CODE || "SPS-DEMO-001",
    accEnv.SUNRISE_STUDENT_EMAIL,
    accEnv.SUNRISE_STUDENT_PASSWORD,
  );
  const stuOnFinance =
    stuAuth.status === 200
      ? (await fetch(`${BASE_URL}/api/v1/school/finance/dashboard`, { headers: { Cookie: stuAuth.cookieHeader } })).status
      : null;

  // 4. Password Storage Algorithm Inspection in QA PostgreSQL (Never prints hashes!)
  let passwordHashSchemes = [];
  const authDbUrl = qaEnv.QA_AUTH_DATABASE_URL || qaEnv.QA_MIGRATION_DATABASE_URL;
  if (authDbUrl?.includes("arclivo_qa")) {
    const pool = new pg.Pool({ connectionString: authDbUrl });
    try {
      const res = await pool.query(`
        SELECT password_algorithm, split_part(password_hash, '$', 2) AS hash_prefix, count(*)::int AS count
        FROM auth_credentials
        WHERE password_hash IS NOT NULL
        GROUP BY 1, 2
      `);
      passwordHashSchemes = res.rows;
    } catch (e) {
      passwordHashSchemes = [{ error: String(e.message || e) }];
    } finally {
      await pool.end();
    }
  }

  // 5. OWASP ZAP Safe Mode Passive Baseline Scan (Dockerized, NO active attack flags)
  let zapResult = { executed: false, exitCode: null, summary: "", reportHtml: null, reportJson: null };
  try {
    const zapTarget = BASE_URL.replace("127.0.0.1", "host.docker.internal").replace("localhost", "host.docker.internal");
    const out = execFileSync(
      "docker",
      [
        "run",
        "--rm",
        "-v",
        `${OUT_DIR}:/zap/wrk:rw`,
        "ghcr.io/zaproxy/zaproxy:stable",
        "zap-baseline.py",
        "-t",
        `${zapTarget}/login`,
        "-m",
        "1",
        "-J",
        "zap-passive-report.json",
        "-r",
        "zap-passive-report.html",
        "-I",
      ],
      { encoding: "utf8", timeout: 240_000, stdio: "pipe" },
    );
    zapResult = {
      executed: true,
      exitCode: 0,
      summary: out.slice(-2000),
      reportHtml: "qa-reports/security-review/zap-passive-report.html",
      reportJson: "qa-reports/security-review/zap-passive-report.json",
    };
  } catch (err) {
    zapResult = {
      executed: true,
      exitCode: typeof err.status === "number" ? err.status : 1,
      summary: String(err.stdout || err.message || "").slice(-2000),
      reportHtml: fs.existsSync(path.join(OUT_DIR, "zap-passive-report.html")) ? "qa-reports/security-review/zap-passive-report.html" : null,
      reportJson: fs.existsSync(path.join(OUT_DIR, "zap-passive-report.json")) ? "qa-reports/security-review/zap-passive-report.json" : null,
    };
  }

  const output = {
    generatedAt: new Date().toISOString(),
    target: BASE_URL,
    headerAudit,
    cookieAttributes: redactedCookies,
    authGuards: {
      unauthStudentsStatus: unauthStudents.status,
      unauthPlatformSchoolsStatus: unauthAdmin.status,
      unauthPartnerProfileStatus: unauthPartner.status,
      crossTenantStudentProbeStatus: crossTenantDeniedStatus,
      crossTenantLeak,
      studentAccessToFinanceStatus: stuOnFinance,
    },
    passwordHashSchemes,
    zapResult,
  };

  fs.writeFileSync(path.join(OUT_DIR, "phase10-security-audit.json"), JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
