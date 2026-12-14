"use client";

import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";
import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

const workflowStages = [
  { id: "structure", label: "Fee Structure", detail: "Configure tuition, laboratory, and transport schedules per academic term and class." },
  { id: "invoice", label: "Student Invoice", detail: "Generate deterministic minor-unit invoices factoring approved concessions." },
  { id: "payment", label: "Verified Payment", detail: "Process settlements through verified cash desk or configured provider webhooks safely." },
  { id: "receipt", label: "Receipt PDF", detail: "Issue sequential official receipts solely after confirmed settlement." },
  { id: "reconcile", label: "Double-Entry Sync", detail: "Post balanced asset/income journals without manual re-keying." },
  { id: "report", label: "Financial Reports", detail: "Inspect receivable ledgers and trial balance outputs cleanly." },
] as const;

function formatInrMinor(minorUnits: number): string {
  const whole = Math.floor(minorUnits / 100);
  const paise = Math.abs(minorUnits % 100);
  return `₹${whole.toLocaleString("en-IN")}.${String(paise).padStart(2, "0")}`;
}

export function FinanceClarityPage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const HeroHeading = embedded ? "h2" : "h1";
  const [sampleStudents, setSampleStudents] = useState(600);
  const [sampleFeeRupees, setSampleFeeRupees] = useState(12000);
  const [collectionPct, setCollectionPct] = useState(85);
  const [selectedStageIdx, setSelectedStageIdx] = useState(0);

  const entry = getProductEntry("finance");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeStage = workflowStages[selectedStageIdx] ?? workflowStages[0]!;

  // Deterministic exact integer minor-unit computation (paise)
  const calc = useMemo(() => {
    const feeMinor = Math.round(sampleFeeRupees) * 100;
    const expectedMinor = Math.round(sampleStudents) * feeMinor;
    const collectedMinor = Math.round((expectedMinor * collectionPct) / 100);
    const outstandingMinor = expectedMinor - collectedMinor;
    return { expectedMinor, collectedMinor, outstandingMinor };
  }, [sampleStudents, sampleFeeRupees, collectionPct]);

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className="min-h-screen bg-[#FFFFFF]">
      {/* FINANCIAL CLARITY NUMERICAL SWISS HERO */}
      <section className="border-b border-[#161B22] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Manage", href: "/product" },
              { label: "Fees & Accounting" },
            ]}
          />

          <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
            <div className="space-y-6 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#166534] uppercase">
                  Financial Clarity
                </span>
                <AvailabilityPill status={entry.availability} />
              </div>

              <HeroHeading className="marketing-hero-h1 text-[#161B22]">
                Every transaction.{" "}
                <span className="marketing-font-serif italic font-normal text-[#166534]">
                  A clearer picture.
                </span>
              </HeroHeading>

              <p className="text-base leading-relaxed text-[#565D69]">
                Eliminate spreadsheet drift and unbalanced receipt books. Arclivo tracks tuition billing in exact integer minor units connected natively to double-entry accounting journals and payroll approvals.
              </p>

              <div className="border-t border-[#DCDCD5] pt-5 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-mono text-[#166534] font-semibold">MINOR UNITS</p>
                  <p className="mt-1 text-[#565D69]">Zero IEEE float drift across installments and taxes.</p>
                </div>
                <div>
                  <p className="font-mono text-[#166534] font-semibold">SEPARATE BOOKS</p>
                  <p className="mt-1 text-[#565D69]">School fee receipts never mingle with SaaS platform billing.</p>
                </div>
              </div>
            </div>

            {/* Interactive Fee Collection Demonstration Calculator */}
            <div className="border border-[#161B22] bg-[#F5F3EE] lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#161B22] bg-[#166534] px-5 py-3 text-white">
                <span className="font-mono text-xs font-semibold uppercase">
                  Illustrative Fee Collection Demonstration
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSampleStudents(600);
                    setSampleFeeRupees(12000);
                    setCollectionPct(85);
                  }}
                  className="inline-flex items-center gap-1 border border-white/40 px-2.5 py-1 font-mono text-[10px] hover:bg-white hover:text-[#166534] cursor-pointer"
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="p-6 lg:p-8 space-y-8">
                {/* Numeric Display Strip */}
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="border border-[#DCDCD5] bg-[#FFFFFF] p-4">
                    <p className="font-mono text-[10px] uppercase text-[#565D69]">Expected Total</p>
                    <p className="mt-1 marketing-font-display text-xl sm:text-2xl font-bold text-[#161B22] tabular-nums">
                      {formatInrMinor(calc.expectedMinor)}
                    </p>
                  </div>
                  <div className="border border-[#166534] bg-[#DCFCE7] p-4">
                    <p className="font-mono text-[10px] uppercase text-[#166534]">Sample Collected</p>
                    <p className="mt-1 marketing-font-display text-xl sm:text-2xl font-bold text-[#0F3B24] tabular-nums">
                      {formatInrMinor(calc.collectedMinor)}
                    </p>
                  </div>
                  <div className="border border-[#DCDCD5] bg-[#FFFFFF] p-4">
                    <p className="font-mono text-[10px] uppercase text-[#565D69]">Outstanding</p>
                    <p className="mt-1 marketing-font-display text-xl sm:text-2xl font-bold text-[#161B22] tabular-nums">
                      {formatInrMinor(calc.outstandingMinor)}
                    </p>
                  </div>
                </div>

                {/* Proportional Visual Ledger Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between font-mono text-[11px] text-[#565D69]">
                    <span>Collected Share ({collectionPct}%)</span>
                    <span>Pending Share ({100 - collectionPct}%)</span>
                  </div>
                  <div className="h-3 w-full border border-[#161B22] bg-[#FFFFFF] overflow-hidden flex">
                    <div
                      className="h-full bg-[#166534] transition-all"
                      style={{ width: `${collectionPct}%` }}
                    />
                  </div>
                </div>

                {/* Interactive Range Controls */}
                <div className="grid gap-5 sm:grid-cols-3 border-t border-[#DCDCD5] pt-6">
                  <label className="block space-y-2 text-xs">
                    <span className="flex justify-between font-medium text-[#161B22]">
                      <span>Sample Students</span>
                      <span className="font-mono font-semibold text-[#166534]">{sampleStudents}</span>
                    </span>
                    <input
                      type="range"
                      min={100}
                      max={2500}
                      step={50}
                      value={sampleStudents}
                      onChange={(e) => setSampleStudents(Number(e.target.value))}
                      className="w-full accent-[#166534]"
                    />
                  </label>

                  <label className="block space-y-2 text-xs">
                    <span className="flex justify-between font-medium text-[#161B22]">
                      <span>Term Fee (INR)</span>
                      <span className="font-mono font-semibold text-[#166534]">₹{sampleFeeRupees.toLocaleString("en-IN")}</span>
                    </span>
                    <input
                      type="range"
                      min={2000}
                      max={50000}
                      step={500}
                      value={sampleFeeRupees}
                      onChange={(e) => setSampleFeeRupees(Number(e.target.value))}
                      className="w-full accent-[#166534]"
                    />
                  </label>

                  <label className="block space-y-2 text-xs">
                    <span className="flex justify-between font-medium text-[#161B22]">
                      <span>Collection Rate</span>
                      <span className="font-mono font-semibold text-[#166534]">{collectionPct}%</span>
                    </span>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={1}
                      value={collectionPct}
                      onChange={(e) => setCollectionPct(Number(e.target.value))}
                      className="w-full accent-[#166534]"
                    />
                  </label>
                </div>

                <p className="text-[11px] text-[#565D69]">
                  Disclosure: Interactive arithmetic demonstration using fictional parameters—not a revenue forecast, live gateway settlement, or historical savings claim.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Financial Workflow: Fee Structure -> Ledger -> Report */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container py-16 lg:py-22 space-y-8">
          <div className="space-y-2">
            <span className="font-mono text-xs font-semibold text-[#166534] uppercase">
              Balanced Double-Entry Workflow
            </span>
            <h2 className="marketing-h3 text-[#161B22]">
              Follow one fee record from fee schedule to audited trial balance.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Financial ledger workflow steps"
            className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6"
          >
            {workflowStages.map((stage, idx) => (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={idx === selectedStageIdx}
                onClick={() => setSelectedStageIdx(idx)}
                className={cn(
                  "border p-3.5 text-left transition-colors cursor-pointer",
                  idx === selectedStageIdx
                    ? "border-[#166534] bg-[#166534] text-white"
                    : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#166534]",
                )}
              >
                <span className="block font-mono text-[10px] opacity-80">0{idx + 1}</span>
                <span className="mt-1 block text-xs font-semibold">{stage.label}</span>
              </button>
            ))}
          </div>

          <div className={cn("grid gap-6", !embedded && "lg:grid-cols-[3fr_2fr]")}>
            <div className="border border-[#161B22] bg-[#FFFFFF] p-6">
              <p className="font-mono text-xs font-semibold text-[#166534]">
                STAGE 0{selectedStageIdx + 1} · {activeStage.label.toUpperCase()}
              </p>
              <p className="mt-2 text-base text-[#161B22]">{activeStage.detail}</p>
            </div>
            {!embedded && (
              <EditorialImage
                photo={editorialPhotos["school-finance-office"]}
                sizes={editorialImageSizes.half}
                className="aspect-[4/3] sm:aspect-video"
                imageClassName="object-[center_44%]"
              />
            )}
          </div>
        </div>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="Finance & Accounting"
        title="Reconcile tuition ledgers cleanly without manual journal guesswork."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
        accentHex="#166534"
      />
    </PageLandmark>
  );
}
