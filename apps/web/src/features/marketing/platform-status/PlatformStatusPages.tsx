"use client";
import { StartPanel } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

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
    badgeClass: "border-[#C5C4BA] bg-[#EFEDE6] text-[#081B38]",
    barClass: "bg-[#6B7280]",
    Icon: HelpCircle,
  },
  NOT_MONITORED: {
    label: "Not Monitored",
    badgeClass: "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]",
    barClass: "bg-[#D1D5DB]",
    Icon: Clock,
  },
  NO_DATA: {
    label: "No Telemetry Sample",
    badgeClass: "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]",
    barClass: "bg-[#E5E7EB]",
    Icon: Clock,
  },
};

export function PlatformStatusOverviewClient({
  snapshot,
}: {
  snapshot: PublicPlatformStatusSnapshot;
}) {
  const [windowKey, setWindowKey] = useState<"24h" | "7d" | "30d">("24h");

  const overallMeta = STATE_VISUAL_MAP[snapshot.overallState];
  const OverallIcon = overallMeta.Icon;
  const activeBars = snapshot.historyByWindow[windowKey];

  return (
    <main id="main-content" className={s.page}>
      <StartPanel
        en={[
          "Platform status",
          "How our services",
          "are running.",
          snapshot.monitoringHonestyNotice,
        ]}
        hi={["सिस्टम की स्थिति", "सेवाओं की", "वर्तमान स्थिति।", snapshot.monitoringHonestyNotice]}
      >
        <div className={s.session}>
          {" "}
          <p className="font-mono text-[10px] font-semibold text-[#475467] uppercase">
            Current status
          </p>
          <div className="flex items-center gap-2.5">
            <OverallIcon className="size-5 shrink-0 text-[#081B38]" aria-hidden="true" />
            <span
              className={cn(
                "inline-block rounded-[2px] border px-2.5 py-0.5 font-mono text-xs font-semibold",
                overallMeta.badgeClass,
              )}
            >
              {overallMeta.label}
            </span>
          </div>
          <p className="font-mono text-[11px] text-[#475467]">Evaluated: {snapshot.generatedAt}</p>
          <Link
            href="/status/incidents"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#081B38] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#081B38] hover:bg-[#081B38] hover:text-white"
          >
            Incident Archive <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </StartPanel>{" "}
      <section className="marketing-container space-y-10 py-10 lg:py-14">
        {/* Service Group Ledger */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="marketing-h3 text-[#081B38]">Services</h2>
            <span className="font-mono text-[11px] text-[#475467]">Latest checks</span>
          </div>

          <div className="divide-y divide-[#E4E7EC] rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF]">
            {snapshot.services.map((svc) => {
              const meta = STATE_VISUAL_MAP[svc.state];
              const Icon = meta.Icon;
              return (
                <div
                  key={svc.serviceKey}
                  className="grid gap-4 p-5 text-xs md:grid-cols-12 md:items-center"
                >
                  <div className="space-y-1 md:col-span-4">
                    <h3 className="text-sm font-semibold text-[#081B38]">{svc.displayName}</h3>
                    <p className="text-[#475467]">{svc.description}</p>
                  </div>

                  <div className="space-y-1 md:col-span-5">
                    <p className="font-mono text-[10px] font-semibold text-[#1746D1] uppercase">
                      Source: {svc.observationSource}
                    </p>
                    <p className="leading-relaxed text-[#475467]">{svc.observedDetail}</p>
                    {svc.lastCheckedAt ? (
                      <p className="font-mono text-[10px] text-[#475467]">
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
        <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="marketing-font-display text-lg font-semibold text-[#081B38]">
                Recent availability
              </h2>
              <p className="text-xs text-[#475467]">
                Unrecorded intervals appear clearly gray as “No Telemetry Sample”—gaps are never
                backfilled as 100% uptime.
              </p>
            </div>
            <div className="flex gap-1.5" role="group" aria-label="Availability history window">
              {(["24h", "7d", "30d"] as const).map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => setWindowKey(win)}
                  className={cn(
                    "cursor-pointer rounded-xl border px-3 py-1 font-mono text-xs font-semibold",
                    windowKey === win
                      ? "border-[#081B38] bg-[#081B38] text-white"
                      : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38]",
                  )}
                >
                  {win}
                </button>
              ))}
            </div>
          </div>

          <div
            className="flex h-8 items-stretch gap-1"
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

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#475467]">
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
          <div className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6">
            <h2 className="marketing-font-display text-lg font-semibold text-[#081B38]">
              Active Public Incidents
            </h2>
            {snapshot.activeIncidents.length === 0 ? (
              <p className="text-xs text-[#475467]">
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
                    className="block rounded-xl border border-[#F59E0B] bg-[#FEF3C7]/40 p-3.5 text-xs"
                  >
                    <p className="font-semibold text-[#081B38]">{inc.title}</p>
                    <p className="mt-1 text-[#475467]">{inc.publicSummary}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6">
            <h2 className="marketing-font-display text-lg font-semibold text-[#081B38]">
              Scheduled Maintenance Windows
            </h2>
            {snapshot.scheduledMaintenance.length === 0 ? (
              <p className="text-xs text-[#475467]">
                No upcoming published maintenance announcements currently scheduled.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                {snapshot.scheduledMaintenance.map((m) => (
                  <div key={m.id} className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                    <p className="font-semibold text-[#081B38]">{m.title}</p>
                    <p className="text-[#475467]">{m.description}</p>
                    <p className="mt-1 font-mono text-[10px] text-[#1746D1]">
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
    <main id="main-content" className={s.page}>
      <StartPanel
        en={[
          "Platform status",
          "Incident",
          "archive.",
          "Browse published incidents and the updates for each service.",
        ]}
        hi={["सिस्टम की स्थिति", "पिछली", "घटनाएँ।", "सेवाओं पर असर डालने वाली घटनाएँ और अपडेट देखें।"]}
      />{" "}
      <section className="marketing-container py-10">
        {incidents.length === 0 ? (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-sm text-[#475467]">
            <Activity className="mb-3 size-5 text-[#1746D1]" aria-hidden="true" />
            <p>No published historical incidents exist in this environment.</p>
            <Link
              href="/status"
              className="mt-4 inline-block text-xs font-semibold text-[#1746D1] hover:underline"
            >
              ← Return to Service Status Overview
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {incidents.map((inc) => (
              <Link
                key={inc.id}
                href={`/status/incidents/${inc.slug}`}
                className="block rounded-2xl border border-[#E4E7EC] bg-white p-6 hover:border-[#1746D1]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="marketing-font-display text-lg font-semibold text-[#081B38]">
                    {inc.title}
                  </h2>
                  <span className="font-mono text-xs text-[#1746D1]">
                    {inc.status} · {inc.severity}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#475467]">{inc.publicSummary}</p>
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
    <main id="main-content" className={s.page}>
      <StartPanel
        en={[incident.status, incident.title, "", incident.publicSummary]}
        hi={[incident.status, incident.title, "", incident.publicSummary]}
      >
        <p>Detected {incident.detectedAt}</p>
        <Link href="/status" className={s.link}>
          Platform status
        </Link>
      </StartPanel>{" "}
      <section className="marketing-container space-y-6 py-10">
        <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6">
          <h2 className="marketing-font-display text-base font-semibold text-[#081B38]">
            Published Timeline Updates
          </h2>
          {incident.updates.map((upd) => (
            <div key={upd.id} className="border-b border-[#E4E7EC] pb-3 text-xs last:border-b-0">
              <p className="font-mono font-semibold text-[#1746D1]">
                {upd.status} · {upd.createdAt}
              </p>
              <p className="mt-1 text-[#081B38]">{upd.publicText}</p>
            </div>
          ))}
        </div>
        <Link
          href="/status/incidents"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1746D1]"
        >
          <ArrowLeft className="size-3.5" /> Back to Incident Archive
        </Link>
      </section>
    </main>
  );
}
