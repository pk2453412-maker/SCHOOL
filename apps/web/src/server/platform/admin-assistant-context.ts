import "server-only";
import { createHash } from "node:crypto";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";

export function adminContextKey(actor: VerifiedPlatformActor) {
  return createHash("sha256")
    .update(JSON.stringify([actor.userId, actor.platformMembershipId, actor.twoFactorVerifiedAt]))
    .digest("hex");
}
