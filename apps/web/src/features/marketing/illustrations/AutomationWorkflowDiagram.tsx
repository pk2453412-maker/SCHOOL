import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { ConceptualAutomationFlow } from "../content/roles-automation-data";

export function AutomationWorkflowDiagram({ flow }: { flow: ConceptualAutomationFlow }) {
  return (
    <div className="rounded-[4px] border border-[#E4E7EC] bg-[#FFFFFF] p-5 sm:p-6 shadow-xs">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3.5">
        <span className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#1746D1] uppercase">
          {flow.triggerLabel}
        </span>
        <span className="rounded-[2px] border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#475467]">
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
                  ? "border-[#081B38] bg-[#081B38] text-white"
                  : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38]"
              }`}
            >
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      isFinal ? "text-[#BCE6CB]" : "text-[#1746D1]"
                    }`}
                  >
                    {step.stage}
                  </span>
                  {index < flow.steps.length - 1 ? (
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden md:block size-3.5 text-[#475467]"
                    />
                  ) : (
                    <CheckCircle2 aria-hidden="true" className="size-3.5 text-[#BCE6CB]" />
                  )}
                </div>
                <p
                  className={`marketing-font-display text-sm font-semibold ${
                    isFinal ? "text-white" : "text-[#081B38]"
                  }`}
                >
                  {step.label}
                </p>
                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    isFinal ? "text-[#B6C5DC]" : "text-[#475467]"
                  }`}
                >
                  {step.detail}
                </p>
              </div>

              <div
                className={`mt-4 h-1 w-full overflow-hidden rounded-full ${
                  isFinal ? "bg-white/20" : "bg-[#E4E7EC]"
                }`}
              >
                <div
                  className="h-full"
                  style={{
                    width: `${25 * (index + 1)}%`,
                    backgroundColor: isFinal ? "#BCE6CB" : "#1746D1",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-[#475467]">{flow.disclaimer}</p>
    </div>
  );
}
