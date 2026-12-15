import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function ContextualConversionBand({
  eyebrow,
  title,
  description,
  primaryLabel,
  primaryHref = "/#book-demo",
  secondaryLabel = "Portal Sign In",
  secondaryHref = "/login",
  accentHex = "#3156D8",
}: {
  eyebrow: string;
  title: string;
  description: string;
  primaryLabel: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  accentHex?: string;
}) {
  return (
    <section
      aria-label={title}
      className="relative overflow-hidden border-t border-[#2C3442] bg-[#161B22] text-white marketing-blueprint-grid-dark"
    >
      <div className="marketing-container py-16 lg:py-22">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center gap-3">
              <span
                className="inline-block font-mono text-[11px] font-semibold uppercase tracking-[0.14em]"
                style={{ color: "#FFCB70" }}
              >
                {eyebrow}
              </span>
              <span className="h-px max-w-16 flex-1 bg-[#2C3442]" aria-hidden="true" />
            </div>
            <h2 className="marketing-section-h2 text-white">{title}</h2>
            <p className="max-w-xl text-base leading-relaxed text-[#AEB6C1]">
              {description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 lg:col-span-5 lg:justify-end">
            <Link
              href={primaryHref}
              style={{ backgroundColor: accentHex }}
              className="marketing-dark-focus inline-flex min-h-12 items-center gap-2 rounded-[3px] px-6 text-sm font-semibold text-white transition-all hover:opacity-92"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              href={secondaryHref}
              className="marketing-dark-focus inline-flex min-h-12 items-center rounded-[3px] border border-[#AEB6C1]/45 bg-[#1E2530]/60 px-6 text-sm font-semibold text-white transition-colors hover:border-white hover:bg-white hover:text-[#161B22]"
            >
              {secondaryLabel}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
