"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { BedDouble, Building2, ClipboardList, Lock } from "lucide-react";
import { cn } from "@arclivo/ui";

import { PlateSwitchPanel } from "../../motion/MarketingMotion";

interface HostelWing {
  id: string;
  name: string;
  warden: string;
  capacityLabel: string;
  rooms: readonly { roomNo: string; beds: string; occupied: string; note: string }[];
  operations: readonly { title: string; status: string }[];
}

const sampleWings: readonly HostelWing[] = [
  {
    id: "junior-wing",
    name: "Cedar Junior Residence (Classes VI–VIII)",
    warden: "Mr. R. Verma · Wing Warden",
    capacityLabel: "42 / 48 Beds Occupied",
    rooms: [
      {
        roomNo: "Room C-101",
        beds: "4 Beds",
        occupied: "4 / 4 Assigned",
        note: "Bed codes C101-A to C101-D",
      },
      {
        roomNo: "Room C-102",
        beds: "4 Beds",
        occupied: "3 / 4 Assigned",
        note: "1 bed available for transfer",
      },
      {
        roomNo: "Room C-104",
        beds: "4 Beds",
        occupied: "4 / 4 Assigned",
        note: "Evening study block supervision",
      },
    ],
    operations: [
      { title: "Evening Roll Call Attendance", status: "42 Present · Logged" },
      { title: "Weekend Guardian Visit Request", status: "Verified Relationship" },
      { title: "Mess Meal Preference Sync", status: "Allergy Notes Checked" },
    ],
  },
  {
    id: "senior-girls",
    name: "Maple Senior Residence (Classes IX–XII)",
    warden: "Mrs. S. Nair · Senior Matron",
    capacityLabel: "54 / 60 Beds Occupied",
    rooms: [
      {
        roomNo: "Room M-201",
        beds: "3 Beds",
        occupied: "3 / 3 Assigned",
        note: "Senior Humanities Cohort",
      },
      {
        roomNo: "Room M-203",
        beds: "3 Beds",
        occupied: "2 / 3 Assigned",
        note: "1 vacant bed · Inspection OK",
      },
      {
        roomNo: "Room M-205",
        beds: "3 Beds",
        occupied: "3 / 3 Assigned",
        note: "Night duty warden assigned",
      },
    ],
    operations: [
      { title: "Morning & Night Warden Handover", status: "Shift Signed Off" },
      { title: "Outpass / Gate Departure Check", status: "Parent Auth Confirmed" },
      { title: "Confidential Welfare & Medical Logs", status: "Restricted Access" },
    ],
  },
];

const faqs = [
  {
    question: "How does Arclivo prevent double-booking hostel beds?",
    answer:
      "Every hostel room tracks individual bed codes inside database transactions so two students cannot occupy the same bed simultaneously.",
  },
  {
    question:
      "Are sensitive medical, disciplinary, or welfare records separated from general staff?",
    answer:
      "Yes. Sensitive hostel categories (`MEDICAL`, `DISCIPLINE`, `WELFARE`, `COMPLAINT`) require dedicated permissions (`hostel.manage_sensitive` or `hostel.manage_complaints`) rather than open viewing.",
  },
  {
    question: "Can hostel fees tie into main school fee billing?",
    answer:
      "Hostel fee inquiries and resident allocations connect with the school's student ledger and billing schedules.",
  },
] as const;

export function HostelManagementPage() {
  const [wingId, setWingId] = useState(sampleWings[0]!.id);
  const currentWing = sampleWings.find((w) => w.id === wingId) ?? sampleWings[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="hostel" demo="/book-demo?interest=school-erp" />
      <div id="explore" className={s.experience} data-page="hostel">
        {/* INTERACTIVE HOSTEL WING & BED ALLOCATION EXPLORER */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Interactive Boarding Explorer</span>
                <h2 className={s.title}>A day in the boarding house.</h2>
              </div>

              <div
                role="tablist"
                aria-label="Select hostel wing preview"
                className="flex flex-wrap gap-2"
              >
                {sampleWings.map((wing) => {
                  const selected = wing.id === wingId;
                  return (
                    <button
                      key={wing.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setWingId(wing.id)}
                      className={cn(
                        "cursor-pointer rounded-[8px] border px-4 py-2 text-xs font-semibold transition-colors",
                        selected
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                      )}
                    >
                      {wing.name.split("(")[0]!.trim()}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:p-8">
              <PlateSwitchPanel switchKey={currentWing.id} className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-4">
                  <div>
                    <h3 className="marketing-h3 text-[#081B38]">{currentWing.name}</h3>
                    <p className="mt-1 text-xs font-medium text-[#475467]">{currentWing.warden}</p>
                  </div>
                  <span className="rounded-[5px] bg-[#EFF5FF] px-3 py-1 text-xs font-semibold text-[#1746D1]">
                    {currentWing.capacityLabel}
                  </span>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  {currentWing.rooms.map((room) => (
                    <div
                      key={room.roomNo}
                      className="space-y-2 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#081B38]">{room.roomNo}</span>
                        <span className="rounded-[4px] border border-[#E4E7EC] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475467]">
                          {room.beds}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#1746D1]">{room.occupied}</p>
                      <p className="text-xs text-[#475467]">{room.note}</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  {currentWing.operations.map((op) => (
                    <div
                      key={op.title}
                      className="flex items-center justify-between rounded-[8px] border border-[#E4E7EC] bg-[#FFFFFF] px-4 py-3 text-xs"
                    >
                      <span className="font-semibold text-[#081B38]">{op.title}</span>
                      <span className="font-medium text-[#065F46]">{op.status}</span>
                    </div>
                  ))}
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
                  icon: Building2,
                  title: "Buildings & Wings",
                  copy: "Organize hostel buildings, floors, rooms, and individual bed codes.",
                },
                {
                  icon: BedDouble,
                  title: "Bed & Transfer Control",
                  copy: "Prevent double-booked beds during check-in, transfer, and check-out.",
                },
                {
                  icon: ClipboardList,
                  title: "Visitors, Mess & Outpasses",
                  copy: "Verify guardian relationship checks for visits, outpasses, and mess rosters.",
                },
                {
                  icon: Lock,
                  title: "Sensitive Welfare Privacy",
                  copy: "Restrict medical, complaint, and disciplinary records to authorized wardens.",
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
          prevLink={{ label: "Transport Management", href: "/products/transport" }}
          nextLink={{ label: "Inventory Management", href: "/products/inventory" }}
          items={[
            {
              category: "Solution",
              title: "For Residential Schools",
              summary: "Unite boarding care, attendance, visitor authorization, and academics.",
              href: "/solutions/residential-schools",
            },
            {
              category: "Product",
              title: "Transport Management",
              summary: "Coordinate weekend home drops, holiday departures, and bus allocations.",
              href: "/products/transport",
            },
            {
              category: "Product",
              title: "Fees & Finance",
              summary:
                "Include residential boarding and mess schedules inside student fee accounts.",
              href: "/products/fees-finance",
            },
          ]}
        />
      </div>
      <PageClose
        page="hostel"
        primaryHref="/book-demo?interest=school-erp"
        secondaryHref="/solutions/residential-schools"
        secondaryLabel="Residential schools"
      />
    </main>
  );
}
