import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { ConceptualAutomationFlow } from "../content/roles-automation-data";

export function AutomationWorkflowDiagram({ flow }: { flow: ConceptualAutomationFlow }) {
  return (
    <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 sm:p-6 shadow-xs">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3.5">
        <span className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#3156D8] uppercase">
          {flow.triggerLabel}
        </span>
        <span className="rounded-[2px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-0.5 text-[11px] font-medium text-[#565D69]">
          Conceptual Architecture Diagram
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {flow.steps.map((step, index) => {
          const isFinal = index === flow.steps.length - 1;
          return (
            <div
              key={step.stage}
              className={`relative flex flex-col justify-between rounded-[3px] border p-4 ${
                isFinal
                  ? "border-[#161B22] bg-[#161B22] text-white"
                  : "border-[#DCDCD5] bg-[#F9F8F4] text-[#161B22]"
              }`}
            >
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      isFinal ? "text-[#BCE6CB]" : "text-[#3156D8]"
                    }`}
                  >
                    {step.stage}
                  </span>
                  {index < flow.steps.length - 1 ? (
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden md:block size-3.5 text-[#565D69]"
                    />
                  ) : (
                    <CheckCircle2 aria-hidden="true" className="size-3.5 text-[#BCE6CB]" />
                  )}
                </div>
                <p
                  className={`marketing-font-display text-sm font-semibold ${
                    isFinal ? "text-white" : "text-[#161B22]"
                  }`}
                >
                  {step.label}
                </p>
                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    isFinal ? "text-[#AEB6C1]" : "text-[#565D69]"
                  }`}
                >
                  {step.detail}
                </p>
              </div>

              <div
                className={`mt-4 h-1 w-full overflow-hidden rounded-full ${
                  isFinal ? "bg-white/20" : "bg-[#DCDCD5]"
                }`}
              >
                <div
                  className="h-full"
                  style={{
                    width: `${25 * (index + 1)}%`,
                    backgroundColor: isFinal ? "#BCE6CB" : "#3156D8",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-[#565D69]">{flow.disclaimer}</p>
    </div>
  );
}
