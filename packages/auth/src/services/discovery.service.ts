import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { discoveryInputSchema } from "../validations/auth.validations";
import type { PublicSchoolDiscovery } from "../types/auth-types";

function getAuthPrisma(): PrismaClient {
  const env = getServerEnv();
  if (!env.AUTH_RESOLVER_DATABASE_URL) {
    throw new Error("AUTH_RESOLVER_DATABASE_URL is not configured");
  }
  const pool = new Pool({
    connectionString: env.AUTH_RESOLVER_DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 10_000,
    options: "-c timezone=UTC",
  });
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

function toPublicSchoolRecord<T extends {
  domains: Array<{ hostname: string; type: string }>;
}>(school: T) {
  return {
    ...school,
    domains: school.domains
      .filter((domain) => domain.type !== "DOMAIN_ALIAS")
      .map((domain) => ({
        hostname: domain.hostname,
        type: domain.type === "PLATFORM_SUBDOMAIN" ? "PLATFORM_SUBDOMAIN" as const : "CUSTOM" as const,
      })),
  };
}

export async function discoverPublicSchool(input: unknown): Promise<PublicSchoolDiscovery | null> {
  const parsed = discoveryInputSchema.parse(input);
  const prisma = getAuthPrisma();
  try {
    let school:
      | {
          id: string;
          name: string;
          schoolCode: string;
          profile: { logoAssetId: string | null } | null;
          domains: Array<{ hostname: string; type: "PLATFORM_SUBDOMAIN" | "CUSTOM" }>;
        }
      | null = null;

    if (parsed.schoolCode) {
      const normalizedSchoolCode = parsed.schoolCode.trim().toUpperCase();
      const found = await prisma.school.findFirst({
        where: { schoolCode: normalizedSchoolCode, status: { in: ["TRIAL", "ACTIVE", "PENDING"] } },
        select: {
          id: true,
          name: true,
          schoolCode: true,
          profile: { select: { logoAssetId: true } },
          domains: {
            where: { type: { in: ["PLATFORM_SUBDOMAIN", "CUSTOM"] } },
            select: { hostname: true, type: true },
          },
        },
      });
      school = found ? toPublicSchoolRecord(found) : null;
    } else if (parsed.hostname) {
      const hostname = parsed.hostname.trim().replace(/\.$/, "").toLowerCase();
      const domain = await prisma.domain.findFirst({
        where: {
          hostname,
          isActive: true,
          OR: [
            { type: "PLATFORM_SUBDOMAIN", verificationStatus: "PENDING" },
            { type: "CUSTOM", verificationStatus: "VERIFIED" },
          ],
        },
        select: {
          school: {
            select: {
              id: true,
              name: true,
              schoolCode: true,
              status: true,
              profile: { select: { logoAssetId: true } },
              domains: {
                where: { type: { in: ["PLATFORM_SUBDOMAIN", "CUSTOM"] } },
                select: { hostname: true, type: true },
              },
            },
          },
        },
      });
      if (
        domain?.school &&
        ["TRIAL", "ACTIVE", "PENDING"].includes(domain.school.status)
      ) {
        school = toPublicSchoolRecord(domain.school);
      }
    }

    if (!school) {
      return null;
    }

    const supportedLoginMethods: Array<"school-code" | "school-domain" | "email"> = [
      "school-code",
      "school-domain",
      "email",
    ];
    return {
      name: school.name,
      schoolCode: school.schoolCode,
      logoUrl: null,
      supportedLoginMethods,
    };
  } finally {
    await prisma.$disconnect();
  }
}
