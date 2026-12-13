import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthenticationError,
  beginTotpEnrollment,
  confirmTotpEnrollment,
  disableTotp,
  getTwoFactorStatus,
  rotateTotpRecoveryCodes,
} from "@arclivo/auth";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { consumeLoginRateLimit } from "@arclivo/auth/rate-limit";
import { getServerEnv } from "@arclivo/config/server-env";
import { getPrismaClient } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { withTenantTransaction } from "@arclivo/database/tenant";

export const dynamic = "force-dynamic";

const setupSchema = z.object({ operation: z.literal("setup"), currentPassword: z.string().min(1).max(256) }).strict();
const verifySchema = z.object({ operation: z.literal("verify"), code: z.string().regex(/^\d{6}$/) }).strict();
const rotateSchema = z.object({ operation: z.literal("rotate_recovery"), currentPassword: z.string().min(1).max(256), code: z.string().regex(/^\d{6}$/) }).strict();
const securityActionSchema = z.discriminatedUnion("operation", [verifySchema, rotateSchema]);
const disableSchema = z.object({ currentPassword: z.string().min(1).max(256), code: z.string().regex(/^\d{6}$/) }).strict();

function authFailure(error: unknown) {
  if (error instanceof AuthenticationError) {
    return errorResponse("REAUTHENTICATION_REQUIRED", "The password or authenticator code is incorrect.", 401);
  }
  return handleSchoolApiError(error);
}

async function allowAttempt(userId: string, action: string) {
  const env = getServerEnv();
  return consumeLoginRateLimit(env.REDIS_URL, `account-security:${action}:${userId}`, 5, 300);
}

async function writeSecurityAudit(actor: NonNullable<Awaited<ReturnType<typeof getVerifiedSchoolActor>>>, action: string) {
  if (!actor.schoolId || !actor.membershipId) return;
  const tenant = { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId };
  await withTenantTransaction(getPrismaClient(), tenant, (tx) => writeAuditEvent(tx, tenant, {
    action,
    entityType: "User",
    entityId: actor.userId,
    metadata: { factor: "TOTP" },
  }));
}

async function rateLimitResponse(userId: string, action: string) {
  const result = await allowAttempt(userId, action);
  return result.allowed ? null : errorResponse("TOO_MANY_ATTEMPTS", `Too many ${action} attempts. Try again in ${result.retryAfterSeconds} seconds.`, 429);
}

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage account security.", 401);
  try {
    return successResponse(await getTwoFactorStatus(actor.userId));
  } catch (error) {
    return authFailure(error);
  }
}

export async function POST(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage account security.", 401);
  const limited = await rateLimitResponse(actor.userId, "setup");
  if (limited) return limited;
  const parsed = setupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("INVALID_INPUT", "Enter your current password to start setup.", 400);
  try {
    return successResponse(await beginTotpEnrollment(actor.userId, parsed.data.currentPassword));
  } catch (error) {
    return authFailure(error);
  }
}

export async function PATCH(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage account security.", 401);
  const limited = await rateLimitResponse(actor.userId, "verification");
  if (limited) return limited;
  const parsed = securityActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("INVALID_INPUT", "The authenticator request is invalid.", 400);
  try {
    if (parsed.data.operation === "verify") {
      const result = await confirmTotpEnrollment(actor.userId, parsed.data.code);
      await writeSecurityAudit(actor, "ACCOUNT_TWO_FACTOR_ENABLED");
      return successResponse(result);
    }
    const result = await rotateTotpRecoveryCodes(actor.userId, parsed.data.currentPassword, parsed.data.code);
    await writeSecurityAudit(actor, "ACCOUNT_TWO_FACTOR_RECOVERY_CODES_ROTATED");
    return successResponse(result);
  } catch (error) {
    return authFailure(error);
  }
}

export async function DELETE(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage account security.", 401);
  const limited = await rateLimitResponse(actor.userId, "verification");
  if (limited) return limited;
  const parsed = disableSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("INVALID_INPUT", "Enter your current password and authenticator code.", 400);
  try {
    const result = await disableTotp(actor.userId, parsed.data.currentPassword, parsed.data.code);
    await writeSecurityAudit(actor, "ACCOUNT_TWO_FACTOR_DISABLED");
    return successResponse(result);
  } catch (error) {
    return authFailure(error);
  }
}
