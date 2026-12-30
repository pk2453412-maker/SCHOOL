import http from "k6/http";
import { check, sleep } from "k6";
import { Rate } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:3001";
const TARGET_VUS = Number(__ENV.TARGET_VUS || "5");
const STAGE_DURATION = __ENV.STAGE_DURATION || "12s";
const COOKIE_HEADER = __ENV.COOKIE_HEADER || "";

export const businessCheckOk = new Rate("business_check_ok");

export const options = {
  scenarios: {
    controlled_stage: {
      executor: "constant-vus",
      vus: TARGET_VUS,
      duration: STAGE_DURATION,
      gracefulStop: "3s",
    },
  },
  thresholds: {
    // Hard automatic safety abort if error rate blows up (>10%) or server stalls
    http_req_failed: [{ threshold: "rate<0.10", abortOnFail: true, delayAbortEval: "5s" }],
    http_req_duration: ["p(95)<500"],
    business_check_ok: ["rate>0.99"],
  },
};

export default function () {
  const params = COOKIE_HEADER
    ? { headers: { Cookie: COOKIE_HEADER, Accept: "application/json" } }
    : { headers: { Accept: "application/json" } };

  const endpoints = [
    { name: "api_students", path: "/api/v1/school/students" },
    { name: "api_attendance_dash", path: "/api/v1/school/attendance/dashboard" },
    { name: "api_lms_homework", path: "/api/v1/school/lms/assignments" },
    { name: "api_finance_dash", path: "/api/v1/school/finance/dashboard" },
    { name: "api_fees_outstanding", path: "/api/v1/school/fees/outstanding" },
    { name: "api_examinations", path: "/api/v1/school/examinations" },
    { name: "api_library_catalog", path: "/api/v1/school/library/books" },
    { name: "api_report_templates", path: "/api/v1/school/reports/templates" },
    { name: "portal_dashboard_html", path: "/portal/dashboard", isHtml: true },
  ];

  for (const ep of endpoints) {
    const res = http.get(`${BASE_URL}${ep.path}`, params);
    const ok = check(res, {
      [`${ep.name} status 200`]: (r) => r.status === 200,
      [`${ep.name} non-empty`]: (r) => (r.body ? r.body.length > 10 : false),
    });
    businessCheckOk.add(ok ? 1 : 0);
  }

  sleep(0.5);
}
