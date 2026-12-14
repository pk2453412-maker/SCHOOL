import { onboardingJourneyStages } from "../content/roles-automation-data";

export function Section11OnboardingJourney() {
  return (
    <section
      id="onboarding"
      aria-labelledby="onboarding-heading"
      className="border-b border-[#DCDCD5] bg-[#FFFFFF]"
    >
      <div className="marketing-container py-20 lg:py-28">
        <div className="flex flex-col gap-6 border-b border-[#DCDCD5] pb-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#3156D8] uppercase">
              11 / INSTITUTIONAL ROLLOUT JOURNEY
            </span>
            <h2 id="onboarding-heading" className="marketing-section-h2 text-[#161B22]">
              Four calm stages from configuration to live school operations.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#565D69]">
            Institutional onboarding follows verified domain, role, website draft approval, and community activation milestones—preserving full data hygiene before term launch.
          </p>
        </div>

        {/* 4-Column Architectural Drafting Steps */}
        <ol className="mt-10 grid border border-[#DCDCD5] divide-y divide-[#DCDCD5] md:grid-cols-2 md:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {onboardingJourneyStages.map((stage, idx) => (
            <li
              key={stage.step}
              className="flex flex-col justify-between p-6 lg:p-7 bg-[#FFFFFF]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#DCDCD5] pb-3">
                  <span className="font-mono text-2xl font-semibold text-[#3156D8]">
                    {stage.step}
                  </span>
                  <span className="font-mono text-[10px] tracking-[0.12em] text-[#565D69] uppercase">
                    STAGE {idx + 1} OF 4
                  </span>
                </div>

                <h3 className="marketing-font-display text-xl font-semibold text-[#161B22]">
                  {stage.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#565D69]">{stage.summary}</p>
              </div>

              <div className="mt-8 border-t border-[#DCDCD5] pt-4">
                <p className="font-mono text-[10px] tracking-[0.1em] text-[#565D69] uppercase">
                  Stage Milestone
                </p>
                <p className="mt-1 text-xs font-semibold text-[#161B22]">
                  {stage.deliverable}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
