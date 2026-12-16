"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, School, ShieldCheck } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";

type SchoolForm = {
  name: string;
  schoolCode: string;
  slug: string;
  schoolType: "PRIVATE" | "PUBLIC" | "CHARTER" | "INTERNATIONAL" | "OTHER";
  legalName: string;
  email: string;
  phone: string;
  addressLine1: string;
  city: string;
  stateProvince: string;
  postalCode: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  branchName: string;
  branchCode: string;
  additionalBranchName: string;
  additionalBranchCode: string;
  sessionName: string;
  sessionCode: string;
  startDate: string;
  endDate: string;
};

type CreatedSchool = { schoolId: string; schoolCode: string; slug: string; hostname: string };

const steps = ["Identity", "Contact", "Branding", "Campuses", "Academic year", "Review"];
const initialForm: SchoolForm = {
  name: "Sunrise Public School",
  schoolCode: "SPS-DEMO-001",
  slug: "sunrise-demo",
  schoolType: "PRIVATE",
  legalName: "Sunrise Public School",
  email: "",
  phone: "",
  addressLine1: "Demo Campus Road",
  city: "Patna",
  stateProvince: "Bihar",
  postalCode: "800001",
  tagline: "Learn Today. Lead Tomorrow.",
  primaryColor: "#172554",
  secondaryColor: "#3156D8",
  accentColor: "#D4A853",
  branchName: "Main Campus",
  branchCode: "MAIN",
  additionalBranchName: "East Campus",
  additionalBranchCode: "EAST",
  sessionName: "2026–2027",
  sessionCode: "2026-27",
  startDate: "2026-04-01",
  endDate: "2027-03-31",
};

