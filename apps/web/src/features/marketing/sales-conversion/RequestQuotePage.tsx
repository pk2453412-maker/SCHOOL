"use client";
import { Enquiry } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";
import {
  MarketingFieldGroup,
  MarketingFormErrorBanner,
  MarketingSubmitButton,
  MarketingSuccessReceiptCard,
  marketingInputClassName,
  marketingTextareaClassName,
} from "../forms/MarketingFormControls";

const QUOTE_STEPS = [
  { num: "01", title: "School Details" },
  { num: "02", title: "Requirements" },
  { num: "03", title: "Contact Details" },
  { num: "04", title: "Review & Submit" },
] as const;

const MODULE_OPTIONS = [
  { id: "school-erp", label: "School ERP, Admissions & Student Records" },
  { id: "attendance", label: "Classroom & Staff Attendance" },
  { id: "finance", label: "Fees Collection, Receipts & Accounting" },
  { id: "lms", label: "Timetables, Homework & Examinations" },
  { id: "website-builder", label: "School Website Builder & Custom Domain" },
  { id: "mobile-apps", label: "School mobile app (preview)" },
  { id: "complete-platform", label: "Library, transport and hostel" },
] as const;

function preselectedModules(value: string | null) {
  const aliases: Record<string, string[]> = {
    admissions: ["school-erp"],
    academics: ["attendance", "lms"],
    digital: ["website-builder", "mobile-apps"],
    operations: ["complete-platform"],
  };
  const selected =
    value?.split(",").flatMap((id) => (Object.hasOwn(aliases, id) ? aliases[id]! : [id])) ?? [];
  const ids = MODULE_OPTIONS.filter((option) => selected.includes(option.id)).map(
    (option) => option.id,
  );
  return ids.length ? ids : ["school-erp", "attendance", "finance"];
}

function makeQuoteKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `quote_${crypto.randomUUID()}`;
  }
  return `quote_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function RequestQuotePage() {
  const searchParams = useSearchParams();
  const initialPlan = searchParams?.get("plan")?.trim() ?? "";
  const initialStudents = searchParams?.get("students")?.trim() ?? "450";
  const initialBranches = searchParams?.get("branches")?.trim() ?? "1";
  const initialServices = searchParams?.get("services")?.trim() ?? "";
  const refCode = searchParams?.get("ref")?.trim() ?? "";

  const [stepIdx, setStepIdx] = useState(0);

  // Step 1: School Details
  const [schoolName, setSchoolName] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [estimatedStudentCount, setEstimatedStudentCount] = useState(initialStudents);
  const [estimatedBranches, setEstimatedBranches] = useState(initialBranches);

  // Step 2: Requirements
  const [selectedInterests, setSelectedInterests] = useState<string[]>(() =>
    preselectedModules(searchParams?.get("modules")),
  );
  const [existingSoftware, setExistingSoftware] = useState("");
  const [notes, setNotes] = useState(
    initialServices
      ? `Optional onboarding services noted: ${initialServices.replaceAll(",", ", ")}`
      : "",
  );

  // Step 3: Contact Details
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("School Principal / Director");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredContactMethod, setPreferredContactMethod] = useState<
    "EMAIL" | "PHONE" | "WHATSAPP_INQUIRY"
  >("EMAIL");

  // Consent + submission state
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [promoConsent, setPromoConsent] = useState(false);
  const [trap, setTrap] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(makeQuoteKey);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    referenceCode: string;
    schoolName: string;
  } | null>(null);

  function toggleInterest(id: string) {
    setSelectedInterests((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((i) => i !== id) : prev) : [...prev, id],
    );
  }

  function validateStep(target: number): boolean {
    setError(null);
    if (target > 0) {
      if (
        schoolName.trim().length < 2 ||
        city.trim().length < 2 ||
        stateProvince.trim().length < 2
      ) {
        setError("Enter your school name, city, and state before continuing.");
        return false;
      }
    }
    if (target > 2) {
      if (
        contactName.trim().length < 2 ||
        !email.includes("@") ||
        phone.replace(/\D/g, "").length < 7
      ) {
        setError("Enter your valid contact name, email address, and mobile number.");
        return false;
      }
    }
    return true;
  }

  async function submitQuoteRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!privacyAccepted) {
      setError("Please acknowledge the privacy notice to submit your quotation enquiry.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        contactName: contactName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        contactRole: contactRole.trim() || "School Leader",
        schoolName: schoolName.trim(),
        city: city.trim(),
        stateProvince: stateProvince.trim(),
        estimatedStudentCount: Number(estimatedStudentCount || "450"),
        estimatedBranches: Number(estimatedBranches || "1"),
        productInterests: selectedInterests,
        ...(initialPlan ? { selectedPlanCode: initialPlan } : {}),
        ...(existingSoftware.trim() ? { existingSoftware: existingSoftware.trim() } : {}),
        preferredContactMethod,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        leadSource: "pricing-quotation",
        sourcePage: "/request-quote",
        ...(/^[A-Za-z0-9-]{4,24}$/.test(refCode) ? { partnerReferralCode: refCode } : {}),
        privacyNoticeAccepted: true,
        promotionalConsent: promoConsent,
        idempotencyKey,
        companyWebsiteTrap: trap,
      };

      const res = await fetch("/api/v1/public/demo-requests", {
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
            "Unable to save your quotation request right now. Review your fields and retry.",
        );
      }

      setConfirmed(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error submitting quotation enquiry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Enquiry
      kind="quote"
      photo="school-finance-office"
      en={[
        "Request a quote",
        "Start with",
        "your school.",
        "Tell us how many students you teach and which tools you need. We’ll review your choices and prepare an itemised proposal.",
      ]}
      hi={[
        "कोटेशन",
        "अपने स्कूल के लिए",
        "कोटेशन पाएँ।",
        "विद्यार्थियों की संख्या और अपनी ज़रूरतें बताएँ। हमारी टीम आपके लिए विस्तृत प्रस्ताव बनाएगी।",
      ]}
    >
      {" "}
      {confirmed ? (
        <MarketingSuccessReceiptCard
          eyebrow="Quotation Enquiry Recorded"
          title={`Proposal enquiry received for ${confirmed.schoolName}.`}
          referenceCode={confirmed.referenceCode}
          summaryText="We’ve received your school details and will use them to prepare your quote."
          nextSteps={[
            "Our team reviews branch scope, module selection, and any migration requirements.",
            "We reach out via your preferred contact method to share transparent licensing options.",
            "Walk through features anytime in our 7-role Live ERP Sandbox meanwhile.",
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
                  setStepIdx(0);
                  setIdempotencyKey(makeQuoteKey());
                }}
                className="cursor-pointer rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#081B38]"
              >
                Start New Quotation Request
              </button>
            </>
          }
        />
      ) : (
        <>
          {/* Stepper Rail */}
          <div className={s.steps}>
            {QUOTE_STEPS.map((st, idx) => {
              const active = idx === stepIdx;
              const done = idx < stepIdx;
              return (
                <button
                  key={st.num}
                  aria-current={active ? "step" : undefined}
                  type="button"
                  onClick={() => {
                    if (validateStep(idx)) setStepIdx(idx);
                    else if (idx === 3 && stepIdx === 1) setStepIdx(2);
                  }}
                  className={cn(
                    "cursor-pointer rounded-xl border p-3.5 text-left transition-colors",
                    active
                      ? "border-[#1746D1] bg-[#1746D1] text-white"
                      : done
                        ? "border-[#86EFAC] bg-[#ECFDF3] text-[#065F46]"
                        : "border-[#E4E7EC] bg-[#FFFFFF] text-[#475467]",
                  )}
                >
                  <span className="block font-mono text-[10px] font-bold">{st.num}</span>
                  <span className="mt-0.5 block text-xs font-bold">{st.title}</span>
                </button>
              );
            })}
          </div>

          <form
            onSubmit={submitQuoteRequest}
            noValidate
            className="space-y-6 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 shadow-sm sm:p-8"
          >
            <MarketingFormErrorBanner message={error} />

            <div className="sr-only" aria-hidden="true">
              <label htmlFor="quote-trap">Leave blank</label>
              <input
                id="quote-trap"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={trap}
                onChange={(e) => setTrap(e.target.value)}
              />
            </div>

            {stepIdx === 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-[#081B38]">01. School Details</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <MarketingFieldGroup
                      id="q-school"
                      label="School or Educational Trust Name"
                      required
                    >
                      <input
                        id="q-school"
                        type="text"
                        required
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="St. Xavier Public Academy"
                        className={marketingInputClassName}
                      />
                    </MarketingFieldGroup>
                  </div>
                  <MarketingFieldGroup id="q-city" label="City" required>
                    <input
                      id="q-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Jaipur"
                      className={marketingInputClassName}
                    />
                  </MarketingFieldGroup>
                  <MarketingFieldGroup id="q-state" label="State" required>
                    <input
                      id="q-state"
                      type="text"
                      required
                      value={stateProvince}
                      onChange={(e) => setStateProvince(e.target.value)}
                      placeholder="Rajasthan"
                      className={marketingInputClassName}
                    />
                  </MarketingFieldGroup>
                  <MarketingFieldGroup id="q-stu" label="Approximate Student Count">
                    <input
                      id="q-stu"
                      type="number"
                      min={10}
                      max={100000}
                      value={estimatedStudentCount}
                      onChange={(e) => setEstimatedStudentCount(e.target.value)}
                      className={marketingInputClassName}
                    />
                  </MarketingFieldGroup>
                  <MarketingFieldGroup id="q-br" label="Number of Campus Branches">
                    <input
                      id="q-br"
                      type="number"
                      min={1}
                      max={500}
                      value={estimatedBranches}
                      onChange={(e) => setEstimatedBranches(e.target.value)}
                      className={marketingInputClassName}
                    />
                  </MarketingFieldGroup>
                </div>
              </div>
            )}

            {stepIdx === 1 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-[#081B38]">02. Choose your tools</h2>
                {initialPlan ? (
                  <div className="rounded-xl bg-[#EFF5FF] px-4 py-2.5 text-xs font-semibold text-[#1746D1]">
                    Selected plan · {initialPlan.replaceAll("_", " ")}
                  </div>
                ) : null}

                <div className="grid gap-2 sm:grid-cols-2">
                  {MODULE_OPTIONS.map((m) => {
                    const checked = selectedInterests.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        aria-pressed={checked}
                        type="button"
                        onClick={() => toggleInterest(m.id)}
                        className={cn(
                          "flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium",
                          checked
                            ? "border-[#1746D1] bg-[#EFF5FF] font-semibold text-[#081B38]"
                            : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]",
                        )}
                      >
                        <span>{m.label}</span>
                        <span>{checked ? "✓" : "+"}</span>
                      </button>
                    );
                  })}
                </div>

                <MarketingFieldGroup id="q-existing" label="Current Management System (Optional)">
                  <input
                    id="q-existing"
                    type="text"
                    value={existingSoftware}
                    onChange={(e) => setExistingSoftware(e.target.value)}
                    placeholder="Spreadsheets, registers or school software"
                    className={marketingInputClassName}
                  />
                </MarketingFieldGroup>

                <MarketingFieldGroup id="q-notes" label="Additional Implementation Requirements">
                  <textarea
                    id="q-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Mention custom domain wishes, migration timing, or multi-branch preferences..."
                    className={marketingTextareaClassName}
                  />
                </MarketingFieldGroup>
              </div>
            )}

            {stepIdx === 2 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-[#081B38]">03. Who should we contact?</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <MarketingFieldGroup id="q-cname" label="Full Name" required>
                    <input
                      id="q-cname"
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Sunita Deshmukh"
                      className={marketingInputClassName}
                    />
                  </MarketingFieldGroup>
                  <MarketingFieldGroup id="q-role" label="Designation" required>
                    <input
                      id="q-role"
                      type="text"
                      required
                      value={contactRole}
                      onChange={(e) => setContactRole(e.target.value)}
                      className={marketingInputClassName}
                    />
                  </MarketingFieldGroup>
                  <MarketingFieldGroup id="q-email" label="Work Email" required>
                    <input
                      id="q-email"
                      type="email"
                      inputMode="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="principal@school-example.edu.in"
                      className={marketingInputClassName}
                    />
                  </MarketingFieldGroup>
                  <MarketingFieldGroup id="q-phone" label="Mobile Number" required>
                    <input
                      id="q-phone"
                      type="tel"
                      inputMode="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      className={marketingInputClassName}
                    />
                  </MarketingFieldGroup>
                  <div className="sm:col-span-2">
                    <MarketingFieldGroup id="q-method" label="Preferred Proposal Contact Method">
                      <select
                        id="q-method"
                        value={preferredContactMethod}
                        onChange={(e) =>
                          setPreferredContactMethod(
                            e.target.value as "EMAIL" | "PHONE" | "WHATSAPP_INQUIRY",
                          )
                        }
                        className={marketingInputClassName}
                      >
                        <option value="EMAIL">Email Proposal</option>
                        <option value="PHONE">Phone Consultation</option>
                        <option value="WHATSAPP_INQUIRY">WhatsApp Inquiry Preference</option>
                      </select>
                    </MarketingFieldGroup>
                  </div>
                </div>
              </div>
            )}

            {stepIdx === 3 && (
              <div className="space-y-5">
                <h2 className="text-xl font-bold text-[#081B38]">
                  04. Review &amp; Submit Request
                </h2>
                <dl className="grid gap-3 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-[#475467]">School</dt>
                    <dd className="font-bold text-[#081B38]">{schoolName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#475467]">Location</dt>
                    <dd className="font-semibold text-[#081B38]">
                      {city}, {stateProvince}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#475467]">School size</dt>
                    <dd className="font-semibold text-[#081B38]">
                      {estimatedStudentCount} students · {estimatedBranches}{" "}
                      {estimatedBranches === "1" ? "branch" : "branches"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#475467]">Contact</dt>
                    <dd className="font-semibold text-[#081B38]">
                      {contactName} ({email})
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[#475467]">Selected modules</dt>
                    <dd>
                      {MODULE_OPTIONS.filter((m) => selectedInterests.includes(m.id))
                        .map((m) => m.label)
                        .join(" · ")}
                    </dd>
                  </div>
                  {notes && (
                    <div className="sm:col-span-2">
                      <dt>Additional requirements</dt>
                      <dd>{notes}</dd>
                    </div>
                  )}
                </dl>

                <div className="space-y-3 text-xs">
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
                      for preparing and responding to this school quotation request. *
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 text-[#475467]">
                    <input
                      type="checkbox"
                      checked={promoConsent}
                      onChange={(e) => setPromoConsent(e.target.checked)}
                      className="mt-0.5 size-4 rounded border-[#CBD5E1] text-[#1746D1]"
                    />
                    <span>
                      Optional: Receive product updates and resource notes from ArclivoLabs.
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* Navigation Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-5">
              {stepIdx > 0 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#081B38]"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  <span>Previous Step</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#475467]">
                  <CheckCircle2 className="size-3.5 text-[#1746D1]" aria-hidden="true" />
                  <span>Please leave out student names.</span>
                </span>
              )}

              {stepIdx < QUOTE_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (validateStep(stepIdx + 1)) setStepIdx((i) => i + 1);
                    document.getElementById("request")?.scrollIntoView?.({ block: "start" });
                  }}
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#081B38] px-5 text-xs font-semibold text-white hover:bg-[#1746D1]"
                >
                  <span>Continue</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </button>
              ) : (
                <div className="w-full sm:w-auto">
                  <MarketingSubmitButton submitting={submitting} label="Submit Quotation Enquiry" />
                </div>
              )}
            </div>
          </form>
        </>
      )}
    </Enquiry>
  );
}
