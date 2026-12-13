import "server-only";
import Redis from "ioredis";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { domainCacheKey } from "@arclivo/cache";
import { demoSchoolConfigs } from "@arclivo/website-builder/templates";

const mappingSchema = z.object({
  hostname: z.string().min(3).max(253),
  schoolId: z.uuid(),
  schoolSlug: z.string().min(1).max(80),
  schoolName: z.string().min(1).max(200),
  schoolStatus: z.enum(["DRAFT", "PENDING", "TRIAL", "ACTIVE", "SUSPENDED", "INACTIVE", "ARCHIVED"]),
  lifecycleStatus: z.enum(["PENDING", "ACTIVE", "DISABLED", "ARCHIVED"]),
  routingStatus: z.enum(["DISABLED", "PENDING", "ACTIVE", "ERROR"]),
  isPrimary: z.boolean(),
  redirectToPrimary: z.boolean(),
  primaryHostname: z.string().min(3).max(253).nullable(),
  websitePublished: z.boolean(),
  isDemoFixture: z.boolean().optional(),
}).strict();

export type PublicDomainMapping = z.infer<typeof mappingSchema>;

const redisGlobal = globalThis as typeof globalThis & { arclivoDomainRedis?: Redis };

function getRedis(): Redis | undefined {
  if (!process.env.REDIS_URL) return undefined;
  if (!redisGlobal.arclivoDomainRedis) {
    redisGlobal.arclivoDomainRedis = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      connectTimeout: 500,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
  }
  return redisGlobal.arclivoDomainRedis;
}

function getCacheEnv(): "development" | "test" | "production" {
  if (process.env.NODE_ENV === "production") return "production";
  if (process.env.NODE_ENV === "test") return "test";
  return "development";
}

function resolveDevDemoFixtureDomain(hostname: string): PublicDomainMapping | null {
  if (process.env.NODE_ENV !== "development") return null;
  const fixture = demoSchoolConfigs.find(
    (item) => item.reservedTestHostname === hostname || item.hostname === hostname,
  );
  if (!fixture || !hostname.endsWith(".arclivo.test")) return null;
  return {
    hostname,
    schoolId: fixture.schoolId,
    schoolSlug: fixture.slug,
    schoolName: fixture.name,
    schoolStatus: "ACTIVE",
    lifecycleStatus: "ACTIVE",
    routingStatus: "ACTIVE",
    isPrimary: true,
    redirectToPrimary: false,
    primaryHostname: hostname,
    websitePublished: true,
    isDemoFixture: true,
  };
}

export async function resolvePublicDomain(hostnameInput: string): Promise<PublicDomainMapping | null> {
  const hostname = hostnameInput.trim().replace(/\.$/, "").toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(hostname) || hostname.length > 253) return null;

  let key: string | null = null;
  try {
    key = domainCacheKey(getCacheEnv(), hostname);
  } catch {
    return null;
  }

  const redis = getRedis();
  if (redis && key) {
    try {
      const cached = await redis.get(key);
      if (cached) {
        if (cached === "null") {
          const devFixture = resolveDevDemoFixtureDomain(hostname);
          return devFixture;
        }
        const parsed = mappingSchema.safeParse(JSON.parse(cached));
        if (parsed.success) return parsed.data;
      }
    } catch {
      // PostgreSQL is authoritative.
    }
  }

  let mapping: PublicDomainMapping | null = null;
  try {
    mapping = await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.public_domain_resolution', 'enabled', true)`;
      const domain = await tx.domain.findUnique({
        where: { normalizedHostname: hostname },
        select: {
          normalizedHostname: true,
          lifecycleStatus: true,
          routingStatus: true,
          isActive: true,
          isPrimary: true,
          redirectToPrimary: true,
          school: {
            select: {
              id: true,
              slug: true,
              name: true,
              status: true,
              website: {
                select: {
                  id: true,
                  publicationStatus: true,
                  publishedReleaseId: true,
                  pages: { where: { status: "PUBLISHED" }, select: { id: true }, take: 1 },
                },
              },
              domains: {
                where: { isPrimary: true, isActive: true, lifecycleStatus: "ACTIVE", routingStatus: "ACTIVE" },
                select: { normalizedHostname: true },
                take: 1,
              },
            },
          },
        },
      });

      if (
        !domain ||
        !domain.isActive ||
        domain.lifecycleStatus !== "ACTIVE" ||
        domain.routingStatus !== "ACTIVE"
      ) {
        return null;
      }

      if (
        domain.school.status !== "ACTIVE" &&
        domain.school.status !== "TRIAL" &&
        domain.school.status !== "SUSPENDED"
      ) {
        return null;
      }

      const websitePublished =
        domain.school.status !== "SUSPENDED" &&
        domain.school.website?.publicationStatus !== "SUSPENDED" &&
        (Boolean(domain.school.website?.publishedReleaseId) ||
          (domain.school.website?.pages.length ?? 0) > 0);

      return mappingSchema.parse({
        hostname: domain.normalizedHostname,
        schoolId: domain.school.id,
        schoolSlug: domain.school.slug,
        schoolName: domain.school.name,
        schoolStatus: domain.school.status,
        lifecycleStatus: domain.lifecycleStatus,
        routingStatus: domain.routingStatus,
        isPrimary: domain.isPrimary,
        redirectToPrimary: domain.redirectToPrimary,
        primaryHostname: domain.school.domains[0]?.normalizedHostname ?? null,
        websitePublished,
      });
    });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      const devFixture = resolveDevDemoFixtureDomain(hostname);
      if (devFixture) return devFixture;
    }
    throw error;
  }

  if (!mapping && process.env.NODE_ENV === "development") {
    mapping = resolveDevDemoFixtureDomain(hostname);
  }

  if (redis && key && !mapping?.isDemoFixture) {
    const ttl = Number(process.env.DOMAIN_CACHE_TTL_SECONDS ?? "60");
    try {
      if (mapping) {
        await redis.set(key, JSON.stringify(mapping), "EX", Number.isInteger(ttl) && ttl > 0 ? ttl : 60);
      } else {
        await redis.set(key, "null", "EX", 10);
      }
    } catch {
      // Cache is non-authoritative.
    }
  }

  return mapping;
}

export async function invalidatePublicDomainCache(hostname: string): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    const key = domainCacheKey(getCacheEnv(), hostname);
    await redis.del(key).catch(() => undefined);
  } catch {
    // Ignore invalid hostnames on invalidation.
  }
}
