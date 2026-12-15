import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { MarketingProductEntry } from "../product-content/product-registry";
import { AvailabilityPill } from "./AvailabilityPill";

/**
 * Architectural horizontal continuation band linking contextually connected capabilities
 * without repeating the homepage card grid geometry.
 */
export function ProductCrossNavigation({
  heading = "Continue across Connected Campus",
  related,
}: {
  heading?: string;
  related: readonly MarketingProductEntry[];
}) {
  return (
    <section
      aria-label={heading}
      className="border-t border-b border-[#DCDCD5] bg-[#F5F3EE]"
    >
      <div className="marketing-container py-14 lg:py-16">
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#DCDCD5] pb-4">
          <h2 className="marketing-font-display text-xl font-semibold tracking-tight text-[#161B22]">
            {heading}
          </h2>
          <Link
            href="/product"
            className="font-mono text-xs font-medium text-[#3156D8] hover:underline"
          >
            All Campus Wings →
          </Link>
        </div>

        <div className="grid divide-y divide-[#DCDCD5] overflow-hidden rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] md:grid-cols-3 md:divide-x md:divide-y-0">
          {related.map((item) => (
            <Link
              key={item.id}
              href={item.route}
              className="group flex flex-col justify-between p-6 transition-colors hover:bg-[#FAF9F5]"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
                    style={{ color: item.accentHex }}
                  >
                    {item.category}
                  </span>
                  <AvailabilityPill status={item.availability} />
                </div>
                <h3 className="marketing-font-display text-lg font-semibold text-[#161B22] transition-colors group-hover:text-[#3156D8]">
                  {item.displayName}
                </h3>
                <p className="text-sm leading-relaxed text-[#565D69]">
                  {item.shortDescription}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[#DCDCD5] pt-3.5 text-xs font-semibold text-[#161B22] transition-colors group-hover:text-[#3156D8]">
                <span>Explore {item.creativeConcept}</span>
                <ArrowUpRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
