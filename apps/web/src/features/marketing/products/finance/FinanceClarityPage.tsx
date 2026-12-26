"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

const workflowStages = [
  {
    id: "structure",
    label: "Fee Structure",
    detail: "Configure tuition, laboratory, and transport schedules per academic term and class.",
    ledgerEntry: "Schedule Template · Grade 8 · Academic Term 2026–27",
    controlRule: "All amounts stored strictly as integer paise without floating-point rounding.",
  },
  {
    id: "invoice",
    label: "Student Invoice",
    detail: "Generate deterministic minor-unit invoices factoring approved concessions.",
    ledgerEntry: "Dr. Student Receivable · Cr. Tuition & Lab Income",
    controlRule: "Concession approvals remain linked to authorized bursar review logs.",
  },
  {
    id: "payment",
    label: "Verified Payment",
    detail:
      "Process settlements through verified cash desk or configured provider webhooks safely.",
    ledgerEntry: "Dr. Cash / Gateway Clearing · Cr. Student Receivable",
    controlRule: "Idempotent payment webhook keys deduplicate retries automatically.",
  },
  {
    id: "receipt",
    label: "Receipt PDF",
    detail: "Issue sequential official receipts solely after confirmed settlement.",
    ledgerEntry: "Receipt Series #REC-2026 · Locked Upon Clearance",
    controlRule: "Tenant-isolated PDF archive protects minor billing details from public URLs.",
  },
  {
    id: "reconcile",
    label: "Double-Entry Sync",
    detail: "Post balanced asset/income journals without manual re-keying.",
    ledgerEntry: "Total Debits == Total Credits · Balanced Assertion",
    controlRule: "Period-end close prevents retrospective edits to locked fiscal dates.",
  },
  {
    id: "report",
    label: "Financial Reports",
    detail: "Inspect receivable ledgers and trial balance outputs.",
    ledgerEntry: "Branch-Scoped Trial Balance & Overdue Digest",
    controlRule: "Formula-sanitized exports guard spreadsheet downloads.",
  },
] as const;

function formatInrMinor(minorUnits: number): string {
  const whole = Math.floor(minorUnits / 100);
  const paise = Math.abs(minorUnits % 100);
  return `₹${whole.toLocaleString("en-IN")}.${String(paise).padStart(2, "0")}`;
}

