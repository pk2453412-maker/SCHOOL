"use client";
import { StoryHero } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useState } from "react";
import { Briefcase, Code2, Headphones, Layers, MailCheck, School } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";

import { ProductFaqSection } from "../showcase/PageBands";

const careerAreas = [
  {
    id: "all",
    name: "All Areas of Work",
    focus:
      "Product engineering, design systems, campus implementation, support, and institutional partnerships at ArclivoLabs.",
  },
  {
    id: "Engineering",
    name: "Engineering",
    focus:
      "TypeScript, Next.js App Router, NestJS APIs, PostgreSQL Row-Level Security, background queues, and Android/PWA tooling.",
  },
  {
    id: "Product Design",
    name: "Product Design",
    focus:
      "Designing uncluttered interfaces tailored to teachers, office administrators, bursars, parents, and school principals.",
  },
  {
    id: "School Implementation",
    name: "School Implementation",
    focus:
      "Helping schools structure academic sessions, verify historical data imports cleanly, and train campus departments.",
  },
  {
    id: "Customer Support",
    name: "Customer Support",
    focus:
      "Guiding school coordinators and administrators cleanly through daily academic and fee workflows.",
  },
  {
    id: "Sales Partnerships",
    name: "Sales Partnerships",
    focus:
      "Collaborating with regional school networks and independent sales partners under approved institutional terms.",
  },
  {
    id: "Business Development",
    name: "Business Development",
    focus:
      "Introducing Arclivo School Cloud responsibly to school trustees, principals, and multi-campus management boards.",
  },
  {
    id: "Marketing",
    name: "Marketing",
    focus:
      "Practical educational guides, product documentation clarity, and honest public communication without hype.",
  },
  {
    id: "Operations",
    name: "Operations",
    focus:
      "Coordinating onboarding documentation, compliance hygiene, and reliable operational processes.",
  },
] as const;

export function CareersPageClient() {
  const [selectedDept, setSelectedDept] = useState<string>("all");
  const activeDept = careerAreas.find((d) => d.id === selectedDept) ?? careerAreas[0]!;

  return (
    <main id="main-content" className={s.page}>
      <StoryHero name="careers" />{" "}
      <section id="explore" className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
        <div className="marketing-container space-y-10 py-16 lg:py-22">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Department Filter */}
            <div className="space-y-4 lg:col-span-5">
              <span className="marketing-eyebrow">Working at ArclivoLabs</span>
              <h2 className="marketing-h3 text-[#081B38]">Find your team.</h2>
              <p className="text-sm leading-relaxed text-[#475467]">
                Explore departments across our software organization before reviewing current
                confirmed availability.
              </p>

              <div
                className="flex flex-wrap gap-2 pt-2"
                role="group"
                aria-label="Filter career areas"
              >
                {careerAreas.map((dept) => {
                  const selected = dept.id === selectedDept;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedDept(dept.id)}
                      className={cn(
                        "cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
                        selected
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467] hover:border-[#1746D1] hover:text-[#081B38]",
                      )}
                    >
                      {dept.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Honest Confirmed Availability Board */}
            <div className="space-y-6 lg:col-span-7">
              <PlateSwitchPanel switchKey={activeDept.id}>
                <div className="space-y-5 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-4">
                    <div className="flex items-center gap-2.5">
                      <Briefcase className="size-4 text-[#1746D1]" aria-hidden="true" />
                      <h3 className="text-lg font-bold text-[#081B38]">{activeDept.name}</h3>
                    </div>
                    <span className="rounded-md border border-[#E4E7EC] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#475467]">
                      0 Confirmed Open Listings
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-[#475467]">{activeDept.focus}</p>

                  <div className="space-y-2.5 rounded-xl border border-[#D5E2FA] bg-[#EFF5FF]/70 p-5">
                    <p className="text-sm font-bold text-[#081B38]">
                      There are no open roles at the moment.
                    </p>
                    <p className="text-xs leading-relaxed text-[#475467]">
                      ArclivoLabs publishes open full-time roles, compensation terms, and location
                      schedules only after formal hiring sign-off—never placeholder job listings or
                      unapproved salary estimates.
                    </p>
                    <div className="pt-1">
                      <Link
                        href="/contact?category=general-company"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1746D1] hover:underline"
                      >
                        <MailCheck className="size-3.5" aria-hidden="true" />
                        <span>Introduce yourself via our Contact Desk (/contact)</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </PlateSwitchPanel>

              {/* Sales Partnership Distinction Note */}
              <div className="space-y-2 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6">
                <p className="font-mono text-xs font-semibold text-[#1746D1] uppercase">
                  Note on Institutional Sales Partnerships
                </p>
                <p className="text-sm leading-relaxed text-[#475467]">
                  Prospective regional sales partners collaborate only under formal approved partner
                  agreements administered inside dedicated partner workflows. No guaranteed minimum
                  income or unapproved fixed retainers are offered through public marketing forms.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* Four Engineering & Craft Pillars */}
      <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
        <div className="marketing-container space-y-8 py-16 lg:py-20">
          <div className="max-w-2xl space-y-2">
            <span className="marketing-eyebrow">Engineering &amp; Product Principles</span>
            <h2 className="text-3xl font-bold tracking-tight text-[#081B38]">How we work.</h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Code2,
                title: "Correctness Before Aesthetics",
                body: "Financial calculations use integer minor units and tenant queries respect PostgreSQL isolation before styling begins.",
              },
              {
                icon: School,
                title: "Respect School Staff Time",
                body: "Every workflow is designed so teachers finish classroom admin quickly and return attention to students.",
              },
              {
                icon: Layers,
                title: "Shared Modular Codebase",
                body: "Clean TypeScript packages unify web, admissions, accounting, and school publishing under one roof.",
              },
              {
                icon: Headphones,
                title: "Transparent Expectations",
                body: "Documentation, onboarding checklists, and public updates reflect verified shipped reality only.",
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
        </div>
      </section>
      <ProductFaqSection
        heading="Questions about opportunities at ArclivoLabs"
        items={[
          {
            question: "Why are no salary figures or city office addresses listed here?",
            answer:
              "Per company publication policy, ArclivoLabs only publishes confirmed role descriptions, work locations, and compensation schedules once positions are formally authorized for hiring.",
          },
          {
            question: "How do regional school sales partners inquire about collaboration?",
            answer:
              "Schools and regional education coordinators can share an introduction via our public inquiry desk at `/contact` under the General / Partnership category.",
          },
        ]}
      />
      <ContextualConversionBand
        eyebrow="Work With Us"
        title="Interested in building calm infrastructure for schools?"
        description="Explore our Company Overview or reach out through our official contact page."
        primaryLabel="Go to Contact Us"
        primaryHref={marketingRoutes.contact}
        secondaryLabel="About ArclivoLabs"
        secondaryHref={marketingRoutes.about}
      />
    </main>
  );
}
