"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import { useState } from "react";
import { Calculator, CheckCircle2, FileSpreadsheet, Landmark, ReceiptText } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";

const reconciliationChannels = [
  {
    id: "counter",
    label: "Fee Counter & Cashbook",
    summary: "Daily cash and bank slip receipts logged with sequential receipt numbering.",
    rows: [
      { head: "Cash Counter Morning Session", count: "28 receipts", total: "₹2,46,000.00" },
      { head: "NEFT / IMPS Verified Slips", count: "19 receipts", total: "₹4,12,500.00" },
      { head: "Cheque Clearing Pending", count: "4 instruments", total: "₹74,000.00" },
    ],
    controlNote:
      "Pending cheques never mark an invoice settled permanently until clearing is confirmed by the accounts officer.",
  },
  {
    id: "concessions",
    label: "Concessions & Dues Audit",
    summary: "Sibling waivers, staff-ward discounts, and pending dues tracked by grade.",
    rows: [
      {
        head: "Sibling Concession Slabs Approved",
        count: "34 accounts",
        total: "₹1,02,000.00 waived",
      },
      { head: "Class IX Quarter 2 Outstanding", count: "12 families", total: "₹1,68,000.00 due" },
      { head: "Transport + Hostel Combined Dues", count: "9 families", total: "₹94,500.00 due" },
    ],
    controlNote:
      "Every concession entry carries the authorizing coordinator note—eliminating unrecorded manual counter discounts.",
  },
  {
    id: "expenses",
    label: "Vendor Bills & Staff Payroll",
    summary:
      "Keep school operating expenses, purchase vouchers, and payroll disbursements organized.",
    rows: [
      { head: "Science Lab & Store Receipts", count: "6 vouchers", total: "₹58,400.00" },
      { head: "Transport Fuel & Permit Ledger", count: "4 entries", total: "₹1,32,000.00" },
      {
        head: "Monthly Staff Payroll Summary",
        count: "52 staff",
        total: "Restricted Accounts Role",
      },
    ],
    controlNote:
      "Salary register exports and sensitive payroll figures stay hidden from general front-desk and teaching logins.",
  },
] as const;

export function AccountantsSolutionPage() {
  const [channelId, setChannelId] =
    useState<(typeof reconciliationChannels)[number]["id"]>("counter");
  const current =
    reconciliationChannels.find((c) => c.id === channelId) ?? reconciliationChannels[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="Accountants" />
      <div id="explore" className={s.experience} data-page="Accountants">
        {/* Interactive Accounts Desk & Daily Reconciliation */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Sample ledger</span>
                <h2 className={s.title}>Trace a payment through the books.</h2>
              </div>

              <div
                className="flex flex-wrap gap-2"
                role="tablist"
                aria-label="Accounts ledger categories"
              >
                {reconciliationChannels.map((ch) => {
                  const selected = ch.id === channelId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setChannelId(ch.id)}
                      className={cn(
                        "cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors",
                        selected
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467] hover:border-[#1746D1] hover:text-[#081B38]",
                      )}
                    >
                      {ch.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <PlateSwitchPanel switchKey={current.id}>
              <div className="space-y-6 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] pb-4">
                  <div>
                    <h3 className="text-xl font-bold text-[#081B38]">{current.label}</h3>
                    <p className="mt-1 text-sm text-[#475467]">{current.summary}</p>
                  </div>
                  <span className="rounded-md border border-[#E4E7EC] bg-[#FFFFFF] px-3 py-1 font-mono text-xs font-semibold text-[#081B38]">
                    Fee calculations
                  </span>
                </div>

                <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-xl border border-[#E4E7EC] bg-[#FFFFFF]">
                  {current.rows.map((r) => (
                    <div
                      key={r.head}
                      className="grid gap-2 px-5 py-4 text-sm sm:grid-cols-12 sm:items-center"
                    >
                      <span className="font-semibold text-[#081B38] sm:col-span-6">{r.head}</span>
                      <span className="text-xs text-[#475467] sm:col-span-3">{r.count}</span>
                      <span className="font-mono font-bold text-[#1746D1] sm:col-span-3 sm:text-right">
                        {r.total}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-start gap-2.5 rounded-xl bg-[#EFF5FF] p-4 text-xs leading-relaxed text-[#081B38]">
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-[#1746D1]"
                    aria-hidden="true"
                  />
                  <span>{current.controlNote}</span>
                </div>
              </div>
            </PlateSwitchPanel>
          </div>
        </section>

        {/* Four Financial Guarantees */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container grid gap-6 py-16 sm:grid-cols-2 lg:grid-cols-4 lg:py-20">
            {[
              {
                icon: Calculator,
                title: "Paise-Exact Math",
                body: "Store amounts in integer minor units so rounding differences never throw off annual trial balances.",
              },
              {
                icon: ReceiptText,
                title: "Sequential Receipts",
                body: "Cancel incorrect drafts safely with audit remarks without re-using official receipt numbers.",
              },
              {
                icon: Landmark,
                title: "Optional Gateways",
                body: "Enable parent online payments using approved gateway credentials connected in your school setup.",
              },
              {
                icon: FileSpreadsheet,
                title: "Formula-Safe Exports",
                body: "Download head-wise collection registers and pending dues reports for statutory auditors.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                >
                  <div className="inline-flex size-9 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#1746D1]">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#081B38]">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{item.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <ProductFaqSection
          heading="Finance & Accountant FAQ"
          items={[
            {
              question:
                "Are transport and hostel fees billed separately or on the same student ledger?",
              answer:
                "Both options work. Accountants can bundle route transport and hostel charges as optional line heads inside term invoices or collect them under dedicated schedules.",
            },
            {
              question:
                "Does Arclivo automate statutory GST or income tax depreciation for campus equipment?",
              answer:
                "Fee registers and vendor purchase ledgers track school receipts and operational expenditure accurately, while fixed-asset registers maintain custodial tracking without automated tax depreciation filing.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="Related Finance & People Tools"
          heading="Connected workflows for receipts, payroll, and school trusts"
          items={[
            {
              category: "Payroll",
              title: "HR & Payroll",
              summary: "Reconcile approved employee attendance into salary preparation registers.",
              href: "/products/hr-payroll",
            },
            {
              category: "Management",
              title: "For School Owners",
              summary: "Clear branch collection summaries and term budget oversight.",
              href: "/solutions/school-owners",
            },
            {
              category: "Procurement",
              title: "Inventory & Purchase",
              summary: "Track supplier receipts, uniform/book stock, and department issuances.",
              href: "/products/inventory",
            },
          ]}
        />
      </div>
      <PageClose
        page="Accountants"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref="/products/fees-finance"
        secondaryLabel="Fees and finance"
      />
    </main>
  );
}
