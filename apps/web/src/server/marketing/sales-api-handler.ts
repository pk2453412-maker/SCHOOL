import "server-only";
import { NextRequest } from "next/server";
import { errorResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SalesCrmError } from "./sales-crm.service";
import { PartnerFinancialError } from "@/server/billing/partner-financial.service";
import { CompanyFinanceError } from "@/server/platform/company-finance.service";

export async function requirePlatformSalesActor() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return {
      actor: null,
      unauthorizedResponse: errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401),
    };
  }
  return { actor, unauthorizedResponse: null };
}

export async function parseSalesJsonBody(request: NextRequest | Request): Promise<
  | { ok: true; data: unknown }
  | { ok: false; response: ReturnType<typeof errorResponse> }
> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", "Request body must be valid JSON.", 400),
    };
  }
}

export function respondSalesApiError(err: unknown, fallbackCode: string, fallbackMessage: string) {
  if (err instanceof SalesCrmError) {
    return errorResponse(err.code, err.message, err.status);
  }
  if (err instanceof PartnerFinancialError) return errorResponse(err.code, err.message, err.status);
  if (err instanceof CompanyFinanceError) return errorResponse(err.code, err.message, err.status);
  return errorResponse(fallbackCode, fallbackMessage, 500);
}
