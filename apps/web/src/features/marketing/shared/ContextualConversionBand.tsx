import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { marketingRoutes } from "../config/marketing-config";

export function ContextualConversionBand({
  eyebrow,
  title,
  description,
  primaryLabel,
  primaryHref = marketingRoutes.bookDemo,
  secondaryLabel = "Portal Login",
  secondaryHref = marketingRoutes.login,
  accentHex,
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
      className="marketing-inverse border-t border-[var(--marketing-navy-border)]"
    >
      <div className="marketing-container py-16 lg:py-22">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center gap-3">
              <span className="inline-block text-xs font-semibold uppercase tracking-[0.1em] text-[var(--marketing-gold)]">
                {eyebrow}
              </span>
              <span style={{ backgroundColor: accentHex ?? "var(--marketing-navy-border)" }} className="h-0.5 max-w-16 flex-1" aria-hidden="true" />
            </div>
            <h2 className="marketing-section-h2 text-white">{title}</h2>
            <p className="max-w-xl text-base leading-relaxed text-[#B6C5DC]">
              {description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 lg:col-span-5 lg:justify-end">
            <Link
              href={primaryHref === "/#book-demo" ? marketingRoutes.bookDemo : primaryHref}
              className="marketing-action marketing-arrow-shift" data-variant="gold"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              href={secondaryHref}
              className="marketing-action" data-variant="outline"
            >
              {secondaryLabel}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
