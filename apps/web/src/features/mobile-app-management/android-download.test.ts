// @vitest-environment node
import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import type { PublishedApk } from "@/server/mobile-app-distribution.service";

const mocks = vi.hoisted(() => ({ resolve: vi.fn(), event: vi.fn().mockResolvedValue(undefined), limiter: vi.fn() }));
vi.mock("@arclivo/auth", () => ({ consumeLoginRateLimit: mocks.limiter }));
vi.mock("@/server/mobile-app-distribution.service", async () => ({
  openVerifiedApk: (await import("@arclivo/app-generator/apk-integrity")).openVerifiedApk,
  resolvePublishedApk: mocks.resolve, recordPublicAppEvent: mocks.event,
}));
import { GET } from "@/app/api/v1/public/school-app/android/download/route";

let dir: string | undefined;
const host = "sunrise.example.test";
function request(hostname: string | null, range?: string) {
  const headers = new Headers();
  if (hostname) headers.set("x-arclivo-public-hostname", hostname);
  if (range) headers.set("Range", range);
  return new NextRequest("https://" + host + "/api/v1/public/school-app/android/download", { headers });
}

async function fixture() {
  dir = await mkdtemp(join(tmpdir(), "arclivo-apk-fixture-"));
  vi.stubEnv("MOBILE_ARTIFACT_ROOT", dir);
  const schoolId = randomUUID();
  const build = randomUUID();
  const bytes = Buffer.from("APK delivery fixture bytes");
  const location = join(dir, schoolId, "android", build);
  await mkdir(location, { recursive: true });
  await writeFile(join(location, "school-app.apk"), bytes);
  const record: PublishedApk = { schoolId, releaseId: randomUUID(), applicationId: randomUUID(), applicationName: "Test School",
    versionName: "1.0.0", versionCode: 1, relativePath: "app-artifacts/" + schoolId + "/android/" + build + "/school-app.apk",
    fileSizeBytes: BigInt(bytes.length), sha256: createHash("sha256").update(bytes).digest("hex") };
  mocks.resolve.mockImplementation(async hostname => hostname === host ? record : null);
  mocks.limiter.mockResolvedValue({ allowed: true });
  return { record, bytes, location };
}

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  if (dir) {
    await rm(dir, { recursive: true, force: true });
    dir = undefined;
  }
});

it("streams only the active school artifact and handles resumable byte ranges", async () => {
  const { bytes, record } = await fixture();
  const response = await GET(request(host, "bytes=4-8"));
  expect(response.status).toBe(206);
  expect(response.headers.get("Content-Range")).toBe("bytes 4-8/" + bytes.length);
  expect(response.headers.get("Content-Type")).toBe("application/vnd.android.package-archive");
  expect(response.headers.get("X-Artifact-SHA256")).toBe(record.sha256);
  expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes.subarray(4, 9));
  const suffix = await GET(request(host, "bytes=-4"));
  expect(Buffer.from(await suffix.arrayBuffer())).toEqual(bytes.subarray(-4));
  expect((await GET(request("oxford.example.test"))).status).toBe(404);
  expect((await GET(request(null))).status).toBe(404);
  expect((await GET(request(host, "bytes=100-200"))).status).toBe(416);
});

it("fails closed when stored bytes or artifact ownership change", async () => {
  const { bytes, location, record } = await fixture();
  await writeFile(join(location, "school-app.apk"), Buffer.alloc(bytes.length));
  const changed = await GET(request(host));
  expect(changed.status).toBe(503);
  expect(await changed.text()).not.toContain(location);
  await writeFile(join(location, "school-app.apk"), bytes);
  record.schoolId = randomUUID();
  expect((await GET(request(host))).status).toBe(503);
  mocks.limiter.mockResolvedValue({ allowed: false, retryAfterSeconds: 30 });
  expect((await GET(request(host))).status).toBe(429);
});
