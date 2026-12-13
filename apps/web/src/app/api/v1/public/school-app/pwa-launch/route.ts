import { createHash } from "node:crypto";
import { consumeLoginRateLimit } from "@arclivo/auth";
import { recordPublicAppEvent, resolvePublicSchoolApplication } from "@/server/mobile-app-distribution.service";

export async function POST(request: Request) {
  const hostname = request.headers.get("x-arclivo-public-hostname");
  if (!hostname || request.headers.get("origin") !== "https://" + hostname) return new Response(null, { status: 404 });
  if (request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1") return new Response(null, { status: 204 });
  const app = await resolvePublicSchoolApplication(hostname);
  if (!app?.iphoneReleaseId || !app.pwaStartUrl?.startsWith("https://" + hostname + "/")) return new Response(null, { status: 404 });
  const client = createHash("sha256").update(request.headers.get("x-real-ip") ?? "unknown").digest("hex");
  const limit = await consumeLoginRateLimit(process.env.REDIS_URL, "pwa-launch:" + app.schoolId + ":" + client, 20, 60);
  if (!limit.allowed) return new Response(null, { status: 429 });
  await recordPublicAppEvent({ schoolId: app.schoolId, applicationId: app.applicationId, releaseId: app.iphoneReleaseId,
    eventType: "PWA_STANDALONE_LAUNCH", platform: "IPHONE_PWA", outcome: "CLIENT_REPORTED" });
  return new Response(null, { status: 204 });
}
