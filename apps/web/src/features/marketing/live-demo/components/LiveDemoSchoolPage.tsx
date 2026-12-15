"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, RotateCcw, Shield, ShieldCheck, ShieldOff } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import { DEMO_ROLE_DEFINITIONS } from "../fixtures/demo-academy-fixtures";
import {
  blockExternalSideEffectInDemo,
  convertAdmissionInDemo,
  createHomeworkInDemo,
  createIsolatedDemoSession,
  isDemoSessionExpired,
  markAttendanceInDemo,
  recordSandboxFeeReceiptInDemo,
  submitStaffLeaveInDemo,
  switchDemoRole,
} from "../engine/demo-sandbox-engine";
import type {
  DemoAttendanceStatus,
  DemoSessionSnapshot,
  ExternalSideEffectKind,
} from "../types/demo-types";
import { DemoRolePanels } from "./DemoRolePanels";

const LIVE_DEMO_STORAGE_KEY = "arclivo.liveDemoSession.v1";
const INITIAL_HYDRATION_MS = 1765785600000;

export function LiveDemoSchoolPage() {
  const { t } = useMarketingLocale();
  const [session, setSession] = useState<DemoSessionSnapshot>(() => ({
    ...createIsolatedDemoSession(INITIAL_HYDRATION_MS),
    sessionId: "demo-academy-sandbox",
    expiresAtMs: Number.MAX_SAFE_INTEGER,
  }));
  const [statusMessage, setStatusMessage] = useState<{
    kind: "info" | "warn";
    text: string;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedRaw = window.sessionStorage.getItem(LIVE_DEMO_STORAGE_KEY);
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw) as DemoSessionSnapshot;
          if (parsed?.sessionId && !isDemoSessionExpired(parsed)) {
            setSession(parsed);
            return;
          }
        }
      } catch {
        // Ignore sessionStorage restrictions
      }
      setSession(createIsolatedDemoSession());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(LIVE_DEMO_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore quota limits
    }
  }, [session]);

  const activeRoleDef =
    DEMO_ROLE_DEFINITIONS.find((r) => r.id === session.activeRole) ??
    DEMO_ROLE_DEFINITIONS[0]!;

  function handleSelectRole(role: string) {
    const out = switchDemoRole(session, role);
    setSession(out.session);
    setStatusMessage({
      kind: out.result.ok ? "info" : "warn",
      text: out.result.message,
    });
  }

  function handleResetSession() {
    const fresh = createIsolatedDemoSession();
    setSession(fresh);
    setStatusMessage({
      kind: "info",
      text: "Your isolated visitor demo session was reset cleanly to initial Arclivo Demo Academy fixtures.",
    });
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* Architectural Header */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-10 lg:pt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Demo Overview", href: "/demo" },
                { label: "Arclivo Demo Academy" },
              ]}
            />
            <button
              type="button"
              onClick={handleResetSession}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>{t("demoResetButton")}</span>
            </button>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                  {t("demoBadge")}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#BCE6CB] bg-[#ECFDF3] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F3B24]">
                  <ShieldCheck className="size-3" aria-hidden="true" />
                  Production DB Isolated · Browser Sandbox
                </span>
              </div>
              <h1 className="marketing-hero-h1-compact text-[#161B22]">
                {t("demoTitle")}
              </h1>
              <p className="max-w-3xl text-base leading-relaxed text-[#565D69]">
                {t("demoSubtitle")}
              </p>
            </div>

            <aside className="rounded-[4px] border border-[#DCDCD5] bg-[#FAF9F5] p-4 text-xs lg:col-span-4 space-y-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#161B22]">
                Session Isolation Telemetry
              </p>
              <p className="font-mono text-[11px] text-[#565D69] break-all">
                ID: {session.sessionId}
              </p>
              <p className="text-[#565D69]">
                Institution: <strong>{session.schoolName}</strong> ({session.schoolCode})
              </p>
              <p className="flex items-center gap-1.5 text-[#0F3B24]">
                <Shield className="size-3.5 shrink-0" aria-hidden="true" />
                External emails, SMS, WhatsApp, payments &amp; APK builds disabled
              </p>
            </aside>
          </div>
        </div>
      </section>

      {/* Role Selector Strip */}
      <section className="border-b border-[#DCDCD5] bg-[#FAF9F5]">
        <div className="marketing-container py-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#565D69]">
              Choose One of 7 Scoped Roles (Super Admin Intentionally Excluded)
            </p>
            <button
              type="button"
              onClick={() => handleSelectRole("SUPER_ADMIN")}
              className="cursor-pointer inline-flex items-center gap-1 text-[11px] font-mono text-[#991B1B] underline-offset-4 hover:underline"
            >
              <ShieldOff className="size-3" aria-hidden="true" />
              Verify Super Admin Blocked
            </button>
          </div>

          <div
            className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
            role="tablist"
            aria-label="Live demo role selector"
          >
            {DEMO_ROLE_DEFINITIONS.map((roleDef) => {
              const selected = session.activeRole === roleDef.id;
              return (
                <button
                  key={roleDef.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectRole(roleDef.id)}
                  className={cn(
                    "cursor-pointer flex flex-col justify-between rounded-[4px] border p-3.5 text-left transition-colors",
                    selected
                      ? "border-[#3156D8] bg-[#3156D8] text-white"
                      : "border-[#DCDCD5] bg-white text-[#161B22] hover:border-[#3156D8]",
                  )}
                >
                  <div>
                    <span className="block font-mono text-[10px] uppercase opacity-75">
                      {roleDef.id}
                    </span>
                    <span className="mt-1 block text-xs font-semibold">{roleDef.label}</span>
                  </div>
                  <span className="mt-2 block text-[11px] opacity-80">
                    {roleDef.personaName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Active Role Workspace & Boundary Ledger */}
      <section className="marketing-container py-8 lg:py-10 space-y-6">
        {statusMessage ? (
          <div
            role="status"
            className={cn(
              "flex flex-wrap items-center justify-between gap-3 rounded-[4px] border px-4 py-3 text-xs",
              statusMessage.kind === "warn"
                ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                : "border-[#BCE6CB] bg-[#ECFDF3] text-[#0F3B24]",
            )}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="cursor-pointer font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Role Explanation Plate */}
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase text-[#3156D8]">
                Active Persona: {activeRoleDef.personaName} ({activeRoleDef.personaTitle})
              </span>
            </div>
            <p className="text-sm text-[#161B22]">{activeRoleDef.scopeSummary}</p>
            <p className="text-xs text-[#565D69]">
              <strong>Enforced Boundary:</strong> {activeRoleDef.enforcedBoundary}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 lg:max-w-xs lg:justify-end">
            {activeRoleDef.permittedModules.map((mod) => (
              <span
                key={mod}
                className="rounded-[2px] border border-[#DCDCD5] bg-[#F5F3EE] px-2 py-0.5 font-mono text-[10px] text-[#161B22]"
              >
                {mod}
              </span>
            ))}
          </div>
        </div>

        <DemoRolePanels
          session={session}
          onMarkAttendance={(studentId, status: DemoAttendanceStatus) => {
            const out = markAttendanceInDemo(session, { studentId, status });
            setSession(out.session);
            setStatusMessage({ kind: out.result.ok ? "info" : "warn", text: out.result.message });
          }}
          onCreateHomework={(input) => {
            const out = createHomeworkInDemo(session, input);
            setSession(out.session);
            setStatusMessage({ kind: out.result.ok ? "info" : "warn", text: out.result.message });
          }}
          onConvertAdmission={(applicationId) => {
            const out = convertAdmissionInDemo(session, applicationId);
            setSession(out.session);
            setStatusMessage({ kind: out.result.ok ? "info" : "warn", text: out.result.message });
          }}
          onRecordFeeSandbox={(invoiceId) => {
            const out = recordSandboxFeeReceiptInDemo(session, invoiceId);
            setSession(out.session);
            setStatusMessage({ kind: out.result.ok ? "info" : "warn", text: out.result.message });
          }}
          onSelectParentChild={(childId) =>
            setSession((prev) => ({ ...prev, activeParentChildId: childId }))
          }
          onSubmitStaffLeave={(days, reason) => {
            const out = submitStaffLeaveInDemo(session, { days, reason });
            setSession(out.session);
            setStatusMessage({ kind: out.result.ok ? "info" : "warn", text: out.result.message });
          }}
          onToggleEmployeeCheckIn={() =>
            setSession((prev) => ({ ...prev, employeeCheckedIn: !prev.employeeCheckedIn }))
          }
          onAttemptBlockedExternal={(kind: ExternalSideEffectKind) => {
            const out = blockExternalSideEffectInDemo(session, kind);
            setSession(out.session);
            setStatusMessage({ kind: "warn", text: out.result.message });
          }}
          onAttemptUnauthorizedClassAttendance={() => {
            const out = markAttendanceInDemo(session, {
              studentId: "stu-ananya-02",
              status: "ABSENT",
            });
            setSession(out.session);
            setStatusMessage({ kind: "warn", text: out.result.message });
          }}
        />

        {/* Sandbox Audit Log & Architecture Link */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 lg:col-span-8 space-y-3">
            <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
              Isolated Visitor Session Audit Log
            </h3>
            <ul className="space-y-1.5 text-xs max-h-56 overflow-y-auto">
              {session.actionLog.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] px-3 py-2"
                >
                  <span>
                    <strong className="font-mono text-[#161B22]">{entry.action}</strong>:{" "}
                    <span className="text-[#565D69]">{entry.detail}</span>
                  </span>
                  <span
                    className={cn(
                      "rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-semibold",
                      entry.outcome === "ALLOWED"
                        ? "bg-[#ECFDF3] text-[#0F3B24]"
                        : "bg-[#FEF2F2] text-[#991B1B]",
                    )}
                  >
                    {entry.outcome}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <aside className="rounded-[4px] border border-[#2C3442] bg-[#161B22] p-5 text-white lg:col-span-4 space-y-4">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FFCB70]">
              Continue Exploring
            </p>
            <h3 className="marketing-font-display text-lg font-semibold">
              Brand your own school website &amp; mobile preview
            </h3>
            <p className="text-xs leading-relaxed text-[#AEB6C1]">
              Switch directly into Arclivo School Studio or follow our 10-chapter Guided Product Tour.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href="/studio"
                className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#3156D8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2746B9]"
              >
                Open School Studio
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/tour"
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#2C3442] bg-[#1E2530] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#728EF5]"
              >
                Guided Tour
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
