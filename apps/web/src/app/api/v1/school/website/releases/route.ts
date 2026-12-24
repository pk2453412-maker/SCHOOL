import { NextResponse } from "next/server";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  decideReleaseApproval,
  listWebsiteReleasesAndStatus,
  rollbackWebsiteToHistoricalRelease,
  scheduleWebsiteReleasePublication,
  submitReleaseForPublicationApproval,
} from "@/server/publishing/publication.service";
import { WebsitePublishingError } from "@/server/publishing/publishing-auth";
import {
  createSchoolWebsiteRelease,
  publishSchoolWebsiteRelease,
  SchoolWebsiteError,
} from "@/server/school/school-website.service";

export const dynamic = "force-dynamic";

async function resolveSchoolWebsiteId(actor: NonNullable<Awaited<ReturnType<typeof getVerifiedSchoolActor>>>) {
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => tx.website.findUnique({ where: { schoolId: actor.schoolId }, select: { id: true } }),
  );
}

async function resolveSchoolTimezone(actor: NonNullable<Awaited<ReturnType<typeof getVerifiedSchoolActor>>>) {
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const school = await tx.school.findUnique({
        where: { id: actor.schoolId },
        select: { defaultTimezone: true },
      });
      return school?.defaultTimezone ?? "UTC";
    },
  );
}

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    const ws = await resolveSchoolWebsiteId(actor);
    if (!ws) {
      return NextResponse.json(
        { error: { code: "WEBSITE_NOT_FOUND", message: "School website not initialized." } },
        { status: 404 },
      );
    }
    return NextResponse.json({ data: await listWebsiteReleasesAndStatus(ws.id) });
  } catch (error) {
    if (error instanceof WebsitePublishingError || error instanceof SchoolWebsiteError) {
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      );
    }
    throw error;
  }
}

export async function POST(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: "CREATE" | "SUBMIT" | "APPROVE" | "REJECT" | "PUBLISH" | "SCHEDULE" | "ROLLBACK";
      publish?: boolean;
      releaseId?: string;
      label?: string;
      pageSlug?: string;
      comment?: string;
      scheduledPublishAt?: string;
      timezone?: string;
      reason?: string;
    };

    if (body.publish && body.releaseId) {
      return NextResponse.json({ data: await publishSchoolWebsiteRelease(actor, body.releaseId) });
    }

    if (body.action && body.action !== "CREATE") {
      const ws = await resolveSchoolWebsiteId(actor);
      if (!ws) {
        return NextResponse.json(
          { error: { code: "WEBSITE_NOT_FOUND", message: "School website not initialized." } },
          { status: 404 },
        );
      }
      const releaseId = body.releaseId ?? "";
      if (body.action === "SUBMIT") {
        return NextResponse.json({ data: await submitReleaseForPublicationApproval(ws.id, releaseId) });
      }
      if (body.action === "APPROVE" || body.action === "REJECT") {
        return NextResponse.json({
          data: await decideReleaseApproval(
            ws.id,
            releaseId,
            {
              decision: body.action === "APPROVE" ? "APPROVED" : "CHANGES_REQUESTED",
              ...(body.comment ? { comment: body.comment } : {}),
            },
          ),
        });
      }
      if (body.action === "PUBLISH") {
        return NextResponse.json({ data: await publishSchoolWebsiteRelease(actor, releaseId) });
      }
      if (body.action === "SCHEDULE") {
        const timezone = body.timezone ?? (await resolveSchoolTimezone(actor));
        return NextResponse.json({
          data: await scheduleWebsiteReleasePublication(
            ws.id,
            releaseId,
            {
              scheduledForIso: body.scheduledPublishAt ?? "",
              timezone,
            },
          ),
        });
      }
      if (body.action === "ROLLBACK") {
        return NextResponse.json({
          data: await rollbackWebsiteToHistoricalRelease(
            ws.id,
            releaseId,
            body.reason?.trim() || "Rolled back by Principal via mobile",
          ),
        });
      }
    }

    const createPayload = {
      ...(body.label ? { label: body.label } : {}),
      ...(body.pageSlug ? { pageSlug: body.pageSlug } : {}),
    };
    return NextResponse.json({ data: await createSchoolWebsiteRelease(actor, createPayload) }, { status: 201 });
  } catch (error) {
    if (error instanceof WebsitePublishingError || error instanceof SchoolWebsiteError) {
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      );
    }
    throw error;
  }
}
