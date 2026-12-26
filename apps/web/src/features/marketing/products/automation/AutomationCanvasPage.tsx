"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

interface WorkflowScenario {
  id:
    | "fee-reminder"
    | "attendance-notice"
    | "admission-followup"
    | "assignment-notice"
    | "scheduled-report";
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
    branchPassOutcome:
      "Queues polite due notice to linked guardian in-app & configured email channel.",
    branchHoldOutcome:
      "Halts notification immediately when verified receipt or settlement callback is present.",
    nodes: [
      {
        code: "N1 · Trigger",
        label: "Scheduled Due Check",
        summary: "Evaluates invoice due thresholds inside school timezone.",
      },
      {
        code: "N2 · Validate",
        label: "Ledger Cross-Check",
        summary: "Verifies balance > 0 and skips settled/draft invoices.",
      },
      {
        code: "N3 · Permissions",
        label: "Guardian Scope",
        summary: "Confirms verified family link and communication consent.",
      },
      {
        code: "N4 · Prepare",
        label: "Approved Template",
        summary: "Formats static template in isolated tenant job payload.",
      },
    ],
  },
  {
    id: "attendance-notice",
    title: "Attendance Notification",
    trigger: "Morning Homeroom Finalized",
    conditionLabel: "Confirmed absence with no approved student leave request today",
    branchPassOutcome: "Delivers single parent absence confirmation respecting quiet-hour limits.",
    branchHoldOutcome:
      "Skips alert cleanly when student is Marked Excused, on Approved Leave, or Unmarked.",
    nodes: [
      {
        code: "N1 · Trigger",
        label: "Homeroom Submitted",
        summary: "Reads explicit register status submitted by advisor.",
      },
      {
        code: "N2 · Validate",
        label: "Approved Leave Check",
        summary: "Cross-checks submitted leave requests for current date.",
      },
      {
        code: "N3 · Guard",
        label: "Unmarked Exclusion",
        summary: "Blocks alerts on blank or incomplete register sheets.",
      },
      {
        code: "N4 · Prepare",
        label: "Parent Notice Ready",
        summary: "Stages verified guardian notification cleanly.",
      },
    ],
  },
  {
    id: "admission-followup",
    title: "Admission Inquiry Follow-Up",
    trigger: "New Public Inquiry Logged",
    conditionLabel: "Inquiry status remains Pending Review after 48 hours",
    branchPassOutcome:
      "Creates internal admissions counselor reminder task inside the branch queue.",
    branchHoldOutcome:
      "Marks workflow complete automatically once inquiry has advanced or archived.",
    nodes: [
      {
        code: "N1 · Trigger",
        label: "Inquiry Submitted",
        summary: "Public CMS intake form logs school-scoped dossier.",
      },
      {
        code: "N2 · Wait",
        label: "48h Cadence Check",
        summary: "Resumes workflow cleanly only on unresolved open leads.",
      },
      {
        code: "N3 · Condition",
        label: "Counselor Assignment",
        summary: "Routes strictly inside originating school branch.",
      },
      {
        code: "N4 · Prepare",
        label: "Internal Task Logged",
        summary: "Notifies counselor desk without noisy external alerts.",
      },
    ],
  },
  {
    id: "assignment-notice",
    title: "Assignment Notification",
    trigger: "Homework Published by Teacher",
    conditionLabel: "Assigned subject cohort active & publish timestamp reached",
    branchPassOutcome: "Updates class stream with deadline & safe attachment summary.",
    branchHoldOutcome:
      "Holds draft homework silently from students and parents until explicitly published.",
    nodes: [
      {
        code: "N1 · Trigger",
        label: "Lesson / Task Action",
        summary: "Fires strictly on published status—never on saved drafts.",
      },
      {
        code: "N2 · Scope",
        label: "Enrolled Cohort Match",
        summary: "Targets only active students enrolled in section.",
      },
      {
        code: "N3 · Security",
        label: "Attachment Sanitization",
        summary: "Validates private file identifiers cleanly.",
      },
      {
        code: "N4 · Prepare",
        label: "Portal Feed Update",
        summary: "Surfaces deadline neatly on student & parent home.",
      },
    ],
  },
  {
    id: "scheduled-report",
    title: "Scheduled Report Preparation",
    trigger: "End-of-Week Leadership Schedule",
    conditionLabel: "Coordinator approval permission confirmed on report scope",
    branchPassOutcome: "Compiles formula-safe CSV digest strictly inside institutional boundaries.",
    branchHoldOutcome:
      "Blocks generation cleanly if recipient permission or scope has been revoked.",
    nodes: [
      {
        code: "N1 · Schedule",
        label: "Weekly Cron Window",
        summary: "Evaluates tenant schedule without colliding across schools.",
      },
      {
        code: "N2 · Verify",
        label: "RBAC Re-Validation",
        summary: "Checks recipient retains current authorized permissions.",
      },
      {
        code: "N3 · Build",
        label: "Aggregate Compilation",
        summary: "Generates bounded report artifact safely.",
      },
      {
        code: "N4 · Store",
        label: "Private Vault Entry",
        summary: "Delivers authorized download notification cleanly.",
      },
    ],
  },
];

