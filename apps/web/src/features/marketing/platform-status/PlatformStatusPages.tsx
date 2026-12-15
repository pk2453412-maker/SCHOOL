"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  HelpCircle,
  XCircle,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import type {
  PublicIncidentSummary,
  PublicPlatformStatusSnapshot,
  PublicServiceState,
} from "./status-types";

const STATE_VISUAL_MAP: Record<
  PublicServiceState | "NO_DATA",
  {
    label: string;
    badgeClass: string;
    barClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  OPERATIONAL: {
    label: "Operational",
    badgeClass: "border-[#BCE6CB] bg-[#ECFDF3] text-[#0F3B24]",
    barClass: "bg-[#15803D]",
    Icon: CheckCircle2,
  },
  DEGRADED: {
    label: "Degraded",
    badgeClass: "border-[#E3B252] bg-[#FFCB70]/35 text-[#3D2800]",
    barClass: "bg-[#D97706]",
    Icon: AlertTriangle,
  },
  PARTIAL_OUTAGE: {
    label: "Partial Outage",
    badgeClass: "border-[#F59E0B] bg-[#FEF3C7] text-[#78350F]",
    barClass: "bg-[#EA580C]",
    Icon: AlertTriangle,
  },
  MAJOR_OUTAGE: {
    label: "Major Outage",
    badgeClass: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
    barClass: "bg-[#DC2626]",
    Icon: XCircle,
  },
  MAINTENANCE: {
    label: "Maintenance",
    badgeClass: "border-[#93C5FD] bg-[#EFF6FF] text-[#1E3A8A]",
    barClass: "bg-[#2563EB]",
    Icon: CalendarClock,
  },
  UNKNOWN: {
    label: "Unknown / Stale",
    badgeClass: "border-[#C5C4BA] bg-[#EFEDE6] text-[#161B22]",
    barClass: "bg-[#6B7280]",
    Icon: HelpCircle,
  },
  NOT_MONITORED: {
    label: "Not Monitored",
    badgeClass: "border-[#DCDCD5] bg-[#FAF9F5] text-[#565D69]",
    barClass: "bg-[#D1D5DB]",
    Icon: Clock,
  },
  NO_DATA: {
    label: "No Telemetry Sample",
    badgeClass: "border-[#DCDCD5] bg-[#FAF9F5] text-[#565D69]",
    barClass: "bg-[#E5E7EB]",
    Icon: Clock,
  },
};