function Field({
  label,
  name,
  value,
  onChange,
  required = false,
  type = "text",
  placeholder,
}: {
  label: string;
  name: keyof SchoolForm;
  value: string;
  onChange: (name: keyof SchoolForm, value: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      <span>
        {label}
        {required ? (
          <span className="text-destructive ml-1" aria-hidden="true">
            *
          </span>
        ) : null}
      </span>
      <Input
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        onChange={(event) => onChange(name, event.target.value)}
      />
    </label>
  );
}

export function SchoolProvisioningWizard() {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedSchool | null>(null);

  function update(name: keyof SchoolForm, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
    setIdempotencyKey(null);
    setError("");
  }

  function advance() {
    setError("");
    if (step === 0 && (!form.name.trim() || !form.schoolCode.trim() || !form.slug.trim())) {
      setError("Enter a school name, code, and tenant slug to continue.");
      return;
    }
    if (
      step === 3 &&
      (!form.branchName.trim() ||
        !form.branchCode.trim() ||
        !form.additionalBranchName.trim() ||
        !form.additionalBranchCode.trim())
    ) {
      setError("Enter a name and code for both campuses.");
      return;
    }
    if (
      step === 4 &&
      (!form.sessionName.trim() ||
        !form.sessionCode.trim() ||
        !form.startDate ||
        !form.endDate ||
        form.startDate >= form.endDate)
    ) {
      setError("Provide a valid academic session with an end date after its start date.");
      return;
    }
    setStep((current) => Math.min(current + 1, steps.length - 1));
  }

  async function createSchool() {
    setLoading(true);
    setError("");
    const requestKey = idempotencyKey ?? crypto.randomUUID();
    setIdempotencyKey(requestKey);
    const optional = (value: string) => value.trim() || undefined;
    const body = {
      idempotencyKey: requestKey,
      school: {
        name: form.name,
        schoolCode: form.schoolCode,
        slug: form.slug,
        legalName: optional(form.legalName),
        schoolType: form.schoolType,
        email: optional(form.email),
        phone: optional(form.phone),
        addressLine1: optional(form.addressLine1),
        city: optional(form.city),
        stateProvince: optional(form.stateProvince),
        postalCode: optional(form.postalCode),
        countryCode: "IN",
        timezone: "Asia/Kolkata",
        language: "en",
        currency: "INR",
        tagline: optional(form.tagline),
        brandColors: {
          primary: form.primaryColor,
          secondary: form.secondaryColor,
          accent: form.accentColor,
        },
        branchName: form.branchName,
        branchCode: form.branchCode,
        additionalBranches: [{ name: form.additionalBranchName, code: form.additionalBranchCode }],
      },
      academicSession: {
        name: form.sessionName,
        code: form.sessionCode,
        startDate: form.startDate,
        endDate: form.endDate,
      },
    };

    try {
      const response = await fetch("/api/platform/schools", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as {
        data: CreatedSchool | null;
        error: { message: string } | null;
      };
      if (!response.ok || !result.data) {
        setError(result.error?.message ?? "School setup failed. Review the details and try again.");
        return;
      }
      setCreated(result.data);
      setIdempotencyKey(null);
      router.refresh();
    } catch {
      setError(
        "The request could not reach the local server. You can retry safely without creating a duplicate.",
      );
    } finally {
      setLoading(false);
    }
  }

  const onChange = (name: keyof SchoolForm, value: string) => update(name, value);

  if (created) {
    return (
      <PageContainer className="space-y-6">
        <PageHeader
          title="School created"
          description="The school record, two campuses, current academic session, regional settings, and an unpublished website are ready."
        />
        <Card className="border-primary/30 mx-auto max-w-3xl">
          <CardHeader>
            <div className="bg-primary/10 text-primary mb-2 flex size-11 items-center justify-center rounded-xl">
              <CheckCircle2 aria-hidden="true" />
            </div>
            <CardTitle>{form.name}</CardTitle>
            <p className="text-muted-foreground text-sm">
              {created.schoolCode} · {created.slug} · setup status: pending
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">
              The tenant website is configured locally and remains unpublished. School administrator
              invitation, subscription, module entitlements, and school activation are separate
              guarded setup steps.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link href={`/admin/schools/${created.schoolId}`}>Open school record</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href={`/sites/${created.slug}`}>Preview local website</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/admin/schools">Back to directory</Link>
              </Button>
            </div>
            <p className="text-muted-foreground text-xs">
              Local hostname record: {created.hostname}. DNS and TLS have not been requested.
            </p>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-6">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href="/admin/schools"
          className="hover:text-foreground inline-flex items-center gap-2"
        >
          <ArrowLeft size={16} aria-hidden="true" /> All schools
        </Link>
      </div>
      <PageHeader
        title="Set up a school"
        description="Create a tenant workspace with regional settings, campus structure, academic session, and a private website draft."
      />
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Setup stages</CardTitle>
            <p className="text-muted-foreground text-sm">
              School creation is recorded as pending until its operational setup is complete.
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {steps.map((label, index) => (
              <button
                key={label}
                type="button"
                onClick={() => index < step && setStep(index)}
                aria-current={step === index ? "step" : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${step === index ? "bg-primary/10 text-primary font-semibold" : index < step ? "text-foreground hover:bg-muted" : "text-muted-foreground"}`}
              >
                <span
                  className={`flex size-6 items-center justify-center rounded-full border text-xs ${step === index ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
                >
                  {index + 1}
                </span>
                {label}
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="bg-primary/10 text-primary mb-1 flex size-10 items-center justify-center rounded-xl">
              <School size={20} aria-hidden="true" />
            </div>
            <p className="text-primary text-xs font-semibold tracking-wide uppercase">
              Step {step + 1} of {steps.length}
            </p>
            <CardTitle>{steps[step]}</CardTitle>
            <p className="text-muted-foreground text-sm">
              {step === 5
                ? "Confirm the values that will be saved in one transaction."
                : "Enter the details for this part of the school setup."}
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            {step === 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="School name"
                  name="name"
                  value={form.name}
                  onChange={onChange}
                  required
                />
                <Field
                  label="Legal name"
                  name="legalName"
                  value={form.legalName}
                  onChange={onChange}
                />
                <Field
                  label="School code"
                  name="schoolCode"
                  value={form.schoolCode}
                  onChange={onChange}
                  required
                />
                <Field
                  label="Tenant slug"
                  name="slug"
                  value={form.slug}
                  onChange={onChange}
                  required
                />
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>School type</span>
                  <select
                    className="border-input bg-card h-9 w-full rounded-md border px-3 text-sm"
                    value={form.schoolType}
                    onChange={(event) =>
                      update("schoolType", event.target.value as SchoolForm["schoolType"])
                    }
                  >
                    <option value="PRIVATE">Private</option>
                    <option value="PUBLIC">Public</option>
                    <option value="CHARTER">Charter</option>
                    <option value="INTERNATIONAL">International</option>
                    <option value="OTHER">Other</option>
                  </select>
                </label>
                <p className="text-muted-foreground flex items-center gap-2 text-xs sm:col-span-2">
                  <ShieldCheck size={15} aria-hidden="true" /> School codes and tenant slugs must be
                  unique. The server checks both before commit.
                </p>
              </div>
            ) : null}
            {step === 1 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Contact email"
                  name="email"
                  value={form.email}
                  onChange={onChange}
                  type="email"
                />
                <Field label="Phone" name="phone" value={form.phone} onChange={onChange} />
                <Field
                  label="Address"
                  name="addressLine1"
                  value={form.addressLine1}
                  onChange={onChange}
                />
                <Field label="City" name="city" value={form.city} onChange={onChange} required />
                <Field
                  label="State / province"
                  name="stateProvince"
                  value={form.stateProvince}
                  onChange={onChange}
                  required
                />
                <Field
                  label="Postal code"
                  name="postalCode"
                  value={form.postalCode}
                  onChange={onChange}
                />
                <div className="bg-muted/50 text-muted-foreground rounded-lg p-3 text-xs sm:col-span-2">
                  India · INR · Asia/Kolkata
                </div>
              </div>
            ) : null}
            {step === 2 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field label="Tagline" name="tagline" value={form.tagline} onChange={onChange} />
                </div>
                <Field
                  label="Primary brand color"
                  name="primaryColor"
                  value={form.primaryColor}
                  onChange={onChange}
                  placeholder="#172554"
                />
                <Field
                  label="Secondary brand color"
                  name="secondaryColor"
                  value={form.secondaryColor}
                  onChange={onChange}
                  placeholder="#3156D8"
                />
                <Field
                  label="Accent color"
                  name="accentColor"
                  value={form.accentColor}
                  onChange={onChange}
                  placeholder="#D4A853"
                />
                <div className="flex items-center gap-3 rounded-lg border p-3 sm:col-span-2">
                  <span
                    className="size-8 rounded-full"
                    style={{ backgroundColor: form.primaryColor }}
                  />
                  <span
                    className="size-8 rounded-full"
                    style={{ backgroundColor: form.secondaryColor }}
                  />
                  <span
                    className="size-8 rounded-full"
                    style={{ backgroundColor: form.accentColor }}
                  />
                  <span className="text-muted-foreground text-xs">
                    A website theme is created with these colors.
                  </span>
                </div>
              </div>
            ) : null}
            {step === 3 ? (
              <div className="grid gap-6 sm:grid-cols-2">
                <section className="space-y-4 rounded-xl border p-4">
                  <h3 className="font-semibold">Primary campus</h3>
                  <Field
                    label="Campus name"
                    name="branchName"
                    value={form.branchName}
                    onChange={onChange}
                    required
                  />
                  <Field
                    label="Campus code"
                    name="branchCode"
                    value={form.branchCode}
                    onChange={onChange}
                    required
                  />
                </section>
                <section className="space-y-4 rounded-xl border p-4">
                  <h3 className="font-semibold">Additional campus</h3>
                  <Field
                    label="Campus name"
                    name="additionalBranchName"
                    value={form.additionalBranchName}
                    onChange={onChange}
                    required
                  />
                  <Field
                    label="Campus code"
                    name="additionalBranchCode"
                    value={form.additionalBranchCode}
                    onChange={onChange}
                    required
                  />
                </section>
                <p className="text-muted-foreground text-xs sm:col-span-2">
                  Both campuses inherit the school’s regional contact location. Branch records are
                  created in the same transaction as the school.
                </p>
              </div>
            ) : null}
            {step === 4 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Session name"
                  name="sessionName"
                  value={form.sessionName}
                  onChange={onChange}
                  required
                />
                <Field
                  label="Session code"
                  name="sessionCode"
                  value={form.sessionCode}
                  onChange={onChange}
                  required
                />
                <Field
                  label="Start date"
                  name="startDate"
                  value={form.startDate}
                  onChange={onChange}
                  type="date"
                  required
                />
                <Field
                  label="End date"
                  name="endDate"
                  value={form.endDate}
                  onChange={onChange}
                  type="date"
                  required
                />
                <p className="text-muted-foreground text-xs sm:col-span-2">
                  Dates use the calendar date you enter and are stored as UTC date boundaries.
                </p>
              </div>
            ) : null}
            {step === 5 ? (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Summary label="School" value={`${form.name} · ${form.schoolCode}`} />
                  <Summary label="Tenant slug" value={form.slug} />
                  <Summary label="Location" value={`${form.city}, ${form.stateProvince}, India`} />
                  <Summary label="Regional defaults" value="INR · Asia/Kolkata · English" />
                  <Summary
                    label="Campuses"
                    value={`${form.branchName} (${form.branchCode}), ${form.additionalBranchName} (${form.additionalBranchCode})`}
                  />
                  <Summary
                    label="Academic session"
                    value={`${form.sessionName} · ${form.startDate} to ${form.endDate}`}
                  />
                  <Summary
                    label="Website draft"
                    value="20 starter pages · unpublished · local hostname"
                  />
                  <Summary
                    label="Branding"
                    value={`${form.primaryColor} · ${form.secondaryColor} · ${form.accentColor}`}
                  />
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
                  <p className="font-semibold">After creation</p>
                  <p className="text-muted-foreground mt-1">
                    School administrator access, subscription assignment, and module entitlements
                    are not part of this transaction. The school stays pending until those existing
                    guarded workflows are completed.
                  </p>
                </div>
              </div>
            ) : null}
            {error ? (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-sm"
              >
                {error}
              </div>
            ) : null}
            <div className="flex items-center justify-between border-t pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setError("");
                  setStep((current) => Math.max(0, current - 1));
                }}
                disabled={step === 0 || loading}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Back
              </Button>
              {step < steps.length - 1 ? (
                <Button onClick={advance}>
                  Continue
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  onClick={createSchool}
                  loading={loading}
                  loadingLabel="Creating school..."
                  leadingIcon={<CheckCircle2 size={16} aria-hidden="true" />}
                >
                  Create school
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card rounded-lg border p-3">
      <p className="text-muted-foreground text-xs font-medium">{label}</p>
      <p className="mt-1 text-sm font-medium break-words">{value}</p>
    </div>
  );
}
