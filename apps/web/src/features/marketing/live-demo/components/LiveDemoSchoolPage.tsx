"use client";
import { StartPanel } from "../../public-pages/Editorial";
import s from "../../public-pages/editorial.module.css";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, RotateCcw, ShieldOff } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";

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
    DEMO_ROLE_DEFINITIONS.find((r) => r.id === session.activeRole) ?? DEMO_ROLE_DEFINITIONS[0]!;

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
    <main id="main-content" className={s.page}>
      <StartPanel
        en={[
          "Interactive school",
          "Arclivo",
          "Demo Academy",
          "Try a school role with sample records in your browser. Messages, payments and app builds are disabled.",
        ]}
        hi={[
          "डेमो स्कूल",
          "आर्कलिवो",
          "डेमो अकादमी",
          "उदाहरण के रिकॉर्ड के साथ अलग-अलग भूमिकाएँ आज़माएँ। संदेश और भुगतान बंद हैं।",
        ]}
      >
        <div className={s.session}>
          <strong>
            {session.schoolName} · {session.schoolCode}
          </strong>
          <span>Session {session.sessionId}</span>
          <button
            type="button"
            onClick={handleResetSession}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>{t("demoResetButton")}</span>
          </button>
        </div>
      </StartPanel>{" "}
      {/* Role Selector Strip */}
      <section className="border-b border-[#DCDCD5] bg-[#FAF9F5]">
        <div className="marketing-container py-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#565D69] uppercase">
              Choose a school role
            </p>
            <button
              type="button"
              onClick={() => handleSelectRole("SUPER_ADMIN")}
              className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[#991B1B] underline-offset-4 hover:underline"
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
                    "flex cursor-pointer flex-col justify-between rounded-[4px] border p-3.5 text-left transition-colors",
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
                  <span className="mt-2 block text-[11px] opacity-80">{roleDef.personaName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
      {/* Active Role Workspace & Boundary Ledger */}
      <section className="marketing-container space-y-6 py-8 lg:py-10">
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
        <div className="flex flex-col gap-4 rounded-[4px] border border-[#DCDCD5] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#3156D8] uppercase">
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
          <div className="space-y-3 rounded-[4px] border border-[#DCDCD5] bg-white p-5 lg:col-span-8">
            <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
              Your activity in this demo
            </h3>
            <ul className="max-h-56 space-y-1.5 overflow-y-auto text-xs">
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

          <aside className="space-y-4 rounded-[4px] border border-[#2C3442] bg-[#161B22] p-5 text-white lg:col-span-4">
            <p className="font-mono text-[10px] font-semibold tracking-wider text-[#FFCB70] uppercase">
              Continue Exploring
            </p>
            <h3 className="marketing-font-display text-lg font-semibold">
              Brand your own school website &amp; mobile preview
            </h3>
            <p className="text-xs leading-relaxed text-[#AEB6C1]">
              Switch directly into Arclivo School Studio or follow our 10-chapter Guided Product
              Tour.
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
