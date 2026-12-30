import "server-only";
import { getPrismaClient } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedRequestSession } from "@/server/authorization-context";
import { platformTx } from "@/server/marketing/sales-crm.service";
import { getPlatformProfile } from "./platform-reporting.service";
import {
  characterSchema,
  publishSchema,
} from "@/features/marketing/product-assistant/character/schema";
import {
  initial,
  type StudioState,
} from "@/features/marketing/product-assistant/character/settings";
import type { z } from "zod";

const key = "support.assistant.character";
export class StudioError extends Error {
  constructor(readonly status: number) {
    super("Character Studio unavailable");
  }
}

export async function publishedCharacter() {
  const [row] = await getPrismaClient().$queryRaw<
    { value: unknown }[]
  >`SELECT public.assistant_character() AS value`;
  return characterSchema.parse(row.value ?? initial);
}

export async function characterStudio(
  change?: z.infer<typeof publishSchema>,
): Promise<StudioState> {
  const identity = await getVerifiedRequestSession();
  const s = identity?.session;
  const now = Date.now();
  if (
    !s ||
    identity?.authMode !== "COOKIE" ||
    !identity.rawSessionToken ||
    !s.platformMembershipId ||
    s.schoolId ||
    s.membershipId ||
    s.userStatus !== "ACTIVE" ||
    !s.twoFactorVerifiedAt ||
    now < s.twoFactorVerifiedAt.getTime() ||
    now >=
      Math.min(
        s.twoFactorVerifiedAt.getTime() + 900000,
        s.expiresAt.getTime(),
        s.absoluteExpiresAt.getTime(),
      )
  )
    throw new StudioError(401);
  const actor = {
    userId: s.userId,
    platformMembershipId: s.platformMembershipId,
    twoFactorVerifiedAt: s.twoFactorVerifiedAt,
  };
  if ((await getPlatformProfile(actor)).role !== "Admin") throw new StudioError(403);
  return platformTx(actor, async (tx) => {
    for (const permission of ["platform.configuration.manage", "platform.support.view"]) {
      const result = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
      if (!result.allowed || result.scope !== "PLATFORM") throw new StudioError(403);
    }
    if (change)
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('platform-setting:' || ${key},0))`;
    const row = await tx.platformSystemSetting.findUnique({ where: { key } });
    let settings = characterSchema.parse(row?.value ?? initial);
    let version = row?.version ?? 0;
    if (change) {
      if (change.version !== version) throw new StudioError(409);
      if (change.action === "rollback") {
        if (change.target >= version) throw new StudioError(400);
        const prior =
          change.target === 0
            ? { value: initial }
            : await tx.platformSystemSettingVersion.findUnique({
                where: { key_version: { key, version: change.target } },
              });
        if (!prior) throw new StudioError(404);
        settings = characterSchema.parse(prior.value);
      } else settings = change.settings;
      const reason =
        change.action === "rollback"
          ? "Restored version " + change.target
          : "Published character settings";
      version++;
      const data = { value: settings, version, updatedBy: actor.userId };
      await tx.platformSystemSetting.upsert({
        where: { key },
        create: { key, ...data },
        update: data,
      });
      await tx.platformSystemSettingVersion.create({
        data: { key, version, value: settings, reason, actorId: actor.userId },
      });
      await writePlatformAuditEvent(
        tx,
        { actorId: actor.userId, platformMembershipId: actor.platformMembershipId },
        {
          action: "support.character." + change.action,
          entityType: "PlatformSystemSetting",
          entityId: key,
          metadata: { version, reason },
        },
      );
    }
    const rows = await tx.platformSystemSettingVersion.findMany({
      where: { key },
      orderBy: { version: "desc" },
      take: 20,
      select: { version: true, createdAt: true, reason: true, actorId: true },
    });
    return {
      settings,
      version,
      history: rows.map((r) => ({
        version: r.version,
        date: r.createdAt.toISOString(),
        reason: r.reason,
        actor: r.actorId,
      })),
    };
  });
}