export function PlatformStatusOverviewClient({
  snapshot,
}: {
  snapshot: PublicPlatformStatusSnapshot;
}) {
  const { pick } = useMarketingLocale();
  const [windowKey, setWindowKey] = useState<"24h" | "7d" | "30d">("24h");

  const overallMeta = STATE_VISUAL_MAP[snapshot.overallState];
  const OverallIcon = overallMeta.Icon;
  const activeBars = snapshot.historyByWindow[windowKey];

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[{ label: "Home", href: "/" }, { label: "Platform Status" }]}
            />
            <Link
              href="/status/incidents"
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white"
            >
              Incident Archive <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                TRANSPARENCY BY DESIGN · REAL OBSERVED TELEMETRY
              </span>
              <h1 className="marketing-hero-h1-compact text-[#161B22]">
                {pick({
                  en: "Platform Service Status.",
                  hi: "प्लेटफ़ॉर्म सेवा स्थिति एवं निगरानी।",
                })}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[#565D69]">
                {snapshot.monitoringHonestyNotice}
              </p>
            </div>

            <div className="rounded-[4px] border border-[#161B22] bg-[#FAF9F5] p-5 lg:col-span-4 space-y-2">
              <p className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                Overall Observed Classification
              </p>
              <div className="flex items-center gap-2.5">
                <OverallIcon className="size-5 shrink-0 text-[#161B22]" aria-hidden="true" />
                <span
                  className={cn(
                    "inline-block rounded-[2px] border px-2.5 py-0.5 font-mono text-xs font-semibold",
                    overallMeta.badgeClass,
                  )}
                >
                  {overallMeta.label}
                </span>
              </div>
              <p className="font-mono text-[11px] text-[#565D69]">
                Evaluated: {snapshot.generatedAt}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14 space-y-10">
        {/* Service Group Ledger */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="marketing-h3 text-[#161B22]">Monitored Public Service Components</h2>
            <span className="font-mono text-[11px] text-[#565D69]">
              Accessible shape + text indicators (never color-only)
            </span>
          </div>

          <div className="divide-y divide-[#DCDCD5] rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF]">
            {snapshot.services.map((svc) => {
              const meta = STATE_VISUAL_MAP[svc.state];
              const Icon = meta.Icon;
              return (
                <div
                  key={svc.serviceKey}
                  className="grid gap-4 p-5 md:grid-cols-12 md:items-center text-xs"
                >
                  <div className="md:col-span-4 space-y-1">
                    <h3 className="text-sm font-semibold text-[#161B22]">{svc.displayName}</h3>
                    <p className="text-[#565D69]">{svc.description}</p>
                  </div>

                  <div className="md:col-span-5 space-y-1">
                    <p className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                      Source: {svc.observationSource}
                    </p>
                    <p className="text-[#565D69] leading-relaxed">{svc.observedDetail}</p>
                    {svc.lastCheckedAt ? (
                      <p className="font-mono text-[10px] text-[#565D69]">
                        Last check: {svc.lastCheckedAt}
                        {svc.responseTimeMs !== null ? ` · ${svc.responseTimeMs}ms` : ""}
                      </p>
                    ) : null}
                  </div>

                  <div className="md:col-span-3 md:text-right">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[11px] font-semibold",
                        meta.badgeClass,
                      )}
                    >
                      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Historical Availability Visualization (Never fills missing gaps with fake 99.9%) */}
        <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                Observed Historical Telemetry Intervals
              </h2>
              <p className="text-xs text-[#565D69]">
                Unrecorded intervals appear clearly gray as “No Telemetry Sample”—gaps are never backfilled as 100% uptime.
              </p>
            </div>
            <div className="flex gap-1.5" role="group" aria-label="Availability history window">
              {(["24h", "7d", "30d"] as const).map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => setWindowKey(win)}
                  className={cn(
                    "cursor-pointer rounded-[3px] border px-3 py-1 font-mono text-xs font-semibold",
                    windowKey === win
                      ? "border-[#161B22] bg-[#161B22] text-white"
                      : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22]",
                  )}
                >
                  {win}
                </button>
              ))}
            </div>
          </div>

          <div
            className="flex gap-1 h-8 items-stretch"
            role="img"
            aria-label={`Availability interval timeline for last ${windowKey}`}
          >
            {activeBars.map((bar, idx) => {
              const barMeta = STATE_VISUAL_MAP[bar.state];
              return (
                <div
                  key={idx}
                  title={`${bar.slotLabel}: ${barMeta.label} (${bar.observedSamples} sample(s))`}
                  className={cn("flex-1 rounded-[2px]", barMeta.barClass)}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#565D69]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[1px] bg-[#15803D]" /> Operational
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[1px] bg-[#D97706]" /> Degraded
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[1px] bg-[#DC2626]" /> Outage
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[1px] bg-[#2563EB]" /> Maintenance
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[1px] bg-[#E5E7EB]" /> No Telemetry Sample
            </span>
          </div>
        </div>

        {/* Active Incidents & Scheduled Maintenance */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-3">
            <h2 className="marketing-font-display text-lg font-semibold text-[#161B22]">
              Active Public Incidents
            </h2>
            {snapshot.activeIncidents.length === 0 ? (
              <p className="text-xs text-[#565D69]">
                {snapshot.publicStatusEnabled && snapshot.databaseConnected
                  ? "Zero active published incidents reported in PlatformIncident."
                  : "Public incident feed activates automatically once status database telemetry (`PUBLIC_STATUS_ENABLED=true`) is commissioned."}
              </p>
            ) : (
              <div className="space-y-3">
                {snapshot.activeIncidents.map((inc) => (
                  <Link
                    key={inc.id}
                    href={`/status/incidents/${inc.slug}`}
                    className="block rounded-[3px] border border-[#F59E0B] bg-[#FEF3C7]/40 p-3.5 text-xs"
                  >
                    <p className="font-semibold text-[#161B22]">{inc.title}</p>
                    <p className="mt-1 text-[#565D69]">{inc.publicSummary}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-3">
            <h2 className="marketing-font-display text-lg font-semibold text-[#161B22]">
              Scheduled Maintenance Windows
            </h2>
            {snapshot.scheduledMaintenance.length === 0 ? (
              <p className="text-xs text-[#565D69]">
                No upcoming published maintenance announcements currently scheduled.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                {snapshot.scheduledMaintenance.map((m) => (
                  <div key={m.id} className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3">
                    <p className="font-semibold text-[#161B22]">{m.title}</p>
                    <p className="text-[#565D69]">{m.description}</p>
                    <p className="mt-1 font-mono text-[10px] text-[#3156D8]">
                      {m.plannedStart} → {m.plannedEnd} ({m.timezoneLabel})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

export function IncidentArchiveClient({
  incidents,
}: {
  incidents: readonly PublicIncidentSummary[];
}) {
  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Platform Status", href: "/status" },
              { label: "Incidents" },
            ]}
          />
          <h1 className="mt-4 marketing-section-h2 text-[#161B22]">
            Published Incident Archive
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#565D69]">
            Chronological log of formally published PlatformIncident notices. Zero synthetic or fabricated historical disruptions are displayed.
          </p>
        </div>
      </section>

      <section className="marketing-container py-10">
        {incidents.length === 0 ? (
          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-8 text-sm text-[#565D69]">
            <Activity className="mb-3 size-5 text-[#3156D8]" aria-hidden="true" />
            <p>No published historical incidents exist in this environment.</p>
            <Link href="/status" className="mt-4 inline-block text-xs font-semibold text-[#3156D8] hover:underline">
              ← Return to Service Status Overview
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {incidents.map((inc) => (
              <Link
                key={inc.id}
                href={`/status/incidents/${inc.slug}`}
                className="block rounded-[4px] border border-[#DCDCD5] bg-white p-6 hover:border-[#3156D8]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                    {inc.title}
                  </h2>
                  <span className="font-mono text-xs text-[#3156D8]">
                    {inc.status} · {inc.severity}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#565D69]">{inc.publicSummary}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export function IncidentDetailClient({ incident }: { incident: PublicIncidentSummary }) {
  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Platform Status", href: "/status" },
              { label: "Incidents", href: "/status/incidents" },
              { label: incident.title },
            ]}
          />
          <div className="mt-4 space-y-2">
            <span className="font-mono text-xs font-semibold uppercase text-[#3156D8]">
              {incident.status} · Detected {incident.detectedAt}
            </span>
            <h1 className="marketing-section-h2 text-[#161B22]">{incident.title}</h1>
            <p className="max-w-3xl text-base text-[#565D69]">{incident.publicSummary}</p>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 space-y-6">
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-6 space-y-4">
          <h2 className="marketing-font-display text-base font-semibold text-[#161B22]">
            Published Timeline Updates
          </h2>
          {incident.updates.map((upd) => (
            <div key={upd.id} className="border-b border-[#DCDCD5] pb-3 last:border-b-0 text-xs">
              <p className="font-mono font-semibold text-[#3156D8]">
                {upd.status} · {upd.createdAt}
              </p>
              <p className="mt-1 text-[#161B22]">{upd.publicText}</p>
            </div>
          ))}
        </div>
        <Link href="/status/incidents" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3156D8]">
          <ArrowLeft className="size-3.5" /> Back to Incident Archive
        </Link>
      </section>
    </main>
  );
}
