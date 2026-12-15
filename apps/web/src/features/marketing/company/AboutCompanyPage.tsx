import Link from "next/link";
import { ArrowRight, Building2, Compass, Layers, ShieldCheck } from "lucide-react";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";
import { editorialPhotos } from "../content/editorial-photos";
import { EditorialReveal } from "../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../shared/EditorialImage";
import { verifiedCompanyRegistry } from "./company-registry";

const COMPANY_STORY_SECTIONS = [
  {
    code: "01",
    label: "Our Purpose",
    title: "Education deserves coherent digital infrastructure.",
    body: "Schools are complex institutions managing learners, faculty, guardian trust, accounting, compliance documents, and public outreach. Arclivo School Cloud exists to bring those workflows into one structured, predictable platform.",
  },
  {
    code: "02",
    label: "The Challenge",
    title: "Eliminating disconnected registers and vendor fragmentation.",
    body: "Administrators routinely reconcile isolated admissions spreadsheets, separate fee voucher tools, manual report sheets, static agency websites, and informal group chats—multiplying clerical re-entry and audit errors.",
  },
  {
    code: "03",
    label: "Our Approach",
    title: "The Connected Campus ecosystem.",
    body: "Instead of bolting disparate apps together, Connected Campus maps every institutional wing—administration, academics, finances, learning, public website, and companion apps—onto one institutional record.",
  },
  {
    code: "04",
    label: "Product Philosophy",
    title: "Role clarity with school-specific identity.",
    body: "Teachers work inside calm class tools; bursars calculate paise-exact receipts; parents verify only their linked children; and each school speaks publicly under its own name, emblem, and domain.",
  },
  {
    code: "05",
    label: "Engineering Approach",
    title: "Centralized core, strict tenant boundaries.",
    body: "One shared Next.js and PostgreSQL core provides continuous reliability and schema updates together while Row-Level Security isolates each institution’s operational data.",
  },
  {
    code: "06",
    label: "Education-First Design",
    title: "Built around authentic campus calendars.",
    body: "Closed academic sessions lock cleanly against silent retrofits, unmarked registers stay separate from absent learners, and absent exam papers remain explicitly distinguishable from zero.",
  },
  {
    code: "07",
    label: "Continuous Improvement",
    title: "Transparent release tracking and roadmap governance.",
    body: "We distinguish shipped platform foundations cleanly from preview capabilities and planned extensions inside our public Changelog and Product Roadmap.",
  },
  {
    code: "08",
    label: "Responsible Technology",
    title: "Verifiable security, data protection & status.",
    body: "Public trust requires avoiding unverified compliance pledges or fabricated uptime metrics. Inspect implemented defenses and observable status directly in our Trust Center.",
  },
] as const;

const ARCHITECTURAL_PRINCIPLES = [
  {
    index: "01",
    title: "Shared Truth Over Disconnected Registers",
    description:
      "Most campus friction begins when admissions lists, classroom registers, fee receipts, and public web portals read from incompatible files. Arclivo keeps every module backed by one coherent tenant model.",
    Icon: Layers,
  },
  {
    index: "02",
    title: "Institutional Identity Without Fragmented Infrastructure",
    description:
      "Each participating institution maintains its own public domain, editorial website studio, academic calendar, and branded companion presence while benefitting from unified security maintenance and continuous engineering improvements.",
    Icon: Building2,
  },
  {
    index: "03",
    title: "Privacy and Financial Determinism by Default",
    description:
      "Student records sit behind school-verified guardian links and PostgreSQL row-level isolation. Tuition ledgers record exact integer amounts linked to double-entry accounting workflows—never approximated floating-point totals.",
    Icon: ShieldCheck,
  },
  {
    index: "04",
    title: "Restrained Design for Quiet Classrooms",
    description:
      "Software used daily by teachers, bursars, parents, and principals should never feel noisy. We organize workspaces around predictable daily routines instead of decorative clutter.",
    Icon: Compass,
  },
] as const;

