import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function MarketingBreadcrumb({
  items,
  dark = false,
}: {
  items: readonly BreadcrumbItem[];
  dark?: boolean;
}) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol
        className={`flex flex-wrap items-center gap-1.5 font-mono text-[11px] tracking-[0.06em] uppercase ${
          dark ? "text-[#AEB6C1]" : "text-[#565D69]"
        }`}
      >
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={item.label} className="inline-flex items-center gap-1.5">
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className={`transition-colors ${
                    dark ? "hover:text-white" : "hover:text-[#3156D8]"
                  }`}
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={dark ? "text-white font-semibold" : "text-[#161B22] font-semibold"}
                >
                  {item.label}
                </span>
              )}
              {!isLast && <ChevronRight className="size-3 opacity-60" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
