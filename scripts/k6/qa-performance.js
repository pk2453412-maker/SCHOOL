import http from "k6/http";
import { check } from "k6";
import { Trend } from "k6/metrics";

const baseUrl = __ENV.K6_BASE_URL ?? "";
const profile = __ENV.K6_PROFILE ?? "smoke";
const vuCount = Number(__ENV.K6_VUS ?? "5");
const duration = __ENV.K6_DURATION ?? "30s";

http.setResponseCallback(http.expectedStatuses(200, 401));

const thresholds = {
  http_req_failed: ["rate<0.01"],
  checks: ["rate>0.99"],
  http_req_duration: ["p(95)<2500", "p(99)<5000"],
  login_duration_ms: ["p(95)<4000", "p(99)<8000"],
  erp_read_duration_ms: ["p(95)<2000", "p(99)<4000"],
};

export const options = profile === "spike"
  ? {
      scenarios: {
        spike: {
          executor: "ramping-vus",
          startVUs: 5,
          stages: [
            { duration: "15s", target: 5 },
            { duration: "5s", target: 40 },
            { duration: "30s", target: 40 },
            { duration: "10s", target: 5 },
          ],
        },
      },
      summaryTrendStats: ["avg", "min", "med", "max", "p(90)", "p(95)", "p(99)"],
      thresholds,
    }
  : {
  vus: vuCount,
  duration,
  summaryTrendStats: ["avg", "min", "med", "max", "p(90)", "p(95)", "p(99)"],
  thresholds,
};

const loginDuration = new Trend("login_duration_ms", true);
const authDuration = new Trend("auth_me_duration_ms", true);
const erpReadDuration = new Trend("erp_read_duration_ms", true);
const publicDuration = new Trend("public_page_duration_ms", true);

function jsonBody(response) {
  try {
    return response.json();
  } catch {
    return {};
  }
}

function sessionCookie(response) {
  const values = response.cookies?.arclivo_session ?? [];
  if (values.length && values[0].value) return values[0].value;
  const header = response.headers?.["Set-Cookie"] ?? "";
  const match = /(?:^|[,;]\s*)arclivo_session=([^;]+)/.exec(String(header));
  return match?.[1] ?? "";
}

function authenticate(role) {
  const credentials = {
    context: role.context,
    identifier: role.identifier,
    password: role.password,
  };
  let response;
  if (role.context === "school") {
    credentials.schoolCode = role.schoolCode;
    credentials.deviceType = "ANDROID";
    credentials.deviceName = "k6 isolated QA";
    credentials.deviceKeyId = `arclivo-k6-${role.key.toLowerCase().padEnd(20, "0")}`;
    response = http.post(`${baseUrl}/api/v1/mobile/auth/login`, JSON.stringify(credentials), {
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      tags: { name: "POST /api/v1/mobile/auth/login", role: role.key },
      timeout: "30s",
    });
  } else {
    credentials.deviceType = "WEB";
    response = http.post(`${baseUrl}/api/auth/login`, JSON.stringify(credentials), {
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      tags: { name: "POST /api/auth/login", role: role.key },
      timeout: "30s",
    });
  }
  loginDuration.add(response.timings.duration, { role: role.key });
  let body = jsonBody(response);

  if (role.context === "platform" && response.status === 401 && body.requiresTwoFactor) {
    const code = __ENV.K6_TOTP_CODE;
    if (!code) throw new Error(`${role.key} requires 2FA but the local QA TOTP is unavailable`);
    response = http.post(
      `${baseUrl}/api/auth/two-factor`,
      JSON.stringify({ challengeToken: body.challengeToken, code }),
      {
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        tags: { name: "POST /api/auth/two-factor", role: role.key },
        timeout: "30s",
      },
    );
    loginDuration.add(response.timings.duration, { role: role.key, stage: "two-factor" });
    body = jsonBody(response);
  }

  if (response.status !== 200) {
    throw new Error(`${role.key} fixture login failed with HTTP ${response.status}`);
  }
  if (role.context === "school") {
    const accessToken = body.data?.tokens?.accessToken ?? body.data?.accessToken ?? body.tokens?.accessToken;
    if (!accessToken) throw new Error(`${role.key} login returned no access token`);
    return { key: role.key, context: role.context, dashboardPath: role.dashboardPath, accessToken };
  }
  const cookie = sessionCookie(response);
  if (!cookie) throw new Error(`${role.key} login returned no session cookie`);
  return { key: role.key, context: role.context, dashboardPath: role.dashboardPath, cookie };
}

