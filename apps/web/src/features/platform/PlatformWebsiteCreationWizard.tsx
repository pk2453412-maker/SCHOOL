"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Globe2, LayoutTemplate, Smartphone } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@arclivo/ui";

interface CreationSchool {
  id: string;
  name: string;
  slug: string;
  schoolCode: string;
  status: string;
  profile: {
    legalName: string | null;
    educationBoard: string | null;
    establishmentYear: number | null;
    email: string | null;
    phone: string | null;
    addressLine1: string | null;
    city: string | null;
    stateProvince: string | null;
    countryCode: string | null;
  } | null;
  entitlements?: {
    planCode: string | null;
    subscriptionStatus: string | null;
    websiteBuilderEnabled: boolean;
    premiumTemplatesEnabled: boolean;
    maxPages: number | null;
    usedPages: number;
    maxWebsites: number | null;
    usedWebsites: number;
  };
}

interface CreationTemplate {
  key: string;
  name: string;
  description: string;
  category: string;
  isPremium: boolean;
  previewSummary: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  variations: Array<{ key: string; name: string; primary: string; secondary: string; accent: string }>;
  pages: Array<{ slug: string; title: string; kind: string }>;
}

interface WebsiteThemeOverrides {
  primary: string;
  secondary: string;
  accent: string;
  headingFont: "system-sans" | "system-serif" | "inter" | "geist" | "source-sans" | "merriweather" | "plus-jakarta";
  bodyFont: "system-sans" | "system-serif" | "inter" | "geist" | "source-sans" | "merriweather" | "plus-jakarta";
  buttonStyle: "solid" | "outline" | "soft";
}

interface SavedWizardState {
  schoolId: string;
  templateKey: string;
  variationKey: string;
  pageSlugs: string[];
  step: number;
  themeSettings?: WebsiteThemeOverrides;
}

const defaultThemeSettings: WebsiteThemeOverrides = {
  primary: "#1D4ED8",
  secondary: "#0F172A",
  accent: "#F59E0B",
  headingFont: "inter",
  bodyFont: "inter",
  buttonStyle: "solid",
};

const steps = [
  "Select school",
  "School information",
  "Choose template",
  "Branding",
  "Website pages",
  "Content and media",
  "Domain setup",
  "Application connection",
  "Preview",
  "Create draft",
] as const;

const draftStorageKey = "arclivo.admin.website-creation.v1";

