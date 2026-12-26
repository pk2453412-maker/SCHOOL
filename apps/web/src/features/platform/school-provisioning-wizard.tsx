"use client";

import { schoolLink, schoolReturn } from "./school-links";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import { type SchoolDraft } from "@/server/platform/school-onboarding.service";

type Field = { name: string; label: string; required?: boolean; type?: string; choices?: readonly string[] };
const stages: { label: string; fields: Field[] }[] = [
  { label: "School information", fields: [
    { name: "name", label: "School name", required: true }, { name: "shortName", label: "Short name" },
    { name: "schoolCode", label: "School code" }, { name: "slug", label: "Tenant slug" },
    { name: "schoolType", label: "School type", choices: ["PRIVATE", "PUBLIC", "CHARTER", "INTERNATIONAL", "OTHER"] },
    { name: "legalName", label: "Legal name" }, { name: "educationBoard", label: "Education board" },
    { name: "establishmentYear", label: "Establishment year", type: "number" },
    { name: "registrationNumber", label: "Registration number" }, { name: "affiliationNumber", label: "Affiliation number" },
    { name: "udise", label: "UDISE code" }, { name: "medium", label: "Medium of instruction" },
  ] },
  { label: "Contact and location", fields: [
    { name: "email", label: "Official email", type: "email" }, { name: "phone", label: "Official phone", type: "tel" },
    { name: "addressLine1", label: "Street address" }, { name: "addressLine2", label: "Locality or block" },
    { name: "city", label: "City" }, { name: "district", label: "District" }, { name: "stateProvince", label: "State or province" },
    { name: "postalCode", label: "PIN or postal code" }, { name: "countryCode", label: "Two-letter country code", required: true },
    { name: "timezone", label: "IANA time zone", required: true },
  ] },
  { label: "Owner and administrator", fields: [
    { name: "ownerName", label: "Proposed school owner" }, { name: "ownerEmail", label: "Owner email", type: "email" },
    { name: "adminName", label: "Proposed school administrator" }, { name: "adminEmail", label: "Administrator email", type: "email" },
  ] },
  { label: "Branding", fields: [
    { name: "tagline", label: "School tagline" }, { name: "primaryColor", label: "Primary color", type: "color" },
    { name: "secondaryColor", label: "Secondary color", type: "color" }, { name: "accentColor", label: "Accent color", type: "color" },
  ] },
  { label: "Branches and academics", fields: [
    { name: "branchName", label: "Main branch name", required: true }, { name: "branchCode", label: "Main branch code", required: true },
    { name: "additionalBranchName", label: "Additional branch name" }, { name: "additionalBranchCode", label: "Additional branch code" },
    { name: "sessionName", label: "Academic session", required: true }, { name: "sessionCode", label: "Academic session code", required: true },
    { name: "startDate", label: "Session start", type: "date", required: true },
    { name: "endDate", label: "Session end", type: "date", required: true },
  ] },
  { label: "Subscription and trial", fields: [
    { name: "billingIntent", label: "Intended setup", choices: ["Review later", "Trial", "Paid"] },
    { name: "planPreference", label: "Plan code to review" }, { name: "trialDays", label: "Proposed trial days", type: "number" },
  ] },
  { label: "Modules", fields: [{ name: "moduleNotes", label: "Module requirements for review" }] },
  { label: "Website and applications", fields: [
    { name: "existingSite", label: "Existing website", type: "url" },
    { name: "applicationName", label: "Proposed school application name" },
  ] },
  { label: "Acquisition", fields: [
    { name: "acquisition", label: "Reported acquisition source", choices: ["DIRECT", "SALES_ENQUIRY", "DEMO", "PARTNER", "CAMPAIGN", "REFERRAL", "OTHER"] },
    { name: "salesReference", label: "Existing CRM or referral reference" },
  ] },
  { label: "Review", fields: [] },
];

const initial: Record<string, string> = {
  schoolType: "PRIVATE", countryCode: "IN", timezone: "Asia/Kolkata", branchCode: "MAIN", branchName: "Main Campus",
  primaryColor: "#172554", secondaryColor: "#2563EB", accentColor: "#D4A853", billingIntent: "Review later", acquisition: "DIRECT",
};

