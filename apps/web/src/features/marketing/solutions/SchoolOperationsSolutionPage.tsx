"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  BookCopy,
  Bus,
  CheckCircle2,
  ClipboardCheck,
  Package,
  Shield,
  UserRoundCheck,
  Warehouse,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";

const departmentRoles = [
  {
    id: "librarians",
    title: "Librarians",
    icon: BookCopy,
    portalScope: "Library Management Seat",
    headline: "Catalogue books, issue copies by barcode, and settle overdue returns.",
    workflows: [
      "Maintain ISBN book catalogues and accession copy barcoding",
      "Issue and renew student/faculty loans within active borrowing limits",
      "Run shelf verification reports and track missing or damaged copies",
    ],
    productHref: "/products/library",
    productLabel: "Library Management",
  },
  {
    id: "receptionists",
    title: "Receptionists",
    icon: UserRoundCheck,
    portalScope: "Front Desk & Enquiries Seat",
    headline: "Welcome families, log new enquiries, and record authorized campus visits.",
    workflows: [
      "Log walk-in admission enquiries straight into the admissions pipeline",
      "Check student lookup cards without revealing confidential fee balances",
      "Record visitor entry passes tied to school office confirmation",
    ],
    productHref: "/products/admissions",
    productLabel: "Admissions Management",
  },
  {
    id: "transport-managers",
    title: "Transport Managers",
    icon: Bus,
    portalScope: "Fleet & Routes Seat",
    headline: "Coordinate school buses, stops, driver mappings, and route capacity.",
    workflows: [
      "Maintain vehicle permit, fitness, and insurance compliance renewal dates",
      "Map stops to morning and afternoon routes synced to fee zone slabs",
      "Assign drivers and attendants clearly across every school trip",
    ],
    productHref: "/products/transport",
    productLabel: "Transport Management",
  },
  {
    id: "drivers",
    title: "Bus Drivers",
    icon: ClipboardCheck,
    portalScope: "Driver Trip Checklist Seat",
    headline: "Check today's allocated bus route, student stop roster, and trip status.",
    workflows: [
      "View assigned vehicle and morning/afternoon stop sequence clearly",
      "Access verified stop-level student roster without full school data exposure",
      "Log route start, arrival, and issue notes inside driver portal",
    ],
    productHref: "/products/transport",
    productLabel: "Transport Workflows",
  },
  {
    id: "hostel-wardens",
    title: "Hostel Wardens",
    icon: Warehouse,
    portalScope: "Residential Block Seat",
    headline: "Keep residential rooms, evening roll calls, and guardian leave clear.",
    workflows: [
      "Assign students to verified wings, rooms, and numbered beds",
      "Record evening dorm attendance separate from academic registers",
      "Confirm authorised local guardian IDs during hostel gate checkouts",
    ],
    productHref: "/products/hostel",
    productLabel: "Hostel Management",
  },
  {
    id: "inventory-managers",
    title: "Inventory Managers",
    icon: Package,
    portalScope: "Store & Asset Custodial Seat",
    headline: "Audit store receipts, non-negative stock ledgers, and staff issuances.",
    workflows: [
      "Record vendor purchase deliveries and invoice references",
      "Issue lab items, stationery, or sports gear against department requests",
      "Maintain institutional asset registers without guesswork",
    ],
    productHref: "/products/inventory",
    productLabel: "Inventory Management",
  },
  {
    id: "exam-teams",
    title: "Examination Teams",
    icon: ClipboardCheck,
    portalScope: "Assessment Controller Seat",
    headline: "Schedule exam datesheets, lock approved marks, and prepare report cards.",
    workflows: [
      "Publish conflict-checked exam datesheets across classrooms and grades",
      "Verify teacher subject mark submissions prior to moderator approval",
      "Release printable report cards once principal lock clears",
    ],
    productHref: "/products/examinations",
    productLabel: "Examinations & Report Cards",
  },
  {
    id: "security-support",
    title: "Security & Welfare Support",
    icon: Shield,
    portalScope: "Campus Safety & Welfare Seats",
    headline: "Focused gates, dispensary, and lab support inside strict permission lines.",
    workflows: [
      "Gate desk verifies guardian pick-up authorization and campus visitor passes",
      "Infirmary and counselling seats hold confidential notes isolated from general view",
      "Sports and science lab staff keep department schedules and assets organized",
    ],
    productHref: "/security",
    productLabel: "Role Security Overview",
  },
] as const;

