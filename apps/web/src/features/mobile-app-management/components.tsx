"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Smartphone } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { QR_INSTALL_PATHS, type QrPurpose } from "@arclivo/app-generator/qr-codes";
import type { InstallationDevice } from "@arclivo/app-generator/installation";
import { CopyDownloadLink } from "./CopyDownloadLink";

export function IPhoneInstallButton({
  href = "/download-app/iphone",
  label = "Install for iPhone",
  subtitle = "Install using Safari",
}: {
  href?: string;
  label?: string;
  subtitle?: string;
}) {
  return (
    <Link
      href={href}
      className="mt-5 flex min-h-14 flex-col items-center justify-center rounded-xl bg-black px-5 py-2 font-semibold text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-600 focus:ring-offset-2"
    >
      <span className="flex items-center">
        <Smartphone aria-hidden="true" className="mr-2 size-5" />
        {label}
      </span>
      <span className="text-[11px] font-normal text-slate-300">{subtitle}</span>
    </Link>
  );
}

export function DeviceRecommendation({ device }: { device: InstallationDevice }) {
  if (device === "android") {
    return (
      <p className="mb-4 text-center text-sm font-medium">
        For this Android device, choose Download for Android below. · इस Android डिवाइस के लिए नीचे Download for Android चुनें।
      </p>
    );
  }
  if (device === "iphone" || device === "ipad") {
    return (
      <p className="mb-4 text-center text-sm font-medium">
        For iPhone &amp; iPad, open Safari and choose Install for iPhone below. · iPhone/iPad पर Safari में Install for iPhone चुनें।
      </p>
    );
  }
  if (device === "desktop") {
    return (
      <p className="mb-4 text-center text-sm text-muted-foreground">
        Select your phone platform below or scan the QR code from your mobile camera.
      </p>
    );
  }
  return null;
}

export function AndroidInstallationGuide({ downloadAvailable }: { downloadAvailable: boolean }) {
  const steps = [
    "Tap Download for Android.",
    "Wait for the APK download to complete.",
    "Open the downloaded APK.",
    "Review Android's installation confirmation.",
    "If prompted, authorize installation for this trusted browser only.",
    "Confirm installation, then revoke that browser permission afterward if it is no longer needed.",
    "Open the school application and sign in using your school-issued account.",
  ];
  return (
    <section className="rounded-xl border p-4 text-sm">
      <h2 className="font-semibold">Android installation steps</h2>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {!downloadAvailable ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Android application is not published yet. Contact your school office.
        </p>
      ) : null}
    </section>
  );
}

export function IPhoneInstallationGuide({ pwaStartUrl }: { pwaStartUrl: string | null }) {
  const steps = [
    "Open the approved school web application in Safari.",
    "Tap Share in Safari's toolbar.",
    "Choose Add to Home Screen.",
    "Keep Open as Web App enabled and confirm Add.",
    "Launch the school icon from your Home Screen and sign in.",
  ];
  return (
    <section className="rounded-xl border p-4 text-sm">
      <h2 className="font-semibold">iPhone Safari installation steps</h2>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {pwaStartUrl ? (
        <a href={pwaStartUrl} className="mt-3 inline-block font-medium text-indigo-600 underline">
          Open school web application
        </a>
      ) : null}
    </section>
  );
}

