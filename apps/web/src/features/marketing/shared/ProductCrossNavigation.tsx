import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { MarketingProductEntry } from "../product-content/product-registry";
import { AvailabilityPill } from "./AvailabilityPill";

export function ProductCrossNavigation({
  heading = "Connected Modules Across Arclivo",
  related,
}: {
  heading?: string;
  related: readonly MarketingProductEntry[];
}) {
  return (
    <section
      aria-label={heading}
      className="border-t border-b border-[#E4E7EC] bg-[#F8FAFC]"
    >
      <div className="marketing-container py-14 lg:py-16">
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E4E7EC] pb-4">
          <h2 className="marketing-font-display text-xl font-bold tracking-tight text-[#081B38]">
            {heading}
          </h2>
          <Link
            href="/features"
            className="text-xs font-semibold text-[#1746D1] hover:underline"
          >
            Browse All Modules →
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {related.map((item) => (
            <Link
              key={item.id}
              href={item.route}
              className="group flex flex-col justify-between rounded-[12px] border border-[#E4E7EC] bg-[#FFFFFF] p-6 transition-colors hover:border-[#1746D1]"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#1746D1]">
                    {item.category}
                  </span>
                  <AvailabilityPill status={item.availability} />
                </div>
                <h3 className="marketing-font-display text-lg font-bold text-[#081B38] transition-colors group-hover:text-[#1746D1]">
                  {item.displayName}
                </h3>
                <p className="text-sm leading-relaxed text-[#475467]">
                  {item.shortDescription}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[#E4E7EC] pt-3.5 text-xs font-semibold text-[#081B38] transition-colors group-hover:text-[#1746D1]">
                <span>Explore {item.displayName}</span>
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
