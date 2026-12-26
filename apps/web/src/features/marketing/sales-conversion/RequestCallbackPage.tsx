"use client";
import { Enquiry } from "../public-pages/Editorial";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { marketingRoutes } from "../config/marketing-config";
import {
  MarketingFieldGroup,
  MarketingFormErrorBanner,
  MarketingSubmitButton,
  MarketingSuccessReceiptCard,
  marketingInputClassName,
} from "../forms/MarketingFormControls";

const CALLBACK_TOPICS = [
  { id: "product-inquiry", label: "Product Overview & School ERP" },
  { id: "pricing-consultation", label: "Pricing & Quotation Questions" },
  { id: "school-group-inquiry", label: "Multi-Branch School Network" },
  { id: "website-inquiry", label: "School Website & Domain Setup" },
  { id: "mobile-inquiry", label: "Android & Mobile App Experience" },
] as const;

const CALL_WINDOWS = [
  "Morning (09:30 AM – 12:30 PM IST)",
  "Afternoon (12:30 PM – 03:30 PM IST)",
  "Late Afternoon (03:30 PM – 06:00 PM IST)",
  "Any Working Weekday",
] as const;

function makeCallbackKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `cb_${crypto.randomUUID()}`;
  }
  return `cb_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function RequestCallbackPage() {
  const searchParams = useSearchParams();
  const refCode = searchParams?.get("ref")?.trim() ?? "";

  const [contactName, setContactName] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [preferredWindow, setPreferredWindow] = useState<string>(CALL_WINDOWS[0]);
  const [topic, setTopic] = useState<(typeof CALLBACK_TOPICS)[number]["id"]>("product-inquiry");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [promoConsent, setPromoConsent] = useState(false);
  const [trap, setTrap] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(makeCallbackKey);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    referenceCode: string;
    schoolName: string;
  } | null>(null);

  async function submitCallback(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (contactName.trim().length < 2 || schoolName.trim().length < 2) {
      setError("Enter your full name and school or organization name.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 7) {
      setError("Enter a valid mobile or telephone number with at least 7 digits.");
      return;
    }
    if (!email.includes("@")) {
      setError("Enter a valid email address for callback confirmation notes.");
      return;
    }
    if (!privacyAccepted) {
      setError("Acknowledge the privacy notice before requesting a callback.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        inquiryCategory: topic,
        contactName: contactName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        contactRole: "School Callback Request",
        schoolName: schoolName.trim(),
        city: city.trim() || "Unspecified",
        stateProvince: "India",
        estimatedBranches: 1,
        message: `Callback requested during: ${preferredWindow}. Topic: ${topic}.`,
        sourcePage: "/request-callback",
        ...(/^[A-Za-z0-9-]{4,24}$/.test(refCode) ? { partnerReferralCode: refCode } : {}),
        privacyNoticeAccepted: true,
        promotionalConsent: promoConsent,
        idempotencyKey,
        companyWebsiteTrap: trap,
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
        data: { referenceCode: string; schoolName: string } | null;
        error: { message?: string } | null;
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(
          json?.error?.message ||
            "Unable to save your callback request right now. Please try again shortly.",
        );
      }

      setConfirmed(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error saving callback request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Enquiry
      kind="callback"
      photo="principal-evening-review"
      en={[
        "Request a callback",
        "A good time",
        "to talk.",
        "Leave your number and a time that works for you. Our team will try to call during that window, subject to availability.",
      ]}
      hi={[
        "फ़ोन पर बात करें",
        "अपनी सुविधा का",
        "समय चुनें।",
        "अपना नंबर और समय बताइए। उपलब्धता के अनुसार टीम उस समय कॉल करने की कोशिश करेगी।",
      ]}
    >
      {" "}
      {confirmed ? (
        <MarketingSuccessReceiptCard
          eyebrow="Callback Request Recorded"
          title={`Thank you, ${confirmed.schoolName}.`}
          referenceCode={confirmed.referenceCode}
          summaryText="Your callback request has been saved to our school consultation desk."
          nextSteps={[
            "A team coordinator reviews your topic and calls during standard consultation hours matching your requested window.",
            "Callback windows depend on coordinator availability; specific call times are not guaranteed automatically.",
            "Explore our product overview or interactive school sandbox anytime while waiting.",
          ]}
          actions={
            <>
              <Link
                href="/demo/school"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1746D1] px-5 text-xs font-semibold text-white hover:bg-[#1238A8]"
              >
                <span>Explore Interactive Demo</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setConfirmed(null);
                  setIdempotencyKey(makeCallbackKey());
                }}
                className="cursor-pointer rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#081B38]"
              >
                Submit Another Request
              </button>
            </>
          }
        />
      ) : (
        <form
          onSubmit={submitCallback}
          noValidate
          className="space-y-6 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 shadow-sm sm:p-8"
        >
          <h2>Callback details</h2>
          <MarketingFormErrorBanner message={error} />

          <div className="sr-only" aria-hidden="true">
            <label htmlFor="cb-trap">Website</label>
            <input
              id="cb-trap"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={trap}
              onChange={(e) => setTrap(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <MarketingFieldGroup id="cb-name" label="Full Name" required>
              <input
                id="cb-name"
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Rajesh Kulkarni"
                className={marketingInputClassName}
              />
            </MarketingFieldGroup>

            <MarketingFieldGroup id="cb-school" label="School Name" required>
              <input
                id="cb-school"
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="Vidya Mandir High School"
                className={marketingInputClassName}
              />
            </MarketingFieldGroup>

            <MarketingFieldGroup id="cb-phone" label="Mobile Number" required>
              <input
                id="cb-phone"
                type="tel"
                inputMode="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className={marketingInputClassName}
              />
            </MarketingFieldGroup>

            <MarketingFieldGroup id="cb-email" label="Work Email" required>
              <input
                id="cb-email"
                type="email"
                inputMode="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="office@school-example.edu.in"
                className={marketingInputClassName}
              />
            </MarketingFieldGroup>

            <MarketingFieldGroup id="cb-city" label="City">
              <input
                id="cb-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Pune"
                className={marketingInputClassName}
              />
            </MarketingFieldGroup>

            <MarketingFieldGroup id="cb-window" label="Preferred Call Window">
              <select
                id="cb-window"
                value={preferredWindow}
                onChange={(e) => setPreferredWindow(e.target.value)}
                className={marketingInputClassName}
              >
                {CALL_WINDOWS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </MarketingFieldGroup>
          </div>

          <MarketingFieldGroup id="cb-topic" label="Enquiry Topic" required>
            <select
              id="cb-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value as (typeof CALLBACK_TOPICS)[number]["id"])}
              className={marketingInputClassName}
            >
              {CALLBACK_TOPICS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </MarketingFieldGroup>

          <div className="space-y-3 border-t border-[#E4E7EC] pt-4 text-xs">
            <label className="flex items-start gap-2.5 text-[#081B38]">
              <input
                type="checkbox"
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
                className="mt-0.5 size-4 rounded border-[#CBD5E1] text-[#1746D1]"
              />
              <span>
                I acknowledge the{" "}
                <Link
                  href={marketingRoutes.privacyPolicy}
                  className="font-semibold text-[#1746D1] underline"
                >
                  Privacy Notice
                </Link>{" "}
                for responding to this callback request. *
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-[#475467]">
              <input
                type="checkbox"
                checked={promoConsent}
                onChange={(e) => setPromoConsent(e.target.checked)}
                className="mt-0.5 size-4 rounded border-[#CBD5E1] text-[#1746D1]"
              />
              <span>Optional: Send educational product updates to my work email.</span>
            </label>
          </div>

          <MarketingSubmitButton submitting={submitting} label="Request a Call" />

          <div className="flex items-center gap-2 text-xs text-[#475467]">
            <ShieldCheck className="size-4 text-[#1746D1]" aria-hidden="true" />
            <span>
              Looking for existing portal support instead?{" "}
              <Link href="/customer-support" className="font-semibold text-[#1746D1] underline">
                Visit Customer Support
              </Link>
            </span>
          </div>
        </form>
      )}
    </Enquiry>
  );
}
