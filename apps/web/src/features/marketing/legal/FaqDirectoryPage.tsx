"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Minus, Plus, Search } from "lucide-react";
import { cn } from "@arclivo/ui";
import { editorialFaqItems } from "../content/roles-automation-data";
import { EditorialReveal, SmoothDisclosure } from "../motion/MarketingMotion";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";

interface FaqEntry {
  id: string;
  category:
    | "Platform Overview"
    | "School Administration"
    | "Website Studio"
    | "Mobile Apps"
    | "Academic & Exams"
    | "Finance & Payroll"
    | "Security & Multi-Tenancy"
    | "Pricing & Consultation"
    | "Support & Onboarding";
  question: string;
  answer: string;
  relatedHref?: string;
  relatedLabel?: string;
}

const FAQ_CATEGORIES: readonly FaqEntry["category"][] = [
  "Platform Overview",
  "School Administration",
  "Website Studio",
  "Mobile Apps",
  "Academic & Exams",
  "Finance & Payroll",
  "Security & Multi-Tenancy",
  "Pricing & Consultation",
  "Support & Onboarding",
] as const;

const FAQ_DIRECTORY_ENTRIES: readonly FaqEntry[] = [
  {
    id: editorialFaqItems[0]!.id,
    category: "Platform Overview",
    question: editorialFaqItems[0]!.question,
    answer: editorialFaqItems[0]!.answer,
    relatedHref: "/product",
    relatedLabel: "Explore Platform Overview",
  },
  {
    id: editorialFaqItems[4]!.id,
    category: "Security & Multi-Tenancy",
    question: editorialFaqItems[4]!.question,
    answer: editorialFaqItems[4]!.answer,
    relatedHref: "/security",
    relatedLabel: "Visit Trust Center",
  },
  {
    id: editorialFaqItems[2]!.id,
    category: "Website Studio",
    question: editorialFaqItems[2]!.question,
    answer: editorialFaqItems[2]!.answer,
    relatedHref: "/templates",
    relatedLabel: "Browse Website Templates",
  },
  {
    id: editorialFaqItems[1]!.id,
    category: "Mobile Apps",
    question: editorialFaqItems[1]!.question,
    answer: editorialFaqItems[1]!.answer,
    relatedHref: "/products/mobile-apps",
    relatedLabel: "Inspect Mobile Architecture",
  },
  {
    id: editorialFaqItems[3]!.id,
    category: "Academic & Exams",
    question: editorialFaqItems[3]!.question,
    answer: editorialFaqItems[3]!.answer,
    relatedHref: "/products/lms",
    relatedLabel: "View Learning & Academics",
  },
  {
    id: "multi-branch-ops",
    category: "School Administration",
    question: "Can one educational trust or school group manage multiple campuses in one environment?",
    answer:
      "Yes. Multi-branch school organizations can isolate branch staff permissions while maintaining unified institutional visibility across academic sessions, admissions pipelines, and financial summaries.",
    relatedHref: "/solutions/school-groups",
    relatedLabel: "Solutions for School Groups",
  },
  {
    id: "admissions-conversion",
    category: "School Administration",
    question: "How do online admissions transition into enrolled student cohorts?",
    answer:
      "Reviewed applications convert cleanly inside the School ERP admissions pipeline into active class section enrollments with verified guardian records, preventing manual re-entry across separate lists.",
    relatedHref: "/products/school-erp",
    relatedLabel: "School ERP Details",
  },
  {
    id: "exam-moderation",
    category: "Academic & Exams",
    question: "How are examination marks validated prior to guardian or student publication?",
    answer:
      "Faculty enter marks against approved subject assessments before authorized moderators review and lock examination results prior to publishing report views.",
    relatedHref: "/products/examinations",
    relatedLabel: "Examinations Module",
  },
  {
    id: "fee-ledger-accuracy",
    category: "Finance & Payroll",
    question: "How does Arclivo handle currency precision, receipts, and institutional payroll?",
    answer:
      "Fee schedules, invoices, and payroll calculations store monetary amounts in exact minor integer units and pair verified settlements with balanced double-entry accounting records.",
    relatedHref: "/products/finance",
    relatedLabel: "Finance & Accounting",
  },
  {
    id: "public-website-draft-safety",
    category: "Website Studio",
    question: "Do website design updates interrupt a school's live public site?",
    answer:
      "No. School website templates, theme colors, and section updates edit cleanly inside isolated drafts and switch atomically only when an authorized reviewer triggers a release.",
    relatedHref: "/products/website-builder",
    relatedLabel: "Website Builder Overview",
  },
  {
    id: "android-signing-readiness",
    category: "Mobile Apps",
    question: "Are direct-download signed Android APKs immediately issued on every server?",
    answer:
      "Generating signed production Android binaries requires a configured Java JDK, Android SDK, and release signing setup on the build host. School-branded Android APK and Safari iPhone PWA flows remain in Preview readiness where those host tools are not configured.",
    relatedHref: "/products/mobile-apps",
    relatedLabel: "Mobile Readiness Scope",
  },
  {
    id: "commercial-pricing-status",
    category: "Pricing & Consultation",
    question: "Why does the public Pricing configurator show consultation guidance when no commercial rates are displayed?",
    answer:
      "Arclivo publishes recurring subscription rates dynamically from the active approved billing catalog only. Unapproved internal seed tiers remain hidden until finalized commercial pricing is published.",
    relatedHref: "/pricing",
    relatedLabel: "Open Pricing Configurator",
  },
  {
    id: "onboarding-sequence",
    category: "Support & Onboarding",
    question: "How can an existing school administrator submit an operational support ticket?",
    answer:
      "Authenticated school staff sign in via Portal Login (`/login`) to open tenant-scoped support requests directly inside their workspace—protecting student and ledger context from unauthenticated public channels.",
    relatedHref: "/help",
    relatedLabel: "Visit Help Center",
  },
];

