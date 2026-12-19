import { createHmac } from "node:crypto";

export function GET(request: Request) {
  const env = process.env;
  const challenge = new URL(request.url).searchParams.get("challenge");
  if (
    env.QA_ENVIRONMENT !== "isolated-test" ||
    env.QA_EXTERNAL_SERVICES !== "disabled" ||
    !env.QA_AUTH_SECRET ||
    !env.QA_DATABASE_URL ||
    !env.QA_REDIS_URL ||
    env.DATABASE_URL !== env.QA_DATABASE_URL ||
    env.REDIS_URL !== env.QA_REDIS_URL ||
    env.FINANCE_GATEWAY_MODE !== "disabled" ||
    env.COMMUNICATION_LIVE_DELIVERY_ENABLED !== "false" ||
    !challenge ||
    !/^[0-9a-f]{64}$/.test(challenge)
  ) {
    return new Response(null, { status: 404 });
  }

  const proof = createHmac("sha256", env.QA_AUTH_SECRET).update(`mobile-qa:${challenge}`).digest("hex");
  return Response.json({ proof }, { headers: { "Cache-Control": "no-store" } });
}
