import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Database,
  FileLock2,
  KeyRound,
  Lock,
  ShieldAlert,
  Smartphone,
  Users,
} from "lucide-react";
import { AvailabilityPill } from "../shared/AvailabilityPill";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";

const ARCHITECTURE_PILLARS = [
  {
    code: "SEC-01",
    title: "Multi-Tenant PostgreSQL RLS Isolation",
    summary:
      "Every tenant-owned table enforces row-level security scoped by transaction-local institutional settings under restricted non-superuser runtime roles. Missing tenant context blocks row access.",
    Icon: Database,
    status: "IMPLEMENTED" as const,
  },
  {
    code: "SEC-02",
    title: "Authentication, MFA & Session Boundaries",
    summary:
      "Platform and school contexts remain strictly separated. Sessions support server-side revocation, secure refresh token handling in mobile SecureStore, and two-factor verification workflows.",
    Icon: KeyRound,
    status: "IMPLEMENTED" as const,
  },
  {
    code: "SEC-03",
    title: "Server-Verified RBAC Across Every Mutation",
    summary:
      "Frontend navigation visibility is strictly cosmetic. Backend APIs verify active role memberships, platform/school scopes, and explicit branch entitlements before persisting any record.",
    Icon: Lock,
    status: "IMPLEMENTED" as const,
  },
  {
    code: "SEC-04",
    title: "Private Student & Financial Storage Isolation",
    summary:
      "Academic reports, fee receipts, identity uploads, and employee files reside in authenticated private storage distinct from public school website media assets.",
    Icon: FileLock2,
    status: "IMPLEMENTED" as const,
  },
  {
    code: "SEC-05",
    title: "Verified Guardianship & Child Safeguarding",
    summary:
      "Student accounts require school-managed invitations without unrestricted minor self-signup. Guardian portal views require explicit institutional verification rather than heuristic matching.",
    Icon: Users,
    status: "IMPLEMENTED" as const,
  },
  {
    code: "SEC-06",
    title: "Branded Android APK & iPhone PWA Scope",
    summary:
      "School-specific Android packages and Safari PWA manifests scope client branding while backend APIs independently validate school membership tokens.",
    Icon: Smartphone,
    status: "PREVIEW" as const,
  },
] as const;

export function TrustCenterPage() {
  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* ARCHITECTURAL TRUST HEADER */}
      <section className="border-b border-[#DCDCD5] bg-[#161B22] text-white marketing-blueprint-grid-dark">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-22">
          <MarketingBreadcrumb
            dark
            items={[
              { label: "Home", href: "/" },
              { label: "Security & Trust Center" },
            ]}
          />

          <div className="mt-4 grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#BCE6CB]">
                  Architectural Trust Center
                </span>
                <AvailabilityPill dark status="AVAILABLE" detail="Audited codebase architecture" />
              </div>
              <h1 className="marketing-hero-h1 text-white">
                Security verified in{" "}
                <span className="marketing-font-serif font-normal italic text-[#FFCB70]">
                  database policy,
                </span>{" "}
                not marketing prose.
              </h1>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <p className="text-sm leading-relaxed text-[#AEB6C1]">
                This Trust Center documents the concrete multi-tenant, RBAC, storage, and child safeguarding boundaries built into Arclivo School Cloud—without claiming third-party certifications we do not hold.
              </p>
              <Link
                href="/status"
                className="inline-flex items-center gap-2 border border-[#2C3442] bg-[#1E2530] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:border-[#BCE6CB]"
              >
                <Activity className="size-4 text-[#BCE6CB]" aria-hidden="true" />
                Inspect Live Runtime Health (/status)
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CONTROL SPECIFICATION GRID */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container py-16 lg:py-22">
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              Platform Defense Layers
            </p>
            <h2 className="marketing-section-h2 text-[#161B22]">
              Six foundational controls across data, access, and portals.
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {ARCHITECTURE_PILLARS.map(({ code, title, summary, Icon, status }) => (
              <article
                key={code}
                className="flex flex-col justify-between border border-[#DCDCD5] bg-[#FFFFFF] p-7"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold tracking-[0.12em] text-[#3156D8]">
                      {code}
                    </span>
                    <AvailabilityPill
                      status={status === "PREVIEW" ? "PREVIEW" : "AVAILABLE"}
                      detail={status === "PREVIEW" ? "Operational readiness gated" : "Implemented in platform"}
                    />
                  </div>
                  <div className="mt-5 flex size-10 items-center justify-center border border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22]">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <h3 className="marketing-font-display mt-4 text-xl font-semibold text-[#161B22]">
                    {title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#565D69]">{summary}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* TRANSPARENCY NOTICE + VULNERABILITY DISCLOSURE + LEGAL LINKS */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container grid gap-10 py-14 lg:grid-cols-12 lg:py-18">
          <div className="border border-[#DCDCD5] bg-[#F5F3EE] p-8 lg:col-span-7">
            <div className="flex items-center gap-2.5 text-[#161B22]">
              <ShieldAlert className="size-5 text-[#B45309]" aria-hidden="true" />
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em]">
                Compliance &amp; Audit Honesty Notice
              </p>
            </div>
            <h2 className="marketing-h3 mt-3 text-[#161B22]">
              No fabricated certifications or synthetic SLA pledges.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4F5663]">
              Arclivo does not list unobtained external compliance badges (such as SOC 2 Type II or ISO 27001) or synthetic uptime percentages prior to live production monitoring. Prospective school groups wishing to inspect architectural security reports, database migration verification scopes, or responsible disclosure procedures may coordinate directly through our institutional contact team.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 bg-[#161B22] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#27303C]"
              >
                Submit Security Review Inquiry
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/data-protection"
                className="inline-flex items-center gap-2 border border-[#DCDCD5] bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#161B22] hover:border-[#161B22]"
              >
                Data Protection Summary
              </Link>
            </div>
          </div>

          <div className="border border-[#DCDCD5] bg-[#FFFFFF] p-8 lg:col-span-5">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              Safeguarding &amp; Policy Library
            </p>
            <ul className="mt-5 divide-y divide-[#DCDCD5]">
              {[
                { label: "Privacy & Child Safeguarding Policy", href: "/privacy" },
                { label: "Data Protection Architecture Summary", href: "/data-protection" },
                { label: "Platform Terms of Service", href: "/terms" },
                { label: "Subscription Refund Policy", href: "/refund-policy" },
              ].map((doc) => (
                <li key={doc.href}>
                  <Link
                    href={doc.href}
                    className="flex items-center justify-between py-3.5 text-sm font-medium text-[#161B22] transition-colors hover:text-[#3156D8]"
                  >
                    <span>{doc.label}</span>
                    <ArrowRight className="size-4 text-[#565D69]" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <ContextualConversionBand
        eyebrow="SECURITY WALKTHROUGH"
        title="Need an institutional architecture review for your trustees?"
        description="Our team walks schools through multi-tenant boundary testing, credential recovery safeguards, and storage access rules."
        primaryLabel="Request Security Review"
        primaryHref="/book-demo?source=trust-center"
        secondaryLabel="Read Help Documentation"
        secondaryHref="/help"
      />
    </main>
  );
}
