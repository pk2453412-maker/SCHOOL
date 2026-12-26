import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import PDFDocument from "pdfkit";
import { calculatePlanPrice, billingCycles, calculateDiscount, type BillingCycle } from "@arclivo/billing";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { getPublicPublishedPlans, type PublicPublishedPlanView } from "./public-plans.service";
import { platformTx, resolveSalesPermissions, SalesCrmError } from "./sales-crm.service";

const inputSchema = z.object({
  leadId: z.uuid(), code: z.string().trim().min(1).max(60), cycle: z.enum(billingCycles),
  students: z.number().int().min(1).max(100000), coupon: z.string().trim().max(64).optional(),
}).strict();

export function priceSalesQuote(plan: Pick<PublicPublishedPlanView,"pricing"|"billingCycles"|"limits">, cycle: BillingCycle, students: number) {
  const pricing = plan.pricing;
  if (!plan.billingCycles.includes(cycle) || (plan.limits.activeStudents != null && BigInt(students) > BigInt(plan.limits.activeStudents))) {
    throw new SalesCrmError("Choose a supported cycle and student count for this plan.", 400, "INVALID_INPUT");
  }
  const base = pricing.model === "FIXED" ? pricing.prices[cycle] :
    pricing.model === "HYBRID" ? pricing.basePricePerCycle[cycle] : undefined;
  if ((pricing.model === "FIXED" || pricing.model === "HYBRID") && base == null) {
    throw new SalesCrmError("This cycle has no published price.", 409, "CONFLICT");
  }
  return calculatePlanPrice(
    pricing.model === "FIXED" ? { ...pricing, pricePerCycleMinor: BigInt(base!) } :
    pricing.model === "HYBRID" ? { ...pricing, basePricePerCycleMinor: BigInt(base!),
      additionalStudentPerMonthMinor: BigInt(pricing.additionalStudentPerMonthMinor) } :
    pricing.model === "TIERED" ? { ...pricing, tiers: pricing.tiers.map(tier => ({ ...tier, monthlyMinor: BigInt(tier.monthlyMinor) })) } :
      { ...pricing, pricePerStudentPerMonthMinor: BigInt(pricing.pricePerStudentPerMonthMinor),
        minimumMonthlyChargeMinor: BigInt(pricing.minimumMonthlyChargeMinor ?? "0") },
    cycle, { activeStudentCount: students, measuredAt: new Date() });
}

function renderQuote(school: string, reference: string, rows: string[][]) {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.fillColor("#2055d4").font("Helvetica-Bold").fontSize(14).text("ARCLIVO    /    SCHOOL CLOUD");
    doc.moveDown(2).fillColor("#142340").fontSize(28).text("Subscription quotation");
    doc.moveDown(.4).font("Helvetica").fontSize(11).text(reference + "    |    " + new Date().toLocaleDateString("en-IN", {timeZone:"Asia/Kolkata"}));
    doc.moveDown(2).font("Helvetica-Bold").fontSize(17).text(school);
    doc.moveDown();
    for (const [label, value] of rows) {
      const y = doc.y;
      doc.fillColor("#60728c").font("Helvetica").fontSize(11).text(label,48,y,{width:148});
      doc.fillColor("#142340").font("Helvetica-Bold").text(value,200,y,{width:340,align:"right"});
      doc.moveDown();
      doc.moveTo(48,doc.y).lineTo(547,doc.y).strokeColor("#dde6f0").stroke();
      doc.moveDown();
    }
    doc.fillColor("#52637b").font("Helvetica").fontSize(10).text("Estimate before applicable taxes and add-ons. Final charges depend on approved enrollment, plan and coupon eligibility at invoicing. This document does not confirm payment or activate service.",48,doc.y+14,{width:488});
    doc.end();
  });
}

export async function createSalesQuote(actor: VerifiedPlatformActor, raw: unknown) {
  const result = inputSchema.safeParse(raw);
  if (!result.success) throw new SalesCrmError("Check lead, plan, cycle and student count.",400,"INVALID_INPUT");
  const { leadId, code, students, cycle, coupon } = result.data;
  const catalog = await getPublicPublishedPlans();
  const plan = catalog.plans.find(row => row.code === code);
  if (!plan) throw new SalesCrmError("This plan is no longer published.",409,"CONFLICT");
  const price = priceSalesQuote(plan,cycle,students);
  return platformTx(actor, async tx => {
    const perms = await resolveSalesPermissions(tx,actor);
    if (!perms.canManageLeads || !perms.canViewLeads) throw new SalesCrmError("Quotation access denied.",403,"FORBIDDEN");
    const lead = await tx.salesLead.findFirst({ where: { id:leadId, ...(perms.canAssignAll ? {} : {assignedToUserId:actor.userId}) } });
    if (!lead) throw new SalesCrmError("Lead unavailable.",404,"NOT_FOUND");
    if (lead.status === "LOST") throw new SalesCrmError("Reopen the lead before quoting.",409,"CONFLICT");
    let discount = 0n;
    if (coupon) {
      const row = await tx.coupon.findUnique({where:{code:coupon.toUpperCase()}});
      const now = new Date();
      const invalid = new SalesCrmError("Coupon unavailable for this quotation.",409,"CONFLICT");
      if (!row?.isActive || row.schoolSpecific || row.startsAt > now || row.expiresAt <= now ||
          (row.currency && row.currency !== price.currency) ||
          (row.minimumAmountMinor && price.amountMinor < BigInt(row.minimumAmountMinor))) throw invalid;
      if (row.maxRedemptions != null) {
        const [count] = await tx.$queryRaw<Array<{ used: number }>>`
          SELECT count(*)::int AS used FROM coupon_redemptions r LEFT JOIN billing_invoices i
          ON i.id=r.invoice_id AND i.school_id=r.school_id
          WHERE r.coupon_id=${row.id}::uuid AND (i.status IS NULL OR i.status <> 'VOID')`;
        if (count.used >= row.maxRedemptions) throw invalid;
      }
      if (row.kind === "FIXED" && row.fixedMinor != null) discount = calculateDiscount(price,{kind:"FIXED",currency:price.currency,amountMinor:BigInt(row.fixedMinor)}).amountMinor;
      else if (row.kind === "PERCENTAGE" && row.valueBasisPoints != null) discount = calculateDiscount(price,{kind:"PERCENTAGE",currency:price.currency,basisPoints:row.valueBasisPoints}).amountMinor;
      if (discount <= 0n || discount >= price.amountMinor) throw invalid;
    }
    const money = (amount: bigint) => formatBillingAmount(price.currency,amount);
    const id = randomUUID();
    const reference = "Q-" + id.slice(0,8).toUpperCase();
    const total = money(price.amountMinor-discount);
    const pdf = await renderQuote(lead.schoolName, reference + "    |    " + lead.referenceCode, [
      ["Subscription",plan.name],["Billing cycle",cycle.replaceAll("_"," ")],["Students",String(students)],
      ["Plan price",money(price.amountMinor)],["Discount",money(discount)],["Estimated total",total],
    ]);
    await tx.salesLeadActivity.create({data:{id,leadId,actorUserId:actor.userId,activityType:"QUOTATION_CREATED",
      summary:[reference,plan.name,cycle,students+" students",total,coupon && "Discount "+money(discount)].filter(Boolean).join(" · ")}});
    await writePlatformAuditEvent(tx,{actorId:actor.userId,platformMembershipId:actor.platformMembershipId!},
      {action:"sales.quotation.created",entityType:"SalesLead",entityId:leadId,metadata:{reference,code,cycle,students,total}});
    return {pdf,reference};
  });
}
