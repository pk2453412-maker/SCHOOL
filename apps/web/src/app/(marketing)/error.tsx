"use client";

import Link from "next/link";

export default function MarketingError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main-content" className="min-h-[62vh] bg-[#F5F3EE] px-5 py-20 sm:py-28">
      <div className="mx-auto max-w-3xl border-l-2 border-[#B45309] pl-6 sm:pl-10">
        <p className="font-mono text-xs font-semibold tracking-[0.16em] text-[#8A4B08] uppercase">
          Campus connection interrupted
        </p>
        <h1 className="marketing-section-h2 mt-4 text-[#161B22]">We couldn’t load this page.</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-[#565D69]">
          Try the page again, or return to the campus overview. No operational school data was changed by this request.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={() => reset()} className="inline-flex min-h-11 items-center rounded-[3px] bg-[#3156D8] px-5 text-sm font-semibold text-white hover:bg-[#2746B9] transition-colors cursor-pointer">
            Try again
          </button>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-[3px] border border-[#161B22] bg-white px-5 text-sm font-semibold text-[#161B22] hover:bg-[#F9F8F4] transition-colors">
            Campus overview
          </Link>
        </div>
      </div>
    </main>
  );
}
