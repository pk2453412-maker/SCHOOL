"use client";

import React, { startTransition, useEffect, useState } from "react";
import Link from "next/link";

type ExtendedPanelTab =
  | "fleet-ops"
  | "stops-requests"
  | "safety-incidents"
  | "staff-comm"
  | "fees-reports";

export function TransportExtendedWebSections() {
  const [tab, setTab] = useState<ExtendedPanelTab>("fleet-ops");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [fuelLogs, setFuelLogs] = useState<Array<Record<string, unknown>>>([]);
  const [maintenance, setMaintenance] = useState<Array<Record<string, unknown>>>([]);
  const [stops, setStops] = useState<Array<Record<string, unknown>>>([]);
  const [requests, setRequests] = useState<Array<Record<string, unknown>>>([]);
  const [emergencies, setEmergencies] = useState<Array<Record<string, unknown>>>([]);
  const [incidents, setIncidents] = useState<Array<Record<string, unknown>>>([]);
  const [staff, setStaff] = useState<Array<Record<string, unknown>>>([]);
  const [reportSummary, setReportSummary] = useState<Record<string, unknown> | null>(null);
  const [feesOverview, setFeesOverview] = useState<Record<string, unknown> | null>(null);

  const loadAll = async () => {
    setErrorMsg(null);
    try {
      const [fRes, mRes, stRes, reqRes, emgRes, incRes, stfRes, repRes, feeRes] = await Promise.all([
        fetch("/api/v1/school/transport/fuel-logs").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/v1/school/transport/maintenance").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/v1/school/transport/stops").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/v1/school/transport/requests").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/v1/school/transport/emergencies").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/v1/school/transport/incidents").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/v1/school/transport/staff").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/v1/school/transport/reports").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/v1/school/transport/fees").then((r) => (r.ok ? r.json() : null)),
      ]);
      if (fRes?.data?.fuelLogs) setFuelLogs(fRes.data.fuelLogs);
      if (mRes?.data?.maintenanceRecords) setMaintenance(mRes.data.maintenanceRecords);
      if (stRes?.data?.stops) setStops(stRes.data.stops);
      if (reqRes?.data?.requests) setRequests(reqRes.data.requests);
      if (emgRes?.data?.alerts) setEmergencies(emgRes.data.alerts);
      if (incRes?.data?.incidents) setIncidents(incRes.data.incidents);
      if (stfRes?.data?.staff) setStaff(stfRes.data.staff);
      if (repRes?.data?.report) setReportSummary(repRes.data.report);
      if (feeRes?.data?.fees) setFeesOverview(feeRes.data.fees);
      setStatusMsg("Synchronized live Transport Operations modules.");
    } catch {
      setErrorMsg("Unable to refresh one or more extended transport modules.");
    }
  };

  useEffect(() => {
    startTransition(() => {
      void loadAll();
    });
  }, []);

  return (
    <section
      aria-label="Phase 10 Transport Extended Operations"
      className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 pb-[calc(4.5rem+env(safe-area-inset-bottom))]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Fleet Safety, Fuel, Maintenance & Requests Workspace
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Responsive Web Portal & iPhone PWA Console (Safe-Area Ready)
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Refresh All Modules
        </button>
      </div>

      {statusMsg ? <p className="text-xs text-emerald-700 dark:text-emerald-400">{statusMsg}</p> : null}
      {errorMsg ? <p className="text-xs text-rose-700 dark:text-rose-400">{errorMsg}</p> : null}

      <div className="flex flex-wrap gap-2" role="tablist">
        {[
          { id: "fleet-ops", label: "Fuel & Maintenance" },
          { id: "stops-requests", label: "Stops & Requests" },
          { id: "safety-incidents", label: "Emergencies & Incidents" },
          { id: "staff-comm", label: "Drivers & Conductors" },
          { id: "fees-reports", label: "Fees (Read-Only) & Reports" },
        ].map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            type="button"
            onClick={() => setTab(item.id as ExtendedPanelTab)}
            className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold transition ${
              tab === item.id
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "fleet-ops" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Fuel Register ({fuelLogs.length})
            </h3>
            <div className="mt-2 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {fuelLogs.slice(0, 6).map((f) => (
                <div key={String(f.id)} className="flex items-center justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                  <span>{String(f.vehicleNo ?? "Bus")} • {String(f.fuelStation ?? "")}</span>
                  <span>{f.fuelEfficiencyKmPerLitre != null ? `${String(f.fuelEfficiencyKmPerLitre)} km/L` : String(f.calculationStatus ?? "")}</span>
                </div>
              ))}
              {fuelLogs.length === 0 ? <p>No fuel logs logged yet.</p> : null}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Maintenance Clearance ({maintenance.length})
            </h3>
            <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">
              Uploading an invoice does not auto-restore a vehicle to active service; explicit authorization clearance is required.
            </p>
            <div className="mt-2 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {maintenance.slice(0, 6).map((m) => (
                <div key={String(m.id)} className="flex items-center justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                  <span>{String(m.vehicleNo ?? "Bus")} • {String(m.category ?? "")}</span>
                  <span className="font-medium">{String(m.status ?? "")}</span>
                </div>
              ))}
              {maintenance.length === 0 ? <p>No maintenance records found.</p> : null}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "stops-requests" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Bus Stops ({stops.length})
            </h3>
            <div className="mt-2 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {stops.slice(0, 8).map((st) => (
                <div key={String(st.id)} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                  <span>{String(st.code)} • {String(st.name)}</span>
                  <span>{String(st.locality ?? st.landmark ?? "")}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Transport Requests ({requests.length})
            </h3>
            <div className="mt-2 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {requests.slice(0, 6).map((rq) => (
                <div key={String(rq.id)} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                  <span>{String(rq.requestNumber)} • {String(rq.category)}</span>
                  <span className="font-medium">{String(rq.status)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "safety-incidents" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3 dark:border-rose-900 dark:bg-rose-950/30">
            <h3 className="text-sm font-semibold text-rose-800 dark:text-rose-300">
              Emergency Alerts ({emergencies.length})
            </h3>
            <div className="mt-2 space-y-2 text-xs">
              {emergencies.slice(0, 5).map((e) => (
                <div key={String(e.id)} className="border-b border-rose-100 pb-1 dark:border-rose-900">
                  <div className="font-semibold">{String(e.title)} ({String(e.severity)})</div>
                  <div>{String(e.status)} — {String(e.description)}</div>
                </div>
              ))}
              {emergencies.length === 0 ? <p>No active emergency alerts.</p> : null}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Confidential Incidents ({incidents.length})
            </h3>
            <div className="mt-2 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {incidents.slice(0, 5).map((i) => (
                <div key={String(i.id)} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                  <span>{String(i.incidentNumber)} • {String(i.category)}</span>
                  <span>{String(i.status)}</span>
                </div>
              ))}
              {incidents.length === 0 ? <p>No incidents logged.</p> : null}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "staff-comm" ? (
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Drivers & Conductors Directory ({staff.length})
          </h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {staff.slice(0, 9).map((s) => (
              <div key={String(s.id)} className="rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                <div className="font-semibold">{String(s.displayName)} ({String(s.staffRole)})</div>
                <div className="text-slate-500">Attendance: {String(s.attendanceTodayStatus)} • Vehicle: {String(s.assignedVehicleNo ?? "Standby")}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === "fees-reports" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 text-xs">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Transport Fees Overview (Read-Only)
            </h3>
            <p className="mt-1 text-slate-500">{String(feesOverview?.readOnlyNotice ?? "")}</p>
            <p className="mt-2 font-medium">
              Active Transport Enrollments: {String(feesOverview?.activeTransportEnrollments ?? 0)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 text-xs">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Exportable Report Snapshot
            </h3>
            <p className="mt-1 text-slate-500">{String(reportSummary?.scopeSummary ?? "Report summary pending fetch")}</p>
            {typeof reportSummary?.csvExportText === "string" ? (
              <pre className="mt-2 max-h-28 overflow-auto rounded bg-slate-100 p-2 text-[11px] dark:bg-slate-800">
                {reportSummary.csvExportText}
              </pre>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* iPhone PWA Bottom Sticky Navigation Bar on small viewports */}
      <nav
        aria-label="Mobile PWA Transport Bottom Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-950/95 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {[
          { href: "/portal/transport", label: "Home" },
          { href: "/portal/transport/vehicles", label: "Fleet" },
          { href: "/portal/transport/routes", label: "Routes" },
          { href: "/portal/transport/trips", label: "Trips" },
          { href: "/portal/transport/allocations", label: "Students" },
        ].map((nav) => (
          <Link
            key={nav.href}
            href={nav.href}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg px-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {nav.label}
          </Link>
        ))}
      </nav>
    </section>
  );
}
