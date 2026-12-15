"use client";

import { useMemo, useState } from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import {
  calculateSchoolFeeProjection,
  formatPaiseInr,
} from "./fee-calculator-engine";

export function FeeCalculatorClient() {
  const { pick } = useMarketingLocale();
  const [students, setStudents] = useState(500);
  const [monthlyFeeInput, setMonthlyFeeInput] = useState("3200");
  const [billingMonths, setBillingMonths] = useState(12);
  const [collectionPercent, setCollectionPercent] = useState(92);
  const [discountPercent, setDiscountPercent] = useState(4);

  const result = useMemo(
    () =>
      calculateSchoolFeeProjection({
        students,
        monthlyFeeInput,
        billingMonths,
        collectionPercent,
        discountPercent,
      }),
    [students, monthlyFeeInput, billingMonths, collectionPercent, discountPercent],
  );

  function handleReset() {
    setStudents(500);
    setMonthlyFeeInput("3200");
    setBillingMonths(12);
    setCollectionPercent(92);
    setDiscountPercent(4);
  }

  const collectedRatio =
    result.valid && result.netExpectedPaise > 0n
      ? Number((result.expectedCollectedPaise * 100n) / result.netExpectedPaise)
      : 0;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-10 lg:pt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Free Tools", href: "/tools" },
                { label: "Fee Calculator" },
              ]}
            />
            <button
              type="button"
              onClick={handleReset}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22]"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset Inputs
            </button>
          </div>

          <div className="mt-6 max-w-3xl space-y-3">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              Integer Minor-Unit Arithmetic · Zero Server Persistence
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">
              {pick({
                en: "School Fee Collection Calculator",
                hi: "विद्यालय शुल्क संग्रह कैलकुलेटर",
              })}
            </h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Estimate gross annual tuition, illustrative concessions, net billable fees, expected collections, and outstanding receivables using exact paise arithmetic.",
                hi: "सटीक पूर्णांक पैसे गणना का उपयोग कर सकल वार्षिक शुल्क, छूट, शुद्ध देय और बकाया राशि का अनुमान देखें।",
              })}
            </p>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Inputs */}
          <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-5 lg:col-span-5">
            <h2 className="marketing-font-display text-lg font-semibold text-[#161B22]">
              Fee Model Inputs
            </h2>

            <div className="space-y-4 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-[#161B22]">Number of Students</span>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={students}
                  onChange={(e) => setStudents(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-2 font-mono text-sm text-[#161B22]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#161B22]">
                  Monthly Tuition Fee per Student (INR ₹)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={monthlyFeeInput}
                  onChange={(e) => setMonthlyFeeInput(e.target.value)}
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-2 font-mono text-sm text-[#161B22]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#161B22]">
                  Billing Months per Academic Year (1–12)
                </span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={billingMonths}
                  onChange={(e) => setBillingMonths(Number(e.target.value) || 12)}
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-2 font-mono text-sm text-[#161B22]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs font-medium text-[#161B22]">
                  <span>Expected Collection Rate</span>
                  <span className="font-mono text-[#3156D8]">{collectionPercent}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={collectionPercent}
                  onChange={(e) => setCollectionPercent(Number(e.target.value))}
                  className="marketing-range mt-2 accent-[#3156D8]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs font-medium text-[#161B22]">
                  <span>Illustrative Scholarship / Sibling Concession</span>
                  <span className="font-mono text-[#0F766E]">{discountPercent}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={0.5}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  className="marketing-range mt-2 accent-[#0F766E]"
                />
              </label>
            </div>

            {!result.valid ? (
              <p role="alert" className="rounded-[3px] border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                {result.validationError}
              </p>
            ) : null}
          </div>

          {/* Right Output Breakdown */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-4">
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                    Illustrative Financial Output (Paise-Accurate BigInt)
                  </span>
                  <h2 className="marketing-font-display text-2xl font-semibold text-[#161B22]">
                    {result.valid ? formatPaiseInr(result.expectedCollectedPaise) : "₹0"}
                  </h2>
                  <p className="text-xs text-[#565D69]">Expected Collected Amount</p>
                </div>
                <div className="text-right font-mono text-xs text-[#565D69]">
                  <p>{result.students.toLocaleString("en-IN")} students × {result.billingMonths} months</p>
                </div>
              </div>

              {/* Accessible Visual Stacked Bar */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-[#565D69]">
                  <span>Collected Share ({collectedRatio}%)</span>
                  <span>Outstanding Share ({Math.max(0, 100 - collectedRatio)}%)</span>
                </div>
                <div
                  role="img"
                  aria-label={`Collection split: ${collectedRatio}% collected and ${Math.max(0, 100 - collectedRatio)}% outstanding`}
                  className="flex h-5 w-full overflow-hidden rounded-[3px] border border-[#DCDCD5] bg-[#FEF3C7]"
                >
                  <div
                    className="h-full bg-[#3156D8] transition-all duration-300"
                    style={{ width: `${collectedRatio}%` }}
                  />
                </div>
              </div>

              {/* Ledger Rows */}
              <dl className="divide-y divide-[#DCDCD5] text-sm">
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#565D69]">Gross Expected Tuition</dt>
                  <dd className="font-mono font-semibold text-[#161B22]">
                    {formatPaiseInr(result.grossExpectedPaise)}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#565D69]">
                    Less Illustrative Concession ({result.discountPercent}%)
                  </dt>
                  <dd className="font-mono text-[#0F766E]">
                    -{formatPaiseInr(result.discountPaise)}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5 font-semibold">
                  <dt className="text-[#161B22]">Net Expected Fees</dt>
                  <dd className="font-mono text-[#161B22]">
                    {formatPaiseInr(result.netExpectedPaise)}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#565D69]">
                    Expected Collected ({result.collectionPercent}%)
                  </dt>
                  <dd className="font-mono font-semibold text-[#3156D8]">
                    {formatPaiseInr(result.expectedCollectedPaise)}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#565D69]">Expected Outstanding Balance</dt>
                  <dd className="font-mono font-semibold text-[#B45309]">
                    {formatPaiseInr(result.expectedOutstandingPaise)}
                  </dd>
                </div>
              </dl>

              <p className="flex items-start gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 text-xs text-[#565D69]">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#3156D8]" aria-hidden="true" />
                <span>
                  Illustrative financial projection calculated solely in your browser. Not a guarantee of fee collection receipts; no school figures are transmitted or saved.
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
