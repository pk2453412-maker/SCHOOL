"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { Boxes, ClipboardCheck, PackageCheck, ShoppingCart } from "lucide-react";
import { cn } from "@arclivo/ui";

import { PlateSwitchPanel } from "../../motion/MarketingMotion";

type InventoryTab = "stock" | "procurement" | "stocktake" | "assets";

const inventoryViews: Record<
  InventoryTab,
  {
    label: string;
    heading: string;
    summary: string;
    rows: readonly { code: string; title: string; detail: string; status: string }[];
  }
> = {
  stock: {
    label: "Stock & Warehouses",
    heading: "Non-negative stock balances tracked across campus stores.",
    summary:
      "Every stock issue, return, and inter-warehouse transfer posts an immutable movement entry, preventing phantom or negative inventory counts.",
    rows: [
      {
        code: "SKU-STAT-014",
        title: "A4 Examination Answer Booklets",
        detail: "Main Store · Reorder level 500 · Batch Untracked",
        status: "1,450 Units",
      },
      {
        code: "SKU-LAB-028",
        title: "Borosilicate Beakers (250ml)",
        detail: "Science Wing Store · Batch #B-2026-08",
        status: "84 Units",
      },
      {
        code: "SKU-SPRT-009",
        title: "Match Footballs (Size 5)",
        detail: "Sports Store · Assigned to Physical Ed Dept",
        status: "22 Units",
      },
    ],
  },
  procurement: {
    label: "Suppliers & Purchase Orders",
    heading: "Increase stock only on physically accepted goods receipts.",
    summary:
      "Create supplier purchase orders, inspect deliveries upon arrival, record damaged or rejected quantities separately, and post accepted stock safely.",
    rows: [
      {
        code: "PO-2026-041",
        title: "National Stationery Suppliers",
        detail: "Ordered 2,000 booklets · Goods Receipt #GRN-19",
        status: "Accepted",
      },
      {
        code: "PO-2026-044",
        title: "Apex Lab Equipment Co.",
        detail: "3 items damaged in transit excluded from stock",
        status: "Partially Received",
      },
      {
        code: "GRN-2026-021",
        title: "Science Store Intake",
        detail: "Batch expiry and warehouse location verified",
        status: "Posted to Ledger",
      },
    ],
  },
  stocktake: {
    label: "Stock Verification",
    heading: "Physical count checks with explicit variance reasons.",
    summary:
      "Run periodic physical stocktakes across classrooms, labs, or central stores and record verified variance explanations before adjusting balances.",
    rows: [
      {
        code: "STK-2026-Q3",
        title: "Chemistry Lab Consumables Count",
        detail: "Expected 120 · Counted 118 · Variance -2 (Breakage)",
        status: "Count Saved",
      },
      {
        code: "STK-2026-Q4",
        title: "Library Stationery Audit",
        detail: "Expected 300 · Counted 300 · Zero variance",
        status: "Verified",
      },
      {
        code: "XFER-2026-011",
        title: "Main Store → Primary Wing Transfer",
        detail: "Staged dispatch awaiting receiving confirmation",
        status: "In Transit",
      },
    ],
  },
  assets: {
    label: "Fixed School Assets",
    heading: "Assign projectors, lab kits, and equipment with return accountability.",
    summary:
      "Log school-owned equipment, track staff or room assignments, schedule documented maintenance, and record returns.",
    rows: [
      {
        code: "AST-PROJ-18",
        title: "Classroom Projector · Room B-204",
        detail: "Assigned to Senior Block · Maintenance current",
        status: "Assigned",
      },
      {
        code: "AST-MIC-007",
        title: "Compound Optical Microscope",
        detail: "Biology Lab I · Periodic calibration logged",
        status: "In Service",
      },
      {
        code: "AST-AUD-003",
        title: "Auditorium Sound Console",
        detail: "Acquisition record maintained (non-depreciated)",
        status: "Verified",
      },
    ],
  },
};

const faqs = [
  {
    question: "How does Arclivo prevent stock errors or negative inventory counts?",
    answer:
      "Inventory balances are calculated from an append-only movement ledger with non-negative quantity rules—stock only increases when physical goods receipts or verified stocktakes are recorded.",
  },
  {
    question: "Can we track batch-controlled items such as lab chemicals or medical supplies?",
    answer:
      "Yes. Items can be marked as batch-tracked, capturing batch numbers and expiry dates during purchase receipts and stocktakes.",
  },
  {
    question: "Does asset management calculate statutory tax depreciation?",
    answer:
      "No. The school asset register tracks equipment custody, assignments, returns, acquisition records, and maintenance logs without claiming automated statutory tax depreciation.",
  },
] as const;

