"use client";

import { startTransition, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

type Purpose = "general" | "android" | "iphone";
type Language = "en" | "hi" | "bilingual";
type Theme = "premium-white" | "modern-navy" | "school-brand" | "minimal-print";
const purposes: Array<{ value: Purpose; label: string; description: string }> = [
  { value: "general", label: "Download center", description: "One stable QR destination with both platform options." },
  { value: "android", label: "Android guide", description: "Android installation guidance and the approved APK when published." },
  { value: "iphone", label: "iPhone PWA guide", description: "Safari and Add to Home Screen installation guidance." },
];

export function SchoolAppPrintMaterialsPanel({ applicationId }: { applicationId: string }) {
  const [purpose, setPurpose] = useState<Purpose>("general");
  const [language, setLanguage] = useState<Language>("bilingual");
  const [theme, setTheme] = useState<Theme>("premium-white");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const base = `/api/v1/platform/mobile-apps/${applicationId}/print`;
  const selected = purposes.find((item) => item.value === purpose)!;

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    startTransition(() => {
      setLoadingPreview(true);
      setPreviewError(null);
      setPreviewUrl(null);
    });
    void fetch(`/api/v1/platform/mobile-apps/${applicationId}/print?purpose=${purpose}&format=png&preview=1`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          const payload = await response.json() as { error?: { message?: string } };
          throw new Error(payload.error?.message ?? "QR preview is unavailable.");
        }
        const nextUrl = URL.createObjectURL(await response.blob());
        if (controller.signal.aborted) URL.revokeObjectURL(nextUrl);
        else {
          objectUrl = nextUrl;
          setPreviewUrl(nextUrl);
        }
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setPreviewError(caught instanceof Error ? caught.message : "QR preview is unavailable.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoadingPreview(false); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [applicationId, purpose]);

  return <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
    <Card>
      <CardHeader><CardTitle className="text-base">School installation QR and poster</CardTitle></CardHeader>
      <CardContent className="space-y-4 text-sm">
        <label className="block space-y-1.5">
          <span className="font-medium">QR destination</span>
          <select className="w-full rounded-md border bg-background px-3 py-2" value={purpose} onChange={(event) => setPurpose(event.target.value as Purpose)}>
            {purposes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="font-medium">Poster language</span>
            <select className="w-full rounded-md border bg-background px-3 py-2" value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
              <option value="bilingual">Hindi + English</option><option value="en">English</option><option value="hi">Hindi</option>
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="font-medium">Poster style</span>
            <select className="w-full rounded-md border bg-background px-3 py-2" value={theme} onChange={(event) => setTheme(event.target.value as Theme)}>
              <option value="premium-white">Premium white</option><option value="modern-navy">Modern navy</option><option value="school-brand">School brand color</option><option value="minimal-print">Minimal print-friendly</option>
            </select>
          </label>
        </div>
        <p className="text-muted-foreground">{selected.description} Generated materials use this school&apos;s verified HTTPS domain and carry no release or installation claim.</p>
        <div className="flex flex-wrap gap-2">
          <a className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground" href={`${base}?purpose=${purpose}&format=png`}>Download PNG QR</a>
          <a className="inline-flex h-9 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted" href={`${base}?purpose=${purpose}&format=svg`}>Download SVG QR</a>
          <a className="inline-flex h-9 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted" href={`${base}?purpose=${purpose}&format=pdf&language=${language}&theme=${theme}`}>Download A4 poster PDF</a>
        </div>
        <p className="text-xs text-muted-foreground">Generation is refused when the application does not have an active, ownership-verified, HTTPS-ready school domain and public download page.</p>
      </CardContent>
    </Card>
    <Card>
      <CardHeader><CardTitle className="text-base">QR preview</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-center">
        {previewUrl ? <div role="img" aria-label={`QR preview for the ${selected.label.toLowerCase()}`} style={{ backgroundImage: `url("${previewUrl}")` }} className="mx-auto aspect-square w-48 rounded-lg border bg-white bg-contain bg-center bg-no-repeat p-2" /> :
          <p role={previewError ? "alert" : "status"} className="rounded-lg border p-4 text-sm text-muted-foreground">{previewError ?? (loadingPreview ? "Checking the school download destination…" : "QR preview is unavailable.")}</p>}
        <p className="text-xs text-muted-foreground">Destination status is checked on each request. QR decoding validation is reserved for Phase 10.</p>
      </CardContent>
    </Card>
  </div>;
}