export function ApplicationQRCode({
  qrImageUrl = "/api/v1/public/school-app/qr",
  title = "Scan with your phone",
  downloadLinksEnabled = false,
}: {
  qrImageUrl?: string;
  title?: string;
  downloadLinksEnabled?: boolean;
}) {
  const [purpose, setPurpose] = useState<QrPurpose>("general");
  return (
    <div className="space-y-3 text-center">
      <p className="text-sm font-medium">{title}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={downloadLinksEnabled ? `/api/v1/school/mobile-app/print?purpose=${purpose}&format=png` : qrImageUrl}
        alt={`QR code for ${QR_INSTALL_PATHS[purpose]}`}
        width={160}
        height={160}
        className="mx-auto rounded-lg border bg-white p-1"
      />
      {downloadLinksEnabled ? (
        <div className="space-y-2 text-xs">
          <div className="flex justify-center gap-1.5">
            {(["general", "android", "iphone"] as const).map((p) => (
              <Button key={p} size="sm" variant={purpose === p ? "default" : "outline"} onClick={() => setPurpose(p)}>
                {p}
              </Button>
            ))}
          </div>
          <div className="flex justify-center gap-3 underline">
            <a href={`/api/v1/school/mobile-app/print?purpose=${purpose}&format=png`}>Download PNG</a>
            <a href={`/api/v1/school/mobile-app/print?purpose=${purpose}&format=svg`}>Download SVG</a>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ApplicationDownloadPoster() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Printable A4 Notice-Board Poster</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          Generates a print-ready A4 PDF poster featuring your school emblem, verified download QR code, Android &amp; iPhone installation guidance, and support contact.
        </p>
        <Button asChild>
          <a href="/api/v1/school/mobile-app/print?format=pdf">Download A4 Poster (PDF)</a>
        </Button>
      </CardContent>
    </Card>
  );
}

const RELEASE_STAGE_LIST = [
  "DRAFT",
  "BUILD_REQUIRED",
  "VALIDATING",
  "PENDING_APPROVAL",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
] as const;

export function ReleaseStatusTimeline({ status }: { status: string }) {
  const currentIdx = RELEASE_STAGE_LIST.indexOf(status as (typeof RELEASE_STAGE_LIST)[number]);
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label={`Release status ${status}`}>
      {RELEASE_STAGE_LIST.map((stage, idx) => (
        <span
          key={stage}
          className={
            currentIdx >= idx
              ? "rounded border border-primary/40 bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary"
              : "rounded border px-2 py-0.5 text-[11px] text-muted-foreground"
          }
        >
          {stage}
        </span>
      ))}
      {["SUPERSEDED", "WITHDRAWN", "FAILED"].includes(status) ? (
        <Badge variant={status === "FAILED" ? "destructive" : "secondary"}>{status}</Badge>
      ) : null}
    </div>
  );
}

export function ReleaseApprovalDialog({
  releaseId,
  lockVersion,
  platform,
  onCompleted,
}: {
  releaseId: string;
  lockVersion: number;
  platform: string;
  onCompleted: () => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function approve(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/platform/mobile-apps/releases/${releaseId}/approve`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ expectedLockVersion: lockVersion, note: note.trim() || undefined }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Release approval failed.");
      await onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Release approval failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void approve(e)} className="space-y-3 rounded-lg border p-3 text-sm">
      <p className="font-medium">Approve {platform} release</p>
      {error ? <InlineAlert variant="error">{error}</InlineAlert> : null}
      <input
        className="w-full rounded-md border bg-background px-3 py-2 text-sm"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Approval verification note (optional)"
      />
      <Button type="submit" disabled={busy}>
        {busy ? "Approving..." : "Confirm Release Approval"}
      </Button>
    </form>
  );
}

export function ApplicationUpdateDialog({
  currentVersion,
  latestVersion,
  releaseNotes,
  sizeBytes,
  updateRequired,
  downloadUrl,
  onDismiss,
}: {
  currentVersion: string;
  latestVersion: string;
  releaseNotes: string[];
  sizeBytes: number | null;
  updateRequired: boolean;
  downloadUrl: string;
  onDismiss?: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {updateRequired ? "Update required" : "Application update available"} · v{latestVersion}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          Installed: v{currentVersion} · Latest: v{latestVersion}
          {sizeBytes !== null ? ` · ${(sizeBytes / 1048576).toFixed(1)} MB` : ""}
        </p>
        {releaseNotes.length > 0 ? (
          <ul className="list-disc pl-5 text-xs">
            {releaseNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <a href={downloadUrl}>Update now</a>
          </Button>
          {!updateRequired && onDismiss ? (
            <Button variant="outline" onClick={onDismiss}>
              Later
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function SchoolAppSettings({
  applicationName,
  origin,
  androidVersion,
  iphoneVersion,
  releases,
}: {
  applicationName: string;
  origin: string | null;
  androidVersion: string | null;
  iphoneVersion: string | null;
  releases: Array<{ platform: string; status: string; version: string }>;
}) {
  const [requestType, setRequestType] = useState<"BRANDING_CHANGE" | "APPLICATION_UPDATE">("APPLICATION_UPDATE");
  const [summary, setSummary] = useState("");
  const [requestMsg, setRequestMsg] = useState<string | null>(null);
  const [requestErr, setRequestErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submitRequest(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setRequestMsg(null);
    setRequestErr(null);
    try {
      const res = await fetch("/api/v1/school/mobile-app/request-update", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestType, summary }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Request could not be logged.");
      setRequestMsg("Your school application request has been logged for platform release review.");
      setSummary("");
    } catch (err) {
      setRequestErr(err instanceof Error ? err.message : "Failed to submit request.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{applicationName} — Distribution & Installation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <Badge variant={androidVersion ? "default" : "secondary"}>
              Android: {androidVersion ?? "Unpublished"}
            </Badge>
            <Badge variant={iphoneVersion ? "default" : "secondary"}>
              iPhone PWA: {iphoneVersion ?? "Unpublished"}
            </Badge>
          </div>
          {origin ? (
            <div className="space-y-2 rounded-lg border p-3">
              <p className="font-medium">Verified public school URLs</p>
              <div className="flex flex-wrap items-center gap-3">
                <a className="font-mono text-xs underline" href={`${origin}/download-app`}>
                  {origin}/download-app
                </a>
                <CopyDownloadLink href={`${origin}/download-app`} />
              </div>
              <div className="flex flex-wrap gap-3 text-xs underline">
                {androidVersion ? <a href={`${origin}/download-app/android`}>Android installation guide</a> : null}
                {iphoneVersion ? <a href={`${origin}/download-app/iphone`}>iPhone installation guide</a> : null}
              </div>
            </div>
          ) : (
            <InlineAlert>
              Verify and activate a primary custom domain to publish public school app download links.
            </InlineAlert>
          )}
        </CardContent>
      </Card>

      {origin && (androidVersion || iphoneVersion) ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">School Installation QR Codes</CardTitle></CardHeader>
            <CardContent>
              <ApplicationQRCode title="Select download target & format" downloadLinksEnabled />
            </CardContent>
          </Card>
          <ApplicationDownloadPoster />
        </div>
      ) : null}

      <Card>
        <CardHeader><CardTitle className="text-base">Recent Releases</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {releases.length === 0 ? (
            <p className="text-muted-foreground">No releases recorded yet.</p>
          ) : (
            releases.map((r, idx) => (
              <div key={`${r.platform}-${r.version}-${idx}`} className="flex items-center justify-between rounded border px-3 py-2">
                <span>{r.platform} · v{r.version}</span>
                <Badge variant="outline">{r.status}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Request Branding Change or Application Update</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {requestMsg ? <InlineAlert variant="success">{requestMsg}</InlineAlert> : null}
          {requestErr ? <InlineAlert variant="error">{requestErr}</InlineAlert> : null}
          <form onSubmit={(e) => void submitRequest(e)} className="space-y-3">
            <select
              aria-label="Request category"
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as "BRANDING_CHANGE" | "APPLICATION_UPDATE")}
              className="rounded-md border bg-background px-3 py-2"
            >
              <option value="APPLICATION_UPDATE">Request application update</option>
              <option value="BRANDING_CHANGE">Request branding / icon change</option>
            </select>
            <textarea
              required
              minLength={5}
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe the requested logo, theme, or module update..."
              className="w-full rounded-md border bg-background px-3 py-2"
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={sending}>
                {sending ? "Submitting..." : "Submit Request"}
              </Button>
              <Button asChild variant="outline">
                <Link href="/portal/support/tickets/new">Open Support Ticket</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