export function InventoryManagementPage() {
  const [tab, setTab] = useState<InventoryTab>("stock");
  const current = inventoryViews[tab];

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="inventory" demo="/book-demo?interest=school-erp" />
      <div id="explore" className={s.experience} data-page="inventory">
        {/* INTERACTIVE INVENTORY LEDGER */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Interactive Store Ledger</span>
                <h2 className={s.title}>Where did the new supplies go?</h2>
              </div>

              <div
                role="tablist"
                aria-label="Inventory workflow tabs"
                className="flex flex-wrap gap-2"
              >
                {(Object.keys(inventoryViews) as InventoryTab[]).map((key) => {
                  const selected = key === tab;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setTab(key)}
                      className={cn(
                        "cursor-pointer rounded-[8px] border px-3.5 py-2 text-xs font-semibold transition-colors",
                        selected
                          ? "border-[#1746D1] bg-[#1746D1] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                      )}
                    >
                      {inventoryViews[key].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:p-8">
              <PlateSwitchPanel switchKey={tab} className="space-y-5">
                <div className="space-y-1.5 border-b border-[#E4E7EC] pb-4">
                  <h3 className="marketing-h3 text-[#081B38]">{current.heading}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{current.summary}</p>
                </div>

                <div className="overflow-hidden rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF]">
                  <ul className="divide-y divide-[#E4E7EC]">
                    {current.rows.map((row) => (
                      <li
                        key={row.code}
                        className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <span className="font-mono text-[11px] font-semibold text-[#1746D1]">
                            {row.code}
                          </span>
                          <p className="text-sm font-bold text-[#081B38]">{row.title}</p>
                          <p className="text-xs text-[#475467]">{row.detail}</p>
                        </div>
                        <span className="w-fit shrink-0 rounded-[5px] bg-[#EFF5FF] px-3 py-1 text-xs font-semibold text-[#1746D1]">
                          {row.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </PlateSwitchPanel>
            </div>
          </div>
        </section>

        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-6 md:grid-cols-4">
              {[
                {
                  icon: Boxes,
                  title: "Multi-Store Warehouses",
                  copy: "Separate central, lab, sports, and hostel stock.",
                },
                {
                  icon: ShoppingCart,
                  title: "Vendors & Purchase Orders",
                  copy: "Manage supplier orders and partial or rejected goods receipts.",
                },
                {
                  icon: ClipboardCheck,
                  title: "Stocktake Verification",
                  copy: "Reconcile physical counts and batch expiries with audit notes.",
                },
                {
                  icon: PackageCheck,
                  title: "Asset Custody",
                  copy: "Track campus equipment assignments, maintenance, and returns.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="space-y-2.5 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-5"
                  >
                    <span className="flex size-9 items-center justify-center rounded-[8px] bg-[#EFF5FF] text-[#1746D1]">
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="marketing-font-display text-sm font-bold text-[#081B38]">
                      {item.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#475467]">{item.copy}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <ProductFaqSection items={faqs} />

        <RelatedDestinationsBand
          prevLink={{ label: "Hostel Management", href: "/products/hostel" }}
          nextLink={{ label: "School Communication", href: "/products/communication" }}
          items={[
            {
              category: "Product",
              title: "Library Management",
              summary: "Manage book acquisitions, ISBN records, barcodes, and circulation.",
              href: "/products/library",
            },
            {
              category: "Product",
              title: "Fees & Finance",
              summary:
                "Align purchase approvals and store expense records with double-entry books.",
              href: "/products/fees-finance",
            },
            {
              category: "Solution",
              title: "For School Operations Teams",
              summary: "Support storekeepers, lab coordinators, librarians, and transport teams.",
              href: "/solutions/school-operations",
            },
          ]}
        />
      </div>
      <PageClose
        page="inventory"
        primaryHref="/book-demo?interest=school-erp"
        secondaryHref="/solutions/school-operations"
        secondaryLabel="School operations"
      />
    </main>
  );
}