export function PlatformWebsiteCreationWizard({
  initialSchools,
  templates,
}: {
  initialSchools: CreationSchool[];
  templates: CreationTemplate[];
}) {
  const router = useRouter();
  const [schools, setSchools] = useState(initialSchools);
  const [search, setSearch] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [templateKey, setTemplateKey] = useState("");
  const [variationKey, setVariationKey] = useState("");
  const [themeSettings, setThemeSettings] = useState<WebsiteThemeOverrides>(defaultThemeSettings);
  const [pageSlugs, setPageSlugs] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [restored, setRestored] = useState(false);
  const [loadingSchools, setLoadingSchools] = useState(false);
  const [loadingEntitlements, setLoadingEntitlements] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedSchool = schools.find((school) => school.id === schoolId) ?? null;
  const selectedTemplate = templates.find((template) => template.key === templateKey) ?? null;
  const selectedVariation = selectedTemplate?.variations.find((variation) => variation.key === variationKey) ?? null;
  const selectedPages = useMemo(
    () => selectedTemplate?.pages.filter((page) => pageSlugs.includes(page.slug || "/")) ?? [],
    [pageSlugs, selectedTemplate],
  );
  const canCreateDraft = Boolean(
    selectedSchool?.entitlements?.websiteBuilderEnabled && selectedTemplate &&
    (!selectedTemplate.isPremium || selectedSchool.entitlements?.premiumTemplatesEnabled),
  );

  useEffect(() => {
    startTransition(() => {
      try {
        const saved = localStorage.getItem(draftStorageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<SavedWizardState>;
          if (typeof parsed.schoolId === "string") setSchoolId(parsed.schoolId);
          if (typeof parsed.templateKey === "string") setTemplateKey(parsed.templateKey);
          if (typeof parsed.variationKey === "string") setVariationKey(parsed.variationKey);
          if (parsed.themeSettings && typeof parsed.themeSettings === "object") {
            setThemeSettings({ ...defaultThemeSettings, ...parsed.themeSettings });
          }
          if (Array.isArray(parsed.pageSlugs)) setPageSlugs(parsed.pageSlugs.filter((slug): slug is string => typeof slug === "string"));
          if (typeof parsed.step === "number" && Number.isInteger(parsed.step)) setStep(Math.max(0, Math.min(9, parsed.step)));
          if (typeof parsed.schoolId === "string") {
            void fetch(`/api/v1/platform/websites/eligible-schools?schoolId=${encodeURIComponent(parsed.schoolId)}`, { cache: "no-store" })
              .then(async (response) => response.ok ? await response.json() as { data?: CreationSchool[] } : null)
              .then((payload) => { if (payload?.data?.length) setSchools((current) => [...payload.data!, ...current.filter((school) => school.id !== parsed.schoolId)]); })
              .catch(() => undefined);
          }
        }
      } catch {
        localStorage.removeItem(draftStorageKey);
      }
      setRestored(true);
    });
  }, []);

  useEffect(() => {
    if (!restored) return;
    localStorage.setItem(draftStorageKey, JSON.stringify({ schoolId, templateKey, variationKey, pageSlugs, step, themeSettings } satisfies SavedWizardState));
  }, [pageSlugs, restored, schoolId, step, templateKey, themeSettings, variationKey]);

  useEffect(() => {
    if (!schoolId) return;
    const controller = new AbortController();
    startTransition(() => setLoadingEntitlements(true));
    void fetch(`/api/v1/platform/websites/eligible-schools?schoolId=${encodeURIComponent(schoolId)}`, {
      cache: "no-store",
      signal: controller.signal,
    }).then(async (response) => {
      const payload = await response.json() as { data?: CreationSchool[]; error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Subscription eligibility is unavailable.");
      const school = payload.data?.[0];
      if (!school) throw new Error("This school is no longer eligible for a new website workspace.");
      setSchools((current) => [school, ...current.filter((item) => item.id !== school.id)]);
      setError(null);
    }).catch((caught) => {
      if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "Subscription eligibility is unavailable.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingEntitlements(false);
    });
    return () => controller.abort();
  }, [schoolId]);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      if (!search.trim()) {
        setSchools((current) => {
          const selected = current.find((school) => school.id === schoolId);
          return selected && !initialSchools.some((school) => school.id === selected.id)
            ? [selected, ...initialSchools]
            : initialSchools;
        });
        return;
      }
      setLoadingSchools(true);
      try {
        const response = await fetch(`/api/v1/platform/websites/eligible-schools?search=${encodeURIComponent(search.trim())}`, { cache: "no-store" });
        const payload = await response.json() as { data?: CreationSchool[]; error?: { message?: string } };
        if (!response.ok) throw new Error(payload.error?.message ?? "School search is unavailable.");
        setSchools((current) => {
          const selected = current.find((school) => school.id === schoolId);
          const results = payload.data ?? [];
          return selected && !results.some((school) => school.id === selected.id) ? [selected, ...results] : results;
        });
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "School search is unavailable.");
      } finally {
        setLoadingSchools(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [initialSchools, schoolId, search]);

  function chooseTemplate(nextKey: string) {
    const nextTemplate = templates.find((template) => template.key === nextKey);
    const firstVariation = nextTemplate?.variations[0];
    setTemplateKey(nextKey);
    setVariationKey(firstVariation?.key ?? "");
    setThemeSettings((current) => ({
      ...current,
      primary: firstVariation?.primary ?? nextTemplate?.primaryColor ?? current.primary,
      secondary: firstVariation?.secondary ?? nextTemplate?.secondaryColor ?? current.secondary,
      accent: firstVariation?.accent ?? nextTemplate?.accentColor ?? current.accent,
    }));
    setPageSlugs(nextTemplate?.pages.map((page) => page.slug || "/") ?? []);
  }

  function chooseVariation(key: string) {
    const variation = selectedTemplate?.variations.find((item) => item.key === key);
    setVariationKey(key);
    if (variation) setThemeSettings((current) => ({ ...current, primary: variation.primary, secondary: variation.secondary, accent: variation.accent }));
  }

  function canContinue() {
    if (step === 0) return Boolean(selectedSchool);
    if (step === 1) return Boolean(selectedSchool?.entitlements && selectedSchool.entitlements.websiteBuilderEnabled);
    if (step === 2) return Boolean(selectedTemplate && (!selectedTemplate.isPremium || selectedSchool?.entitlements?.premiumTemplatesEnabled));
    if (step === 3) return Boolean(selectedTemplate && (!selectedTemplate.variations.length || selectedVariation));
    if (step === 4) return selectedPages.some((page) => page.kind === "HOME");
    return true;
  }

  async function createDraft() {
    if (!selectedSchool || !selectedTemplate) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/v1/platform/websites", {
        method: "POST",
        headers: { "content-type": "application/json" },
          body: JSON.stringify({
            schoolId,
            templateKey,
            variationKey: variationKey || undefined,
            pageSlugs,
            themeOverrides: {
              colors: { primary: themeSettings.primary, secondary: themeSettings.secondary, accent: themeSettings.accent },
              typography: { headingFont: themeSettings.headingFont, bodyFont: themeSettings.bodyFont },
              appearance: { buttonStyle: themeSettings.buttonStyle },
            },
          }),
      });
      const payload = await response.json() as { data?: { id: string; pageCount: number }; error?: { message?: string } };
      if (!response.ok || !payload.data?.id) throw new Error(payload.error?.message ?? "Website draft could not be created.");
      localStorage.removeItem(draftStorageKey);
      setSuccess(`Draft created with ${payload.data.pageCount} template pages. Opening the visual builder…`);
      router.push(`/admin/websites/${payload.data.id}/builder`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Website draft could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card><CardContent className="p-4 sm:p-5">
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {steps.map((title, index) => (
            <li key={title} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${step === index ? "border-primary bg-primary/5 text-primary" : index < step ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-border text-muted-foreground"}`}>
              <span className="grid size-5 shrink-0 place-items-center rounded-full border text-[10px] font-semibold">{index < step ? <Check size={12} aria-hidden /> : index + 1}</span>
              {title}
            </li>
          ))}
        </ol>
      </CardContent></Card>

      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</div>}
      {success && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{success}</div>}

      <Card>
        <CardHeader><CardTitle className="text-lg">Step {step + 1} of 10 · {steps[step]}</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          {step === 0 && <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Choose an existing school without a website workspace. School and subscription eligibility is checked again before saving.</p>
            <Input aria-label="Search schools" placeholder="Search by school name, code, or slug" value={search} onChange={(event) => setSearch(event.target.value)} />
            <div className="max-h-[26rem] space-y-2 overflow-auto pr-1">
              {schools.map((school) => <button key={school.id} type="button" onClick={() => setSchoolId(school.id)} className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${schoolId === school.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}>
                <span><span className="block font-medium">{school.name}</span><span className="text-xs text-muted-foreground">{school.schoolCode} · {school.slug}</span></span>
                <Badge variant={school.status === "ACTIVE" ? "success" : "secondary"}>{school.status}</Badge>
              </button>)}
              {!schools.length && <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">{loadingSchools ? "Searching schools…" : "No eligible schools found."}</p>}
            </div>
          </div>}

          {step === 1 && selectedSchool && <div className="grid gap-3 sm:grid-cols-2">
            <Info label="School name" value={selectedSchool.name} />
            <Info label="School code" value={selectedSchool.schoolCode} />
            <Info label="Board" value={selectedSchool.profile?.educationBoard} />
            <Info label="Established" value={selectedSchool.profile?.establishmentYear} />
            <Info label="Email" value={selectedSchool.profile?.email} />
            <Info label="Phone" value={selectedSchool.profile?.phone} />
            <Info label="Address" value={[selectedSchool.profile?.addressLine1, selectedSchool.profile?.city, selectedSchool.profile?.stateProvince].filter(Boolean).join(", ")} />
            <div className="rounded-xl border border-border p-3 sm:col-span-2">
              <p className="text-xs text-muted-foreground">Current subscription and website entitlement</p>
              {loadingEntitlements ? <p className="mt-1 text-sm">Checking subscription…</p> : selectedSchool.entitlements ? <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span>Plan: <strong>{selectedSchool.entitlements.planCode ?? "Not assigned"}</strong></span>
                <span>Status: <strong>{selectedSchool.entitlements.subscriptionStatus ?? "No subscription"}</strong></span>
                <span>Website builder: <strong>{selectedSchool.entitlements.websiteBuilderEnabled ? "Available" : "Not included"}</strong></span>
                <span>Premium templates: <strong>{selectedSchool.entitlements.premiumTemplatesEnabled ? "Available" : "Not included"}</strong></span>
                <span>Pages: <strong>{selectedSchool.entitlements.usedPages}{selectedSchool.entitlements.maxPages === null ? " / no limit" : ` / ${selectedSchool.entitlements.maxPages}`}</strong></span>
                <span>Websites: <strong>{selectedSchool.entitlements.usedWebsites}{selectedSchool.entitlements.maxWebsites === null ? " / no limit" : ` / ${selectedSchool.entitlements.maxWebsites}`}</strong></span>
              </div> : <p className="mt-1 text-sm text-muted-foreground">Subscription eligibility could not be loaded.</p>}
            </div>
            <p className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground sm:col-span-2">These values are copied from the school record and are not changed by website creation. Update them in the school profile if they are incorrect.</p>
          </div>}

          {step === 2 && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {templates.map((template) => <button key={template.key} type="button" disabled={template.isPremium && !selectedSchool?.entitlements?.premiumTemplatesEnabled} onClick={() => chooseTemplate(template.key)} className={`rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${templateKey === template.key ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-primary/40"}`}>
              <div className="flex items-start justify-between gap-3"><span className="font-semibold">{template.name}</span>{template.isPremium && <Badge variant="secondary">Premium</Badge>}</div>
              <div className="my-4 flex h-24 items-end rounded-xl p-3" style={{ background: `linear-gradient(135deg, ${template.primaryColor}, ${template.accentColor})` }}><span className="rounded bg-white/90 px-2 py-1 text-xs font-medium text-slate-900">{template.category}</span></div>
              <p className="text-sm text-muted-foreground">{template.description}</p>
              <p className="mt-2 text-xs text-muted-foreground">{template.pages.length} starter pages · {template.previewSummary}</p>
            </button>)}
          </div>}

          {step === 3 && selectedTemplate && <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Select a real theme variation from the chosen template. You can refine colors and typography in the visual builder.</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {selectedTemplate.variations.map((variation) => <button key={variation.key} type="button" onClick={() => chooseVariation(variation.key)} className={`rounded-xl border p-3 text-left ${variationKey === variation.key ? "border-primary ring-2 ring-primary/20" : "border-border"}`}>
                <span className="font-medium">{variation.name}</span>
                <span className="mt-2 flex h-8 overflow-hidden rounded-md"><span className="flex-1" style={{ backgroundColor: variation.primary }} /><span className="flex-1" style={{ backgroundColor: variation.secondary }} /><span className="flex-1" style={{ backgroundColor: variation.accent }} /></span>
              </button>)}
            </div>
            {!selectedTemplate.variations.length && <p className="rounded-lg bg-muted/50 p-4 text-sm">This template uses its default school theme.</p>}
            <div className="grid gap-3 sm:grid-cols-3">
              {(["primary", "secondary", "accent"] as const).map((colorKey) => <label key={colorKey} className="space-y-1.5 rounded-xl border border-border p-3 text-sm">
                <span className="block font-medium capitalize">{colorKey} color</span>
                <span className="flex items-center gap-2"><input type="color" value={themeSettings[colorKey]} onChange={(event) => setThemeSettings((current) => ({ ...current, [colorKey]: event.target.value.toUpperCase() }))} className="size-9 rounded border bg-background p-1" /><code className="text-xs">{themeSettings[colorKey]}</code></span>
              </label>)}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1.5 text-sm"><span className="block font-medium">Heading font</span><select className="w-full rounded-md border bg-background px-3 py-2" value={themeSettings.headingFont} onChange={(event) => setThemeSettings((current) => ({ ...current, headingFont: event.target.value as WebsiteThemeOverrides["headingFont"] }))}>{["system-sans", "system-serif", "inter", "geist", "source-sans", "merriweather", "plus-jakarta"].map((font) => <option key={font} value={font}>{font}</option>)}</select></label>
              <label className="space-y-1.5 text-sm"><span className="block font-medium">Body font</span><select className="w-full rounded-md border bg-background px-3 py-2" value={themeSettings.bodyFont} onChange={(event) => setThemeSettings((current) => ({ ...current, bodyFont: event.target.value as WebsiteThemeOverrides["bodyFont"] }))}>{["system-sans", "system-serif", "inter", "geist", "source-sans", "merriweather", "plus-jakarta"].map((font) => <option key={font} value={font}>{font}</option>)}</select></label>
              <label className="space-y-1.5 text-sm"><span className="block font-medium">Button style</span><select className="w-full rounded-md border bg-background px-3 py-2" value={themeSettings.buttonStyle} onChange={(event) => setThemeSettings((current) => ({ ...current, buttonStyle: event.target.value as WebsiteThemeOverrides["buttonStyle"] }))}><option value="solid">Solid</option><option value="outline">Outline</option><option value="soft">Soft</option></select></label>
            </div>
            <p className="text-xs text-muted-foreground">Logo and favicon uploads stay in the school-owned media workflow after the draft is created. This step does not substitute template imagery for school assets.</p>
          </div>}

          {step === 4 && selectedTemplate && <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Choose the starter pages to include. Home is required; omitted pages can be added later from Website Pages.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {selectedTemplate.pages.map((page) => {
                const slug = page.slug || "/";
                const checked = pageSlugs.includes(slug);
                const required = page.kind === "HOME";
                return <label key={slug} className="flex items-center gap-3 rounded-xl border border-border p-3 text-sm">
                  <input type="checkbox" checked={checked} disabled={required} onChange={(event) => setPageSlugs((current) => event.target.checked ? [...new Set([...current, slug])] : current.filter((value) => value !== slug))} />
                  <span className="flex-1">{page.title}</span>
                  <span className="text-xs text-muted-foreground">{required ? "Required" : slug}</span>
                </label>;
              })}
            </div>
          </div>}

          {step === 5 && <div className="rounded-2xl border border-border bg-muted/20 p-5">
            <h3 className="font-semibold">Public content remains a draft</h3>
            <p className="mt-2 text-sm text-muted-foreground">Newly generated template sections containing sample achievements, testimonials, results, people, contact details, media, notices, or events are disabled until the school reviews and replaces them. Add approved content and school-owned media in the editor before requesting publication.</p>
          </div>}

          {step === 6 && <div className="rounded-2xl border border-border p-5">
            <div className="flex items-center gap-2 font-semibold"><Globe2 size={18} aria-hidden />Domain setup</div>
            <p className="mt-2 text-sm text-muted-foreground">Website creation will not reserve a subdomain, change DNS, or mark SSL ready. Add a domain later through the verified domain workflow.</p>
            <Link href="/admin/domains" className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">Open Domain Management</Link>
          </div>}

          {step === 7 && <div className="rounded-2xl border border-border p-5">
            <div className="flex items-center gap-2 font-semibold"><Smartphone size={18} aria-hidden />School application connection</div>
            <p className="mt-2 text-sm text-muted-foreground">The website draft will not create or claim an APK or PWA release. Configure the school application separately, then connect the approved download page from the website builder.</p>
            <a href={`/admin/mobile-apps/new${schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : ""}`} className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">Open School App Configuration</a>
          </div>}

          {step === 8 && selectedSchool && selectedTemplate && <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
            <div className="space-y-2 rounded-2xl border border-border p-4 text-sm"><p><strong>School:</strong> {selectedSchool.name}</p><p><strong>Template:</strong> {selectedTemplate.name}</p><p><strong>Pages:</strong> {selectedPages.map((page) => page.title).join(", ")}</p><p><strong>Publication:</strong> Draft only</p></div>
            <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
              <div className="h-2" style={{ background: themeSettings.primary }} />
              <div className="p-5"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl text-white" style={{ backgroundColor: themeSettings.accent }}><LayoutTemplate size={18} aria-hidden /></span><div><p className="text-lg font-semibold" style={{ color: themeSettings.secondary }}>{selectedSchool.name}</p><p className="text-xs text-slate-500">{selectedTemplate.name} · {selectedTemplate.category}</p></div></div><p className="mt-5 text-sm text-slate-600">{selectedTemplate.previewSummary}</p><div className="mt-4 flex gap-2">{selectedPages.slice(0, 4).map((page) => <span key={page.slug || "/"} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-600">{page.title}</span>)}</div><p className="mt-5 text-xs text-slate-500">This readiness preview does not publish the website.</p></div>
            </div>
          </div>}

          {step === 9 && <div className="space-y-4 rounded-2xl border border-border bg-muted/20 p-5">
            <div className="flex items-center gap-2 font-semibold"><LayoutTemplate size={18} aria-hidden />Ready to create an unpublished website draft</div>
            <p className="text-sm text-muted-foreground">The server checks school status, website subscription entitlement, template entitlement, and page limits. Creation is transactional and audited. No domain, Android build, PWA release, or public publication is created here.</p>
            <Button type="button" disabled={busy || !canCreateDraft} onClick={() => void createDraft()}>{busy ? "Creating draft…" : "Create website draft"}</Button>
          </div>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" disabled={step === 0 || busy} onClick={() => { setError(null); setStep((value) => Math.max(0, value - 1)); }}><ArrowLeft size={15} aria-hidden />Back</Button>
            <span className="text-xs text-muted-foreground">Wizard progress saves in this browser and can be resumed.</span>
            {step < 9 ? <Button type="button" disabled={!canContinue() || busy} onClick={() => { setError(null); setStep((value) => Math.min(9, value + 1)); }}>Continue<ArrowRight size={15} aria-hidden /></Button> : <span className="text-xs text-muted-foreground">Final step</span>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ label, value }: { label: string; value: unknown }) {
  const text = typeof value === "string" || typeof value === "number" ? String(value) : "Not provided";
  return <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium">{text}</p></div>;
}
