import "server-only";

export function isSchoolDemoWorkspace() {
  const env = process.env;
  return env.QA_ENVIRONMENT === "isolated-test" &&
    env.QA_EXTERNAL_SERVICES === "disabled" &&
    !!env.QA_DATABASE_URL && env.DATABASE_URL === env.QA_DATABASE_URL &&
    !!env.QA_REDIS_URL && env.REDIS_URL === env.QA_REDIS_URL &&
    env.FINANCE_GATEWAY_MODE === "disabled" &&
    env.COMMUNICATION_LIVE_DELIVERY_ENABLED === "false";
}
