"use client";

import Link from "next/link";

export default function MarketingError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main-content" className="min-h-[64vh] bg-[#F8FAFC] px-5 py-20 sm:py-28">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-8 shadow-2xs sm:p-12">
        <p className="font-mono text-xs font-semibold tracking-[0.16em] text-[#B45309] uppercase">
          Temporary Page Interruption
        </p>
        <h1 className="marketing-section-h2 mt-4 text-[#081B38]">
          We couldn&rsquo;t load this page cleanly.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-[#475467]">
          Please try loading the view again or return to the Arclivo School Cloud homepage. No portal or institutional records were modified.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-11 items-center rounded-xl bg-[#1746D1] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1238A8] cursor-pointer"
          >
            Retry Page
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-5 text-sm font-semibold text-[#081B38] transition-colors hover:border-[#1746D1]"
          >
            Return to Homepage
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-[#1746D1] hover:underline"
          >
            Contact Support
          </Link>
        </div>
      </div>
    </main>
  );
}