export function AboutCompanyPage() {
  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* EDITORIAL COMPANY HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "About Arclivo" },
            ]}
          />

          <EditorialReveal className="mt-4 grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8 space-y-5">
              <p className="marketing-eyebrow">
                Company &amp; Architecture
              </p>
              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Infrastructure for schools that{" "}
                <span className="marketing-serif-emphasis text-[#3156D8]">
                  deserve calm,
                </span>{" "}
                connected systems.
              </h1>
            </div>
            <div className="lg:col-span-4 space-y-4">
              <p className="marketing-lead">
                Arclivo School Cloud builds institutional ERP operations, verified guardian/student portals, website publishing, and school-branded mobile companions inside one engineering foundation.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/book-demo"
                  className="inline-flex items-center gap-2 rounded-[3px] bg-[#3156D8] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
                >
                  Schedule Walkthrough
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/security"
                  className="inline-flex items-center gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-5 py-2.5 text-sm font-semibold text-[#161B22] transition-colors hover:border-[#161B22]"
                >
                  Security Architecture
                </Link>
              </div>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* MISSION MANIFESTO */}
      <section className="border-b border-[#DCDCD5] bg-[#161B22] text-white">
        <div className="marketing-container py-16 lg:py-24">
          <EditorialReveal className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-4">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#BCE6CB]">
                Why We Built The Connected Campus
              </p>
            </div>
            <div className="lg:col-span-8 space-y-6">
              <blockquote className="marketing-editorial-quote text-white">
                &ldquo;A modern school should not reconcile five unrelated vendor tools just to check attendance, issue a fee receipt, and keep families informed.&rdquo;
              </blockquote>
              <p className="max-w-3xl text-base leading-relaxed text-[#AEB6C1]">
                Educational institutions handle sensitive student records, multi-role approvals, public websites, and daily operational finance simultaneously. Arclivo brings these departments together as cohesive architectural wings within a single platform—so principals govern clearly while each school maintains distinct identity and strict data boundaries.
              </p>
            </div>
          </EditorialReveal>
          <EditorialImage
            photo={editorialPhotos["education-future-architecture"]}
            sizes={editorialImageSizes.wide}
            className="mt-10 aspect-[4/3] border-[#2C3442] bg-[#1E2530] sm:aspect-video lg:mt-14"
            imageClassName="object-[54%_50%]"
          />
        </div>
      </section>

      {/* ARCHITECTURAL & PRODUCT PRINCIPLES */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container py-16 lg:py-24">
          <EditorialReveal className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="marketing-eyebrow">
                Engineering Commitments
              </p>
              <h2 className="marketing-section-h2 text-[#161B22]">
                Built around verifiable school realities.
              </h2>
              <p className="marketing-reading-measure text-sm leading-relaxed text-[#565D69]">
                Designed closely alongside school administrators, bursars, and academic coordinators so daily operations remain calm throughout admission season, examination week, and financial audits.
              </p>
            </div>
            <div className="lg:col-span-5">
              <EditorialImage
                photo={editorialPhotos["campus-library-collaboration"]}
                sizes={editorialImageSizes.half}
                className="aspect-[16/10] w-full"
              />
            </div>
          </EditorialReveal>

          {/* 01-08 Editorial Story Spine */}
          <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {COMPANY_STORY_SECTIONS.map((chapter) => (
              <article
                key={chapter.code}
                className="flex flex-col justify-between rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-3"
              >
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                    {chapter.code} · {chapter.label}
                  </span>
                  <h3 className="marketing-font-display mt-2 text-base font-semibold text-[#161B22]">
                    {chapter.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#565D69]">{chapter.body}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-12 grid gap-px overflow-hidden rounded-[4px] border border-[#DCDCD5] bg-[#DCDCD5] md:grid-cols-2">
            {ARCHITECTURAL_PRINCIPLES.map(({ index, title, description, Icon }) => (
              <article key={index} className="bg-[#FFFFFF] p-8 sm:p-10">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#565D69]">
                    {index}
                  </span>
                  <span className="flex size-10 items-center justify-center rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] text-[#3156D8]">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                </div>
                <h3 className="marketing-h3 mt-6 text-[#161B22]">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#565D69]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* VERIFIED COMPANY INFORMATION REGISTRY */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container py-14 lg:py-18 space-y-8">
          <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FAF9F5] p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                Approved Public Entity Disclosure Registry
              </span>
              <span className="font-mono text-[11px] text-[#565D69]">
                Unverified fields omitted intentionally
              </span>
            </div>
            <dl className="divide-y divide-[#DCDCD5] text-xs">
              {verifiedCompanyRegistry.verifiedFields.map((field) => (
                <div key={field.key} className="grid gap-1 py-3 sm:grid-cols-12 sm:items-center">
                  <dt className="font-semibold text-[#161B22] sm:col-span-4">{field.label.en}</dt>
                  <dd className="text-[#565D69] sm:col-span-6">{field.value}</dd>
                  <dd className="sm:col-span-2 sm:text-right">
                    <span
                      className={
                        field.status === "VERIFIED_PUBLIC"
                          ? "rounded-[2px] border border-[#BCE6CB] bg-[#ECFDF3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F3B24]"
                          : "rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3D2800]"
                      }
                    >
                      {field.status === "VERIFIED_PUBLIC" ? "Verified" : "Pending"}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <EditorialReveal className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/company/vision"
              className="marketing-surface-card group rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE]/60 p-6 transition-colors hover:border-[#161B22] hover:bg-[#FFFFFF]"
            >
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                Manifesto
              </p>
              <h3 className="marketing-font-display mt-2 text-lg font-semibold text-[#161B22]">
                Vision &amp; Direction
              </h3>
              <p className="mt-2 text-xs text-[#565D69]">
                Our manifesto for calm, connected K-12 campus software.
              </p>
            </Link>

            <Link
              href="/technology"
              className="marketing-surface-card group rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE]/60 p-6 transition-colors hover:border-[#161B22] hover:bg-[#FFFFFF]"
            >
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                Engineering
              </p>
              <h3 className="marketing-font-display mt-2 text-lg font-semibold text-[#161B22]">
                Platform Technology
              </h3>
              <p className="mt-2 text-xs text-[#565D69]">
                Interactive topology and isolation principles behind the suite.
              </p>
            </Link>

            <Link
              href="/security"
              className="marketing-surface-card group rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE]/60 p-6 transition-colors hover:border-[#161B22] hover:bg-[#FFFFFF]"
            >
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                Trust Center
              </p>
              <h3 className="marketing-font-display mt-2 text-lg font-semibold text-[#161B22]">
                Inspect Tenant Security Model
              </h3>
              <p className="mt-2 text-xs text-[#565D69]">
                Review PostgreSQL RLS, private storage isolation, and child safeguarding architecture.
              </p>
            </Link>

            <Link
              href="/brand"
              className="marketing-surface-card group rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE]/60 p-6 transition-colors hover:border-[#161B22] hover:bg-[#FFFFFF]"
            >
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#B45309]">
                Brand Assets
              </p>
              <h3 className="marketing-font-display mt-2 text-lg font-semibold text-[#161B22]">
                Brand &amp; Media Center
              </h3>
              <p className="mt-2 text-xs text-[#565D69]">
                Download official SVG marks, clear-space rules, and color tokens.
              </p>
            </Link>
          </EditorialReveal>
        </div>
      </section>

      <ContextualConversionBand
        eyebrow="INSTITUTIONAL PARTNERSHIP"
        title="Ready to evaluate Arclivo for your campus architecture?"
        description="Explore verified documentation or request an implementation walkthrough shaped around your academic session and branch structure."
        primaryLabel="Book Consultation"
        primaryHref="/book-demo?source=about"
        secondaryLabel="Browse Help Guides"
        secondaryHref="/help"
      />
    </main>
  );
}
