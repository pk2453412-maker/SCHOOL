"use client";

import { useState } from "react";
import { cn } from "@arclivo/ui";
import {
  conceptualAutomationFlows,
  type ConceptualAutomationFlow,
} from "../content/roles-automation-data";
import { AutomationWorkflowDiagram } from "../illustrations/AutomationWorkflowDiagram";
import { EditorialReveal, PlateSwitchPanel } from "../motion/MarketingMotion";

export function Section09AutomationStory() {
  const [selectedFlowId, setSelectedFlowId] =
    useState<ConceptualAutomationFlow["id"]>("attendance-alert");

  const activeFlow =
    conceptualAutomationFlows.find((item) => item.id === selectedFlowId) ??
    conceptualAutomationFlows[0]!;

  return (
    <section
      id="automation"
      aria-labelledby="automation-heading"
      className="border-b border-[#DCDCD5] bg-[#FFFFFF]"
    >
      <div className="marketing-container py-20 lg:py-28">
        <EditorialReveal className="grid gap-10 lg:grid-cols-12 lg:items-end mb-10">
          <div className="lg:col-span-7 space-y-3">
            <span className="marketing-eyebrow">
              09 / AUTOMATED OPERATIONS ARCHITECTURE
            </span>
            <h2 id="automation-heading" className="marketing-section-h2 text-[#161B22]">
              Quiet background precision across every campus event.
            </h2>
          </div>

          <div className="lg:col-span-5 flex flex-wrap gap-2 lg:justify-end" role="group" aria-label="Select conceptual workflow">
            {conceptualAutomationFlows.map((flow) => {
              const selected = flow.id === selectedFlowId;
              return (
                <button
                  key={flow.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedFlowId(flow.id)}
                  className={cn(
                    "rounded-[3px] border px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer",
                    selected
                      ? "border-[#161B22] bg-[#161B22] text-white shadow-xs"
                      : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                  )}
                >
                  {flow.title}
                </button>
              );
            })}
          </div>
        </EditorialReveal>

        <PlateSwitchPanel switchKey={activeFlow.id}>
          <p className="marketing-reading-measure text-base leading-relaxed text-[#565D69] mb-8">
            {activeFlow.description}
          </p>

          <AutomationWorkflowDiagram flow={activeFlow} />
        </PlateSwitchPanel>
      </div>
    </section>
  );
}
