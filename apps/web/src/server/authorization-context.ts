import "server-only";
import {getPrismaClient} from "@arclivo/database/client";
import {withTenantTransaction} from "@arclivo/database/tenant";
import {effectivePlan} from "@arclivo/database/school-plan";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import {
  getAuthSessionFromBearerToken,
  getAuthSessionFromRawToken,
  SESSION_COOKIE_NAME,
  type CurrentAuthSession,
} from "@arclivo/auth";
import type {
  VerifiedPlatformActor,
  VerifiedSchoolActor,
} from "@arclivo/permissions/server";

export interface VerifiedRequestSessionContext {
  session: CurrentAuthSession;
  authMode: "COOKIE" | "BEARER";
  rawSessionToken: string | null;
}

type VerifiedSchoolRequestActor = VerifiedSchoolActor & {
  schoolId: string;
  membershipId: string;
};

export async function getVerifiedRequestSession(): Promise<VerifiedRequestSessionContext | null> {
  const rawCookieToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (rawCookieToken) {
    const session = await getAuthSessionFromRawToken(rawCookieToken);
    if (session) {
      return { session, authMode: "COOKIE", rawSessionToken: rawCookieToken };
    }
  }

  const authorization = (await headers()).get("authorization");
  if (!authorization) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  if (!match?.[1]) return null;
  const bearerSession = await getAuthSessionFromBearerToken(match[1].trim());
  if (!bearerSession) return null;
  if (bearerSession.schoolId && bearerSession.membershipId) {
    const {schoolId,membershipId,userId} = bearerSession;
    const plan = await withTenantTransaction(getPrismaClient(),{schoolId,actorId:userId,actorMembershipId:membershipId},tx=>effectivePlan(tx,schoolId));
    if(plan && !plan.features.includes("mobile-app"))return null;
  }
  return { session: bearerSession, authMode: "BEARER", rawSessionToken: null };
}

export async function getVerifiedSchoolActor(): Promise<VerifiedSchoolRequestActor | null> {
  const verified = await getVerifiedRequestSession();
  const session = verified?.session;
  if (!session?.schoolId || !session.membershipId) return null;
  return {
    userId: session.userId,
    schoolId: session.schoolId,
    membershipId: session.membershipId,
    branchMembershipId: session.branchMembershipId,
    twoFactorVerifiedAt: session.twoFactorVerifiedAt,
  };
}

export async function getVerifiedSchoolActorWithSession(): Promise<{
  actor: VerifiedSchoolRequestActor;
  session: CurrentAuthSession;
  authMode: "COOKIE" | "BEARER";
  rawSessionToken: string | null;
} | null> {
  const verified = await getVerifiedRequestSession();
  const session = verified?.session;
  if (!verified || !session?.schoolId || !session.membershipId) return null;
  return {
    actor: {
      userId: session.userId,
      schoolId: session.schoolId,
      membershipId: session.membershipId,
      branchMembershipId: session.branchMembershipId,
      twoFactorVerifiedAt: session.twoFactorVerifiedAt,
    },
    session,
    authMode: verified.authMode,
    rawSessionToken: verified.rawSessionToken,
  };
}

export const getVerifiedPlatformActor = cache(async (): Promise<VerifiedPlatformActor | null> => {
  const verified = await getVerifiedRequestSession();
  const session = verified?.session;
  if (!session?.platformMembershipId || session.schoolId || session.membershipId) return null;
  return {
    userId: session.userId,
    platformMembershipId: session.platformMembershipId,
    twoFactorVerifiedAt: session.twoFactorVerifiedAt,
  };
});
