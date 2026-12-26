import s from "../public-pages/editorial.module.css";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, HelpCircle } from "lucide-react";

export type ThankYouCategory = "demo" | "contact" | "quote" | "callback" | "partner";

const thankYouCopy: Record<
  ThankYouCategory,
  {
    breadcrumb: string;
    headline: string;
    description: string;
    nextSteps: readonly string[];
    primaryCta: { label: string; href: string };
    secondaryCta: { label: string; href: string };
  }
> = {
  demo: {
    breadcrumb: "Demo Confirmation",
    headline: "Thanks for requesting a demo.",
    description: "Our team will contact you to agree on a time for your school’s walkthrough.",
    nextSteps: [
      "Keep your booking reference handy when we call.",
      "Try the guided tour or switch between roles in the demo school.",
      "Review our Implementation Guide to see typical class list and fee preparation steps.",
    ],
    primaryCta: { label: "Take the tour", href: "/tour" },
    secondaryCta: { label: "Try Interactive School Demo", href: "/demo/school" },
  },
  contact: {
    breadcrumb: "Enquiry Confirmation",
    headline: "Thank you for contacting ArclivoLabs.",
    description: "We’ll review your message and route it to the team that handles your topic.",
    nextSteps: [
      "For help with an existing school account, sign in to contact support.",
      "Browse FAQs or public documentation anytime while awaiting a team reply.",
    ],
    primaryCta: { label: "Browse Help Center", href: "/help" },
    secondaryCta: { label: "Return to Homepage", href: "/" },
  },
  quote: {
    breadcrumb: "Quotation Enquiry",
    headline: "Thanks for requesting a quote.",
    description:
      "We’ll review the number of students, campuses and tools you selected before preparing your proposal.",
    nextSteps: [
      "Proposals separate recurring software modules clearly from optional onboarding or migration support.",
      "Browse the feature directory to review the tools available to your school.",
    ],
    primaryCta: { label: "Browse Feature Directory", href: "/features" },
    secondaryCta: { label: "Compare School Plans", href: "/pricing" },
  },
  callback: {
    breadcrumb: "Callback Request",
    headline: "Thank you for requesting a call.",
    description:
      "We’ll try to reach you in your preferred time window. The exact time depends on team availability.",
    nextSteps: [
      "Keep your phone and school information handy for discussing student enrolment and module needs.",
      "Meanwhile, explore interactive tools such as School Digital Readiness or ERP Selector.",
    ],
    primaryCta: { label: "Open Free School Tools", href: "/tools" },
    secondaryCta: { label: "Explore School ERP", href: "/products/school-erp" },
  },
  partner: {
    breadcrumb: "Partner Program",
    headline: "Track your application.",
    description:
      "Use your private tracking code to check the progress of your application in the partner portal.",
    nextSteps: [
      "Keep the private tracking code generated upon form submission safely for status verification.",
      "Review training guides and public product overview pages before client introductions.",
    ],
    primaryCta: { label: "Check Partner Application Status", href: "/partner/application-status" },
    secondaryCta: { label: "Partner Portal Login", href: "/partner/login" },
  },
};

export function ThankYouConfirmationPage({ category }: { category: ThankYouCategory }) {
  const copy = thankYouCopy[category];

  return (
    <main id="main-content" className={s.page}>
      <section className={s.thanks}>
        <div className={"marketing-container " + s.spread}>
          <div>
            <p className={s.label}>
              <CheckCircle2 size={19} aria-hidden />
              {copy.breadcrumb}
            </p>{" "}
            <h1 className="marketing-section-h2 text-[#081B38]">{copy.headline}</h1>
            <p className="text-base leading-relaxed text-[#475467]">{copy.description}</p>{" "}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={copy.primaryCta.href}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1746D1] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1238A8]"
              >
                <span>{copy.primaryCta.label}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href={copy.secondaryCta.href}
                className="inline-flex h-11 items-center rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] px-5 text-xs font-semibold text-[#081B38] transition-colors hover:border-[#1746D1]"
              >
                {copy.secondaryCta.label}
              </Link>
              <Link
                href="/faq"
                className="inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-[#475467] hover:text-[#1746D1]"
              >
                <HelpCircle className="size-3.5" aria-hidden="true" />
                <span>Visit FAQ Center</span>
              </Link>
            </div>
          </div>
          <div className={s.paper}>
            {" "}
            <div className="space-y-3 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-5">
              <p className="text-xs font-bold tracking-wider text-[#1746D1] uppercase">
                What happens next
              </p>
              <ul className="space-y-2.5 text-sm text-[#101828]">
                {copy.nextSteps.map((step) => (
                  <li key={step} className="flex items-start gap-2.5">
                    <Compass className="mt-0.5 size-4 shrink-0 text-[#1746D1]" aria-hidden="true" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>{" "}
    </main>
  );
}
