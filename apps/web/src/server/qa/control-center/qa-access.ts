import "server-only";
import { randomUUID } from "node:crypto";
import {
  authorizePlatformPermission,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";

export class QaControlCenterError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 400, code = "QA_CONTROL_CENTER_ERROR") {
    super(message);
    this.name = "QaControlCenterError";
    this.status = status;
    this.code = code;
  }
}

export async function requireQaPermission(
  actor: VerifiedPlatformActor,
  action: "view" | "manage",
): Promise<void> {
  const decision = await authorizePlatformPermission({
    actor,
    permission: `platform.qa.${action}`,
  });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new QaControlCenterError("QA Control Center access is restricted to authorized Super Admins.", 403, "FORBIDDEN");
  }
}

export function withQaPlatformTransaction<Result>(
  actor: VerifiedPlatformActor,
  callback: (transaction: Prisma.TransactionClient) => Promise<Result>,
): Promise<Result> {
  if (!actor.platformMembershipId)
    throw new QaControlCenterError("A verified platform membership is required for QA access.", 403, "FORBIDDEN");
  return withPlatformTransaction(
    getPrismaClient(),
    {
      userId: actor.userId,
      platformMembershipId: actor.platformMembershipId,
      requestId: randomUUID(),
    },
    callback,
  );
}
