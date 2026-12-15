import { onboardingJourneyStages } from "../content/roles-automation-data";
import { EditorialReveal } from "../motion/MarketingMotion";

export function Section11OnboardingJourney() {
  return (
    <section
      id="onboarding"
      aria-labelledby="onboarding-heading"
      className="border-b border-[#DCDCD5] bg-[#FFFFFF]"
    >
      <div className="marketing-container py-20 lg:py-28">
        <EditorialReveal className="flex flex-col gap-6 border-b border-[#DCDCD5] pb-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <span className="marketing-eyebrow">
              11 / INSTITUTIONAL ROLLOUT JOURNEY
            </span>
            <h2 id="onboarding-heading" className="marketing-section-h2 text-[#161B22]">
              Four calm stages from configuration to live school operations.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#565D69]">
            Institutional onboarding follows verified domain, role, website draft approval, and community activation milestones—preserving full data hygiene before term launch.
          </p>
        </EditorialReveal>

        {/* 4-Column Architectural Drafting Steps */}
        <EditorialReveal delay={0.08}>
          <ol className="mt-10 grid overflow-hidden rounded-[4px] border border-[#DCDCD5] divide-y divide-[#DCDCD5] md:grid-cols-2 md:divide-y-0 lg:grid-cols-4 lg:divide-x">
            {onboardingJourneyStages.map((stage, idx) => (
              <li
                key={stage.step}
                className="relative flex flex-col justify-between bg-[#FFFFFF] p-6 lg:p-7 transition-colors hover:bg-[#F9F8F4]"
              >
                <div
                  className="absolute inset-x-0 top-0 h-[3px]"
                  style={{
                    backgroundColor: idx === 3 ? "#15803D" : "#3156D8",
                    opacity: 0.35 + idx * 0.2,
                  }}
                  aria-hidden="true"
                />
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
        </EditorialReveal>
      </div>
    </section>
  );
}
