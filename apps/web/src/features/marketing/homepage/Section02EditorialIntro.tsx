import { editorialPhotos } from "../content/editorial-photos";
import { EditorialReveal } from "../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../shared/EditorialImage";

export function Section02EditorialIntro() {
  return (
    <section
      id="platform-overview"
      aria-labelledby="editorial-intro-heading"
      className="border-b border-[#DCDCD5] bg-[#FFFFFF]"
    >
      <div className="marketing-container py-18 lg:py-26">
        <EditorialReveal>
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
            {/* Asymmetrical Large Statement */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex items-center gap-3">
                <span className="marketing-eyebrow text-[#3156D8]">
                  02 / EDITORIAL THESIS
                </span>
                <span className="h-px flex-1 max-w-24 bg-[#DCDCD5]" aria-hidden="true" />
              </div>

              <h2 id="editorial-intro-heading" className="marketing-section-h2 text-[#161B22]">
                Manage.{" "}
                <span className="text-[#3156D8]">Educate.</span>{" "}
                Connect.
              </h2>

              <p className="marketing-editorial-quote text-[#161B22] max-w-2xl">
                An institution should never divide its student records, classroom work, fee ledgers, and public voice across disconnected software vendors.
              </p>
            </div>

            {/* Right Offset Explanation Columns */}
            <div className="lg:col-span-5 space-y-5 border-t border-[#DCDCD5] pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
              <p className="text-base leading-relaxed text-[#565D69]">
                Most school software asks principals and office teams to stitch together one vendor for fee receipts, another for lesson plans, a third vendor for websites, and ad-hoc chat groups for family updates.
              </p>
              <p className="text-base leading-relaxed text-[#565D69]">
                Arclivo unites operational records, learning delivery, websites, and mobile companion experiences inside one structured PostgreSQL foundation—engineered for calm institutional clarity across one school or multi-branch groups.
              </p>

              <div className="grid grid-cols-3 gap-4 border-t border-[#DCDCD5] pt-5">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#565D69]">Core</p>
                  <p className="mt-1 marketing-font-display text-sm font-semibold text-[#161B22]">One Database</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#565D69]">Scope</p>
                  <p className="mt-1 marketing-font-display text-sm font-semibold text-[#161B22]">Tenant Isolated</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#565D69]">Identity</p>
                  <p className="mt-1 marketing-font-display text-sm font-semibold text-[#161B22]">School Owned</p>
                </div>
              </div>
            </div>
          </div>

          <figure className="mt-12 lg:mt-16">
            <EditorialImage
              photo={editorialPhotos["connected-school-campus"]}
              sizes={editorialImageSizes.wide}
              className="aspect-[4/3] sm:aspect-[16/9] lg:aspect-[16/7]"
              imageClassName="object-[52%_58%]"
            />
            <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#565D69]">
              <span>FIG. 01 · COURTYARD ARCHITECTURE — EVERY DEPARTMENT BACKED BY ONE SHARED RECORD</span>
              <span>Illustrative Campus Scene</span>
            </figcaption>
          </figure>
        </EditorialReveal>
      </div>
    </section>
  );
}
