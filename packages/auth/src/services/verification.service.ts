import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { createOpaqueToken } from "./session.service";

function getAuthPrisma(): PrismaClient {
  const env = getServerEnv();
  if (!env.AUTH_RESOLVER_DATABASE_URL) {
    throw new Error("AUTH_RESOLVER_DATABASE_URL is not configured");
  }
  const pool = new Pool({
    connectionString: env.AUTH_RESOLVER_DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 1500,
    options: "-c timezone=UTC",
  });
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

export async function createVerification(
  userId: string,
  identifier: string,
  purpose: "EMAIL_VERIFICATION" | "PHONE_VERIFICATION" | "PASSWORD_RESET",
): Promise<string> {
  const prisma = getAuthPrisma();
  try {
    const token = createOpaqueToken(32);
    await prisma.authVerification.create({
      data: {
        id: randomUUID(),
        userId,
        identifier,
        purpose,
        tokenHash: createHash("sha256").update(token).digest("hex"),
        expiresAt: new Date(Date.now() + 30 * 60_000),
      },
    });
    return token;
  } finally {
    await prisma.$disconnect();
  }
}

export async function consumeVerification(
  token: string,
  purpose: "EMAIL_VERIFICATION" | "PHONE_VERIFICATION" | "PASSWORD_RESET",
): Promise<{ userId: string; identifier: string }> {
  const prisma = getAuthPrisma();
  try {
    const verification = await prisma.authVerification.findUnique({
      where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    });
    if (
      !verification ||
      verification.status !== "PENDING" ||
      verification.purpose !== purpose ||
      verification.expiresAt <= new Date()
    ) {
      throw new Error("This verification link is invalid or has expired");
    }
    const consumed = await prisma.authVerification.updateMany({
      where: { id: verification.id, status: "PENDING", expiresAt: { gt: new Date() } },
      data: { status: "VERIFIED", verifiedAt: new Date() },
    });
    if (consumed.count !== 1) throw new Error("This verification link is invalid or has expired");
    return { userId: verification.userId, identifier: verification.identifier };
  } finally {
    await prisma.$disconnect();
  }
}
