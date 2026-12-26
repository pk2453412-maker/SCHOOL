"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { Bus, ClipboardCheck, ShieldCheck, Users } from "lucide-react";
import { cn } from "@arclivo/ui";

import { TransportRouteIllustration } from "../../illustrations/TransportRouteIllustration";
import { PlateSwitchPanel } from "../../motion/MarketingMotion";

type TransportTab = "fleet" | "routes" | "checklists" | "boarding";

const transportPanels: Record<
  TransportTab,
  {
    label: string;
    heading: string;
    summary: string;
    rows: readonly { title: string; detail: string; status: string }[];
  }
> = {
  fleet: {
    label: "Vehicles & Documents",
    heading: "Keep buses, capacities, and statutory document renewals organized.",
    summary:
      "Track vehicle registration numbers, seat capacities, maintenance logs, and upcoming expiry reminders for RC, Insurance, Fitness, Pollution, and Permits.",
    rows: [
      {
        title: "Bus MH-12-SC-4082 · Route R-04",
        detail: "40 seats · 34 student allocations active",
        status: "Operational",
      },
      {
        title: "Insurance & Fitness Certificates",
        detail: "Expiry reminder thresholds at 30 / 15 / 7 days",
        status: "Compliant",
      },
      {
        title: "Driver & Attendant Verification",
        detail: "Licence number, validity, and duty roster logged",
        status: "Verified",
      },
    ],
  },
  routes: {
    label: "Routes & Stops",
    heading: "Assign ordered pickup and drop stops with clear fee categories.",
    summary:
      "Create morning and afternoon routes with sequenced stops, expected pickup/drop timings, capacity checks, and temporary diversion notes.",
    rows: [
      {
        title: "Route R-04 · Shastri Nagar Corridor",
        detail: "5 scheduled stops · 07:10 AM start → 08:05 AM gate",
        status: "Published",
      },
      {
        title: "Stop Allocation · Vidya Vihar Enclave",
        detail: "Pickup & drop stop fee linkage configured",
        status: "Assigned",
      },
      {
        title: "Substitute Vehicle Mapping",
        detail: "Reassign trips during scheduled servicing",
        status: "Supported",
      },
    ],
  },
  checklists: {
    label: "Pre-Trip Checklists",
    heading: "Verify driver readiness and bus safety prior to departure.",
    summary:
      "Drivers or transport supervisors confirm roadworthiness, first-aid kits, fire extinguishers, and valid passenger manifests before trips move to In Progress.",
    rows: [
      {
        title: "Driver & Conductor Availability",
        detail: "Assigned staff confirmed at morning yard check",
        status: "PASS",
      },
      {
        title: "First-Aid & Fire Extinguisher",
        detail: "Mandatory safety checklist signed before rollout",
        status: "PASS",
      },
      {
        title: "External Vehicle GPS Provider",
        detail: "Optional hardware integration; not active by default",
        status: "Not Configured",
      },
    ],
  },
  boarding: {
    label: "Boarding & Handover",
    heading: "Record morning pickup, school arrival, and verified drop handovers.",
    summary:
      "Track student boarding status per stop, log guardian unavailability or school return exceptions, and reconcile every trip at route close.",
    rows: [
      {
        title: "Morning Pickup · Boarded / Absent",
        detail: "Separates absent riders from missed pickups",
        status: "Logged",
      },
      {
        title: "Afternoon Drop · Guardian Handover",
        detail: "Records verified guardian receipt or office return",
        status: "Reconciled",
      },
      {
        title: "Delay Notice Dispatch",
        detail: "Logs traffic or weather delay notices for assigned parents",
        status: "Audited",
      },
    ],
  },
};

const faqs = [
  {
    question: "Does Arclivo include live GPS bus tracking out of the box?",
    answer:
      "Arclivo includes vehicle records, route and stop management, driver assignments, pre-trip checklists, and student boarding logs. Live continuous GPS vehicle tracking is only active when a school provisions and connects an external GPS tracking hardware provider.",
  },
  {
    question: "Can transport stops link directly to student fee schedules?",
    answer:
      "Yes. Transport allocations associate each student with pickup/drop stops and route fee categories inside the same school ledger.",
  },
  {
    question: "How are driver and vehicle document expiries tracked?",
    answer:
      "Vehicle RC, insurance, fitness, pollution certificates, and driver licence expiry dates are recorded with scheduled warning buckets so renewals are never missed.",
  },
] as const;

