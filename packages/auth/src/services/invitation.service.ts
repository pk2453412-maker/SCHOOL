import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { z } from "zod";
import { hashPassword, validatePasswordStrength } from "./password.service";
import { consumeVerification, createVerification } from "./verification.service";
import { mobileInvitationAcceptSchema } from "../validations/auth.validations";

const invitationSchema = z
  .object({
    schoolId: z.uuid(),
    email: z.email().max(254).optional(),
    firstName: z.string().trim().min(1).max(100).optional(),
    lastName: z.string().trim().min(1).max(100).optional(),
    schoolUsername: z.string().trim().min(1).max(100).optional(),
    membershipType: z.enum(["SCHOOL_OWNER", "SCHOOL_EMPLOYEE", "STUDENT", "PARENT"]),
  })
  .strict()
  .refine((value) => value.email || value.schoolUsername);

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

export async function createSchoolInvitation(input: unknown): Promise<{ verificationToken: string }> {
  const parsed = invitationSchema.parse(input);
  const normalizedEmail = parsed.email?.trim().toLowerCase();
  const normalizedUsername = parsed.schoolUsername?.trim().toLowerCase();
  const prisma = getAuthPrisma();
  try {
    const displayName =
      [parsed.firstName, parsed.lastName].filter(Boolean).join(" ").trim() ||
      normalizedEmail ||
      parsed.schoolUsername ||
      "Invited user";
    const user = await prisma.user.create({
      data: {
        id: randomUUID(),
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        displayName,
        email: parsed.email,
        normalizedEmail,
        status: "INVITED",
      },
    });
    await prisma.schoolMembership.create({
      data: {
        id: randomUUID(),
        userId: user.id,
        schoolId: parsed.schoolId,
        schoolUsername: parsed.schoolUsername,
        normalizedSchoolUsername: normalizedUsername,
        membershipType: parsed.membershipType,
        status: "INVITED",
      },
    });
    const identifier = normalizedEmail ?? normalizedUsername ?? user.id;
    return {
      verificationToken: await createVerification(
        user.id,
        identifier,
        normalizedEmail ? "EMAIL_VERIFICATION" : "PHONE_VERIFICATION",
      ),
    };
  } finally {
    await prisma.$disconnect();
  }
}

export async function acceptSchoolInvitation(input: unknown): Promise<{
  activated: boolean;
  userId: string;
}> {
  const parsed = mobileInvitationAcceptSchema.parse(input);
  validatePasswordStrength(parsed.password);
  let verification: { userId: string; identifier: string };
  try {
    verification = await consumeVerification(parsed.token, "EMAIL_VERIFICATION");
  } catch {
    verification = await consumeVerification(parsed.token, "PHONE_VERIFICATION");
  }

  const passwordHash = await hashPassword(parsed.password);
  const now = new Date();
  const prisma = getAuthPrisma();
  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: verification.userId },
        data: {
          status: "ACTIVE",
          ...(parsed.displayName ? { displayName: parsed.displayName } : {}),
          emailVerifiedAt: verification.identifier.includes("@") ? now : undefined,
          phoneVerifiedAt: !verification.identifier.includes("@") ? now : undefined,
          passwordChangedAt: now,
        },
      });
      await tx.authCredential.upsert({
        where: { userId: verification.userId },
        create: {
          id: randomUUID(),
          userId: verification.userId,
          passwordHash,
          passwordAlgorithm: "argon2id",
          credentialStatus: "ACTIVE",
          resetRequired: false,
          passwordChangedAt: now,
        },
        update: {
          passwordHash,
          passwordAlgorithm: "argon2id",
          credentialStatus: "ACTIVE",
          resetRequired: false,
          failedAttempts: 0,
          lockedUntil: null,
          passwordChangedAt: now,
        },
      });
      await tx.schoolMembership.updateMany({
        where: { userId: verification.userId, status: "INVITED" },
        data: { status: "ACTIVE" },
      });
    });
    return { activated: true, userId: verification.userId };
  } finally {
    await prisma.$disconnect();
  }
}

export async function acceptCompanySchoolInvitation(token: string, existingUserId: string | null, password?: string) {
  const tokenHash = createHash("sha256").update(z.string().regex(/^[A-Za-z0-9_-]{43}$/).parse(token)).digest("hex");
  if (!existingUserId && password) validatePasswordStrength(password);
  const passwordHash = !existingUserId && password ? await hashPassword(password) : null;
  const prisma = getAuthPrisma();
  try {
    const [result] = await prisma.$queryRaw<Array<{ result: string }>>`
      SELECT public.accept_company_school_invitation(${tokenHash}, ${existingUserId}::uuid, ${passwordHash}) AS result
    `;
    return result?.result ?? "UNAVAILABLE";
  } finally {
    await prisma.$disconnect();
  }
}
