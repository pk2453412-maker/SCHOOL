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
      className="bg-[#161B22] text-white border-t border-[#2C3442]"
    >
      <div className="marketing-container py-16 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <span
              className="inline-block font-mono text-[11px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: "#FFCB70" }}
            >
              {eyebrow}
            </span>
            <h2 className="marketing-section-h2 text-white">{title}</h2>
            <p className="max-w-xl text-base leading-relaxed text-[#AEB6C1]">
              {description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 lg:col-span-5 lg:justify-end">
            <Link
              href={primaryHref}
              style={{ backgroundColor: accentHex }}
              className="inline-flex h-12 items-center gap-2 px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href={secondaryHref}
              className="inline-flex h-12 items-center border border-[#AEB6C1]/40 bg-transparent px-6 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-[#161B22]"
            >
              {secondaryLabel}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
