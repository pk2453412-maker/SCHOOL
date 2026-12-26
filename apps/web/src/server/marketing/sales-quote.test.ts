// @vitest-environment node
import { expect, it, vi } from "vitest";
import { salesDay, salesDayBounds, salesInstant } from "@/features/sales/sales-time";
import type { PublicPublishedPlanView } from "./public-plans.service";
import { priceSalesQuote } from "./sales-quote.service";

vi.mock("./public-plans.service",()=>({getPublicPublishedPlans:vi.fn()}));
vi.mock("./sales-crm.service",()=>({SalesCrmError:class extends Error {}, platformTx:vi.fn(),resolveSalesPermissions:vi.fn()}));
vi.mock("@arclivo/database/audit",()=>({writePlatformAuditEvent:vi.fn()}));

it("treats India midnight consistently on UTC servers",()=>{
  const midnight = salesInstant("2026-12-01T00:00");
  expect(midnight).toBe("2026-11-30T18:30:00.000Z");
  expect(salesDay(midnight)).toBe("2026-12-01");
  const {startOfToday,endOfToday} = salesDayBounds(new Date(midnight));
  expect(startOfToday.toISOString()).toBe(midnight);
  expect(endOfToday.toISOString()).toBe("2026-12-01T18:29:59.999Z");
});

function plan(pricing:PublicPublishedPlanView["pricing"]) {
  return {billingCycles:["QUARTERLY"],pricing,limits:{activeStudents:"100"}};
}
it("quotes only available billing cycles and honors the approved student limit",()=>{
  const fixed = plan({model:"FIXED",currency:"INR",prices:{QUARTERLY:"90000"}});
  expect(priceSalesQuote(fixed,"QUARTERLY",80).amountMinor).toBe(90000n);
  expect(()=>priceSalesQuote(fixed,"MONTHLY",80)).toThrow();
  expect(()=>priceSalesQuote(fixed,"QUARTERLY",101)).toThrow();
});
it("uses cycle length, tier method, minimums and included seats",()=>{
  const amount = (pricing:PublicPublishedPlanView["pricing"])=>priceSalesQuote(plan(pricing),"QUARTERLY",10).amountMinor;
  expect(amount({model:"HYBRID",currency:"INR",basePricePerCycle:{QUARTERLY:"1000"},includedStudents:5,additionalStudentPerMonthMinor:"100"})).toBe(2500n);
  expect(amount({model:"PER_STUDENT",currency:"INR",minimumBillableStudents:15,pricePerStudentPerMonthMinor:"10"})).toBe(450n);
  expect(amount({model:"TIERED",currency:"INR",method:"GRADUATED",tiers:[{upTo:5,monthlyMinor:"30"},{upTo:null,monthlyMinor:"20"}]})).toBe(750n);
});
