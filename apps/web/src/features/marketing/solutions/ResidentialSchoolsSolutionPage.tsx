"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  BedDouble,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Users2,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";

const residentialFlows = [
  {
    id: "rooms",
    label: "Building & Bed Allocation",
    headline: "Allocate wing rooms and bunks without double-booking capacity.",
    summary:
      "Track floor capacities across Junior Girls, Senior Boys, and prep scholar dormitories while transferring or graduating boarders.",
    points: [
      "View vacant beds per dormitory room prior to new boarder intake",
      "Connect residential charges neatly to student fee schedules",
      "Preserve historical room residency records across school sessions",
    ],
    route: "/products/hostel",
    routeLabel: "Explore Hostel Product",
  },
  {
    id: "rollcall",
    label: "Morning & Night Roll Call",
    headline: "Combine classroom attendance with residential hostel roll checks.",
    summary:
      "Hostel wardens take evening dorm attendance separately from morning classroom registers, ensuring resident student whereabouts stay documented.",
    points: [
      "Record evening hostel roll inside Warden portal without altering academic marks",
      "Flag infirmary rest or approved home weekend leave unambiguously",
      "Keep night duty handover logs accessible to senior residential coordinators",
    ],
    route: "/products/attendance",
    routeLabel: "Explore Attendance Product",
  },
  {
    id: "visitors",
    label: "Authorised Visitors & Gate Passes",
    headline: "Verify parent and local guardian pick-up authorization before gate release.",
    summary:
      "Only guardians formally linked inside the student's dossier appear during weekend leave requests and campus visitor check-ins.",
    points: [
      "Approve scheduled weekend out-pass or vacation checkout workflows",
      "Record exact guardian identity and check-out/return timestamps at gate",
      "Keep visitor logs tied to the security desk and hostel office",
    ],
    route: "/products/student-management",
    routeLabel: "Student & Guardian Links",
  },
  {
    id: "welfare",
    label: "Medical & Counsellor Boundaries",
    headline: "Protect student health and pastoral care notes behind strict privacy rules.",
    summary:
      "Allergy alerts, infirmary rest visits, and counsellor notes remain restricted exclusively to designated medical, counsellor, and senior warden roles.",
    points: [
      "Never expose confidential pastoral or clinic notes to unrelated teaching seats",
      "Track emergency guardian telephone contacts clearly at the infirmary desk",
      "Coordinate verified parent updates through official school communication notices",
    ],
    route: "/products/communication",
    routeLabel: "School Communication",
  },
] as const;

export function ResidentialSchoolsSolutionPage() {
  const [selectedId, setSelectedId] = useState<(typeof residentialFlows)[number]["id"]>("rooms");
  const active = residentialFlows.find((f) => f.id === selectedId) ?? residentialFlows[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="ResidentialSchools" />
      <div id="explore" className={s.experience} data-page="ResidentialSchools">
        {/* Interactive Boarding Coordination Explorer */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Boarding life</span>
                <h2 className={s.title}>From the classroom to the dormitory.</h2>
              </div>

              <div
                className="flex flex-wrap gap-2"
                role="tablist"
                aria-label="Residential workflow categories"
              >
                {residentialFlows.map((item) => {
                  const selected = item.id === selectedId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedId(item.id)}
                      className={cn(
                        "cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold transition-colors",
                        selected
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467] hover:border-[#1746D1] hover:text-[#081B38]",
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <PlateSwitchPanel switchKey={active.id}>
              <div className="grid gap-8 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:grid-cols-12 lg:p-8">
                <div className="space-y-4 lg:col-span-6">
                  <span className="inline-block rounded-md bg-[#EFF5FF] px-2.5 py-1 text-xs font-semibold text-[#1746D1]">
                    {active.label}
                  </span>
                  <h3 className="text-2xl font-bold text-[#081B38]">{active.headline}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{active.summary}</p>
                  <Link
                    href={active.route}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1746D1] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1238A8]"
                  >
                    <span>{active.routeLabel}</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="space-y-3 rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-5 lg:col-span-6">
                  <p className="text-xs font-semibold tracking-wider text-[#475467] uppercase">
                    Operational Controls
                  </p>
                  <ul className="space-y-3">
                    {active.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5 text-sm text-[#101828]">
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-[#1746D1]"
                          aria-hidden="true"
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </PlateSwitchPanel>
          </div>
        </section>

        {/* Four Dedicated Boarding Pillars */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container grid gap-6 py-16 sm:grid-cols-2 lg:grid-cols-4 lg:py-20">
            {[
              {
                icon: BedDouble,
                title: "Hostel Rooms",
                body: "Track buildings, dorm floors, room allocations, and boarding fees without paper charts.",
              },
              {
                icon: ClipboardCheck,
                title: "Warden Portals",
                body: "Give housemasters and hostel wardens focused check-in tools separate from tuition billing.",
              },
              {
                icon: Users2,
                title: "Visitor Clearance",
                body: "Match visiting local guardians against pre-approved student guardian lists before pass release.",
              },
              {
                icon: ShieldCheck,
                title: "Pastoral Confidentiality",
                body: "Medical dispensary notes and counsellor files stay locked to permitted welfare officers.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                >
                  <div className="inline-flex size-9 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#1746D1]">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#081B38]">{card.title}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{card.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <ProductFaqSection
          heading="Questions residential schools ask"
          items={[
            {
              question:
                "Can our school run mixed cohorts with both day scholars and hostel boarders?",
              answer:
                "Yes. Students share classes, labs, and exam schedules identically while hostel boarding assignments and residential fees apply selectively to resident boarders.",
            },
            {
              question: "Are dormitory visitor entries logged alongside gate security?",
              answer:
                "Yes. Reception, security desk, and hostel warden portals share authorized guardian reference lists inside school role permissions.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="Residential Ecosystem"
          heading="Explore complementary campus operations"
          items={[
            {
              category: "Operations Teams",
              title: "For Operations Teams",
              summary:
                "See dedicated tools for wardens, medical staff, security desks, and store teams.",
              href: "/solutions/school-operations",
            },
            {
              category: "Finance",
              title: "Fees & Finance",
              summary: "Combine boarding charges and academic fees on verified student ledgers.",
              href: "/products/fees-finance",
            },
            {
              category: "Websites",
              title: "School Website Builder",
              summary: "Present boarding life, house culture, and admission enquiries online.",
              href: "/products/school-website",
            },
          ]}
        />
      </div>
      <PageClose
        page="ResidentialSchools"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref="/products/hostel"
        secondaryLabel="Hostel management"
      />
    </main>
  );
}
