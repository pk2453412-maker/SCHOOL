import { z } from "zod";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { successResponse, errorResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { platformTx, hasPlatformPermission, SalesCrmError } from "@/server/marketing/sales-crm.service";

const update = z.object({
  partnerId:z.uuid(),territory:z.string().trim().max(160),
  status:z.enum(["PENDING","VERIFIED","CHANGES_REQUIRED"]),note:z.string().trim().max(500),
  version:z.string().datetime().nullable(),
}).strict();
type Operations = { territory:string;status:string;note:string;version:Date };

export async function GET(request:Request) {
  const {actor,unauthorizedResponse} = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const target = new URL(request.url).searchParams.get("partnerId");
  if (target && !z.uuid().safeParse(target).success) return errorResponse("INVALID_INPUT","Invalid partner.",400);
  try {
    const result = await platformTx(actor,async tx=>{
      if (!await hasPlatformPermission(tx,actor,target?"platform.sales.leads.assign":"platform.sales.leads.view")) throw new SalesCrmError("Access denied.",403,"FORBIDDEN");
      const [row] = await tx.$queryRaw<Operations[]>`SELECT territory,review_status AS status,review_note AS note,updated_at AS version
        FROM sales_partner_operations WHERE partner_user_id=${target || actor.userId}::uuid`;
      return row ?? { territory:"", status:"PENDING", note:"", version:null };
    });
    return successResponse(result);
  } catch (error) { return respondSalesApiError(error,"PROFILE_FAILED","Partner review unavailable."); }
}

export async function PATCH(request: Request) {
  const {actor,unauthorizedResponse} = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = update.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return errorResponse("INVALID_INPUT","Invalid partner review.",400);
  const {partnerId,territory,status,note,version} = parsed.data;
  if (status==="CHANGES_REQUIRED" && !note) return errorResponse("INVALID_INPUT","Explain what needs updating.",400);
  if (actor.userId === partnerId) return errorResponse("FORBIDDEN","Self-review is unavailable.",403);
  try {
    const result = await platformTx(actor,async tx=>{
      if (!await hasPlatformPermission(tx,actor,"platform.sales.leads.assign")) throw new SalesCrmError("Access denied.",403,"FORBIDDEN");
      const [row] = await tx.$queryRaw<Operations[]>`INSERT INTO sales_partner_operations
        (partner_user_id,territory,review_status,review_note,updated_by)
        VALUES (${partnerId}::uuid,${territory},${status},${note},${actor.platformMembershipId}::uuid)
        ON CONFLICT(partner_user_id) DO UPDATE SET territory=EXCLUDED.territory,review_status=EXCLUDED.review_status,
          review_note=EXCLUDED.review_note,updated_by=EXCLUDED.updated_by,updated_at=CURRENT_TIMESTAMP
        WHERE sales_partner_operations.updated_at=${version}::timestamptz
        RETURNING territory,review_status AS status,review_note AS note,updated_at AS version`;
      if (!row) throw new SalesCrmError("Review changed. Reload before saving.",409,"CONFLICT");
      await writePlatformAuditEvent(tx,{actorId:actor.userId,platformMembershipId:actor.platformMembershipId!},
        {action:"sales.partner.review",entityId:partnerId,entityType:"SalesPartnerProfile",metadata:{status,territory}});
      return row;
    });
    return successResponse(result);
  } catch (error) { return respondSalesApiError(error,"REVIEW_FAILED","Could not save partner review."); }
}
