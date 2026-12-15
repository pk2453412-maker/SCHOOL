"use client";

import { useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";

interface WorkflowScenario {
  id: "fee-reminder" | "attendance-notice" | "admission-followup" | "assignment-notice" | "scheduled-report";
  title: string;
  trigger: string;
  conditionLabel: string;
  branchPassOutcome: string;
  branchHoldOutcome: string;
  nodes: readonly { code: string; label: string; summary: string }[];
}

const scenarios: readonly WorkflowScenario[] = [
  {
    id: "fee-reminder",
    title: "Fee Reminder",
    trigger: "Invoice Due Window Reached",
    conditionLabel: "Verified unpaid invoice exists without pending settlement callback",
    branchPassOutcome: "Queues polite due notice to linked guardian in-app & configured email channel.",
    branchHoldOutcome: "Halts notification immediately when verified receipt or settlement callback is present.",
    nodes: [
      { code: "N1 · Trigger", label: "Scheduled Due Check", summary: "Evaluates invoice due thresholds inside school timezone." },
      { code: "N2 · Validate", label: "Ledger Cross-Check", summary: "Verifies balance > 0 and skips settled/draft invoices." },
      { code: "N3 · Permissions", label: "Guardian Scope", summary: "Confirms verified family link and communication consent." },
      { code: "N4 · Prepare", label: "Approved Template", summary: "Formats static template in isolated tenant job payload." },
    ],
  },
  {
    id: "attendance-notice",
    title: "Attendance Notification",
    trigger: "Morning Homeroom Finalized",
    conditionLabel: "Confirmed absence with no approved student leave request today",
    branchPassOutcome: "Delivers single parent absence confirmation respecting quiet-hour limits.",
    branchHoldOutcome: "Skips alert cleanly when student is Marked Excused, on Approved Leave, or Unmarked.",
    nodes: [
      { code: "N1 · Trigger", label: "Homeroom Submitted", summary: "Reads explicit register status submitted by advisor." },
      { code: "N2 · Validate", label: "Approved Leave Check", summary: "Cross-checks submitted leave requests for current date." },
      { code: "N3 · Guard", label: "Unmarked Exclusion", summary: "Blocks alerts on blank or incomplete register sheets." },
      { code: "N4 · Prepare", label: "Parent Notice Ready", summary: "Stages verified guardian notification cleanly." },
    ],
  },
  {
    id: "admission-followup",
    title: "Admission Inquiry Follow-Up",
    trigger: "New Public Inquiry Logged",
    conditionLabel: "Inquiry status remains Pending Review after 48 hours",
    branchPassOutcome: "Creates internal admissions counselor reminder task inside the branch queue.",
    branchHoldOutcome: "Marks workflow complete automatically once inquiry has advanced or archived.",
    nodes: [
      { code: "N1 · Trigger", label: "Inquiry Submitted", summary: "Public CMS intake form logs school-scoped dossier." },
      { code: "N2 · Wait", label: "48h Cadence Check", summary: "Resumes workflow cleanly only on unresolved open leads." },
      { code: "N3 · Condition", label: "Counselor Assignment", summary: "Routes strictly inside originating school branch." },
      { code: "N4 · Prepare", label: "Internal Task Logged", summary: "Notifies counselor desk without noisy external alerts." },
    ],
  },
  {
    id: "assignment-notice",
    title: "Assignment Notification",
    trigger: "Homework Published by Teacher",
    conditionLabel: "Assigned subject cohort active & publish timestamp reached",
    branchPassOutcome: "Updates class stream with deadline & safe attachment summary.",
    branchHoldOutcome: "Holds draft homework silently from students and parents until explicitly published.",
    nodes: [
      { code: "N1 · Trigger", label: "Lesson / Task Action", summary: "Fires strictly on published status—never on saved drafts." },
      { code: "N2 · Scope", label: "Enrolled Cohort Match", summary: "Targets only active students enrolled in section." },
      { code: "N3 · Security", label: "Attachment Sanitization", summary: "Validates private file identifiers cleanly." },
      { code: "N4 · Prepare", label: "Portal Feed Update", summary: "Surfaces deadline neatly on student & parent home." },
    ],
  },
  {
    id: "scheduled-report",
    title: "Scheduled Report Preparation",
    trigger: "End-of-Week Leadership Schedule",
    conditionLabel: "Coordinator approval permission confirmed on report scope",
    branchPassOutcome: "Compiles formula-safe CSV digest strictly inside institutional boundaries.",
    branchHoldOutcome: "Blocks generation cleanly if recipient permission or scope has been revoked.",
    nodes: [
      { code: "N1 · Schedule", label: "Weekly Cron Window", summary: "Evaluates tenant schedule without colliding across schools." },
      { code: "N2 · Verify", label: "RBAC Re-Validation", summary: "Checks recipient retains current authorized permissions." },
      { code: "N3 · Build", label: "Aggregate Compilation", summary: "Generates bounded report artifact safely." },
      { code: "N4 · Store", label: "Private Vault Entry", summary: "Delivers authorized download notification cleanly." },
    ],
  },
];

export function AutomationCanvasPage() {
  const [selectedScenarioId, setSelectedScenarioId] = useState<WorkflowScenario["id"]>("fee-reminder");
  const [activeNodeIdx, setActiveNodeIdx] = useState(0);
  const [conditionPasses, setConditionPasses] = useState(true);
  const [simStepCount, setSimStepCount] = useState<number>(4);

  const entry = getProductEntry("automation");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeScenario =
    scenarios.find((s) => s.id === selectedScenarioId) ?? scenarios[0]!;
  const activeNode = activeScenario.nodes[activeNodeIdx] ?? activeScenario.nodes[0]!;

  function runIsolatedSimulation() {
    setSimStepCount(conditionPasses ? 4 : 3);
    setActiveNodeIdx(conditionPasses ? 3 : 2);
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#161B22] text-white">
      {/* DARK WORKFLOW CANVAS HERO */}
      <section className="border-b border-[#2C3442] bg-[#161B22] marketing-blueprint-grid-dark">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            dark
            items={[
              { label: "Home", href: "/" },
              { label: "Understand", href: "/product" },
              { label: "Automation" },
            ]}
          />

          <EditorialReveal className="max-w-4xl space-y-5 mb-12">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#10B981] uppercase">
                The Connected Workflow Canvas
              </span>
              <AvailabilityPill status={entry.availability} dark />
            </div>

            <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-white">
              Let routine work{" "}
              <span className="marketing-serif-emphasis text-[#BCE6CB]">
                flow
              </span>{" "}
              naturally.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[#AEB6C1]">
              Automate attendance follow-ups, scheduled reminders, inquiry queues, and report digests behind deterministic conditions, staff approval gates, and idempotent job safety—without sending test dispatches or claiming autonomous AI agents.
            </p>
          </EditorialReveal>

          {/* Scenario Selector Strip */}
          <div
            role="tablist"
            aria-label="Illustrative automation workflows"
            className="flex flex-wrap gap-2 mb-6"
          >
            {scenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                role="tab"
                aria-selected={sc.id === selectedScenarioId}
                onClick={() => {
                  setSelectedScenarioId(sc.id);
                  setActiveNodeIdx(0);
                  setSimStepCount(4);
                }}
                className={cn(
                  "marketing-dark-focus rounded-[3px] border px-4 py-2.5 text-xs font-semibold cursor-pointer transition-colors",
                  sc.id === selectedScenarioId
                    ? "border-[#10B981] bg-[#10B981] text-[#0F3B24]"
                    : "border-[#2C3442] bg-[#1E2530] text-[#AEB6C1] hover:text-white",
                )}
              >
                {sc.title}
              </button>
            ))}
          </div>

          {/* Interactive Workflow Canvas Workbench */}
          <EditorialReveal delay={0.08} className="rounded-[4px] border border-[#2C3442] bg-[#1E2530] p-6 lg:p-8 space-y-8 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2C3442] pb-4">
              <div>
                <span className="font-mono text-[10px] text-[#FFCB70] uppercase">
                  {activeScenario.trigger}
                </span>
                <h2 className="mt-1 marketing-font-display text-lg font-semibold text-white">
                  {activeScenario.title} Canvas
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConditionPasses((p) => !p)}
                  className="marketing-dark-focus rounded-[3px] border border-[#2C3442] bg-[#12161D] px-3 py-1.5 font-mono text-[11px] text-[#BCE6CB] cursor-pointer"
                >
                  Condition: {conditionPasses ? "PASS" : "HOLD"} (Toggle)
                </button>
                <button
                  type="button"
                  onClick={runIsolatedSimulation}
                  className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#3156D8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2746B9] transition-colors cursor-pointer"
                >
                  <Play className="size-3.5" aria-hidden="true" />
                  <span>Simulate Trace</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConditionPasses(true);
                    setActiveNodeIdx(0);
                    setSimStepCount(4);
                  }}
                  aria-label="Reset workflow simulation"
                  className="rounded-[3px] border border-[#2C3442] p-1.5 text-[#AEB6C1] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <PlateSwitchPanel switchKey={activeScenario.id} className="space-y-8">
              {/* Connected Node Visual Strip */}
              <div className="grid gap-4 md:grid-cols-4">
                {activeScenario.nodes.map((node, idx) => {
                  const isSelected = idx === activeNodeIdx;
                  const isReachable = idx < simStepCount;
                  return (
                    <button
                      key={node.code}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setActiveNodeIdx(idx)}
                      className={cn(
                        "marketing-dark-focus flex flex-col justify-between rounded-[3px] border p-4 text-left cursor-pointer transition-colors",
                        !isReachable
                          ? "border-[#2C3442]/60 bg-[#12161D]/50 text-[#AEB6C1]/50"
                          : isSelected
                            ? "border-[#10B981] bg-[#12161D] text-white ring-1 ring-[#10B981]"
                            : "border-[#2C3442] bg-[#12161D] text-[#AEB6C1] hover:border-[#3156D8]",
                      )}
                    >
                      <div>
                        <span className="font-mono text-[10px] font-semibold text-[#10B981]">
                          {node.code}
                        </span>
                        <p className="mt-1 marketing-font-display text-sm font-semibold text-white">
                          {node.label}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed">{node.summary}</p>
                      </div>
                      <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-[#2C3442]">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: isReachable ? "100%" : "0%",
                            backgroundColor: isSelected ? "#10B981" : "#3156D8",
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Simulation Output Box */}
              <div className="grid gap-6 border-t border-[#2C3442] pt-6 lg:grid-cols-2">
                <div className="rounded-[3px] border border-[#2C3442] bg-[#12161D] p-5 space-y-2">
                  <p className="font-mono text-[10px] text-[#FFCB70] uppercase">
                    Selected Node · {activeNode.code}
                  </p>
                  <p className="text-sm font-semibold text-white">{activeNode.label}</p>
                  <p className="text-xs leading-relaxed text-[#AEB6C1]">{activeNode.summary}</p>
                </div>

                <div className="rounded-[3px] border border-[#2C3442] bg-[#12161D] p-5 space-y-2">
                  <p className="font-mono text-[10px] text-[#BCE6CB] uppercase">
                    Isolated Branch Preview ({conditionPasses ? "Branch Executes" : "Safely Halted"})
                  </p>
                  <p className="text-xs text-[#AEB6C1]">Condition Checked: {activeScenario.conditionLabel}</p>
                  <p className="text-sm font-medium text-white">
                    {conditionPasses ? activeScenario.branchPassOutcome : activeScenario.branchHoldOutcome}
                  </p>
                </div>
              </div>
            </PlateSwitchPanel>

            <p className="text-[11px] text-[#AEB6C1]">
              Isolation Guarantee: Demonstrations run exclusively in local component state—zero emails, SMS, WhatsApp messages, or BullMQ jobs execute from this public canvas.
            </p>
          </EditorialReveal>
        </div>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="Workflow Governance"
        title="Automate school follow-ups with explicit staff approvals."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
      />
    </main>
  );
}
