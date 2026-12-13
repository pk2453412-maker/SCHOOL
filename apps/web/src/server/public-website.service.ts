import "server-only";
import Redis from "ioredis";
import { getPrismaClient } from "@arclivo/database/client";
import { websiteCacheKey } from "@arclivo/cache";
import {
  collectSnapshotMediaAssetIds,
  releaseSnapshotSchema,
  type ReleaseSnapshot,
} from "@arclivo/website-builder";
import { buildDemoSchoolSnapshot, demoSchoolConfigs } from "@arclivo/website-builder/templates";
import { assembleReleaseSnapshotFromDatabase, resolveApprovedWebsiteMediaMap } from "@/server/website-snapshot";

export { releaseSnapshotSchema };
export type PublicWebsiteSnapshot = ReleaseSnapshot;

export interface PublicWebsiteRenderModel {
  schoolId: string;
  schoolName: string;
  hostname: string;
  releaseId: string | null;
  snapshot: ReleaseSnapshot | null;
  mode: "published" | "preview";
}

const redisGlobal = globalThis as typeof globalThis & { arclivoWebsiteRedis?: Redis };

function getRedis(): Redis | undefined {
  if (!process.env.REDIS_URL) return undefined;
  if (!redisGlobal.arclivoWebsiteRedis) {
    redisGlobal.arclivoWebsiteRedis = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      connectTimeout: 500,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
  }
  return redisGlobal.arclivoWebsiteRedis;
}

function getCacheEnv(): "development" | "test" | "production" {
  if (process.env.NODE_ENV === "production") return "production";
  if (process.env.NODE_ENV === "test") return "test";
  return "development";
}

function tryBuildDevDemoWebsite(
  schoolId: string,
  schoolName: string,
  hostname: string,
): PublicWebsiteRenderModel | null {
  if (process.env.NODE_ENV !== "development") return null;
  const fixture = demoSchoolConfigs.find(
    (item) => item.schoolId === schoolId || item.reservedTestHostname === hostname,
  );
  if (!fixture || !hostname.endsWith(".arclivo.test")) return null;
  const built = buildDemoSchoolSnapshot(fixture.slug);
  return {
    schoolId: built.config.schoolId,
    schoolName: built.config.name || schoolName,
    hostname,
    releaseId: built.config.releaseId,
    snapshot: built.snapshot,
    mode: "published",
  };
}

export async function loadPublishedWebsite(
  schoolId: string,
  schoolName: string,
  hostname: string,
  pagePath = "home",
): Promise<PublicWebsiteRenderModel> {
  try {
    return await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolId}::text, true)`;
      await tx.$executeRaw`SELECT set_config('app.public_website_resolution', 'enabled', true)`;

      const website = await tx.website.findUnique({
        where: { schoolId },
        select: {
          id: true,
          name: true,
          defaultLocale: true,
          templateVersion: true,
          publicationStatus: true,
          publishedReleaseId: true,
        },
      });

      if (!website) {
        const devDemo = tryBuildDevDemoWebsite(schoolId, schoolName, hostname);
        if (devDemo) return devDemo;
        return { schoolId, schoolName, hostname, releaseId: null, snapshot: null, mode: "published" };
      }

      if (website.publicationStatus === "SUSPENDED") {
        return { schoolId, schoolName, hostname, releaseId: null, snapshot: null, mode: "published" };
      }

      const release = website.publishedReleaseId
        ? await tx.websiteRelease.findFirst({
            where: {
              id: website.publishedReleaseId,
              schoolId,
              websiteId: website.id,
              status: "PUBLISHED",
            },
          })
        : await tx.websiteRelease.findFirst({
            where: { schoolId, websiteId: website.id, status: "PUBLISHED" },
            orderBy: { publishedAt: "desc" },
          });

      const releaseId = release?.id ?? null;
      const redis = getRedis();
      let cacheKey: string | null = null;
      if (releaseId) {
        try {
          cacheKey = websiteCacheKey({
            environment: getCacheEnv(),
            schoolId,
            websiteId: website.id,
            releaseId,
            pagePath: pagePath || "home",
            locale: website.defaultLocale || "en",
            hostname,
            configVersion: website.templateVersion || 1,
          });
        } catch {
          cacheKey = null;
        }
      }

      if (redis && cacheKey) {
        try {
          const cached = await redis.get(cacheKey);
          if (cached) {
            const parsedCached = releaseSnapshotSchema.safeParse(JSON.parse(cached));
            if (parsedCached.success) {
              return {
                schoolId,
                schoolName: parsedCached.data.school?.schoolName || schoolName,
                hostname,
                releaseId,
                snapshot: parsedCached.data,
                mode: "published",
              };
            }
          }
        } catch {
          // PostgreSQL remains authoritative.
        }
      }

      let snapshot: ReleaseSnapshot | null = null;
      if (release) {
        const parsedRelease = releaseSnapshotSchema.safeParse(release.snapshot);
        if (parsedRelease.success) {
          const assetIds = collectSnapshotMediaAssetIds({
            logoAssetId: parsedRelease.data.school?.logoAssetId ?? null,
            faviconAssetId: parsedRelease.data.school?.faviconAssetId ?? null,
            headerLogoAssetId: parsedRelease.data.header.config.logoAssetId ?? null,
            pages: parsedRelease.data.pages,
          });
          const media = await resolveApprovedWebsiteMediaMap(tx, schoolId, assetIds);
          snapshot = {
            ...parsedRelease.data,
            media,
          };
        }
      }

      if (!snapshot) {
        const assembled = await assembleReleaseSnapshotFromDatabase(tx, {
          schoolId,
          includeDraftPages: false,
        });
        snapshot = assembled?.snapshot ?? null;
      }

      if (redis && cacheKey && snapshot) {
        const ttl = Number(process.env.WEBSITE_CACHE_TTL_SECONDS ?? "60");
        await redis
          .set(cacheKey, JSON.stringify(snapshot), "EX", Number.isInteger(ttl) && ttl > 0 ? ttl : 60)
          .catch(() => undefined);
      }

      return {
        schoolId,
        schoolName: snapshot?.school?.schoolName || schoolName,
        hostname,
        releaseId,
        snapshot,
        mode: "published",
      };
    });
  } catch (error) {
    const devDemo = tryBuildDevDemoWebsite(schoolId, schoolName, hostname);
    if (devDemo) return devDemo;
    throw error;
  }
}

export async function invalidatePublishedWebsiteCache(schoolId: string, _releaseId?: string): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  const env = getCacheEnv();
  const pattern = `arclivo:${env}:website:${schoolId.toLowerCase()}:*`;
  let cursor = "0";
  do {
    const result = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
    cursor = result[0];
    if (result[1].length) {
      await redis.del(...result[1]).catch(() => undefined);
    }
  } while (cursor !== "0");
}