export function AutomationCanvasPage() {
  const [selectedScenarioId, setSelectedScenarioId] =
    useState<WorkflowScenario["id"]>("fee-reminder");
  const [activeNodeIdx, setActiveNodeIdx] = useState(0);
  const [conditionPasses, setConditionPasses] = useState(true);
  const [simStepCount, setSimStepCount] = useState<number>(4);

  const entry = getProductEntry("automation");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeScenario = scenarios.find((s) => s.id === selectedScenarioId) ?? scenarios[0]!;
  const activeNode = activeScenario.nodes[activeNodeIdx] ?? activeScenario.nodes[0]!;

  function runIsolatedSimulation() {
    setSimStepCount(conditionPasses ? 4 : 3);
    setActiveNodeIdx(conditionPasses ? 3 : 2);
  }

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="automation" />
      <div id="explore" className={s.experience} data-page="automation">
        <section className={s.demo}>
          <div className="marketing-container">
            <div className={s.intro}>
              <p className={s.eyebrow}>Workflow simulator</p>
              <h2 className={s.title}>When should the school send a message?</h2>
              <p>Pick a situation, change a condition and run the example.</p>
            </div>
            <div className={s.previewFrame} data-dark={true}>
              <div
                role="tablist"
                aria-label="Illustrative automation workflows"
                className="mb-6 flex flex-wrap gap-2"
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
                      "marketing-dark-focus cursor-pointer rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors",
                      sc.id === selectedScenarioId
                        ? "border-[#10B981] bg-[#10B981] text-[#0F3B24]"
                        : "border-[#1C3764] bg-[#0E274E] text-[#B6C5DC] hover:text-white",
                    )}
                  >
                    {sc.title}
                  </button>
                ))}
              </div>
              <EditorialReveal
                delay={0.08}
                className="space-y-8 rounded-2xl border border-[#1C3764] bg-[#0E274E] p-6 shadow-xl lg:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1C3764] pb-4">
                  <div>
                    <span className="font-mono text-[10px] text-[#FFCB70] uppercase">
                      {activeScenario.trigger}
                    </span>
                    <h2 className="marketing-font-display mt-1 text-lg font-semibold text-white">
                      {activeScenario.title} Canvas
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConditionPasses((p) => !p)}
                      className="marketing-dark-focus cursor-pointer rounded-lg border border-[#1C3764] bg-[#081B38] px-3 py-1.5 font-mono text-[11px] text-[#BCE6CB]"
                    >
                      Condition: {conditionPasses ? "PASS" : "HOLD"} (Toggle)
                    </button>
                    <button
                      type="button"
                      onClick={runIsolatedSimulation}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#1746D1] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1238A8]"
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
                      className="cursor-pointer rounded-lg border border-[#1C3764] p-1.5 text-[#B6C5DC] hover:text-white"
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
                            "marketing-dark-focus flex cursor-pointer flex-col justify-between rounded-lg border p-4 text-left transition-colors",
                            !isReachable
                              ? "border-[#1C3764]/60 bg-[#081B38]/50 text-[#B6C5DC]/50"
                              : isSelected
                                ? "border-[#10B981] bg-[#081B38] text-white ring-1 ring-[#10B981]"
                                : "border-[#1C3764] bg-[#081B38] text-[#B6C5DC] hover:border-[#1746D1]",
                          )}
                        >
                          <div>
                            <span className="font-mono text-[10px] font-semibold text-[#10B981]">
                              {node.code}
                            </span>
                            <p className="marketing-font-display mt-1 text-sm font-semibold text-white">
                              {node.label}
                            </p>
                            <p className="mt-1.5 text-xs leading-relaxed">{node.summary}</p>
                          </div>
                          <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-[#1C3764]">
                            <div
                              className="h-full transition-all duration-300"
                              style={{
                                width: isReachable ? "100%" : "0%",
                                backgroundColor: isSelected ? "#10B981" : "#1746D1",
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Simulation Output Box */}
                  <div className="grid gap-6 border-t border-[#1C3764] pt-6 lg:grid-cols-2">
                    <div className="space-y-2 rounded-lg border border-[#1C3764] bg-[#081B38] p-5">
                      <p className="font-mono text-[10px] text-[#FFCB70] uppercase">
                        Selected Node · {activeNode.code}
                      </p>
                      <p className="text-sm font-semibold text-white">{activeNode.label}</p>
                      <p className="text-xs leading-relaxed text-[#B6C5DC]">{activeNode.summary}</p>
                    </div>

                    <div className="space-y-2 rounded-lg border border-[#1C3764] bg-[#081B38] p-5">
                      <p className="font-mono text-[10px] text-[#BCE6CB] uppercase">
                        Isolated Branch Preview (
                        {conditionPasses ? "Branch Executes" : "Safely Halted"})
                      </p>
                      <p className="text-xs text-[#B6C5DC]">
                        Condition Checked: {activeScenario.conditionLabel}
                      </p>
                      <p className="text-sm font-medium text-white">
                        {conditionPasses
                          ? activeScenario.branchPassOutcome
                          : activeScenario.branchHoldOutcome}
                      </p>
                    </div>
                  </div>
                </PlateSwitchPanel>

                <p className="text-[11px] text-[#B6C5DC]">
                  Isolation Guarantee: Demonstrations run exclusively in local component state—zero
                  emails, SMS, WhatsApp messages, or BullMQ jobs execute from this public canvas.
                </p>
              </EditorialReveal>
            </div>
          </div>
        </section>

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="automation" primaryHref={entry.ctaHref} />
    </main>
  );
}
