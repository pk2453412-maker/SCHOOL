"use client";
import { Enquiry } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";
import { cn } from "@arclivo/ui";

const INTEREST_OPTIONS = [
  { id: "school-erp", label: "School ERP & Admissions" },
  { id: "website-builder", label: "School Website Builder" },
  { id: "mobile-apps", label: "Android APK & iPhone PWA" },
  { id: "attendance", label: "Attendance & Notifications" },
  { id: "finance", label: "Fees, Accounting & Payroll" },
  { id: "lms", label: "Academics, Exams & LMS" },
  { id: "complete-platform", label: "Complete Connected Platform" },
  { id: "other", label: "Other school needs" },
] as const;

type InterestOptionId = (typeof INTEREST_OPTIONS)[number]["id"];

function generateClientIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `demo_${crypto.randomUUID()}`;
  }
  return `demo_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

interface ConfirmedDemoSubmission {
  referenceCode: string;
  schoolName: string;
  schedulingStatus: string;
  productInterests: string[];
  duplicateReplay?: boolean;
}

export function BookDemoPage() {
  const searchParams = useSearchParams();

  const initialContext = useMemo(() => {
    const source = searchParams?.get("source")?.trim() || "demo-booking";
    const plan = searchParams?.get("plan")?.trim() || "";
    const template = searchParams?.get("template")?.trim() || "";
    const studentsRaw = Number(searchParams?.get("students") ?? "");
    const branchesRaw = Number(searchParams?.get("branches") ?? "");
    const requestedInterest =
      searchParams?.get("interest")?.trim() ??
      searchParams?.get("product")?.trim() ??
      searchParams?.get("module")?.trim() ??
      "";

    const choices = searchParams?.get("modules")?.split(",") ?? [];
    const validInterests: InterestOptionId[] = [];
    if (INTEREST_OPTIONS.some((o) => o.id === requestedInterest)) {
      validInterests.push(requestedInterest as InterestOptionId);
    } else if (INTEREST_OPTIONS.some((o) => choices.includes(o.id))) {
      validInterests.push(
        ...INTEREST_OPTIONS.filter((o) => choices.includes(o.id)).map((o) => o.id),
      );
    } else if (template) {
      validInterests.push("website-builder");
    } else {
      validInterests.push("complete-platform");
    }

    return {
      source,
      plan,
      template,
      students: Number.isFinite(studentsRaw) && studentsRaw >= 10 ? String(studentsRaw) : "",
      branches: Number.isFinite(branchesRaw) && branchesRaw >= 1 ? String(branchesRaw) : "1",
      interests: validInterests,
      utmSource: searchParams?.get("utm_source")?.trim() || "",
      utmMedium: searchParams?.get("utm_medium")?.trim() || "",
      utmCampaign: searchParams?.get("utm_campaign")?.trim() || "",
      utmContent: searchParams?.get("utm_content")?.trim() || "",
      partnerReferralCode: /^[A-Za-z0-9-]{4,24}$/.test(searchParams?.get("ref")?.trim() ?? "")
        ? searchParams?.get("ref")?.trim()
        : "",
    };
  }, [searchParams]);

  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [schoolType, setSchoolType] = useState("K-12 Private / Independent");
  const [estimatedStudentCount, setEstimatedStudentCount] = useState(initialContext.students);
  const [estimatedBranches, setEstimatedBranches] = useState(initialContext.branches);
  const [productInterests, setProductInterests] = useState<InterestOptionId[]>(
    initialContext.interests,
  );
  const [existingSoftware, setExistingSoftware] = useState("");
  const [preferredContactMethod, setPreferredContactMethod] = useState<
    "EMAIL" | "PHONE" | "WHATSAPP_INQUIRY"
  >("EMAIL");
  const [preferredConsultationDate, setPreferredConsultationDate] = useState("");
  const [notes, setNotes] = useState("");
  const [privacyNoticeAccepted, setPrivacyNoticeAccepted] = useState(false);
  const [promotionalConsent, setPromotionalConsent] = useState(false);
  const [companyWebsiteTrap, setCompanyWebsiteTrap] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    generateClientIdempotencyKey(),
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedDemoSubmission | null>(null);

  function toggleInterest(id: InterestOptionId) {
    setProductInterests((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!privacyNoticeAccepted) {
      setErrorMessage("Please acknowledge the consultation privacy notice before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        contactName: contactName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        contactRole: contactRole.trim(),
        schoolName: schoolName.trim(),
        city: city.trim(),
        stateProvince: stateProvince.trim(),
        ...(schoolType.trim() ? { schoolType: schoolType.trim() } : {}),
        ...(estimatedStudentCount.trim()
          ? { estimatedStudentCount: Number(estimatedStudentCount) }
          : {}),
        estimatedBranches: Number(estimatedBranches || "1"),
        productInterests,
        ...(initialContext.plan ? { selectedPlanCode: initialContext.plan } : {}),
        ...(initialContext.template ? { selectedTemplateSlug: initialContext.template } : {}),
        ...(existingSoftware.trim() ? { existingSoftware: existingSoftware.trim() } : {}),
        preferredContactMethod,
        ...(preferredConsultationDate ? { preferredConsultationDate } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        leadSource: initialContext.source,
        sourcePage: "/book-demo",
        ...(initialContext.partnerReferralCode
          ? { partnerReferralCode: initialContext.partnerReferralCode }
          : {}),
        ...(initialContext.utmSource ? { utmSource: initialContext.utmSource } : {}),
        ...(initialContext.utmMedium ? { utmMedium: initialContext.utmMedium } : {}),
        ...(initialContext.utmCampaign ? { utmCampaign: initialContext.utmCampaign } : {}),
        ...(initialContext.utmContent ? { utmContent: initialContext.utmContent } : {}),
        privacyNoticeAccepted,
        promotionalConsent,
        idempotencyKey,
        companyWebsiteTrap,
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
        data: ConfirmedDemoSubmission | null;
        error: { code?: string; message?: string } | null;
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(
          json?.error?.message ||
            "We could not record your consultation request right now. Please try again shortly.",
        );
      }

      setConfirmed(json.data);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to submit consultation request.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleStartAnotherRequest() {
    setConfirmed(null);
    setErrorMessage(null);
    setIdempotencyKey(generateClientIdempotencyKey());
  }

  return (
    <Enquiry
      kind="booking"
      photo="school-consultation"
      en={[
        "Book a demo",
        "Let’s walk through",
        "your school day.",
        "Pick the tasks you’d like to see. Our team will get in touch to confirm a time and build the walkthrough around your school.",
      ]}
      hi={[
        "डेमो बुक करें",
        "आपका स्कूल,",
        "आपका डेमो।",
        "जिन कामों का डेमो देखना चाहते हैं, उन्हें चुनें। हमारी टीम समय तय करने के लिए आपसे संपर्क करेगी।",
      ]}
      aside={
        <aside className={s.bookingNote}>
          {" "}
          {initialContext.plan || initialContext.template || initialContext.students ? (
            <div className="rounded-2xl border border-[#1746D1]/35 bg-[#FFFFFF] p-6 shadow-2xs">
              <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#1746D1] uppercase">
                Your selection
              </p>
              <h2 className="marketing-font-display mt-2 text-lg font-semibold text-[#081B38]">
                Demo preferences
              </h2>
              <dl className="mt-4 space-y-2 text-sm text-[#475467]">
                {initialContext.plan ? (
                  <div className="flex justify-between border-b border-[#E4E7EC] pb-2">
                    <dt>Plan</dt>
                    <dd className="font-mono font-semibold text-[#081B38]">
                      {initialContext.plan.replaceAll("_", " ")}
                    </dd>
                  </div>
                ) : null}
                {initialContext.template ? (
                  <div className="flex justify-between border-b border-[#E4E7EC] pb-2">
                    <dt>Website Template</dt>
                    <dd className="font-mono font-semibold text-[#081B38]">
                      {initialContext.template}
                    </dd>
                  </div>
                ) : null}
                {initialContext.students ? (
                  <div className="flex justify-between border-b border-[#E4E7EC] pb-2">
                    <dt>Estimated Enrolment</dt>
                    <dd className="font-semibold text-[#081B38]">
                      {initialContext.students} students
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>
          ) : null}
          <h2>What to expect</h2>
          <p>
            Bring a question about admissions, fees or teaching. We’ll follow a sample student
            record through the steps your team uses and show who can see it.
          </p>
          <Link href="/demo" className={s.link}>
            Try the guided demo <ArrowRight size={16} aria-hidden />
          </Link>
        </aside>
      }
    >
      {" "}
      {confirmed ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[#0F766E]/35 bg-[#FFFFFF] p-8 shadow-2xs sm:p-10"
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 text-[#0F766E]" aria-hidden="true" />
            <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#0F766E] uppercase">
              Consultation Request Recorded
            </p>
          </div>
          <h2 className="marketing-section-h2 mt-3 text-[#081B38]">
            Thank you, {confirmed.schoolName}.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#475467]">
            Your walkthrough inquiry has been saved in the Arclivo onboarding queue. Consultation
            timing remains <strong>Pending Specialist Confirmation</strong> until our team confirms
            directly with you.
          </p>

          <dl className="mt-6 grid gap-4 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium tracking-wide text-[#475467] uppercase">
                Reference Number
              </dt>
              <dd className="mt-1 font-mono text-base font-bold text-[#081B38]">
                {confirmed.referenceCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium tracking-wide text-[#475467] uppercase">
                Scheduling Status
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#0F766E]">
                {confirmed.schedulingStatus}
              </dd>
            </div>
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/demo"
              className="rounded-xl bg-[#1746D1] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1238A8]"
            >
              Explore Product Demo
            </Link>
            <Link
              href="/templates"
              className="rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#081B38] hover:border-[#081B38]"
            >
              Browse Website Templates
            </Link>
            <button
              type="button"
              onClick={handleStartAnotherRequest}
              className="text-xs font-medium text-[#475467] underline hover:text-[#081B38]"
            >
              Submit another school inquiry
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-8 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 shadow-2xs sm:p-10"
        >
          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {/* Invisible honeypot trap */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="demo-company-website">Leave blank</label>
            <input
              id="demo-company-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={companyWebsiteTrap}
              onChange={(e) => setCompanyWebsiteTrap(e.target.value)}
            />
          </div>

          {/* 1. Primary Contact */}
          <fieldset className="space-y-4">
            <legend className="text-xs font-semibold tracking-[0.14em] text-[#1746D1] uppercase">
              Your details
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="demo-contact-name"
                  className="block text-sm font-medium text-[#081B38]"
                >
                  Full Name *
                </label>
                <input
                  id="demo-contact-name"
                  required
                  minLength={2}
                  maxLength={120}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                  placeholder="Dr. Meera Kulkarni"
                />
              </div>
              <div>
                <label
                  htmlFor="demo-contact-role"
                  className="block text-sm font-medium text-[#081B38]"
                >
                  Role / Designation *
                </label>
                <input
                  id="demo-contact-role"
                  required
                  minLength={2}
                  maxLength={80}
                  value={contactRole}
                  onChange={(e) => setContactRole(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                  placeholder="Principal / Director / IT Head"
                />
              </div>
              <div>
                <label htmlFor="demo-email" className="block text-sm font-medium text-[#081B38]">
                  Official Email *
                </label>
                <input
                  id="demo-email"
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                  placeholder="principal@institution.edu"
                />
              </div>
              <div>
                <label htmlFor="demo-phone" className="block text-sm font-medium text-[#081B38]">
                  Phone / Direct Number *
                </label>
                <input
                  id="demo-phone"
                  type="tel"
                  required
                  minLength={7}
                  maxLength={32}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                  placeholder="+91 98000 00000"
                />
              </div>
            </div>
          </fieldset>

          {/* 2. Institution Profile */}
          <fieldset className="space-y-4 border-t border-[#E4E7EC] pt-6">
            <legend className="text-xs font-semibold tracking-[0.14em] text-[#1746D1] uppercase">
              About your school
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="demo-school-name"
                  className="block text-sm font-medium text-[#081B38]"
                >
                  School or Institution Name *
                </label>
                <input
                  id="demo-school-name"
                  required
                  minLength={2}
                  maxLength={160}
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                  placeholder="Sunrise Public School"
                />
              </div>
              <div>
                <label htmlFor="demo-city" className="block text-sm font-medium text-[#081B38]">
                  City *
                </label>
                <input
                  id="demo-city"
                  required
                  minLength={2}
                  maxLength={80}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                />
              </div>
              <div>
                <label htmlFor="demo-state" className="block text-sm font-medium text-[#081B38]">
                  State / Province *
                </label>
                <input
                  id="demo-state"
                  required
                  minLength={2}
                  maxLength={80}
                  value={stateProvince}
                  onChange={(e) => setStateProvince(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                />
              </div>
              <div>
                <label
                  htmlFor="demo-school-type"
                  className="block text-sm font-medium text-[#081B38]"
                >
                  Institution Type
                </label>
                <select
                  id="demo-school-type"
                  value={schoolType}
                  onChange={(e) => setSchoolType(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                >
                  <option value="K-12 Private / Independent">K-12 Private / Independent</option>
                  <option value="International Curriculum">International Curriculum</option>
                  <option value="Primary & Preschool">Primary &amp; Preschool</option>
                  <option value="Multi-Branch School Group">Multi-Branch School Group</option>
                  <option value="Residential / Boarding Campus">
                    Residential / Boarding Campus
                  </option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="demo-students"
                    className="block text-sm font-medium text-[#081B38]"
                  >
                    Est. Students
                  </label>
                  <input
                    id="demo-students"
                    type="number"
                    min={10}
                    max={100000}
                    value={estimatedStudentCount}
                    onChange={(e) => setEstimatedStudentCount(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                    placeholder="850"
                  />
                </div>
                <div>
                  <label
                    htmlFor="demo-branches"
                    className="block text-sm font-medium text-[#081B38]"
                  >
                    Campuses
                  </label>
                  <input
                    id="demo-branches"
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={estimatedBranches}
                    onChange={(e) => setEstimatedBranches(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                  />
                </div>
              </div>
            </div>
          </fieldset>

          {/* 3. Interests & Consultation Preferences */}
          <fieldset className="space-y-4 border-t border-[#E4E7EC] pt-6">
            <legend className="text-xs font-semibold tracking-[0.14em] text-[#1746D1] uppercase">
              What would you like to see?
            </legend>

            <div>
              <p className="text-sm font-medium text-[#081B38]">
                Primary Areas of Interest * (select at least one)
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((option) => {
                  const checked = productInterests.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => toggleInterest(option.id)}
                      aria-pressed={checked}
                      className={cn(
                        "cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-medium transition-colors",
                        checked
                          ? "border-[#1746D1] bg-[#1746D1] text-white"
                          : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38] hover:border-[#081B38]",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="demo-existing-software"
                  className="block text-sm font-medium text-[#081B38]"
                >
                  Current System (optional)
                </label>
                <input
                  id="demo-existing-software"
                  maxLength={120}
                  value={existingSoftware}
                  onChange={(e) => setExistingSoftware(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                  placeholder="Spreadsheets / Legacy ERP"
                />
              </div>
              <div>
                <label
                  htmlFor="demo-contact-method"
                  className="block text-sm font-medium text-[#081B38]"
                >
                  Preferred Contact
                </label>
                <select
                  id="demo-contact-method"
                  value={preferredContactMethod}
                  onChange={(e) =>
                    setPreferredContactMethod(
                      e.target.value as "EMAIL" | "PHONE" | "WHATSAPP_INQUIRY",
                    )
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                >
                  <option value="EMAIL">Work Email</option>
                  <option value="PHONE">Direct Phone Call</option>
                  <option value="WHATSAPP_INQUIRY">Business Follow-Up</option>
                </select>
              </div>
              <div>
                <label htmlFor="demo-date" className="block text-sm font-medium text-[#081B38]">
                  Preferred Date (unconfirmed)
                </label>
                <input
                  id="demo-date"
                  type="date"
                  value={preferredConsultationDate}
                  onChange={(e) => setPreferredConsultationDate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="demo-notes" className="block text-sm font-medium text-[#081B38]">
                Implementation Goals or Questions
              </label>
              <textarea
                id="demo-notes"
                rows={3}
                maxLength={1500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#081B38] outline-none focus:border-[#1746D1]"
                placeholder="Academic session start dates, migration questions, custom domain or white-label app priorities..."
              />
            </div>
          </fieldset>

          {/* 4. Separate Notices & Consent */}
          <div className="space-y-3 border-t border-[#E4E7EC] pt-6">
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
                for processing this consultation request. *
              </span>
            </label>

            <label className="flex items-start gap-3 text-sm text-[#475467]">
              <input
                type="checkbox"
                checked={promotionalConsent}
                onChange={(e) => setPromotionalConsent(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#E4E7EC] text-[#1746D1]"
              />
              <span>
                Optional: Send me periodic Arclivo School Cloud product engineering notes and
                release updates.
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E4E7EC] pt-6">
            <p className="text-xs text-[#475467]">
              Submission logs a timestamped onboarding request; your final slot is confirmed by
              email or call.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1746D1] px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1238A8] disabled:opacity-60"
            >
              {submitting ? "Recording Request..." : "Request Consultation"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      )}
    </Enquiry>
  );
}
