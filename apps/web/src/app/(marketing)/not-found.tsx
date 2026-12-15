import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page Not Found — Arclivo School Cloud",
  robots: { index: false, follow: true },
};

export default function MarketingNotFound() {
  return (
    <main id="main-content" className="min-h-[62vh] bg-[#F5F3EE] px-5 py-20 sm:py-28">
      <div className="mx-auto max-w-3xl border-l-2 border-[#3156D8] pl-6 sm:pl-10">
        <p className="font-mono text-xs font-semibold tracking-[0.16em] text-[#3156D8] uppercase">
          404 · Campus directory
        </p>
        <h1 className="marketing-section-h2 mt-4 text-[#161B22]">This page isn’t in the plan.</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-[#565D69]">
          The address may have changed, or this page may no longer be published. Start at the campus overview or browse the help center.
        </p>
        <nav aria-label="Page recovery" className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="inline-flex min-h-11 items-center rounded-[3px] bg-[#3156D8] px-5 text-sm font-semibold text-white hover:bg-[#2746B9] transition-colors">
            Campus overview
          </Link>
          <Link href="/product" className="inline-flex min-h-11 items-center rounded-[3px] border border-[#161B22] bg-white px-5 text-sm font-semibold text-[#161B22] hover:bg-[#F9F8F4] transition-colors">
            Explore the platform
          </Link>
          <Link href="/help" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-[#3156D8] hover:underline">
            Help center
          </Link>
        </nav>
      </div>
    </main>
  );
}
