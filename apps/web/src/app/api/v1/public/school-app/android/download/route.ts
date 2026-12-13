import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { consumeLoginRateLimit } from "@arclivo/auth";
import { type NextRequest } from "next/server";
import { safeApkFilename } from "@arclivo/app-generator";
import { errorResponse } from "@/server/api-response";
import { openVerifiedApk, recordPublicAppEvent, resolvePublishedApk } from "@/server/mobile-app-distribution.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const hostname = request.headers.get("x-arclivo-public-hostname");
  if (!hostname) return errorResponse("APPLICATION_UNAVAILABLE", "School domain required.", 404);
  const apk = await resolvePublishedApk(hostname);
  if (!apk) return errorResponse("APPLICATION_UNAVAILABLE", "No published Android application is available.", 404);
  const clientKey = createHash("sha256").update(request.headers.get("x-real-ip") ?? "unknown").digest("hex");
  const limit = await consumeLoginRateLimit(process.env.REDIS_URL, `apk:${apk.schoolId}:${clientKey}`, 30, 60);
  if (!limit.allowed) {
    const response = errorResponse("RATE_LIMITED", "Try the download again shortly.", 429);
    response.headers.set("Retry-After", String(limit.retryAfterSeconds));
    return response;
  }

  try {
    const size = Number(apk.fileSizeBytes);
    if (!Number.isSafeInteger(size) || size <= 0) throw new Error("Invalid artifact size.");
    const etag = `"${apk.sha256}"`;
    const ifRange = request.headers.get("if-range");
    const range = ifRange === null || ifRange === etag ? request.headers.get("range") : null;
    let start = 0;
    let end = size - 1;
    let status = 200;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2])) return invalidRange(size);
      if (!match[1]) {
        const suffix = Number(match[2]);
        if (!Number.isSafeInteger(suffix) || suffix <= 0) return invalidRange(size);
        start = Math.max(0, size - suffix);
      } else {
        start = Number(match[1]);
        if (match[2]) end = Math.min(end, Number(match[2]));
      }
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start) return invalidRange(size);
      status = 206;
    }
    void recordPublicAppEvent({
      schoolId: apk.schoolId, applicationId: apk.applicationId, releaseId: apk.releaseId,
      eventType: "ANDROID_DOWNLOAD_REQUESTED", platform: "ANDROID", outcome: "STARTED",
    }).catch(() => undefined);
    const file = await openVerifiedApk(apk);
    const stream = file.handle.createReadStream({ start, end });
    void recordPublicAppEvent({ ...apk, eventType: "ANDROID_TRANSFER_STARTED", platform: "ANDROID", outcome: status === 206 ? "PARTIAL_RESPONSE" : "FULL_RESPONSE" }).catch(() => undefined);
    stream.once("error", () => void recordPublicAppEvent({ ...apk, eventType: "ANDROID_TRANSFER_FAILED", platform: "ANDROID", outcome: "READ_ERROR" }).catch(() => undefined));
    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${safeApkFilename(apk.applicationName, apk.versionName)}"`,
      "Content-Length": String(end - start + 1),
      "Content-Type": "application/vnd.android.package-archive",
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
      "X-Artifact-SHA256": apk.sha256,
      Vary: "Host, X-Arclivo-Public-Hostname",
    });
    if (status === 206) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    return new Response(Readable.toWeb(stream) as ReadableStream, { status, headers });
  } catch {
    void recordPublicAppEvent({ ...apk, eventType: "ANDROID_TRANSFER_FAILED", platform: "ANDROID", outcome: "UNAVAILABLE" }).catch(() => undefined);
    return errorResponse("ARTIFACT_UNAVAILABLE", "The published Android artifact is temporarily unavailable.", 503);
  }
}

function invalidRange(size: number) {
  return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}`, "Cache-Control": "no-store" } });
}
