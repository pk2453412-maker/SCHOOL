"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { evaluateBrandingContrast } from "@arclivo/app-generator/branding";
import { buildApplicationPreviews } from "@arclivo/app-generator/services";
import type {
  ApplicationFeatureDescriptor,
  MobileAppPreviewCard,
} from "@arclivo/app-generator/types";
import {
  APKArtifactCard,
  BuildLogViewer,
  BuildStatusTimeline,
  type BuildLogRow,
  type BuildRow,
} from "./BuildOperationsPanels";

export type FullSchoolAppDetail = {
  id: string;
  schoolId: string;
  applicationName: string;
  shortName: string;
  description: string | null;
  slug: string;
  status: string;
  masterSourceVersion: string;
  school: {
    id: string;
    name: string;
    schoolCode: string;
    slug: string;
    status: string;
    domains?: Array<{ id: string; normalizedHostname: string; verificationStatus: string; lifecycleStatus: string; routingStatus: string; certificateStatus: string }>;
  };
  identifier: { androidPackage: string; pwaStableId: string } | null;
  branding: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    darkThemeEnabled: boolean;
    logoAssetKey: string | null;
    androidIconAssetKey: string | null;
    adaptiveIconAssetKey: string | null;
    notificationIconAssetKey: string | null;
    iphoneIconAssetKey: string | null;
    splashAssetKey: string | null;
    loginBackgroundAssetKey: string | null;
    supportEmail: string | null;
    supportPhone: string | null;
    brandingVersion: number;
  } | null;
  configuration: {
    applicationVersion: string;
    androidVersionCode: number;
    apiBaseUrl: string;
    approvedStartUrl: string;
    configurationRevision: number;
  } | null;
  features: Array<{ featureKey: string; enabled: boolean }>;
  featureCatalog?: readonly ApplicationFeatureDescriptor[];
  pwaManifest: {
    assetVersion: number;
    startUrl: string;
    scope: string;
    manifestJson: Record<string, unknown>;
  } | null;
  pwaAssets?: Array<{ assetKind: string; relativePath: string; mimeType: string; sizeBytes: string; sha256: string }>;
  versions: Array<{
    id: string;
    versionName: string;
    versionCode: number;
    brandingVersion: number;
    configurationRevision: number;
    createdAt: string;
  }>;
  androidBuilds: BuildRow[];
  buildLogs?: BuildLogRow[];
  signingKeys?: Array<{
    id: string;
    provider: string;
    certificateFingerprint: string;
    ownershipDocumented: boolean;
    createdAt: string;
    rotatedAt: string | null;
  }>;
};