export function SchoolOperationsSolutionPage() {
  const [selectedId, setSelectedId] =
    useState<(typeof departmentRoles)[number]["id"]>("librarians");
  const current = departmentRoles.find((d) => d.id === selectedId) ?? departmentRoles[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="SchoolOperations" />
      <div id="explore" className={s.experience} data-page="SchoolOperations">
        {/* Interactive 8-Department Explorer */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="max-w-2xl space-y-2">
              <span className={s.eyebrow}>Campus departments</span>
              <h2 className={s.title}>Choose a campus team.</h2>
            </div>

            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div
                className="grid gap-2 sm:grid-cols-2 lg:col-span-5"
                role="tablist"
                aria-label="Select campus operations role"
              >
                {departmentRoles.map((role) => {
                  const Icon = role.icon;
                  const active = role.id === selectedId;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedId(role.id)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors",
                        active
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#1746D1]",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          active ? "text-[#B6C5DC]" : "text-[#1746D1]",
                        )}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold">{role.title}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-8 lg:col-span-7">
                <PlateSwitchPanel switchKey={current.id} className="space-y-5">
                  <div className="space-y-2 border-b border-[#E4E7EC] pb-4">
                    <span className="inline-block rounded-md bg-[#EFF5FF] px-2.5 py-1 text-xs font-semibold text-[#1746D1]">
                      {current.portalScope}
                    </span>
                    <h3 className="text-2xl font-bold text-[#081B38]">{current.headline}</h3>
                  </div>

                  <ul className="space-y-3">
                    {current.workflows.map((wf) => (
                      <li
                        key={wf}
                        className="flex items-start gap-2.5 rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-4 text-sm text-[#101828]"
                      >
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-[#1746D1]"
                          aria-hidden="true"
                        />
                        <span>{wf}</span>
                      </li>
                    ))}
                  </ul>

                  <div>
                    <Link
                      href={current.productHref}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1746D1] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1238A8]"
                    >
                      <span>Explore {current.productLabel}</span>
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </PlateSwitchPanel>
              </div>
            </div>
          </div>
        </section>

        <ProductFaqSection
          heading="Questions operations coordinators ask"
          items={[
            {
              question:
                "Does giving a bus driver or gate guard a login expose student phone numbers to everyone?",
              answer:
                "No. Permission rules restrict transport driver seats strictly to their active bus trip manifest, while gate security only views active pickup or visitor clearance details.",
            },
            {
              question:
                "Do library, transport, and hostel dues stay separate or link to the accounts office?",
              answer:
                "Library fines, transport route slabs, and hostel charges reconcile neatly with student fee accounts managed inside the Finance & Accounts seat.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="Operations Modules"
          heading="Inspect dedicated campus operations products"
          items={[
            {
              category: "Fleet",
              title: "Transport Management",
              summary: "Routes, vehicle compliance, drivers, and stop allocation.",
              href: "/products/transport",
            },
            {
              category: "Store",
              title: "Inventory Management",
              summary: "Stock ledgers, vendor receipts, and departmental issuances.",
              href: "/products/inventory",
            },
            {
              category: "Library",
              title: "Library Management",
              summary: "Barcode issue and return desk, ISBN catalogue, and renewals.",
              href: "/products/library",
            },
          ]}
        />
      </div>
      <PageClose
        page="SchoolOperations"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref="/features"
        secondaryLabel="All features"
      />
    </main>
  );
}
