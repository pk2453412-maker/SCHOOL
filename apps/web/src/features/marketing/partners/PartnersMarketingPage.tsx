"use client";
import { StoryHero } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Layers, ShieldCheck } from "lucide-react";

import { ContextualConversionBand } from "../shared/ContextualConversionBand";

import { ProductFaqSection } from "../showcase/PageBands";

const partnerResponsibilities = [
  {
    title: "Introduce a school",
    detail:
      "Connect school founders, directors, and principals in your education network using verified referral links attributed directly inside our CRM.",
  },
  {
    title: "Host a demo together",
    detail:
      "Collaborate with Arclivo specialists for live demonstrations grounded strictly in supported School ERP, Website Builder, and portal features.",
  },
  {
    title: "Plan the first term",
    detail:
      "Guide admitted school teams toward data preparation checklists, tutorial modules, and initial administrative setup.",
  },
] as const;

const partnerFaqs = [
  {
    question: "How is partner compensation structured?",
    answer:
      "Authorized partners operate solely under formally executed commission agreements linked to verified institutional school collections inside the Partner Portal. ArclivoLabs never publishes unapproved percentage tables, fixed minimum retainers, or guaranteed income estimates publicly.",
  },
  {
    question: "How do I apply or check my existing partner application?",
    answer:
      "Submit your official onboarding form directly through `/partner/apply`, and track application status anytime via `/partner/application-status` using the private tracking code issued on submission.",
  },
  {
    question: "What training material is available for active partners?",
    answer:
      "Signed-in partners access dedicated product training, demo guides, and referral links inside `/partner/login`, backed publicly by our Resources, Documentation, and Interactive Sandbox.",
  },
] as const;

export function PartnersMarketingPage() {
  return (
    <main id="main-content" className={s.page}>
      <StoryHero name="partners" />{" "}
      <section id="explore" className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
        <div className="marketing-container space-y-10 py-16 lg:py-22">
          <div className="max-w-2xl space-y-2">
            <span className="marketing-eyebrow">How We Collaborate</span>
            <h2 className="text-3xl font-bold tracking-tight text-[#081B38]">
              From introduction to launch.
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {partnerResponsibilities.map((item, idx) => (
              <div
                key={item.title}
                className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-7"
              >
                <span className="font-mono text-xs font-bold text-[#1746D1]">0{idx + 1}</span>
                <h3 className="text-lg font-bold text-[#081B38]">{item.title}</h3>
                <p className="text-sm leading-relaxed text-[#475467]">{item.detail}</p>
              </div>
            ))}
          </div>

          {/* Transparent Terms Reminder */}
          <div className="grid gap-6 rounded-2xl border border-[#E4E7EC] bg-[#EFF5FF]/60 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-8">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#1746D1] uppercase">
                <ShieldCheck className="size-4" aria-hidden="true" />
                <span>Commission &amp; Eligibility Disclosure</span>
              </div>
              <p className="text-sm leading-relaxed text-[#081B38]">
                Approved partners receive formal referral links tracked cleanly through backend
                partner verification rules (`?ref=`) across public consultation forms. Commission
                structures apply solely to verified eligible school subscriptions under executed
                partner agreements—with zero fixed retainers, guaranteed income claims, or public
                unapproved payout percentages.
              </p>
            </div>
            <div className="space-y-2.5 text-xs lg:col-span-4">
              <Link
                href="/demo/school"
                className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-3.5 font-semibold text-[#081B38] hover:border-[#1746D1]"
              >
                <span className="flex items-center gap-2">
                  <Layers className="size-4 text-[#1746D1]" aria-hidden="true" />
                  <span>Explore 7-Role Demo Sandbox</span>
                </span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/tutorials"
                className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-3.5 font-semibold text-[#081B38] hover:border-[#1746D1]"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="size-4 text-[#1746D1]" aria-hidden="true" />
                  <span>Product Tutorials &amp; Guides</span>
                </span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      {/* Partner Enablement Overview */}
      <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
        <div className="marketing-container grid gap-8 py-16 md:grid-cols-2 lg:grid-cols-4 lg:py-20">
          {[
            "Dedicated partner referral links tracking campus enquiries automatically",
            "Full interactive 10-chapter guided product tour ready for school meetings",
            "Downloadable readiness & data preparation checklists for school coordinators",
            "Clear separation keeping customer school ledgers isolated from partner portals",
          ].map((point) => (
            <div
              key={point}
              className="flex items-start gap-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-5"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#1746D1]" aria-hidden="true" />
              <p className="text-sm leading-relaxed text-[#101828]">{point}</p>
            </div>
          ))}
        </div>
      </section>
      <ProductFaqSection
        heading="Questions prospective school partners ask"
        items={[...partnerFaqs]}
      />
      <ContextualConversionBand
        eyebrow="Partner Onboarding"
        title="Ready to apply as an Arclivo School Partner?"
        description="Complete the verified application form or check the status of an existing partner submission."
        primaryLabel="Apply to partner"
        primaryHref="/partner/apply"
        secondaryLabel="Partner Portal Login"
        secondaryHref="/partner/login"
      />
    </main>
  );
}
