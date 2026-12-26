import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page Not Found — Arclivo School Cloud",
  robots: { index: false, follow: true },
};

export default function MarketingNotFound() {
  return (
    <main id="main-content" className="min-h-[64vh] bg-[#F8FAFC] px-5 py-20 sm:py-28">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-8 shadow-2xs sm:p-12">
        <p className="font-mono text-xs font-semibold tracking-[0.16em] text-[#1746D1] uppercase">
          404 · Public Page Not Found
        </p>
        <h1 className="marketing-section-h2 mt-4 text-[#081B38]">
          We couldn&rsquo;t find that page.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-[#475467]">
          The web address may have changed or the resource is no longer published. Continue from the homepage or browse products, resources, or support below.
        </p>
        <nav aria-label="Page recovery" className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl bg-[#1746D1] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1238A8]"
          >
            Return to Homepage
          </Link>
          <Link
            href="/products/school-erp"
            className="inline-flex min-h-11 items-center rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-5 text-sm font-semibold text-[#081B38] transition-colors hover:border-[#1746D1]"
          >
            Explore Products
          </Link>
          <Link
            href="/resources"
            className="inline-flex min-h-11 items-center rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] px-5 text-sm font-semibold text-[#081B38] transition-colors hover:border-[#1746D1]"
          >
            Browse Resources
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-[#1746D1] hover:underline"
          >
            Contact Support
          </Link>
        </nav>
      </div>
    </main>
  );
}
