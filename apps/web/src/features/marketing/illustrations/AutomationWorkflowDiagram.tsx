import type { ConceptualAutomationFlow } from "../content/roles-automation-data";

export function AutomationWorkflowDiagram({ flow }: { flow: ConceptualAutomationFlow }) {
  return (
    <div className="border border-[#DCDCD5] bg-[#FFFFFF] p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3">
        <span className="font-mono text-[11px] font-medium tracking-[0.1em] text-[#3156D8] uppercase">
          {flow.triggerLabel}
        </span>
        <span className="border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-0.5 text-[11px] font-medium text-[#565D69]">
          Conceptual Architecture Diagram
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {flow.steps.map((step, index) => (
          <div key={step.stage} className="relative flex flex-col justify-between border border-[#DCDCD5] bg-[#F9F8F4] p-4">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold text-[#3156D8]">
                  {step.stage}
                </span>
                {index < flow.steps.length - 1 && (
                  <span aria-hidden="true" className="hidden md:inline text-xs font-mono text-[#565D69]">
                    →
                  </span>
                )}
              </div>
              <p className="marketing-font-display text-sm font-semibold text-[#161B22]">
                {step.label}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#565D69]">
                {step.detail}
              </p>
            </div>
            <div className="mt-4 h-1 w-full bg-[#DCDCD5]">
              <div
                className="h-full"
                style={{
                  width: `${25 * (index + 1)}%`,
                  backgroundColor: index === 3 ? "#15803D" : "#3156D8",
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs text-[#565D69]">{flow.disclaimer}</p>
    </div>
  );
}
