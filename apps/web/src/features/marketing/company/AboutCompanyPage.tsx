import Link from "next/link";
import { ArrowRight, Building2, Compass, Layers, ShieldCheck } from "lucide-react";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";
import { editorialPhotos } from "../content/editorial-photos";
import { EditorialImage, editorialImageSizes } from "../shared/EditorialImage";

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

          <div className="mt-4 grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8 space-y-5">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                Company &amp; Architecture
              </p>
              <h1 className="marketing-hero-h1 text-[#161B22]">
                Infrastructure for schools that{" "}
                <span className="marketing-font-serif font-normal italic text-[#3156D8]">
                  deserve calm,
                </span>{" "}
                connected systems.
              </h1>
            </div>
            <div className="lg:col-span-4 space-y-4">
              <p className="text-base leading-relaxed text-[#565D69]">
                Arclivo School Cloud builds institutional ERP operations, verified guardian/student portals, website publishing, and school-branded mobile companions inside one engineering foundation.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/book-demo"
                  className="inline-flex items-center gap-2 bg-[#3156D8] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
                >
                  Schedule Walkthrough
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/security"
                  className="inline-flex items-center gap-2 border border-[#DCDCD5] bg-[#F5F3EE] px-5 py-2.5 text-sm font-semibold text-[#161B22] transition-colors hover:border-[#161B22]"
                >
                  Security Architecture
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MISSION MANIFESTO */}
      <section className="border-b border-[#DCDCD5] bg-[#161B22] text-white">
        <div className="marketing-container py-16 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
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
          </div>
          <EditorialImage
            photo={editorialPhotos["education-future-architecture"]}
            sizes={editorialImageSizes.wide}
            className="mt-10 aspect-[4/3] bg-[#1E2530] sm:aspect-video lg:mt-14"
            imageClassName="object-[54%_50%]"
          />
        </div>
      </section>

      {/* ARCHITECTURAL & PRODUCT PRINCIPLES */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container py-16 lg:py-24">
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              Engineering Commitments
            </p>
            <h2 className="marketing-section-h2 text-[#161B22]">
              Built around verifiable school realities.
            </h2>
          </div>

          <div className="mt-12 grid gap-px border border-[#DCDCD5] bg-[#DCDCD5] md:grid-cols-2">
            {ARCHITECTURAL_PRINCIPLES.map(({ index, title, description, Icon }) => (
              <article key={index} className="bg-[#FFFFFF] p-8 sm:p-10">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#565D69]">
                    {index}
                  </span>
                  <span className="flex size-10 items-center justify-center border border-[#DCDCD5] bg-[#F5F3EE] text-[#3156D8]">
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

      {/* WHERE TO EXPLORE NEXT */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container py-14 lg:py-18">
          <div className="grid gap-8 md:grid-cols-3">
            <Link
              href="/product"
              className="group border border-[#DCDCD5] bg-[#F5F3EE]/60 p-6 transition-colors hover:border-[#161B22] hover:bg-[#FFFFFF]"
            >
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                Ecosystem Map
              </p>
              <h3 className="marketing-font-display mt-2 text-xl font-semibold text-[#161B22]">
                Explore All Campus Modules
              </h3>
              <p className="mt-2 text-sm text-[#565D69]">
                Inspect Manage, Educate, Connect, and Understand workflows across the ERP.
              </p>
            </Link>

            <Link
              href="/security"
              className="group border border-[#DCDCD5] bg-[#F5F3EE]/60 p-6 transition-colors hover:border-[#161B22] hover:bg-[#FFFFFF]"
            >
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                Trust Center
              </p>
              <h3 className="marketing-font-display mt-2 text-xl font-semibold text-[#161B22]">
                Inspect Tenant Security Model
              </h3>
              <p className="mt-2 text-sm text-[#565D69]">
                Review PostgreSQL RLS, private storage isolation, and child safeguarding architecture.
              </p>
            </Link>

            <Link
              href="/contact"
              className="group border border-[#DCDCD5] bg-[#F5F3EE]/60 p-6 transition-colors hover:border-[#161B22] hover:bg-[#FFFFFF]"
            >
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#B45309]">
                Direct Inquiries
              </p>
              <h3 className="marketing-font-display mt-2 text-xl font-semibold text-[#161B22]">
                Speak With Our Team
              </h3>
              <p className="mt-2 text-sm text-[#565D69]">
                Route technical, website, multi-campus, or partnership questions cleanly.
              </p>
            </Link>
          </div>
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
