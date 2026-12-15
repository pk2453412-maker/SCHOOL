import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import {
  classifyServiceObservation,
  computeHonestAvailabilityHistory,
  deriveOverallPlatformState,
  validateAdminMonitoringAllowlist,
} from "@/features/marketing/platform-status/status-classifier";
import { GET as academyMediaGet } from "@/app/api/v1/public/academy/media/[...path]/route";
import { GET as publicStatusGet } from "@/app/api/v1/public/status/route";
import { marketingArticleUpsertSchema, sanitizeMarketingContent } from "./marketing-schemas";

describe("Arclivo Improvement Phase 3 — Status Telemetry, CMS Kinds & Academy Media Safety", () => {
  it("classifies service health honestly: stale (>10m) becomes UNKNOWN, unmonitored becomes NOT_MONITORED", () => {
    const now = Date.UTC(2026, 11, 15, 12, 0, 0);

    expect(
      classifyServiceObservation({
        monitoringConfigured: true,
        snapshotState: "HEALTHY",
        measuredAtMs: now - 2 * 60 * 1000,
        nowMs: now,
      }),
    ).toEqual({ state: "OPERATIONAL", stale: false });

    expect(
      classifyServiceObservation({
        monitoringConfigured: true,
        snapshotState: "HEALTHY",
        measuredAtMs: now - 15 * 60 * 1000,
        nowMs: now,
      }),
    ).toEqual({ state: "UNKNOWN", stale: true });

    expect(
      classifyServiceObservation({
        monitoringConfigured: true,
        maintenanceActive: true,
        snapshotState: "UNAVAILABLE",
        measuredAtMs: now - 60_000,
        nowMs: now,
      }),
    ).toEqual({ state: "MAINTENANCE", stale: false });

    expect(
      classifyServiceObservation({
        monitoringConfigured: false,
      }),
    ).toEqual({ state: "NOT_MONITORED", stale: false });
  });

  it("never derives synthetic OPERATIONAL overall state when services are unmonitored or unknown", () => {
    const unknownItem = {
      serviceKey: "school-erp",
      displayName: "School ERP",
      description: "Core",
      state: "UNKNOWN" as const,
      observationSource: "Telemetry Missing",
      observedDetail: "No sample",
      lastCheckedAt: null,
      responseTimeMs: null,
      stale: true,
    };

    expect(deriveOverallPlatformState([unknownItem], false)).toBe("UNKNOWN");
    expect(
      deriveOverallPlatformState([{ ...unknownItem, state: "OPERATIONAL", stale: false }], true),
    ).toBe("PARTIAL_OUTAGE");
    expect(
      deriveOverallPlatformState([{ ...unknownItem, state: "NOT_MONITORED", stale: false }], false),
    ).toBe("NOT_MONITORED");
    expect(
      deriveOverallPlatformState(
        [
          { ...unknownItem, state: "OPERATIONAL", stale: false },
          { ...unknownItem, serviceKey: "auth", state: "NOT_MONITORED", stale: false },
        ],
        false,
      ),
    ).toBe("NOT_MONITORED");
    expect(
      deriveOverallPlatformState(
        [
          { ...unknownItem, state: "OPERATIONAL", stale: false },
          { ...unknownItem, serviceKey: "auth", state: "OPERATIONAL", stale: false },
        ],
        false,
      ),
    ).toBe("OPERATIONAL");
  });

  it("marks missing availability history slots explicitly as NO_DATA without fake green bars", () => {
    const now = Date.UTC(2026, 11, 15, 12, 0, 0);
    const slots = computeHonestAvailabilityHistory({
      observations: [{ state: "OPERATIONAL", measuredAtMs: now - 30 * 60 * 1000 }],
      slotCount: 4,
      slotDurationMs: 60 * 60 * 1000,
      nowMs: now,
    });

    expect(slots).toHaveLength(4);
    expect(slots[0]!.state).toBe("NO_DATA");
    expect(slots[1]!.state).toBe("NO_DATA");
    expect(slots[2]!.state).toBe("NO_DATA");
    expect(slots[3]!.state).toBe("OPERATIONAL");
    expect(slots[3]!.observedSamples).toBe(1);
  });

  it("validates monitoring service allowlists strictly", () => {
    expect(validateAdminMonitoringAllowlist("school-erp")).toBe(true);
    expect(validateAdminMonitoringAllowlist("internal-db-secret")).toBe(false);
  });

  it("supports DOC, CHANGELOG, and ACADEMY CMS article kinds while sanitizing scripts", () => {
    for (const kind of ["DOC", "CHANGELOG", "ACADEMY", "RESOURCE", "HELP", "ANNOUNCEMENT"] as const) {
      const parsed = marketingArticleUpsertSchema.parse({
        slug: `valid-${kind.toLowerCase()}`,
        articleKind: kind,
        categorySlug: "school-erp",
        title: "Clean Editorial Entry",
        summary: "Clear summary describing verified school software workflows cleanly.",
        bodyMarkdown: "Safe paragraph body covering verified institutional steps accurately.",
      });
      expect(parsed.articleKind).toBe(kind);
    }

    const sanitized = sanitizeMarketingContent(
      `<script>alert(1)</script><p onclick="evil()">Clean safe article body text</p>`,
    );
    expect(sanitized).not.toMatch(/<script/i);
    expect(sanitized).not.toMatch(/onclick/i);

    expect(() =>
      marketingArticleUpsertSchema.parse({
        slug: "invalid-kind-test",
        articleKind: "UNKNOWN_KIND",
        categorySlug: "school-erp",
        title: "Unsafe Kind",
        summary: "Valid summary string that passes length check cleanly here.",
        bodyMarkdown: "Safe paragraph body text longer than twenty chars.",
      }),
    ).toThrow();
  });

  it("blocks path traversal and unsupported file extensions in academy media streaming", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/public/academy/media/videos/test.mp4");

    const traversal = await academyMediaGet(req, {
      params: Promise.resolve({ path: ["videos", "../../etc/passwd"] }),
    });
    expect(traversal.status).toBe(403);

    const badSubdir = await academyMediaGet(req, {
      params: Promise.resolve({ path: ["private", "notes.txt"] }),
    });
    expect(badSubdir.status).toBe(403);

    const badExt = await academyMediaGet(req, {
      params: Promise.resolve({ path: ["videos", "script.js"] }),
    });
    expect(badExt.status).toBe(403);

    const missingVideo = await academyMediaGet(req, {
      params: Promise.resolve({ path: ["videos", "unrecorded-lesson.mp4"] }),
    });
    expect(missingVideo.status).toBe(404);
  });

  it("returns structured public status JSON cleanly even without live database telemetry", async () => {
    const res = await publicStatusGet();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toBeTruthy();
    expect(Array.isArray(json.services)).toBe(true);
    expect(typeof json.monitoringHonestyNotice).toBe("string");
  });
});