export function FaqDirectoryPage() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [openId, setOpenId] = useState<string | null>(FAQ_DIRECTORY_ENTRIES[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_DIRECTORY_ENTRIES.filter((entry) => {
      const catOk = selectedCategory === "All" || entry.category === selectedCategory;
      const qOk =
        !q ||
        entry.question.toLowerCase().includes(q) ||
        entry.answer.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [query, selectedCategory]);

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-14 lg:pt-14 lg:pb-16">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Frequently Asked Questions" },
            ]}
          />

          <EditorialReveal className="mt-4 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7 space-y-4">
              <p className="marketing-eyebrow">
                Institutional FAQ Directory
              </p>
              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Direct answers across every department.
              </h1>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <div className="relative">
                <label htmlFor="faq-search" className="sr-only">
                  Search frequently asked questions
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#565D69]"
                  aria-hidden="true"
                />
                <input
                  id="faq-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search multi-tenancy, fees, websites, Android, pricing..."
                  className="h-12 w-full rounded-[3px] border border-[#161B22] bg-[#F5F3EE] pr-4 pl-11 text-sm text-[#161B22] focus:border-[#3156D8]"
                />
              </div>
              <p className="text-xs text-[#565D69]">
                Showing {filtered.length} question{filtered.length === 1 ? "" : "s"} across {FAQ_CATEGORIES.length} topics.
              </p>
            </div>
          </EditorialReveal>

          <div className="mt-8 flex flex-wrap gap-2 border-t border-[#DCDCD5] pt-6">
            <button
              type="button"
              onClick={() => setSelectedCategory("All")}
              aria-pressed={selectedCategory === "All"}
              className={cn(
                "rounded-[3px] border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                selectedCategory === "All"
                  ? "border-[#161B22] bg-[#161B22] text-white"
                  : "border-[#DCDCD5] bg-[#FFFFFF] text-[#4F5663] hover:border-[#161B22]",
              )}
            >
              All Topics ({FAQ_DIRECTORY_ENTRIES.length})
            </button>
            {FAQ_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                aria-pressed={selectedCategory === category}
                className={cn(
                  "rounded-[3px] border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  selectedCategory === category
                    ? "border-[#3156D8] bg-[#3156D8] text-white"
                    : "border-[#DCDCD5] bg-[#FFFFFF] text-[#4F5663] hover:border-[#161B22]",
                )}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="marketing-container py-12 lg:py-16">
        <div className="mx-auto max-w-4xl overflow-hidden rounded-[4px] border border-[#DCDCD5] border-t-2 border-t-[#161B22] bg-[#FFFFFF]">
          {filtered.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-semibold text-[#161B22]">No matching questions found.</p>
              <p className="mt-2 text-sm text-[#565D69]">
                Explore operational documentation in Help Center or reach out via Contact.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSelectedCategory("All");
                  }}
                  className="rounded-[3px] border border-[#161B22] bg-[#161B22] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Reset Search
                </button>
                <Link
                  href="/contact"
                  className="rounded-[3px] border border-[#DCDCD5] px-4 py-2 text-xs font-semibold text-[#161B22]"
                >
                  Ask Our Team
                </Link>
              </div>
            </div>
          ) : (
            filtered.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id} className="border-b last:border-b-0 border-[#DCDCD5]">
                  <h2>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="flex w-full items-center justify-between gap-6 px-6 py-6 text-left transition-colors hover:bg-[#F9F8F4] cursor-pointer"
                    >
                      <div>
                        <span className="block font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#3156D8]">
                          {item.category}
                        </span>
                        <span className="marketing-font-display mt-1.5 block text-lg font-semibold text-[#161B22]">
                          {item.question}
                        </span>
                      </div>
                      <span
                        aria-hidden="true"
                        className="flex size-8 shrink-0 items-center justify-center rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22]"
                      >
                        {isOpen ? <Minus className="size-4" /> : <Plus className="size-4" />}
                      </span>
                    </button>
                  </h2>

                  <SmoothDisclosure open={isOpen}>
                    <div className="border-t border-[#DCDCD5] bg-[#F5F3EE]/50 px-6 py-5 text-sm leading-relaxed text-[#3F4652]">
                      <p className="marketing-reading-measure">{item.answer}</p>
                      {item.relatedHref && item.relatedLabel ? (
                        <Link
                          href={item.relatedHref}
                          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3156D8] hover:underline"
                        >
                          {item.relatedLabel}
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      ) : null}
                    </div>
                  </SmoothDisclosure>
                </div>
              );
            })
          )}
        </div>
      </section>

      <ContextualConversionBand
        eyebrow="STILL HAVE QUESTIONS?"
        title="Schedule a dedicated Q&A session with our onboarding engineers."
        description="Cover branch setup, template adaptation, tuition accounting integration, or child safeguarding policies cleanly."
        primaryLabel="Book a Demo"
        primaryHref="/book-demo?source=faq"
        secondaryLabel="Contact Team"
        secondaryHref="/contact"
      />
    </main>
  );
}