const hints: Record<number, string> = {
  0: "Leave the school code empty to allocate one during provisioning. Existing codes and slugs stay reserved.",
  2: "Contacts are saved for account review. This form does not send an invitation or grant school access.",
  5: "Create the actual trial or subscription after provisioning, using a published billing plan.",
  6: "Module configuration is applied after a subscription provides the relevant entitlement.",
  7: "Provisioning creates an unpublished website draft. Application builds and publication are separate actions.",
  8: "A reported source is an onboarding note. Verified attribution requires linking the existing sales record.",
};

type Result = { schoolId: string; schoolCode: string; slug: string; hostname: string };
const LOCAL_DRAFT_STORAGE_KEY = "arclivo_platform_school_onboarding_draft_v1";

export function SchoolProvisioningWizard({ initialDraft, moduleOptions = [], back = schoolReturn() }: {
  back?: { href: string; label: string };
  initialDraft?: SchoolDraft | null; moduleOptions?: Array<{ key: string; name: string }>;
}) {
  const [values, setValues] = useState({ ...initial, ...initialDraft?.form });
  const [step, setStep] = useState(Math.min(initialDraft?.step ?? 0, stages.length - 1));
  const stepList = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = stepList.current;
    if (list && list.scrollWidth > list.clientWidth) {
      const current = list.querySelector<HTMLElement>('[aria-current="step"]');
      if (current) list.scrollLeft += current.getBoundingClientRect().left - list.getBoundingClientRect().left;
    }
  }, [step]);
  const [requestKey, setRequestKey] = useState(initialDraft?.key ?? "");
  const [localDraftReady, setLocalDraftReady] = useState(false);
  const [pending, setPending] = useState<"save" | "create" | "duplicates" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [created, setCreated] = useState<Result | null>(null);
  const [matches, setMatches] = useState<{ id: string; name: string; code: string; match: string }[] | null>(null);

  useEffect(() => {
    if (!initialDraft) {
      try {
        const savedRaw = window.localStorage.getItem(LOCAL_DRAFT_STORAGE_KEY);
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw) as { step?: number; key?: string; form?: Record<string, string> };
          if (parsed && typeof parsed.form === "object" && parsed.form) {
            setValues((previous) => ({ ...previous, ...parsed.form }));
            if (typeof parsed.step === "number") setStep(Math.max(0, Math.min(parsed.step, stages.length - 1)));
            if (typeof parsed.key === "string") setRequestKey(parsed.key);
          }
        }
      } catch {
        // Ignore corrupt local draft state safely.
      }
    }
    setLocalDraftReady(true);
  }, [initialDraft]);

  useEffect(() => {
    if (!localDraftReady) return;
    try {
      if (created) window.localStorage.removeItem(LOCAL_DRAFT_STORAGE_KEY);
      else window.localStorage.setItem(LOCAL_DRAFT_STORAGE_KEY, JSON.stringify({ step, key: requestKey, form: values }));
    } catch {
      // Ignore storage quota restrictions safely.
    }
  }, [created, localDraftReady, requestKey, step, values]);

  function change(name: string, value: string) {
    setValues((previous) => ({ ...previous, [name]: value }));
    setError("");
    setMessage("");
    setMatches(null);
  }
  const value = (name: string) => values[name]?.trim() || undefined;
  const requestedModules = moduleOptions.filter((option) => values["module:" + option.key] === "yes");

  function key() {
    if (requestKey) return requestKey;
    const id = crypto.randomUUID();
    setRequestKey(id);
    return id;
  }

  function suggestCode() {
    const words = (value("name") ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").match(/[a-zA-Z0-9]+/g) ?? [];
    const base = (words.length === 1 ? words[0].slice(0, 5) : words.map((word) => word[0]).slice(0, 6).join("")).toUpperCase();
    if (base) change("schoolCode", base + "001");
  }

  async function saveDraft() {
    setPending("save"); setError(""); setMessage("");
    try {
      const response = await fetch("/api/platform/schools/draft", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ form: values, step, key: key() }),
      });
      if (!response.ok) throw new Error();
      setMessage("Draft saved to your Admin account.");
    } catch { setError("Unable to save the draft. Please retry."); }
    finally { setPending(null); }
  }

  async function reviewDuplicates() {
    if (!value("name")) { setError("Enter the school name to review matches."); return; }
    setPending("duplicates"); setError(""); setMessage("");
    try {
      const input = Object.fromEntries(
        ["name","schoolCode","slug","email","phone","registrationNumber","udise","addressLine1"].flatMap((field) => value(field) ? [[field, value(field)!]] : []),
      );
      const response = await fetch("/api/platform/schools/duplicates", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify(input),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message);
      setMatches(body.data);
    } catch (cause) { setError(cause instanceof Error && cause.message ? cause.message : "Duplicate review is unavailable."); }
    finally { setPending(null); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (stages[step].fields.some((field) => field.name === "udise") && value("udise") && !/^[0-9]{11}$/.test(values.udise.trim())) {
      setError("Enter the 11 digits of the UDISE code or leave it blank.");
      return;
    }
    if (step === 6 && requestedModules.length > 100) {
      setError("Select up to 100 modules.");
      return;
    }
    if (step < stages.length - 1) {
      const missingStepFields = stages[step].fields.filter((field) => field.required && !value(field.name));
      if (missingStepFields.length > 0) {
        setError(`Complete required fields: ${missingStepFields.map((field) => field.label).join(", ")}.`);
        return;
      }
      if (step === 4 && (values.startDate >= values.endDate || Boolean(value("additionalBranchName")) !== Boolean(value("additionalBranchCode")))) {
        setError("Use an end date after the start date and provide both fields for an additional branch.");
        return;
      }
      setStep(step + 1); setError(""); return;
    }

    const missing = stages.findIndex((stage) => stage.fields.some((field) => field.required && !value(field.name)));
    if (missing !== -1) { setStep(missing); setError("Complete the required fields before creating the school."); return; }

    const optionalFields = ["schoolCode","slug","schoolType","legalName","educationBoard","registrationNumber","affiliationNumber","email","phone","addressLine1","addressLine2","city","stateProvince","postalCode","countryCode","timezone","tagline","branchName","branchCode"];
    const school = {
      ...Object.fromEntries(optionalFields.map((field) => [field, value(field)])), name: value("name"), language: "en", currency: "INR",
      establishmentYear: value("establishmentYear") ? Number(value("establishmentYear")) : undefined,
      brandColors: { primary: values.primaryColor, secondary: values.secondaryColor, accent: values.accentColor },
      additionalBranches: value("additionalBranchCode") ? [{ code: value("additionalBranchCode"), name: value("additionalBranchName") }] : [],
    };
    const setup = Object.fromEntries(["district","udise","medium","shortName","ownerName","ownerEmail","adminName","adminEmail",
      "billingIntent","planPreference","trialDays","moduleNotes","existingSite","applicationName","acquisition","salesReference"]
      .flatMap((field) => value(field) ? [[field, value(field)]] : []));
    setPending("create"); setError(""); setMessage("");
    try {
      const response = await fetch("/api/platform/schools", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotencyKey: key(), school, setup: {
          ...setup, requestedModules: requestedModules.length ? requestedModules.map(({ key }) => key) : undefined,
        }, academicSession: {
          name: values.sessionName, code: values.sessionCode, startDate: values.startDate, endDate: values.endDate,
        } }),
      });
      const body = await response.json();
      if (!response.ok || !body.data) { setError(body.error?.message ?? "School setup failed."); return; }
      setCreated(body.data);
    } catch { setError("The response was interrupted. Retry with the same details to recover the result safely."); }
    finally { setPending(null); }
  }

  if (created) return <PageContainer width="content">
    <PageHeader title="School created" description="The school is pending activation." />
    <Card><CardContent className="grid gap-4"><p className="flex items-center gap-2"><CheckCircle2 className="text-primary" size={18} />{values.name} · {created.schoolCode}</p>
      <Button asChild><Link href={schoolLink("/admin/schools/" + created.schoolId + "/onboarding", back.href)}>Continue onboarding</Link></Button>
      <Link className="text-sm text-primary hover:underline" href={back.href}>Back to {back.label}</Link>
    </CardContent></Card>
  </PageContainer>;

  return <PageContainer className="space-y-5">
    <Link href={back.href} className="inline-flex items-center gap-2 text-sm text-primary hover:underline"><ArrowLeft size={16} />{back.label}</Link>
    <PageHeader title="Add school" description={initialDraft ? "Continue your saved onboarding draft." : "Set up a new school and review remaining activation requirements."} />
    <div className="grid min-w-0 gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <Card className="wizard-steps"><ol ref={stepList} className="grid gap-1">{stages.map(({ label }, index) => <li key={label}>
        <button type="button" disabled={index > step || !!pending} onClick={() => setStep(index)} aria-current={step === index ? "step" : undefined}
          className={"w-full rounded-md px-3 py-2 text-left text-sm disabled:opacity-50 " + (index === step ? "bg-primary/10 font-semibold text-primary" : "hover:bg-muted")}><span>{index < step ? <CheckCircle2 size={16} aria-label="Completed" /> : index + 1}</span>{label}</button>
      </li>)}</ol></Card>
      <Card className="school-panel"><CardHeader>
        <progress aria-label="School setup progress" value={step + 1} max={stages.length} />
        <CardTitle>{stages[step].label}</CardTitle><p className="text-sm text-muted-foreground">Step {step + 1} of {stages.length}</p></CardHeader>
        <CardContent><form className="grid gap-4" noValidate onSubmit={submit}>
          {hints[step] && <p className="text-sm text-muted-foreground">{hints[step]}</p>}
          {step < stages.length - 1 ? <div className="grid gap-4 sm:grid-cols-2">{stages[step].fields.map((field) => <label key={field.name} className="grid gap-1.5 text-sm font-medium">
            {field.label}
            {field.choices ? <NativeSelect value={values[field.name] ?? ""} onChange={(e) => change(field.name,e.currentTarget.value)}>
              <option value="">Choose an option</option>{field.choices.map((option) => <option key={option}>{option}</option>)}
            </NativeSelect> : <Input type={field.type ?? "text"} required={field.required} min={field.name === "trialDays" ? 1 : undefined} max={field.name === "trialDays" ? 365 : undefined}
              pattern={field.name === "udise" ? "[0-9]{11}" : undefined}
              maxLength={field.name === "moduleNotes" || field.name === "existingSite" ? 500 : field.name === "udise" ? 11 : 240}
              value={values[field.name] ?? ""} onChange={(e) => change(field.name,e.currentTarget.value)} />}
          </label>)}</div> : <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {stages.flatMap(({ fields }) => fields.filter((field) => !!value(field.name)).map((field) => <div key={field.name}>
              <dt className="text-xs text-muted-foreground">{field.label}</dt><dd className="break-words font-medium">{value(field.name)}</dd>
            </div>))}
            {requestedModules.length > 0 && <div><dt className="text-xs text-muted-foreground">Requested modules</dt>
              <dd className="font-medium">{requestedModules.map(({ name }) => name).join(", ")}</dd></div>}
          </dl>}
          {step === 6 && moduleOptions.length > 0 && <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-medium">Requested modules</legend>
            {moduleOptions.map((option) => <label className="flex gap-2 text-sm" key={option.key}>
              <input type="checkbox" checked={values["module:" + option.key] === "yes"}
                onChange={(event) => change("module:" + option.key, event.target.checked ? "yes" : "")} />{option.name}
            </label>)}
          </fieldset>}
          {(step === 0 || step === stages.length - 1) && <div className="flex flex-wrap gap-2">
            {step === 0 && <Button type="button" variant="outline" disabled={!!pending} onClick={suggestCode}>Suggest school code</Button>}
            <Button type="button" variant="outline" loading={pending === "duplicates"} disabled={!!pending} onClick={() => void reviewDuplicates()}>Review possible duplicates</Button>
          </div>}
          {matches && <div className="rounded-md border p-3 text-sm" role="status">{matches.length ? <ul className="grid gap-1">{matches.map((match) =>
            <li key={match.id}><Link className="text-primary hover:underline" href={schoolLink("/admin/schools/" + match.id,back.href)}>{match.name} · {match.code}</Link> <span className="text-muted-foreground">({match.match})</span></li>)}</ul> : "No matching records."}</div>}
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          {message && <p className="text-sm text-muted-foreground" role="status">{message}</p>}
          <div className="flex flex-wrap gap-2 border-t pt-3">
            {step > 0 && <Button type="button" variant="outline" disabled={!!pending} onClick={() => setStep(step - 1)}>Previous</Button>}
            <Button type="button" variant="outline" loading={pending === "save"} disabled={!!pending} onClick={() => void saveDraft()}>Save draft</Button>
            <Button type="submit" loading={pending === "create"} disabled={!!pending}>{step === stages.length - 1 ? "Create school" : "Next"} <ArrowRight size={16} /></Button>
          </div>
        </form></CardContent>
      </Card>
    </div>
  </PageContainer>;
}
