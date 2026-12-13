import http from "k6/http";
import { check, sleep } from "k6";

/**
 * Controlled Staging Baseline Load Test Profile
 * Usage (staging VPS only, NEVER against production):
 *   k6 run -e BASE_URL=https://staging.school.arclivolabs.com tests/performance/k6-baseline.js
 */
const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:3000";

export const options = {
  stages: [
    { duration: "1m", target: 25 },
    { duration: "2m", target: 50 },
    { duration: "2m", target: 100 },
    { duration: "2m", target: 250 },
    { duration: "1m", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<600", "p(99)<1500"],
  },
};

export default function () {
  const resHealth = http.get(`${BASE_URL}/api/health`);
  check(resHealth, { "health status 200": (r) => r.status === 200 });

  const resMobileCfg = http.get(`${BASE_URL}/api/v1/mobile/config`);
  check(resMobileCfg, { "mobile config 200": (r) => r.status === 200 });

  const resHome = http.get(`${BASE_URL}/`);
  check(resHome, { "marketing home 200": (r) => r.status === 200 });

  sleep(1);
}