export function setup() {
  if (baseUrl !== "http://127.0.0.1:3001") {
    throw new Error("k6 target must be the guarded local QA app at 127.0.0.1:3001");
  }
  let fixtures;
  try {
    fixtures = JSON.parse(__ENV.K6_ROLE_FIXTURES ?? "[]");
  } catch {
    throw new Error("QA role fixtures are unavailable or invalid JSON");
  }
  if (fixtures.length < 5) throw new Error("At least five QA role fixtures are required");
  return { baseUrl, roles: fixtures.map(authenticate) };
}

export default function (data) {
  const role = data.roles[((__VU - 1 + __ITER) % data.roles.length)];
  const headers = role.context === "school"
    ? { Accept: "application/json", Authorization: `Bearer ${role.accessToken}` }
    : { Accept: "application/json", Cookie: `arclivo_session=${role.cookie}` };

  const identityPath = role.context === "school" ? "/api/v1/mobile/me" : "/api/auth/me";
  const me = http.get(`${data.baseUrl}${identityPath}`, {
    headers,
    tags: { name: `GET ${identityPath}`, role: role.key },
    timeout: "20s",
  });
  authDuration.add(me.timings.duration, { role: role.key });
  check(me, { [`${role.key} authenticated session`]: (res) => res.status === 200 });

  const endpoint = role.dashboardPath.startsWith("/")
    ? role.dashboardPath
    : `/api/v1/mobile/dashboards/${role.dashboardPath}`;
  const dashboard = http.get(`${data.baseUrl}${endpoint}`, {
    headers,
    tags: { name: `GET ${endpoint}`, role: role.key },
    timeout: "20s",
  });
  erpReadDuration.add(dashboard.timings.duration, { role: role.key });
  check(dashboard, { [`${role.key} read workflow`]: (res) => res.status === 200 });

  const home = http.get(`${data.baseUrl}/`, {
    headers: { Accept: "text/html" },
    tags: { name: "GET /", role: role.key },
    timeout: "20s",
  });
  publicDuration.add(home.timings.duration, { role: role.key });
  check(home, { [`${role.key} public entry route`]: (res) => res.status === 200 });
}

export function teardown(data) {
  for (const role of data.roles) {
    if (role.context === "school") {
      http.post(`${data.baseUrl}/api/v1/mobile/auth/logout`, JSON.stringify({ allDevices: false }), {
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${role.accessToken}` },
        tags: { name: "POST /api/v1/mobile/auth/logout", role: role.key },
        timeout: "20s",
      });
    } else {
      http.post(`${data.baseUrl}/api/auth/logout`, null, {
        headers: { Cookie: `arclivo_session=${role.cookie}` },
        tags: { name: "POST /api/auth/logout", role: role.key },
        timeout: "20s",
      });
    }
  }
}

export function handleSummary(data) {
  const path = __ENV.K6_REPORT_FILE;
  const payload = JSON.stringify(
    {
      profile,
      vus: vuCount,
      peakVus: profile === "spike" ? 40 : vuCount,
      duration,
      generatedAt: new Date().toISOString(),
      metrics: data.metrics,
    },
    null,
    2,
  );
  return {
    stdout: `\nk6 profile ${profile}: ${vuCount} VUs for ${duration}. JSON summary saved.\n`,
    ...(path ? { [path]: payload } : {}),
  };
}
