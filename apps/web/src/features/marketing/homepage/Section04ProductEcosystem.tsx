import { EcosystemNetworkDiagram } from "../illustrations/EcosystemNetworkDiagram";
import { EditorialReveal } from "../motion/MarketingMotion";

const ecosystemPrinciples = [
  {
    code: "E-01",
    title: "Shared Record Authority",
    text: "Admitted students, verified guardians, fee invoices, and class enrollments live once—never duplicated across plug-ins.",
  },
  {
    code: "E-02",
    title: "Tenant Boundary Without Silos",
    text: "One institution edits its website draft while running term payroll on the exact same core without leaking records across schools.",
  },
  {
    code: "E-03",
    title: "Built for Long Institutional Memory",
    text: "Past academic terms, marks revisions, balanced fee journals, and publication snapshots stay auditable year over year.",
  },
] as const;

export function Section04ProductEcosystem() {
  return (
    <section
      id="ecosystem"
      aria-labelledby="ecosystem-heading"
      className="border-b border-[#DCDCD5] bg-[#F5F3EE]"
    >
      <div className="marketing-container py-18 lg:py-26">
        <EditorialReveal>
          <div className="mb-12 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7 space-y-3">
              <span className="marketing-eyebrow text-[#3156D8]">
                04 / CONNECTED PRODUCT ECOSYSTEM
              </span>
              <h2 id="ecosystem-heading" className="marketing-section-h2 text-[#161B22]">
                Every school department feeds one quiet backbone.
              </h2>
            </div>
            <p className="lg:col-span-5 text-base leading-relaxed text-[#565D69]">
              Rather than bundling loosely coupled point tools under a single menu bar, Arclivo builds admissions, academics, finance, websites, and mobile identity over unified PostgreSQL models.
            </p>
          </div>

          <EcosystemNetworkDiagram />

          <div className="mt-10 grid gap-8 border-t border-[#DCDCD5] pt-8 md:grid-cols-3">
            {ecosystemPrinciples.map((item) => (
              <div key={item.code} className="space-y-2">
                <span className="font-mono text-xs font-semibold text-[#3156D8]">
                  {item.code}
                </span>
                <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#565D69]">{item.text}</p>
              </div>
            ))}
          </div>
        </EditorialReveal>
      </div>
    </section>
  );
}
