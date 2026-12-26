"use client";
import { Enquiry } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe,
  HelpCircle,
  Layers,
  LifeBuoy,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import { cn } from "@arclivo/ui";

const CONTACT_CATEGORIES = [
  {
    id: "product-inquiry",
    label: "School ERP & Modules",
    description: "Admissions, attendance, exams and learning.",
    Icon: Layers,
    isSupportRedirect: false,
  },
  {
    id: "website-inquiry",
    label: "School Website Builder",
    description: "Website design, domains and publishing.",
    Icon: Globe,
    isSupportRedirect: false,
  },
  {
    id: "mobile-inquiry",
    label: "Android APK & iPhone PWA",
    description: "Android previews and iPhone setup.",
    Icon: Smartphone,
    isSupportRedirect: false,
  },
  {
    id: "pricing-consultation",
    label: "Pricing & Licensing",
    description: "Plans, pricing and setup costs.",
    Icon: Wallet,
    isSupportRedirect: false,
  },
  {
    id: "school-group-inquiry",
    label: "Multi-Branch School Groups",
    description: "Planning across campuses.",
    Icon: Building2,
    isSupportRedirect: false,
  },
  {
    id: "general-company",
    label: "Company & Partnerships",
    description: "Careers, partnerships and security reviews.",
    Icon: HelpCircle,
    isSupportRedirect: false,
  },
  {
    id: "existing-support",
    label: "Existing Customer Support",
    description: "Sign in for account and billing help.",
    Icon: LifeBuoy,
    isSupportRedirect: true,
  },
] as const;

type ContactCategoryId = (typeof CONTACT_CATEGORIES)[number]["id"];
type SalesCategoryId = Exclude<ContactCategoryId, "existing-support">;

function generateContactIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `contact_${crypto.randomUUID()}`;
  }
  return `contact_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

interface ConfirmedInquiry {
  referenceCode: string;
  schoolName: string;
  status: string;
}

export function ContactSalesPage({ category }: { category?: string } = {}) {
  const [selectedCategory, setSelectedCategory] = useState<ContactCategoryId>(
    CONTACT_CATEGORIES.find((c) => c.id === category)?.id ?? "product-inquiry",
  );
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("School Administrator");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [estimatedBranches, setEstimatedBranches] = useState("1");
  const [message, setMessage] = useState("");
  const [privacyNoticeAccepted, setPrivacyNoticeAccepted] = useState(false);
  const [promotionalConsent, setPromotionalConsent] = useState(false);
  const [companyWebsiteTrap, setCompanyWebsiteTrap] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    generateContactIdempotencyKey(),
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedInquiry | null>(null);

  const activeCategoryMeta =
    CONTACT_CATEGORIES.find((c) => c.id === selectedCategory) ?? CONTACT_CATEGORIES[0]!;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedCategory === "existing-support") return;

    setErrorMessage(null);
    if (!privacyNoticeAccepted) {
      setErrorMessage("Please acknowledge the privacy notice to submit your inquiry.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        inquiryCategory: selectedCategory as SalesCategoryId,
        contactName: contactName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        contactRole: contactRole.trim() || "School Administrator",
        schoolName: schoolName.trim(),
        city: city.trim() || "Unspecified",
        stateProvince: stateProvince.trim() || "Unspecified",
        estimatedBranches: Number(estimatedBranches || "1"),
        message: message.trim(),
        sourcePage: "/contact",
        privacyNoticeAccepted,
        promotionalConsent,
        idempotencyKey,
        companyWebsiteTrap,
      };

      const res = await fetch("/api/v1/public/contact-inquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(payload),
      });

      const json = (await res.json().catch(() => null)) as {
        data: ConfirmedInquiry | null;
        error: { message?: string } | null;
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(
          json?.error?.message ||
            "We could not record your inquiry right now. Please try again later.",
        );
      }

      setConfirmed(json.data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to submit inquiry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Enquiry
      kind="contact"

      en={[
        "Contact Arclivo",
        "How can we",
        "help your school?",
        "Choose a topic so we can connect you with the right team.",
      ]}
      hi={["संपर्क करें", "हम आपकी", "क्या मदद करें?", "सही टीम से बात करने के लिए अपना विषय चुनें।"]}
      aside={
        <div className={s.topics}>
          {" "}
          {CONTACT_CATEGORIES.map(({ id, label, description, Icon }) => {
            const active = selectedCategory === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSelectedCategory(id);
                  setErrorMessage(null);
                }}
                aria-pressed={active}
                className={cn(
                  "flex w-full cursor-pointer items-start gap-4 rounded-2xl border p-4 text-left transition-colors",
                  active
                    ? "border-[#1746D1] bg-[#FFFFFF] shadow-2xs"
                    : "border-[#E4E7EC] bg-[#FFFFFF]/70 hover:border-[#081B38]",
                )}
              >
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                    active ? "bg-[#1746D1] text-white" : "bg-[#F8FAFC] text-[#081B38]",
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="marketing-font-display block text-base font-semibold text-[#081B38]">
                    {label}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-[#475467]">
                    {description}
                  </span>
                </span>
              </button>
            );
          })}
          <nav aria-label="More contact options">
            <Link href="/book-demo">Book a demo</Link>
            <Link href="/request-quote">Request a quote</Link>
            <Link href="/request-callback">Ask for a call</Link>
            <Link href="/careers">Careers</Link>
            <Link href="/partners">Partnerships</Link>
            <Link href="/customer-support">Support</Link>
          </nav>
        </div>
      }
    >
      {" "}
      {activeCategoryMeta.isSupportRedirect ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-8 shadow-2xs sm:p-10">
          <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#1746D1] uppercase">
            Existing School Accounts
          </p>
          <h2 className="marketing-section-h2 mt-3 text-[#081B38]">Sign in for school support.</h2>
          <p className="mt-4 text-base leading-relaxed text-[#475467]">
            For help with an account, billing or your school website, sign in so your team can check
            the details securely.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Link
              href="/login"
              className="flex items-center justify-between rounded-xl bg-[#081B38] px-5 py-4 text-sm font-semibold text-white transition-colors hover:bg-[#27303C]"
            >
              Sign In to Support Portal
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/help"
              className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-5 py-4 text-sm font-semibold text-[#081B38] transition-colors hover:border-[#081B38]"
            >
              Browse Help Center Guides
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 flex items-center gap-2.5 text-xs text-[#475467]">
            <ShieldCheck className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            <span>
              For vulnerability disclosures or architectural security questions, inspect our{" "}
              <Link href="/security" className="font-semibold text-[#1746D1] underline">
                Trust Center
              </Link>
              .
            </span>
          </div>
        </div>
      ) : confirmed ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[#0F766E]/35 bg-[#FFFFFF] p-8 shadow-2xs sm:p-10"
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 text-[#0F766E]" aria-hidden="true" />
            <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#0F766E] uppercase">
              Inquiry Recorded
            </p>
          </div>
          <h2 className="marketing-section-h2 mt-3 text-[#081B38]">
            Message received for {confirmed.schoolName}.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#475467]">
            Your inquiry under <strong>{activeCategoryMeta.label}</strong> has been logged in our
            institutional response queue. Keep the reference code below for any follow-up.
          </p>
          <div className="mt-6 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
            <p className="text-xs font-medium tracking-wide text-[#475467] uppercase">
              Reference Code
            </p>
            <p className="mt-1 font-mono text-base font-bold text-[#081B38]">
              {confirmed.referenceCode}
            </p>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setConfirmed(null);
                setIdempotencyKey(generateContactIdempotencyKey());
              }}
              className="cursor-pointer rounded-xl border border-[#E4E7EC] px-5 py-2.5 text-sm font-semibold text-[#081B38] hover:border-[#081B38]"
            >
              Send Another Inquiry
            </button>
            <Link
              href={`/thank-you/contact?ref=${encodeURIComponent(confirmed.referenceCode)}`}
              className="text-sm font-semibold text-[#1746D1] hover:underline"
            >
              View Next-Step Summary
            </Link>
            <Link
              href="/faq"
              className="text-sm font-semibold text-[#475467] hover:text-[#081B38] hover:underline"
            >
              Read Frequently Asked Questions
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 shadow-2xs sm:p-10"
        >
          <div className="border-b border-[#E4E7EC] pb-4">
            <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#1746D1] uppercase">
              Your enquiry
            </p>
            <h2 className="marketing-h3 mt-1 text-[#081B38]">{activeCategoryMeta.label}</h2>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <div className="sr-only" aria-hidden="true">
            <label htmlFor="contact-website-trap">Leave blank</label>
            <input
              id="contact-website-trap"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={companyWebsiteTrap}
              onChange={(e) => setCompanyWebsiteTrap(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-name" className="block text-sm font-medium text-[#081B38]">
                Full Name *
              </label>
              <input
                id="contact-name"
                required
                minLength={2}
                maxLength={120}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
              />
            </div>
            <div>
              <label htmlFor="contact-role" className="block text-sm font-medium text-[#081B38]">
                Role / Title
              </label>
              <input
                id="contact-role"
                maxLength={80}
                value={contactRole}
                onChange={(e) => setContactRole(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-sm font-medium text-[#081B38]">
                Email Address *
              </label>
              <input
                id="contact-email"
                type="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
              />
            </div>
            <div>
              <label htmlFor="contact-phone" className="block text-sm font-medium text-[#081B38]">
                Phone Number *
              </label>
              <input
                id="contact-phone"
                type="tel"
                required
                minLength={7}
                maxLength={32}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="contact-school" className="block text-sm font-medium text-[#081B38]">
                School or Organization *
              </label>
              <input
                id="contact-school"
                required
                minLength={2}
                maxLength={160}
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
              />
            </div>
            <div>
              <label htmlFor="contact-city" className="block text-sm font-medium text-[#081B38]">
                City
              </label>
              <input
                id="contact-city"
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="contact-state" className="block text-sm font-medium text-[#081B38]">
                  State
                </label>
                <input
                  id="contact-state"
                  maxLength={80}
                  value={stateProvince}
                  onChange={(e) => setStateProvince(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                />
              </div>
              <div>
                <label
                  htmlFor="contact-branches"
                  className="block text-sm font-medium text-[#081B38]"
                >
                  Campuses
                </label>
                <input
                  id="contact-branches"
                  type="number"
                  min={1}
                  max={500}
                  value={estimatedBranches}
                  onChange={(e) => setEstimatedBranches(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="contact-message" className="block text-sm font-medium text-[#081B38]">
                How can our team help? * (min 10 characters)
              </label>
              <textarea
                id="contact-message"
                required
                minLength={10}
                maxLength={1500}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                placeholder="Describe your school context, questions, or implementation timeline..."
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-[#E4E7EC] pt-5">
            <label className="flex items-start gap-3 text-sm text-[#081B38]">
              <input
                type="checkbox"
                checked={privacyNoticeAccepted}
                onChange={(e) => setPrivacyNoticeAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#E4E7EC] text-[#1746D1]"
              />
              <span>
                I acknowledge the{" "}
                <Link href="/privacy" className="font-semibold text-[#1746D1] underline">
                  Privacy Notice
                </Link>{" "}
                for responding to this institutional inquiry. *
              </span>
            </label>

            <label className="flex items-start gap-3 text-sm text-[#475467]">
              <input
                type="checkbox"
                checked={promotionalConsent}
                onChange={(e) => setPromotionalConsent(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#E4E7EC] text-[#1746D1]"
              />
              <span>Optional: Receive product updates and editorial resources from Arclivo.</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E4E7EC] pt-5">
            <Link href="/book-demo" className="text-xs font-medium text-[#1746D1] hover:underline">
              Prefer a structured product demo instead? Book a Demo &rarr;
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#081B38] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1746D1] disabled:opacity-60"
            >
              {submitting ? "Sending Inquiry..." : "Submit Inquiry"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      )}
    </Enquiry>
  );
}
