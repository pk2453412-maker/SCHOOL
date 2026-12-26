"use client";
import { StoryHero } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  HelpCircle,
  Smartphone,
  Users,
} from "lucide-react";
import { marketingRoutes } from "../config/marketing-config";

import { ContextualConversionBand } from "../shared/ContextualConversionBand";

import { ProductFaqSection } from "../showcase/PageBands";

const roleSupportPaths = [
  {
    role: "Students & Parents",
    summary: "Check homework, attendance, report cards, or recover sign-in access.",
    steps: [
      "Confirm with your school administration office that your portal invite is active.",
      "Review login, password reset, and fee receipt steps inside the Help Center.",
      "Use your school's own website link for iPhone Safari PWA or Android installation guides.",
    ],
    ctaLabel: "Parent & Student Help Guides",
    ctaHref: "/help",
  },
  {
    role: "Teachers & Coordinators",
    summary: "Assistance with homeroom registers, timetables, assignments, and marks entry.",
    steps: [
      "Ensure the subject or class allocation is assigned by your school principal or admin.",
      "Check step-by-step guides in Tutorials and Documentation.",
      "Contact your campus school administrator if a locked term or section permission needs updates.",
    ],
    ctaLabel: "Browse Teacher Tutorials",
    ctaHref: "/tutorials",
  },
  {
    role: "School Administrators & Owners",
    summary: "Operational assistance for active institutions, billing, domains, or branches.",
    steps: [
      "Sign in to your authenticated school workspace (`/login`) to raise tenant-scoped support requests.",
      "Never post confidential student lists, receipts, or account credentials on public forms.",
      "Review system readiness, rollouts, and security architecture inside Trust Center.",
    ],
    ctaLabel: "Sign In to Portal Support",
    ctaHref: "/login",
  },
] as const;

export function SupportCenterPage() {
  return (
    <main id="main-content" className={s.page}>
      <StoryHero name="help" />{" "}
      <section id="explore" className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
        <div className="marketing-container space-y-8 py-16 lg:py-22">
          <div className="max-w-2xl space-y-2">
            <span className="marketing-eyebrow">Self-Service Destinations</span>
            <h2 className="text-3xl font-bold tracking-tight text-[#081B38]">
              What do you need help with?
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: HelpCircle,
                title: "Help Center",
                body: "Search troubleshooting articles covering logins, attendance registers, fee receipts, and exam reports.",
                href: "/help",
                cta: "Search Help Center",
              },
              {
                icon: BookOpen,
                title: "Product Documentation",
                body: "Read structured technical guides on school administration, academics, and website governance.",
                href: "/docs",
                cta: "Open Docs Archive",
              },
              {
                icon: Smartphone,
                title: "Mobile App Setup",
                body: "Understand how schools distribute direct Android packages and iPhone Safari web apps.",
                href: "/products/mobile-app",
                cta: "View App Setup",
              },
              {
                icon: Compass,
                title: "Implementation Guide",
                body: "Check onboarding stages, CSV import preparation checklists, and readiness reviews.",
                href: "/implementation",
                cta: "View Onboarding",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 transition-colors hover:border-[#1746D1] hover:bg-[#FFFFFF]"
                >
                  <div className="space-y-3">
                    <div className="inline-flex size-10 items-center justify-center rounded-xl bg-[#EFF5FF] text-[#1746D1]">
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-bold text-[#081B38] group-hover:text-[#1746D1]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#475467]">{item.body}</p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1746D1]">
                    <span>{item.cta}</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
      {/* Support Path by School Role */}
      <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
        <div className="marketing-container space-y-8 py-16 lg:py-22">
          <div className="max-w-2xl space-y-2">
            <span className="marketing-eyebrow">Support Workflows by Role</span>
            <h2 className="text-3xl font-bold tracking-tight text-[#081B38]">
              Who can help at your school?
            </h2>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {roleSupportPaths.map((path) => (
              <div
                key={path.role}
                className="flex flex-col justify-between space-y-6 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 sm:p-7"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#1746D1] uppercase">
                    <Users className="size-4" aria-hidden="true" />
                    <span>{path.role}</span>
                  </div>
                  <p className="text-sm font-medium text-[#081B38]">{path.summary}</p>
                  <ol className="space-y-2.5 border-t border-[#E4E7EC] pt-4">
                    {path.steps.map((step, idx) => (
                      <li
                        key={step}
                        className="flex items-start gap-2.5 text-xs leading-relaxed text-[#475467]"
                      >
                        <span className="font-mono font-bold text-[#1746D1]">0{idx + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <Link
                  href={path.ctaHref}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#081B38] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1746D1]"
                >
                  <span>{path.ctaLabel}</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
      <ProductFaqSection
        heading="Support & Assistance FAQ"
        items={[
          {
            question:
              "Why should active school support requests be opened inside the authenticated portal?",
            answer:
              "Signed-in school administrators carry verified tenant and branch identity tokens, ensuring support reviews never risk exposing student names, admission records, or fee receipts across unauthenticated web forms.",
          },
          {
            question:
              "Are 24/7 response SLAs or live chat agents guaranteed on the public website?",
            answer:
              "No. ArclivoLabs does not advertise unconfirmed response SLAs or 24/7 support desks publicly; schools receive verified institutional support channels upon formal onboarding.",
          },
        ]}
      />
      <ContextualConversionBand
        eyebrow="Need Institutional Assistance?"
        title="Contact our team for onboarding or general inquiries."
        description="Existing school users can sign in directly at /login; prospective campuses can reach our team through /contact."
        primaryLabel="Contact Inquiry Desk"
        primaryHref={marketingRoutes.contact}
        secondaryLabel="Search FAQs"
        secondaryHref="/faq"
      />
    </main>
  );
}
