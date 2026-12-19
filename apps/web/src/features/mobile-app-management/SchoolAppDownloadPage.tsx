import Link from "next/link";
import { AndroidDownloadButton } from "./AndroidDownloadButton";
import {
  ApplicationQRCode,
  DeviceRecommendation,
  IPhoneInstallButton,
} from "./components";
import { detectInstallationDevice } from "@arclivo/app-generator/installation";
import type { PublicSchoolApplication } from "@/server/mobile-app-distribution.service";

function formatSize(bytes: bigint | null): string {
  if (bytes === null) return "Size unavailable";
  return `${(Number(bytes) / 1024 / 1024).toFixed(1)} MB`;
}

function formatReleaseDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function normalizeReleaseNotes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 6);
}

export function SchoolAppDownloadPage({
  app,
  origin,
  userAgent,
}: {
  app: PublicSchoolApplication;
  origin: string;
  userAgent: string;
}) {
  const device = detectInstallationDevice(userAgent);
  return (
    <main
      className="min-h-screen bg-slate-50 px-4 py-10 text-slate-950 dark:bg-slate-950 dark:text-white"
      style={{ backgroundColor: app.theme?.background, color: app.theme?.text }}
    >
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 text-center">
          {app.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={app.logoUrl} alt={`${app.schoolName} emblem`} width={64} height={64} className="mx-auto mb-4 rounded-lg" />
          ) : null}
          <p
            className="mb-2 text-sm font-semibold uppercase tracking-widest text-indigo-600"
            style={{ color: app.theme?.primary }}
          >
            {app.schoolName}
          </p>
          <h1 className="text-3xl font-bold sm:text-4xl">Download {app.applicationName}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600 dark:text-slate-300">
            {app.description ?? "Access your school securely from your phone. · अपने फ़ोन से सुरक्षित रूप से स्कूल पोर्टल खोलें।"}
          </p>
        </header>

        <DeviceRecommendation device={device} />

        <section className="grid gap-4 md:grid-cols-2" aria-label="Installation options">
          <article className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-semibold">Android</h2>
            <p className="mt-1 text-sm text-slate-500">Direct APK download</p>
            {app.androidReleaseId ? (
              <AndroidDownloadButton />
            ) : (
              <p className="mt-5 rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800">
                Android application unavailable. Contact your school.
              </p>
            )}
            <p className="mt-4 text-sm">Current version: {app.androidVersion ?? "Unavailable"}</p>
            <p className="text-sm">Download size: {formatSize(app.androidSizeBytes)}</p>
            {formatReleaseDate(app.androidPublishedAt) ? (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Released: {formatReleaseDate(app.androidPublishedAt)}
              </p>
            ) : null}
            {normalizeReleaseNotes(app.androidReleaseNotes).length > 0 ? (
              <div className="mt-3 text-sm">
                <p className="font-medium">What&apos;s new</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
                  {normalizeReleaseNotes(app.androidReleaseNotes).map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Link className="mt-3 inline-block text-sm font-medium text-indigo-600 underline" href="/download-app/android">
              Android installation instructions (EN / हिन्दी)
            </Link>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-semibold">iPhone &amp; iPad</h2>
            <p className="mt-1 text-sm text-slate-500">Install using Safari</p>
            {app.iphoneReleaseId && app.pwaStartUrl ? (
              <IPhoneInstallButton href="/download-app/iphone" label="Install for iPhone" subtitle="Install using Safari" />
            ) : (
              <p className="mt-5 rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800">
                iPhone application unavailable. Contact your school.
              </p>
            )}
            <p className="mt-4 text-sm">Current version: {app.iphoneVersion ?? "Unavailable"}</p>
            {formatReleaseDate(app.iphonePublishedAt) ? (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Released: {formatReleaseDate(app.iphonePublishedAt)}
              </p>
            ) : null}
            {normalizeReleaseNotes(app.iphoneReleaseNotes).length > 0 ? (
              <div className="mt-3 text-sm">
                <p className="font-medium">What&apos;s new</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
                  {normalizeReleaseNotes(app.iphoneReleaseNotes).map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {app.pwaStartUrl ? (
              <a
                className="mt-3 inline-block text-sm font-medium text-indigo-600 underline"
                href={new URL(app.pwaStartUrl, origin).toString()}
              >
                Open school web application
              </a>
            ) : null}
          </article>
        </section>

        {app.features.length > 0 ? (
          <section className="mt-6" aria-label="Available features">
            <h2 className="font-semibold">Available features</h2>
            <p className="mt-2 capitalize">{app.features.join(" · ")}</p>
          </section>
        ) : null}

        {device === "desktop" ? (
          <section className="mt-8" aria-label="Open on your phone">
            <ApplicationQRCode title="Scan with your phone camera to open this page" />
          </section>
        ) : null}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold">Before you install</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            The application remains protected by your school-issued sign-in. Android menus and installation availability vary by device, manufacturer, administrator policy, and Android version. Never disable Play Protect or bypass an operating-system warning.
          </p>
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            {app.supportEmail ? <a className="underline" href={`mailto:${app.supportEmail}`}>Contact support</a> : null}
            {app.supportPhone ? <span>School phone: {app.supportPhone}</span> : null}
            {app.privacyPolicyUrl ? <a className="underline" href={app.privacyPolicyUrl}>Privacy policy</a> : null}
            {app.termsUrl ? <a className="underline" href={app.termsUrl}>Terms</a> : null}
          </div>
        </section>

        {app.poweredByEnabled ? (
          <p className="mt-8 text-center text-xs text-slate-500">Powered by ArclivoLabs</p>
        ) : null}
      </div>
    </main>
  );
}
