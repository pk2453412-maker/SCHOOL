import { createSalesQuote } from "@/server/marketing/sales-quote.service";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";

export async function POST(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const body = await parseSalesJsonBody(request);
  if (!body.ok) return body.response;
  try {
    const { pdf, reference } = await createSalesQuote(actor,body.data);
    return new Response(new Uint8Array(pdf),{headers:{
      "Content-Type":"application/pdf", "Content-Disposition":"attachment; filename="+reference+".pdf",
      "Cache-Control":"private, no-store",
    }});
  } catch (error) { return respondSalesApiError(error,"QUOTE_FAILED","Unable to generate the quotation."); }
}
