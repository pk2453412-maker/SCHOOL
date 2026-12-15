import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  marketingAvailabilityLabels,
  platformMegaMenuGroups,
} from "../config/marketing-config";
import { MegaMenuMicroIllustration } from "../illustrations/MegaMenuMicroIllustration";

interface PlatformMegaMenuProps {
  id: string;
  onClose: () => void;
}

export function PlatformMegaMenu({ id, onClose }: PlatformMegaMenuProps) {
  return (
    <div
      id={id}
      role="region"
      aria-label="Platform capabilities directory"
      className="border-t border-b border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] shadow-[0_24px_48px_-24px_rgba(22,27,34,0.18)]"
    >
      <div className="marketing-container py-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* 4 Numbered Capability Columns */}
          <div className="grid gap-6 sm:grid-cols-2 lg:col-span-9 lg:grid-cols-4 lg:gap-0">
            {platformMegaMenuGroups.map((group, idx) => (
              <div
                key={group.category}
                className={
                  idx < platformMegaMenuGroups.length - 1
                    ? "lg:border-r lg:border-[#DCDCD5] lg:pr-6 lg:pl-6 first:lg:pl-0"
                    : "lg:pl-6"
                }
              >
                <div className="mb-4 flex items-center justify-between border-b border-[#DCDCD5] pb-3">
                  <div>
                    <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#3156D8]">
                      {group.number}
                    </span>
                    <h3 className="marketing-font-display text-base font-semibold tracking-tight text-[#161B22]">
                      {group.category}
                    </h3>
                  </div>
                  <MegaMenuMicroIllustration category={group.category} />
                </div>

                <p className="mb-3.5 text-xs leading-relaxed text-[#565D69]">
                  {group.tagline}
                </p>

                <ul className="space-y-3">
                  {group.items.map((item) => (
                    <li key={item.title}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className="group block rounded-[3px] px-2 py-1.5 -mx-2 transition-colors hover:bg-[#F5F3EE]/80 focus-visible:outline-none"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-medium text-[#161B22] transition-colors group-hover:text-[#3156D8]">
                            {item.title}
                          </span>
                          {item.status !== "AVAILABLE" && (
                            <span className="shrink-0 whitespace-nowrap rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/35 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-[#3D2800]">
                              Preview
                            </span>
                          )}
                        </div>
                        {item.status !== "AVAILABLE" && (
                          <span className="sr-only">
                            {marketingAvailabilityLabels[item.status]}
                          </span>
                        )}
                        <p className="mt-0.5 text-xs leading-snug text-[#565D69]">
                          {item.description}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Right Editorial Directory Card */}
          <aside className="flex flex-col justify-between rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE] p-5 lg:col-span-3">
            <div>
              <span className="font-mono text-[11px] font-medium tracking-[0.12em] text-[#3156D8] uppercase">
                Architectural Directory
              </span>
              <h4 className="marketing-font-display mt-2 text-lg font-semibold leading-snug text-[#161B22]">
                Explore every wing of Arclivo School Cloud.
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-[#565D69]">
                Inspect individual product studios, live isolated demonstrations, and full catalog availability before institutional deployment.
              </p>
            </div>

            <div className="mt-5 space-y-2.5 border-t border-[#DCDCD5] pt-4">
              <Link
                href="/product"
                onClick={onClose}
                className="group inline-flex w-full items-center justify-between text-xs font-semibold text-[#161B22] hover:text-[#3156D8]"
              >
                <span>Open Platform Overview</span>
                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/features"
                onClick={onClose}
                className="group inline-flex w-full items-center justify-between text-xs font-medium text-[#565D69] hover:text-[#161B22]"
              >
                <span>Browse All 16 Feature Categories</span>
                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/templates"
                onClick={onClose}
                className="group inline-flex w-full items-center justify-between text-xs font-medium text-[#565D69] hover:text-[#161B22]"
              >
                <span>Explore 20 Website Templates</span>
                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/studio"
                onClick={onClose}
                className="group inline-flex w-full items-center justify-between text-xs font-semibold text-[#161B22] hover:text-[#3156D8]"
              >
                <span>Open Personalized School Studio</span>
                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/demo/school"
                onClick={onClose}
                className="group inline-flex w-full items-center justify-between pt-1 text-xs font-semibold text-[#3156D8] hover:underline"
              >
                <span>Launch Isolated ERP Demo</span>
                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
