"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { generateAndroidPackageId } from "@arclivo/app-generator/android";
import { APPLICATION_FEATURE_CATALOG } from "@arclivo/app-generator/types";
import { Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { SchoolSelector, type SchoolDirectoryCandidate } from "./BuildOperationsPanels";
import { AppThemeEditor, MobileAppPreview } from "./WhiteLabelWorkspacePanels";

export function CreateSchoolAppWizard({ initialSchoolId = "" }: { initialSchoolId?: string }) {
  const router = useRouter();
  const [schools, setSchools] = useState<SchoolDirectoryCandidate[]>([]);
  const [schoolId, setSchoolId] = useState(initialSchoolId);
  const [applicationName, setApplicationName] = useState("");
  const [shortName, setShortName] = useState("");
  const [description, setDescription] = useState("");
  const [applicationVersion, setApplicationVersion] = useState("1.0.0");
  const [androidPackage, setAndroidPackage] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#4F46E5");
  const [secondaryColor, setSecondaryColor] = useState("#818CF8");
  const [backgroundColor, setBackgroundColor] = useState("#FFFFFF");
  const [darkThemeEnabled, setDarkThemeEnabled] = useState(true);
  const [features, setFeatures] = useState<string[]>(["student", "parent", "teacher", "attendance", "notifications"]);
  const [generatePwaNow, setGeneratePwaNow] = useState(true);
  const [queueAndroidNow, setQueueAndroidNow] = useState(false);
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [createdApplicationId, setCreatedApplicationId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch("/api/v1/platform/mobile-apps/schools")
      .then(async (response) => {
        const json = (await response.json()) as { data?: SchoolDirectoryCandidate[]; error?: { message: string } };
        if (!response.ok) throw new Error(json.error?.message ?? "Failed to load schools.");
        setSchools(json.data ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load schools."));
  }, []);

  const selected = schools.find((school) => school.id === schoolId) ?? null;
  const effectivePackageId =
    androidPackage.trim() || (selected ? generateAndroidPackageId(selected.slug) : "com.arclivolabs.school.app");

  async function createApplication() {
    if (!selected) return setError("Select a verified school.");
    setSaving(true);
    setError(null);
    setCreatedApplicationId(null);
    let createdId: string | null = null;
    try {
      const response = await fetch("/api/v1/platform/mobile-apps", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          schoolId,
          applicationName: applicationName.trim() || selected.name,
          shortName: shortName.trim() || selected.schoolCode,
          description: description.trim() || undefined,
          applicationVersion: applicationVersion.trim() || "1.0.0",
          androidPackage: androidPackage.trim() || undefined,
          primaryColor,
          secondaryColor,
          backgroundColor,
          darkThemeEnabled,
          features,
        }),
      });
      const json = (await response.json()) as { data?: { id: string }; error?: { message: string } };
      if (!response.ok || !json.data) throw new Error(json.error?.message ?? "Failed to create application.");
      createdId = json.data.id;

      const setupWarnings: string[] = [];
      if (generatePwaNow) {
        const pwaResponse = await fetch(`/api/v1/platform/mobile-apps/${createdId}/generate-pwa`, { method: "POST" });
        const pwaResult = (await pwaResponse.json()) as { error?: { message?: string } };
        if (!pwaResponse.ok) setupWarnings.push(pwaResult.error?.message ?? "The iPhone PWA manifest could not be generated.");
      }
      if (queueAndroidNow) {
        const buildResponse = await fetch(`/api/v1/platform/mobile-apps/${createdId}/build-android`, { method: "POST" });
        const buildResult = (await buildResponse.json()) as { data?: { status?: string; dispatchStatus?: string; failureReason?: string }; error?: { message?: string } };
        if (!buildResponse.ok || buildResult.data?.dispatchStatus === "FAILED_DEPENDENCY" || buildResult.data?.status === "FAILED") {
          setupWarnings.push(buildResult.data?.failureReason ?? buildResult.error?.message ?? "The Android build request was not dispatched.");
        }
      }
      if (setupWarnings.length) {
        setCreatedApplicationId(createdId);
        setError(`Application configuration was created. ${setupWarnings.join(" ")}`);
        return;
      }
      router.push(`/admin/mobile-apps/${createdId}`);
      router.refresh();
    } catch (err) {
      if (createdId) {
        setCreatedApplicationId(createdId);
        setError(`Application configuration was created, but setup did not finish. ${err instanceof Error ? err.message : "Open the application workspace to complete setup."}`);
      } else {
        setError(err instanceof Error ? err.message : "Failed to create application.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Step {step} of 6</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <InlineAlert variant="error">{error}</InlineAlert> : null}
        {createdApplicationId ? <Link className="inline-flex text-sm font-medium text-primary hover:underline" href={`/admin/mobile-apps/${createdApplicationId}`}>Open the created application workspace</Link> : null}
        {step === 1 ? (
          <SchoolSelector schools={schools} selectedSchoolId={schoolId} onSelect={setSchoolId} />
        ) : null}
        {step === 2 ? (
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1">
              <span className="text-sm font-medium">Application name</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={applicationName}
                onChange={(e) => setApplicationName(e.target.value)}
                placeholder={selected?.name ?? "School application"}
              />
            </label>
            <label className="space-y-1">
              <span className="text-sm font-medium">Short name (Home screen label)</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder={selected?.schoolCode ?? "School"}
              />
            </label>
            <label className="space-y-1">
              <span className="text-sm font-medium">Android package identifier</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
                value={androidPackage}
                onChange={(e) => setAndroidPackage(e.target.value)}
                placeholder={effectivePackageId}
              />
            </label>
            <label className="space-y-1">
              <span className="text-sm font-medium">Initial version</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
                value={applicationVersion}
                onChange={(e) => setApplicationVersion(e.target.value)}
              />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="text-sm font-medium">Application description</span>
              <textarea
                rows={2}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Official mobile portal for students, parents, teachers, and staff."
              />
            </label>
          </div>
        ) : null}
        {step === 3 ? (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <label className="space-y-1">
                <span className="text-sm font-medium">Primary color ({primaryColor})</span>
                <input type="color" className="h-10 w-full rounded-md border bg-background p-1" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())} />
              </label>
              <label className="space-y-1">
                <span className="text-sm font-medium">Secondary color ({secondaryColor})</span>
                <input type="color" className="h-10 w-full rounded-md border bg-background p-1" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value.toUpperCase())} />
              </label>
              <label className="space-y-1">
                <span className="text-sm font-medium">Background color ({backgroundColor})</span>
                <input type="color" className="h-10 w-full rounded-md border bg-background p-1" value={backgroundColor} onChange={(e) => setBackgroundColor(e.target.value.toUpperCase())} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={darkThemeEnabled} onChange={(e) => setDarkThemeEnabled(e.target.checked)} />
              Support Dark Theme
            </label>
            <AppThemeEditor
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              backgroundColor={backgroundColor}
              darkThemeEnabled={darkThemeEnabled}
            />
          </div>
        ) : null}
        {step === 4 ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {APPLICATION_FEATURE_CATALOG.map((item) => (
              <label key={item.key} className="flex items-start gap-2 rounded-md border p-3 text-sm">
                <input
                  type="checkbox"
                  checked={features.includes(item.key)}
                  onChange={(e) =>
                    setFeatures((cur) => (e.target.checked ? [...cur, item.key] : cur.filter((k) => k !== item.key)))
                  }
                />
                <div>
                  <p className="font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
              </label>
            ))}
          </div>
        ) : null}
        {step === 5 ? (
          <MobileAppPreview
            overridePreviewConfig={{
              schoolName: selected?.name ?? "Selected School",
              schoolCode: selected?.schoolCode ?? "SCHOOL",
              applicationName: applicationName.trim() || selected?.name || "School Application",
              shortName: shortName.trim() || selected?.schoolCode || "School",
              primaryColor,
              secondaryColor,
              backgroundColor,
              darkThemeEnabled,
              androidPackage: effectivePackageId,
              version: applicationVersion,
              versionCode: 1,
              enabledFeatures: features,
            }}
          />
        ) : null}
        {step === 6 ? (
          <div className="space-y-3 rounded-md border p-4 text-sm">
            <p className="font-semibold">Confirm school-isolated generation settings</p>
            <p className="text-muted-foreground">
              Application: {applicationName.trim() || selected?.name} ({effectivePackageId}) · {features.length} modules
            </p>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={generatePwaNow} onChange={(e) => setGeneratePwaNow(e.target.checked)} />
              Generate iPhone PWA manifest & PNG icons immediately
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={queueAndroidNow} onChange={(e) => setQueueAndroidNow(e.target.checked)} />
              Queue Android APK compilation job immediately
            </label>
          </div>
        ) : null}
        <div className="flex justify-between">
          <Button variant="outline" disabled={step === 1 || saving} onClick={() => setStep((s) => s - 1)}>
            Back
          </Button>
          {step < 6 ? (
            <Button onClick={() => setStep((s) => s + 1)}>Continue</Button>
          ) : (
            <Button disabled={saving || Boolean(createdApplicationId)} onClick={() => void createApplication()}>
              {saving ? "Saving configuration..." : createdApplicationId ? "Configuration created" : "Create application configuration"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
