import { getEffectiveSchoolAuthorizationSummary } from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { accessRevision } from "@/features/workspace/access-revision";

export const dynamic = "force-dynamic";
export async function GET() {
  const actor = await getVerifiedSchoolActor();
  const headers = { "Cache-Control": "private, no-store" };
  if (!actor) return new Response(null, { status: 401, headers });
  const summary = await getEffectiveSchoolAuthorizationSummary(actor);
  return Response.json({ revision: accessRevision(actor.membershipId, summary) }, { headers });
}