export function FinanceClarityPage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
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
    <PageLandmark id={embedded ? undefined : "main-content"} className={s.page}>
      {!embedded && <PageCover page="finance" />}
      <div id={embedded ? undefined : "explore"} className={s.experience} data-page="finance">
        <section className={s.demo}>
          <div className={"marketing-container " + s.split}>
            <div>
              <div className={s.intro}>
                <p className={s.eyebrow}>Fee calculator</p>
                <h2 className={s.title}>How much is still due?</h2>
                <p>
                  Change the number of students, the amount billed or the payments received. See
                  what the school collected and what families still owe.
                </p>
              </div>
            </div>
            <div className={s.example} data-dark={false}>
              <EditorialReveal
                delay={0.08}
                className="overflow-hidden rounded-2xl border border-[#081B38] bg-[#F8FAFC] shadow-xs lg:col-span-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#081B38] bg-[#166534] px-5 py-3 text-white">
                  <span className="font-mono text-xs font-semibold uppercase">
                    Sample fee collection
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSampleStudents(600);
                      setSampleFeeRupees(12000);
                      setCollectionPct(85);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[2px] border border-white/40 px-2.5 py-1 font-mono text-[10px] transition-colors hover:bg-white hover:text-[#166534]"
                  >
                    <RotateCcw className="size-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="space-y-8 p-6 lg:p-8">
                  {/* Numeric Display Strip */}
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-4">
                      <p className="font-mono text-[10px] text-[#475467] uppercase">
                        Expected Total
                      </p>
                      <p className="marketing-font-display mt-1 text-xl font-bold text-[#081B38] tabular-nums sm:text-2xl">
                        {formatInrMinor(calc.expectedMinor)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#166534] bg-[#DCFCE7] p-4">
                      <p className="font-mono text-[10px] text-[#166534] uppercase">Collected</p>
                      <p className="marketing-font-display mt-1 text-xl font-bold text-[#0F3B24] tabular-nums sm:text-2xl">
                        {formatInrMinor(calc.collectedMinor)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-4">
                      <p className="font-mono text-[10px] text-[#475467] uppercase">Outstanding</p>
                      <p className="marketing-font-display mt-1 text-xl font-bold text-[#081B38] tabular-nums sm:text-2xl">
                        {formatInrMinor(calc.outstandingMinor)}
                      </p>
                    </div>
                  </div>

                  {/* Proportional Visual Ledger Bar */}
                  <div className="space-y-2">
                    <div className="flex justify-between font-mono text-[11px] text-[#475467]">
                      <span>Collected Share ({collectionPct}%)</span>
                      <span>Pending Share ({100 - collectionPct}%)</span>
                    </div>
                    <div className="flex h-3 w-full overflow-hidden rounded-[2px] border border-[#081B38] bg-[#FFFFFF]">
                      <div
                        className="h-full bg-[#166534] transition-all duration-300"
                        style={{ width: `${collectionPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Interactive Range Controls */}
                  <div className="grid gap-5 border-t border-[#E4E7EC] pt-6 sm:grid-cols-3">
                    <label className="block space-y-2.5 text-xs">
                      <span className="flex justify-between font-medium text-[#081B38]">
                        <span>Sample students</span>
                        <span className="font-mono font-semibold text-[#166534]">
                          {sampleStudents}
                        </span>
                      </span>
                      <input
                        type="range"
                        min={100}
                        max={2500}
                        step={50}
                        value={sampleStudents}
                        onChange={(e) => setSampleStudents(Number(e.target.value))}
                        className="marketing-range w-full accent-[#166534]"
                      />
                    </label>

                    <label className="block space-y-2.5 text-xs">
                      <span className="flex justify-between font-medium text-[#081B38]">
                        <span>Term fee</span>
                        <span className="font-mono font-semibold text-[#166534]">
                          ₹{sampleFeeRupees.toLocaleString("en-IN")}
                        </span>
                      </span>
                      <input
                        type="range"
                        min={2000}
                        max={50000}
                        step={500}
                        value={sampleFeeRupees}
                        onChange={(e) => setSampleFeeRupees(Number(e.target.value))}
                        className="marketing-range w-full accent-[#166534]"
                      />
                    </label>

                    <label className="block space-y-2.5 text-xs">
                      <span className="flex justify-between font-medium text-[#081B38]">
                        <span>Collection Rate</span>
                        <span className="font-mono font-semibold text-[#166534]">
                          {collectionPct}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        step={1}
                        value={collectionPct}
                        onChange={(e) => setCollectionPct(Number(e.target.value))}
                        className="marketing-range w-full accent-[#166534]"
                      />
                    </label>
                  </div>

                  <p className="text-[11px] text-[#475467]">
                    These sample figures show how the calculation works. Your school’s actual
                    collections will vary.
                  </p>
                </div>
              </EditorialReveal>
            </div>
          </div>
        </section>

        {/* Interactive Financial Workflow: Fee Structure -> Ledger -> Report */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <EditorialReveal className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="space-y-2">
              <span className="font-mono text-xs font-semibold text-[#166534] uppercase">
                Balanced Double-Entry Workflow
              </span>
              <h2 className="marketing-h3 text-[#081B38]">
                Follow a payment through the accounts.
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
                    "cursor-pointer rounded-lg border p-3.5 text-left transition-colors",
                    idx === selectedStageIdx
                      ? "border-[#166534] bg-[#166534] text-white shadow-xs"
                      : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38] hover:border-[#166534]",
                  )}
                >
                  <span className="block font-mono text-[10px] opacity-80">0{idx + 1}</span>
                  <span className="mt-1 block text-xs font-semibold">{stage.label}</span>
                </button>
              ))}
            </div>

            <div className={cn("grid gap-6", !embedded && "lg:grid-cols-12 lg:items-center")}>
              <div
                className={cn(
                  "rounded-2xl border border-[#081B38] bg-[#FFFFFF] p-6 shadow-2xs sm:p-8",
                  !embedded ? "lg:col-span-7" : "col-span-full",
                )}
              >
                <PlateSwitchPanel switchKey={activeStage.id} className="space-y-5">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#166534]">
                      STAGE 0{selectedStageIdx + 1} · {activeStage.label.toUpperCase()}
                    </p>
                    <p className="marketing-font-display mt-2 text-xl font-semibold text-[#081B38]">
                      {activeStage.detail}
                    </p>
                  </div>

                  <div className="grid gap-3 border-t border-[#E4E7EC] pt-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
                      <p className="font-mono text-[10px] font-semibold text-[#166534] uppercase">
                        Ledger Posting Format
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#081B38]">
                        {activeStage.ledgerEntry}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
                      <p className="font-mono text-[10px] font-semibold text-[#475467] uppercase">
                        Accounting Guardrail
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                        {activeStage.controlRule}
                      </p>
                    </div>
                  </div>
                </PlateSwitchPanel>
              </div>
              {!embedded && (
                <div className="lg:col-span-5">
                  <EditorialImage
                    photo={editorialPhotos["school-finance-office"]}
                    sizes={editorialImageSizes.half}
                    className="aspect-[4/3] sm:aspect-video"
                    imageClassName="object-[center_44%]"
                  />
                </div>
              )}
            </div>
          </EditorialReveal>
        </section>

        {/* Illustrative Sequential Fee Receipt & Expense Register Preview */}
        {!embedded && (
          <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
            <div className="marketing-container grid gap-8 py-16 lg:grid-cols-12 lg:items-center lg:py-20">
              <div className="space-y-4 lg:col-span-5">
                <span className="text-xs font-semibold tracking-wider text-[#1746D1] uppercase">
                  Receipt &amp; Expenditure Discipline
                </span>
                <h2 className="text-3xl font-bold tracking-tight text-[#081B38]">
                  Receipts and expenses
                </h2>
                <p className="text-sm leading-relaxed text-[#475467]">
                  Parents download verified fee receipts directly after settlement, while the
                  accounts office logs vendor bills, salary payouts, and minor vouchers against
                  structured expense heads.
                </p>
                <ul className="space-y-2.5 text-sm text-[#101828]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#1746D1]" />
                    <span>
                      Automatic sibling and staff-ward concessions recorded with approval notes.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#1746D1]" />
                    <span>
                      Online payment gateway settlements integrate only when the school connects
                      approved credentials.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#1746D1]" />
                    <span>
                      Unpaid invoices never trigger automated public shaming or examination hall
                      locks.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-7">
                <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
                    <div>
                      <p className="text-xs font-semibold tracking-wider text-[#1746D1] uppercase">
                        Sample Official Fee Receipt · Fictional Data
                      </p>
                      <p className="text-sm font-bold text-[#081B38]">
                        Arclivo Model Senior Secondary School
                      </p>
                    </div>
                    <span className="rounded-md border border-[#E4E7EC] bg-[#FFFFFF] px-2.5 py-1 font-mono text-xs font-semibold text-[#081B38]">
                      RCPT-2026-04182
                    </span>
                  </div>

                  <div className="grid gap-3 text-xs sm:grid-cols-3">
                    <div className="rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-3">
                      <span className="text-[#475467]">Student Name</span>
                      <p className="mt-0.5 font-semibold text-[#081B38]">
                        Ananya Sharma · Class VIII-A
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-3">
                      <span className="text-[#475467]">Admission No.</span>
                      <p className="mt-0.5 font-mono font-semibold text-[#081B38]">AMSS-19042</p>
                    </div>
                    <div className="rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-3">
                      <span className="text-[#475467]">Payment Mode</span>
                      <p className="mt-0.5 font-semibold text-[#081B38]">Bank Transfer / Counter</p>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] text-xs">
                    <div className="grid grid-cols-12 border-b border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2 font-semibold text-[#475467]">
                      <span className="col-span-6">Fee Component</span>
                      <span className="col-span-3">Concession</span>
                      <span className="col-span-3 text-right">Settled</span>
                    </div>
                    {[
                      { head: "Quarter 2 Tuition Fee", disc: "—", amt: "₹14,500.00" },
                      { head: "Annual Science Laboratory Fee", disc: "—", amt: "₹1,800.00" },
                      { head: "School Bus Zone B (2 Months)", disc: "₹400.00", amt: "₹3,200.00" },
                    ].map((line) => (
                      <div
                        key={line.head}
                        className="grid grid-cols-12 border-b border-[#E4E7EC] px-4 py-2.5 text-[#101828] last:border-b-0"
                      >
                        <span className="col-span-6 font-medium">{line.head}</span>
                        <span className="col-span-3 text-[#475467]">{line.disc}</span>
                        <span className="col-span-3 text-right font-mono font-semibold">
                          {line.amt}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between bg-[#EFF5FF] px-4 py-3 font-semibold text-[#081B38]">
                      <span>Total Settled (Paise-Exact)</span>
                      <span className="font-mono text-sm text-[#1746D1]">₹19,500.00</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {!embedded && (
          <ProductFaqSection
            heading="Questions school accountants ask about fees and ledgers"
            items={[
              {
                question:
                  "Can we configure different fee heads for new admissions versus existing students?",
                answer:
                  "Yes. Fee schedules support class-specific billing heads, one-time admission charges, optional transport or hostel fees, and quarterly or monthly instalment plans.",
              },
              {
                question: "How are partial payments, concessions, and scholarships handled?",
                answer:
                  "Authorized coordinators apply sibling, staff-ward, or merit concessions directly against invoice lines with documented approval remarks. Partial counter payments update outstanding balances accurately without voiding the original structure.",
              },
              {
                question: "Are online parent fee payments included automatically?",
                answer:
                  "Online payment flows activate once your school connects supported payment gateway merchant credentials into your tenant settings.",
              },
            ]}
          />
        )}

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="finance" primaryHref={entry.ctaHref} />
    </PageLandmark>
  );
}