export function TransportManagementPage() {
  const [activeTab, setActiveTab] = useState<TransportTab>("fleet");
  const current = transportPanels[activeTab];

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="transport" demo="/book-demo?interest=school-erp" />
      <div id="explore" className={s.experience} data-page="transport">
        {/* ILLUSTRATED ROUTE + OPERATIONS EXPLORER */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-10 py-16 lg:py-22">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="space-y-6 lg:col-span-7">
                <TransportRouteIllustration />
              </div>

              <div className="space-y-5 lg:col-span-5">
                <div className="space-y-2">
                  <span className={s.eyebrow}>Transport Workflows</span>
                  <h2 className={s.title}>Plan a school bus journey.</h2>
                </div>

                <div
                  role="tablist"
                  aria-label="Transport operation layers"
                  className="grid grid-cols-2 gap-2"
                >
                  {(Object.keys(transportPanels) as TransportTab[]).map((tabKey) => {
                    const selected = tabKey === activeTab;
                    return (
                      <button
                        key={tabKey}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveTab(tabKey)}
                        className={cn(
                          "cursor-pointer rounded-[8px] border px-3 py-2.5 text-left text-xs font-semibold transition-colors",
                          selected
                            ? "border-[#081B38] bg-[#081B38] text-white"
                            : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                        )}
                      >
                        {transportPanels[tabKey].label}
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-[12px] border border-[#E4E7EC] bg-[#F8FAFC] p-5">
                  <PlateSwitchPanel switchKey={activeTab} className="space-y-4">
                    <div className="space-y-1.5">
                      <h3 className="marketing-font-display text-base font-bold text-[#081B38]">
                        {current.heading}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#475467]">{current.summary}</p>
                    </div>

                    <ul className="space-y-2.5">
                      {current.rows.map((r) => (
                        <li
                          key={r.title}
                          className="flex items-center justify-between gap-3 rounded-[8px] border border-[#E4E7EC] bg-[#FFFFFF] p-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#081B38]">{r.title}</p>
                            <p className="text-[#475467]">{r.detail}</p>
                          </div>
                          <span className="shrink-0 rounded-[4px] bg-[#EFF5FF] px-2 py-0.5 font-semibold text-[#1746D1]">
                            {r.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </PlateSwitchPanel>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-6 md:grid-cols-4">
              {[
                {
                  icon: Bus,
                  title: "Vehicle & Fuel Logs",
                  copy: "Track capacity, maintenance history, fuel consumption, and expenses.",
                },
                {
                  icon: ClipboardCheck,
                  title: "Pre-Trip Compliance",
                  copy: "Record mandatory safety checks and vehicle readiness prior to departure.",
                },
                {
                  icon: Users,
                  title: "Passenger Manifests",
                  copy: "Know which students board at each morning and afternoon stop.",
                },
                {
                  icon: ShieldCheck,
                  title: "Guardian Handover",
                  copy: "Log safe drop confirmations and return-to-school exceptions accurately.",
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
          prevLink={{ label: "Library Management", href: "/products/library" }}
          nextLink={{ label: "Hostel Management", href: "/products/hostel" }}
          items={[
            {
              category: "Product",
              title: "Hostel Management",
              summary:
                "Coordinate residential rooms, roll calls, visitor logs, and student welfare.",
              href: "/products/hostel",
            },
            {
              category: "Product",
              title: "Fees & Finance",
              summary: "Connect transport route fee tiers straight to student fee schedules.",
              href: "/products/fees-finance",
            },
            {
              category: "Solution",
              title: "For School Operations Teams",
              summary: "Built for transport managers, drivers, receptionists, and hostel wardens.",
              href: "/solutions/school-operations",
            },
          ]}
        />
      </div>
      <PageClose
        page="transport"
        primaryHref="/book-demo?interest=school-erp"
        secondaryHref="/solutions/school-operations"
        secondaryLabel="School operations"
      />
    </main>
  );
}
