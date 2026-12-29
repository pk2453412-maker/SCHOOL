import "server-only";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import type { Department } from "@/features/marketing/product-assistant/visitor-departments";
import { hasPlatformPermission, platformTx, SalesCrmError } from "./sales-crm.service";

interface VisitorRow {
  id: string;
  ticketNumber: string;
  department: Department;
  language: string;
  email: string;
  message: string;
  status: string;
  createdAt: Date;
}

export function listVisitorTickets(
  actor: VerifiedPlatformActor,
  search: string,
  department?: Department,
) {
  return platformTx(actor, async (tx) => {
    if (!(await hasPlatformPermission(tx, actor, "platform.support.view"))) {
      throw new SalesCrmError("Support inbox access required.", 403, "FORBIDDEN");
    }
    const query = search.trim().slice(0, 120);
    return tx.$queryRaw<VisitorRow[]>`
      SELECT id, ticket_number AS "ticketNumber", department, email, language, message, status, created_at AS "createdAt"
      FROM visitor_support_tickets
      WHERE (${department ?? null}::text IS NULL OR department = ${department ?? null})
        AND strpos(lower(concat_ws(' ',ticket_number,email,message,department)),lower(${query})) > 0
      ORDER BY created_at DESC, id DESC LIMIT 100`;
  });
}