export function useSchoolAppDetail(applicationId: string) {
  const [detail, setDetail] = useState<FullSchoolAppDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(
    async (signal?: AbortSignal) => {
      const response = await fetch(`/api/v1/platform/mobile-apps/${applicationId}`, { signal });
      const json = (await response.json()) as { data?: FullSchoolAppDetail; error?: { message: string } };
      if (!response.ok || !json.data) {
        throw new Error(json.error?.message ?? "Failed to load application.");
      }
      setDetail(json.data);
    },
    [applicationId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/v1/platform/mobile-apps/${applicationId}`, { signal: controller.signal })
      .then(async (response) => {
        const json = (await response.json()) as { data?: FullSchoolAppDetail; error?: { message: string } };
        if (!response.ok || !json.data) {
          throw new Error(json.error?.message ?? "Failed to load application.");
        }
        if (!controller.signal.aborted) setDetail(json.data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Failed to load application.");
        }
      });
    return () => controller.abort();
  }, [applicationId]);

  return { detail, error, setError, reload };
}

export function AppThemeEditor({
  primaryColor,
  secondaryColor,
  backgroundColor,
  darkThemeEnabled,
}: {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  darkThemeEnabled: boolean;
}) {
  const contrast = evaluateBrandingContrast({
    primaryColor,
    secondaryColor,
    backgroundColor,
    darkThemeEnabled,
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">Accessibility & Theme Tokens</CardTitle>
          <Badge variant={contrast.passed ? "default" : "destructive"}>
            {contrast.passed ? "WCAG Checks Passed" : "Contrast Error"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-md border p-2.5">
            <p className="text-muted-foreground">Button text on accent</p>
            <p className="mt-1 font-semibold">
              {contrast.buttonTextContrastOnPrimary}:1 ({contrast.buttonTextColorOnPrimary})
            </p>
          </div>
          <div className="rounded-md border p-2.5">
            <p className="text-muted-foreground">Body text vs background</p>
            <p className="mt-1 font-semibold">{contrast.bodyTextContrastOnBackground}:1</p>
          </div>
          <div className="rounded-md border p-2.5">
            <p className="text-muted-foreground">Primary vs Dark card</p>
            <p className="mt-1 font-semibold">{contrast.darkAccentContrastOnDarkCard}:1</p>
          </div>
        </div>
        {contrast.errors.map((err) => (
          <InlineAlert key={err} variant="error">
            {err}
          </InlineAlert>
        ))}
        {contrast.warnings.map((warn) => (
          <InlineAlert key={warn}>{warn}</InlineAlert>
        ))}
      </CardContent>
    </Card>
  );
}

export function AppIconUploader({
  applicationId,
  onUploaded,
}: {
  applicationId: string;
  onUploaded: () => Promise<void>;
}) {
  const [role, setRole] = useState("logo");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setStatus(null);
    try {
      const form = new FormData();
      form.append("assetRole", role);
      form.append("file", file);
      const response = await fetch(`/api/v1/platform/mobile-apps/${applicationId}/branding`, {
        method: "POST",
        body: form,
      });
      const json = (await response.json()) as { error?: { message: string } };
      if (!response.ok) throw new Error(json.error?.message ?? "Asset upload rejected.");
      setStatus(`Uploaded ${role} safely (${file.name}).`);
      await onUploaded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Brand Icon & Asset Uploader</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {error ? <InlineAlert variant="error">{error}</InlineAlert> : null}
        {status ? <InlineAlert variant="success">{status}</InlineAlert> : null}
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Target asset slot"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-md border bg-background px-3 py-2 text-sm"
          >
            <option value="logo">School Logo</option>
            <option value="android-icon">Android App Icon</option>
            <option value="adaptive-icon">Android Adaptive Icon</option>
            <option value="notification-icon">Android Notification Icon</option>
            <option value="iphone-icon">iPhone Home Icon (180x180)</option>
            <option value="splash">Splash Image</option>
            <option value="login-background">Login Background</option>
          </select>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploading}
            onChange={(e) => void handleFileChange(e)}
            className="text-xs"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Accepts verified PNG, JPEG, or WebP images up to 5 MiB. SVG and active scripts are rejected server-side.
        </p>
      </CardContent>
    </Card>
  );
}

export function AppBrandingEditor({ applicationId }: { applicationId: string }) {
  const { detail, error, setError, reload } = useSchoolAppDetail(applicationId);
  const [draftPrimary, setDraftPrimary] = useState<string | null>(null);
  const [draftSecondary, setDraftSecondary] = useState<string | null>(null);
  const [draftBackground, setDraftBackground] = useState<string | null>(null);
  const [draftDarkEnabled, setDraftDarkEnabled] = useState<boolean | null>(null);
  const [draftSupportEmail, setDraftSupportEmail] = useState<string | null>(null);
  const [draftSupportPhone, setDraftSupportPhone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!detail) return <InlineAlert>Loading branding settings...</InlineAlert>;

  const primary = draftPrimary ?? detail.branding?.primaryColor ?? "#4F46E5";
  const secondary = draftSecondary ?? detail.branding?.secondaryColor ?? "#818CF8";
  const background = draftBackground ?? detail.branding?.backgroundColor ?? "#FFFFFF";
  const darkEnabled = draftDarkEnabled ?? detail.branding?.darkThemeEnabled ?? true;
  const supportEmail = draftSupportEmail ?? detail.branding?.supportEmail ?? "";
  const supportPhone = draftSupportPhone ?? detail.branding?.supportPhone ?? "";

  async function saveBranding() {
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const response = await fetch(`/api/v1/platform/mobile-apps/${applicationId}/branding`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          primaryColor: primary,
          secondaryColor: secondary,
          backgroundColor: background,
          darkThemeEnabled: darkEnabled,
          supportEmail: supportEmail.trim() || null,
          supportPhone: supportPhone.trim() || null,
          generateDefaultAssets: true,
        }),
      });
      const json = (await response.json()) as { error?: { message: string } };
      if (!response.ok) throw new Error(json.error?.message ?? "Failed to update branding.");
      setSavedMsg("Branding tokens and generated PNG icons updated.");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save branding.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {savedMsg ? <InlineAlert variant="success">{savedMsg}</InlineAlert> : null}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Brand Palette & Contact Metadata</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="font-medium">Primary color ({primary})</span>
              <input
                type="color"
                className="h-10 w-full rounded-md border p-1"
                value={primary}
                onChange={(e) => setDraftPrimary(e.target.value.toUpperCase())}
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium">Secondary color ({secondary})</span>
              <input
                type="color"
                className="h-10 w-full rounded-md border p-1"
                value={secondary}
                onChange={(e) => setDraftSecondary(e.target.value.toUpperCase())}
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium">Background color ({background})</span>
              <input
                type="color"
                className="h-10 w-full rounded-md border p-1"
                value={background}
                onChange={(e) => setDraftBackground(e.target.value.toUpperCase())}
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-medium">Support email</span>
              <input
                type="email"
                className="w-full rounded-md border bg-background px-3 py-2"
                value={supportEmail}
                onChange={(e) => setDraftSupportEmail(e.target.value)}
                placeholder="support@school.edu"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium">Support phone</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2"
                value={supportPhone}
                onChange={(e) => setDraftSupportPhone(e.target.value)}
                placeholder="+91 ..."
              />
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={darkEnabled}
              onChange={(e) => setDraftDarkEnabled(e.target.checked)}
            />
            Enable Dark theme support across Android & iPhone PWA
          </label>
          <Button disabled={saving} onClick={() => void saveBranding()}>
            {saving ? "Saving branding..." : "Save Branding & Regenerate Icons"}
          </Button>
        </CardContent>
      </Card>
      <AppThemeEditor
        primaryColor={primary}
        secondaryColor={secondary}
        backgroundColor={background}
        darkThemeEnabled={darkEnabled}
      />
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Launcher Icon, Splash &amp; Login Previews</CardTitle>
            <Badge variant="outline">Runtime vs APK Guidance</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 text-xs">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col items-center gap-2 rounded-lg border p-3">
              <div
                className="flex h-16 w-16 items-center justify-center rounded-full text-lg font-bold shadow-sm"
                style={{ background: `linear-gradient(135deg, ${primary}, ${secondary})`, color: "#FFFFFF" }}
              >
                {detail.shortName.slice(0, 2).toUpperCase()}
              </div>
              <span className="font-medium">Android Adaptive (Circle)</span>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-lg border p-3">
              <div
                className="flex h-16 w-16 items-center justify-center rounded-2xl text-lg font-bold shadow-sm"
                style={{ background: `linear-gradient(135deg, ${primary}, ${secondary})`, color: "#FFFFFF" }}
              >
                {detail.shortName.slice(0, 2).toUpperCase()}
              </div>
              <span className="font-medium">Android Legacy / Squircle</span>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-lg border p-3">
              <div
                className="flex h-16 w-16 items-center justify-center rounded-[18px] text-lg font-bold shadow-sm"
                style={{ backgroundColor: primary, color: "#FFFFFF" }}
              >
                {detail.shortName.slice(0, 2).toUpperCase()}
              </div>
              <span className="font-medium">iPhone Home Screen (180px)</span>
            </div>
            <div
              className="flex flex-col items-center justify-center gap-1.5 rounded-lg border p-3 text-center motion-safe:animate-pulse"
              style={{ backgroundColor: primary, color: "#FFFFFF" }}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-xs font-bold">
                {detail.shortName.slice(0, 2).toUpperCase()}
              </div>
              <span className="max-w-full truncate text-[11px] font-semibold">{detail.applicationName}</span>
              <span className="text-[10px] opacity-80">Splash preview</span>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="font-semibold text-foreground">Runtime updates (no APK rebuild)</p>
              <p className="mt-1 text-muted-foreground">
                In-app accent colors, school logo URL on login/dashboard, support email/phone, module toggles, and iPhone PWA manifest/icons (after SW cache refresh).
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="font-semibold text-foreground">Requires new signed Android APK</p>
              <p className="mt-1 text-muted-foreground">
                Android home-screen launcher icon (adaptive &amp; legacy), app drawer display name, native cold-start splash background/logo, and notification icon. Keep the same package ID and signing keystore for seamless upgrades.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
      <AppIconUploader applicationId={applicationId} onUploaded={async () => { await reload(); }} />
    </div>
  );
}

export function AppFeatureManager({ applicationId }: { applicationId: string }) {
  const { detail, error, setError, reload } = useSchoolAppDetail(applicationId);
  const [draftSelected, setDraftSelected] = useState<Record<string, boolean> | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!detail) return <InlineAlert>Loading feature configuration...</InlineAlert>;

  const baseSelected: Record<string, boolean> = {};
  for (const f of detail.features) baseSelected[f.featureKey] = f.enabled;
  const selected = draftSelected ?? baseSelected;
  const catalog = detail.featureCatalog ?? [];

  async function saveFeatures() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        features: Object.entries(selected).map(([featureKey, enabled]) => ({ featureKey, enabled })),
      };
      const response = await fetch(`/api/v1/platform/mobile-apps/${applicationId}/features`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as { error?: { message: string } };
      if (!response.ok) throw new Error(json.error?.message ?? "Failed to update application features.");
      setNotice("Feature configuration saved and validated against school entitlements.");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save features.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Authorized Application Modules</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {notice ? <InlineAlert variant="success">{notice}</InlineAlert> : null}
        <p className="text-xs text-muted-foreground">
          Backend RBAC permissions and school subscription entitlements remain authoritative. Runtime changes apply without rebuilding the APK unless build-time capabilities change.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          {catalog.map((item) => (
            <label key={item.key} className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div>
                <p className="font-medium">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.description}</p>
                <div className="mt-1 flex gap-1.5">
                  <Badge variant="outline">
                    {item.configurationMode === "RUNTIME" ? "Runtime toggle" : "Build + Runtime"}
                  </Badge>
                  {item.entitlementKey ? <Badge variant="secondary">{item.entitlementKey}</Badge> : null}
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(selected[item.key])}
                onChange={(e) => setDraftSelected({ ...selected, [item.key]: e.target.checked })}
              />
            </label>
          ))}
        </div>
        <Button disabled={saving} onClick={() => void saveFeatures()}>
          {saving ? "Saving modules..." : "Save Feature Configuration"}
        </Button>
      </CardContent>
    </Card>
  );
}

export function MobileAppPreview({
  applicationId,
  overridePreviewConfig,
}: {
  applicationId?: string;
  overridePreviewConfig?: {
    schoolName: string;
    schoolCode: string;
    applicationName: string;
    shortName: string;
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    darkThemeEnabled: boolean;
    androidPackage: string;
    version: string;
    versionCode: number;
    enabledFeatures: string[];
  };
}) {
  const [detail, setDetail] = useState<FullSchoolAppDetail | null>(null);
  const [platform, setPlatform] = useState<"ANDROID" | "IPHONE_PWA">("ANDROID");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [routeKey, setRouteKey] = useState<"login" | "student" | "parent" | "teacher" | "employee">("student");

  useEffect(() => {
    if (!applicationId || overridePreviewConfig) return;
    void fetch(`/api/v1/platform/mobile-apps/${applicationId}`)
      .then((res) => res.json())
      .then((json: { data?: FullSchoolAppDetail }) => {
        if (json.data) setDetail(json.data);
      })
      .catch(() => undefined);
  }, [applicationId, overridePreviewConfig]);

  const input = overridePreviewConfig
    ? overridePreviewConfig
    : detail
      ? {
          schoolName: detail.school.name,
          schoolCode: detail.school.schoolCode,
          applicationName: detail.applicationName,
          shortName: detail.shortName,
          primaryColor: detail.branding?.primaryColor ?? "#4F46E5",
          secondaryColor: detail.branding?.secondaryColor ?? "#818CF8",
          backgroundColor: detail.branding?.backgroundColor ?? "#FFFFFF",
          darkThemeEnabled: detail.branding?.darkThemeEnabled ?? true,
          androidPackage: detail.identifier?.androidPackage ?? "com.arclivolabs.school.app",
          version: detail.configuration?.applicationVersion ?? "1.0.0",
          versionCode: detail.configuration?.androidVersionCode ?? 1,
          enabledFeatures: detail.features.filter((f) => f.enabled).map((f) => f.featureKey),
        }
      : null;

  if (!input) return <InlineAlert>Loading mobile application preview...</InlineAlert>;

  const cards = buildApplicationPreviews(input);
  const activeCard: MobileAppPreviewCard | undefined =
    cards.find((c) => c.platform === platform && c.theme === theme && c.routeKey === routeKey) ??
    cards.find((c) => c.platform === platform && c.routeKey === routeKey);

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Mobile Application Preview</CardTitle>
          <Badge variant="outline">Fictional Demonstration Preview</Badge>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {(["ANDROID", "IPHONE_PWA"] as const).map((p) => (
            <Button key={p} size="sm" variant={platform === p ? "default" : "outline"} onClick={() => setPlatform(p)}>
              {p === "ANDROID" ? "Android APK" : "iPhone PWA"}
            </Button>
          ))}
          {(["light", "dark"] as const).map((th) => (
            <Button key={th} size="sm" variant={theme === th ? "default" : "outline"} onClick={() => setTheme(th)}>
              {th === "light" ? "Light Theme" : "Dark Theme"}
            </Button>
          ))}
          {(["login", "student", "parent", "teacher", "employee"] as const).map((rk) => (
            <Button key={rk} size="sm" variant={routeKey === rk ? "default" : "outline"} onClick={() => setRouteKey(rk)}>
              {rk}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {activeCard ? (
          <div
            className="mx-auto max-w-sm rounded-3xl border-4 p-4 shadow-sm"
            style={{
              backgroundColor: activeCard.backgroundColor,
              color: activeCard.textColor,
              borderColor: activeCard.primaryColor,
            }}
          >
            <div className="mb-3 flex items-center justify-between border-b pb-2">
              <div className="flex items-center gap-2">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: activeCard.primaryColor }}
                >
                  {activeCard.shortName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-bold leading-tight">{activeCard.appName}</p>
                  <p className="text-[11px] opacity-75">{activeCard.title}</p>
                </div>
              </div>
              <Badge variant="outline">{platform === "ANDROID" ? "APK" : "Safari PWA"}</Badge>
            </div>
            <p className="mb-3 text-xs opacity-80">{activeCard.subtitle}</p>
            <div className="space-y-2">
              {activeCard.highlights.map((h) => (
                <div key={h.label} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                  <span className="opacity-75">{h.label}</span>
                  <span className="font-semibold">{h.value}</span>
                </div>
              ))}
            </div>
            {activeCard.navigationTabs.length > 0 ? (
              <div className="mt-4 grid grid-cols-5 gap-1 border-t pt-2 text-center text-[10px]">
                {activeCard.navigationTabs.map((tab, i) => (
                  <span
                    key={tab}
                    className={i === 0 ? "font-bold" : "opacity-70"}
                    style={i === 0 ? { color: activeCard.primaryColor } : undefined}
                  >
                    {tab}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function AndroidBuildPanel({ applicationId }: { applicationId: string }) {
  const { detail, error, setError, reload } = useSchoolAppDetail(applicationId);
  const [signingInfo, setSigningInfo] = useState<{
    signingKey: { provider: string; certificateFingerprint: string; maskedKeyRef: string; ownershipDocumented: boolean } | null;
  } | null>(null);
  const [validation, setValidation] = useState<{
    checks: Array<{ key: string; label: string; passed: boolean; detail: string }>;
  } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/v1/platform/mobile-apps/${applicationId}/signing`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: typeof signingInfo } | null) => {
        if (json?.data) setSigningInfo(json.data);
      })
      .catch(() => undefined);
  }, [applicationId]);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!detail) return <InlineAlert>Loading Android configuration...</InlineAlert>;

  async function runAction(action: string, url: string, body?: Record<string, unknown>) {
    setBusy(action);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = (await response.json()) as { data?: unknown; error?: { message: string } };
      if (!response.ok) throw new Error(json.error?.message ?? `Failed to ${action}.`);
      if (json.data && typeof json.data === "object") {
        const result = json.data as Record<string, unknown>;
        if (result.dispatchStatus === "FAILED_DEPENDENCY" || result.status === "FAILED") {
          const reason = typeof result.failureReason === "string" ? result.failureReason : null;
          throw new Error(reason ?? `The ${action.toLowerCase()} could not start because its build queue is unavailable.`);
        }
      }
      if (action === "validate" && json.data && typeof json.data === "object" && "checks" in json.data) {
        setValidation(json.data as typeof validation);
      } else {
        setNotice(`${action} succeeded.`);
      }
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action}.`);
    } finally {
      setBusy(null);
    }
  }

  async function confirmSigningOwnership() {
    setBusy("Confirm signing ownership");
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/v1/platform/mobile-apps/${applicationId}/signing`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider: "LOCAL_VPS", rotate: false, ownershipConfirmed: true, reason: "Authorized administrator confirmed the verified certificate belongs to this school's application." }),
      });
      const json = (await response.json()) as {
        data?: typeof signingInfo;
        error?: { message?: string };
      };
      if (!response.ok || !json.data) throw new Error(json.error?.message ?? "The signing identity could not be confirmed.");
      setSigningInfo(json.data);
      setNotice("Ownership confirmation was recorded for the verified signing certificate.");
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The signing identity could not be confirmed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      {notice ? <InlineAlert variant="success">{notice}</InlineAlert> : null}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Android Identity & APK Build Engine</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Package Identifier (Immutable)</p>
              <p className="mt-1 font-mono text-xs">{detail.identifier?.androidPackage ?? "Pending"}</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Version / Code</p>
              <p className="mt-1 font-semibold">
                {detail.configuration?.applicationVersion ?? "1.0.0"} · {detail.configuration?.androidVersionCode ?? 1}
              </p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Signing Fingerprint</p>
              <p className="mt-1 truncate font-mono text-xs">
                {signingInfo?.signingKey?.certificateFingerprint ??
                  detail.signingKeys?.[0]?.certificateFingerprint ??
                  "Provisioning required"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy !== null} onClick={() => void runAction("validate", `/api/v1/platform/mobile-apps/${applicationId}/validate`)}>
              Run Readiness Validation
            </Button>
            <Button variant="outline" disabled={busy !== null} onClick={() => void runAction("Queue APK Build", `/api/v1/platform/mobile-apps/${applicationId}/build-android`)}>
              Queue Android APK Build
            </Button>
            {signingInfo?.signingKey && !signingInfo.signingKey.ownershipDocumented && <Button variant="ghost" disabled={busy !== null} onClick={() => void confirmSigningOwnership()}>
              Confirm verified signing ownership
            </Button>}
          </div>
          <p className="text-xs text-muted-foreground">A signing identity is recorded only after the configured keystore produces an APK whose certificate, package, and version metadata are verified. Configure signing secrets and the keystore through the deployment secret store.</p>
        </CardContent>
      </Card>

      {validation ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Validation Checklist</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {validation.checks.map((c) => (
              <div key={c.key} className="flex items-center justify-between rounded-md border p-2.5">
                <div>
                  <p className="font-semibold">{c.label}</p>
                  <p className="text-muted-foreground">{c.detail}</p>
                </div>
                <Badge variant={c.passed ? "default" : "destructive"}>{c.passed ? "PASS" : "BLOCKED"}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Android Builds</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {detail.androidBuilds.length === 0 ? (
            <p className="text-sm text-muted-foreground">No Android builds queued yet.</p>
          ) : (
            detail.androidBuilds.map((b) => (
              <div key={b.id} className="space-y-2 rounded-md border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs">{b.id}</span>
                  <Badge variant={b.status === "COMPLETED" ? "default" : b.status === "FAILED" ? "destructive" : "secondary"}>
                    {b.status}
                  </Badge>
                </div>
                <BuildStatusTimeline status={b.status} />
                {b.artifacts?.map((a) => (
                  <APKArtifactCard key={a.id} artifact={a} buildId={b.id} />
                ))}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function PWAConfigurationPanel({ applicationId }: { applicationId: string }) {
  const { detail, error, setError, reload } = useSchoolAppDetail(applicationId);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!detail) return <InlineAlert>Loading iPhone PWA configuration...</InlineAlert>;

  const scope = detail.pwaManifest?.scope ?? `/app/${detail.school.slug}/`;

  async function regeneratePwa() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/v1/platform/mobile-apps/${applicationId}/generate-pwa`, {
        method: "POST",
      });
      const json = (await response.json()) as { error?: { message: string } };
      if (!response.ok) throw new Error(json.error?.message ?? "Failed to generate iPhone PWA.");
      setNotice("iPhone Web App Manifest, icons, and isolated service worker refreshed.");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate PWA.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {notice ? <InlineAlert variant="success">{notice}</InlineAlert> : null}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">iPhone Safari Installable PWA</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Application Scope & Start URL</p>
              <p className="mt-1 font-mono text-xs">{scope}launch</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Asset Revision</p>
              <p className="mt-1 font-semibold">
                {detail.pwaManifest ? `v${detail.pwaManifest.assetVersion}` : "Not generated yet"}
              </p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Each school receives its own isolated scope and Service Worker cache (`arclivo-pwa-{detail.school.slug}-*`). Auth tokens, private documents, and API responses are excluded from offline caches.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void regeneratePwa()}>
              {busy ? "Generating PWA..." : "Generate / Refresh iPhone PWA"}
            </Button>
            {detail.pwaManifest ? (
              <>
                <Button asChild variant="outline">
                  <a href={scope} target="_blank" rel="noreferrer">Open School PWA Shell</a>
                </Button>
                <Button asChild variant="ghost">
                  <a href={`${scope}manifest.webmanifest`} target="_blank" rel="noreferrer">Inspect Manifest JSON</a>
                </Button>
              </>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ApplicationVersionCard({ applicationId }: { applicationId: string }) {
  const { detail, error, setError, reload } = useSchoolAppDetail(applicationId);
  const [draftVersionName, setDraftVersionName] = useState<string | null>(null);
  const [draftApiBaseUrl, setDraftApiBaseUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (error) return <InlineAlert variant="error">{error}</InlineAlert>;
  if (!detail) return <InlineAlert>Loading version configuration...</InlineAlert>;

  const versionName = draftVersionName ?? detail.configuration?.applicationVersion ?? "1.0.0";
  const apiBaseUrl = draftApiBaseUrl ?? detail.configuration?.apiBaseUrl ?? "";

  async function bumpVersion(incrementVersionCode: boolean) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/platform/mobile-apps/${applicationId}/configuration`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          applicationVersion: versionName,
          apiBaseUrl,
          incrementVersionCode,
        }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Failed to update version configuration.");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Application Version & API Endpoint</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-medium">Semantic Version</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2 font-mono"
                value={versionName}
                onChange={(e) => setDraftVersionName(e.target.value)}
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium">API Base URL</span>
              <input
                className="w-full rounded-md border bg-background px-3 py-2 font-mono"
                value={apiBaseUrl}
                onChange={(e) => setDraftApiBaseUrl(e.target.value)}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={saving} onClick={() => void bumpVersion(false)}>
              Save Endpoint Config
            </Button>
            <Button variant="outline" disabled={saving} onClick={() => void bumpVersion(true)}>
              Create Next Version Code Snapshot
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Immutable Version Snapshots</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {detail.versions.map((v) => (
            <div key={v.id} className="flex items-center justify-between rounded-md border p-2.5">
              <span>
                v{v.versionName} · Code {v.versionCode} (Brand rev {v.brandingVersion})
              </span>
              <span className="text-muted-foreground">{new Date(v.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {detail.buildLogs ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Build Logs</CardTitle>
          </CardHeader>
          <CardContent>
            <BuildLogViewer logs={detail.buildLogs} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
