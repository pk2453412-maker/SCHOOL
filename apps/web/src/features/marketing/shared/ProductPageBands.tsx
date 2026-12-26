"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { SmoothDisclosure } from "../motion/MarketingMotion";

export interface PageFaqEntry {
  question: string;
  answer: string;
}

export interface RelatedLinkItem {
  title: string;
  summary: string;
  href: string;
  category: string;
}

export function ProductFaqSection({
  heading = "Frequently asked questions",
  items,
}: {
  heading?: string;
  items: readonly PageFaqEntry[];
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="border-t border-[#E4E7EC] bg-[#FFFFFF]">
      <div className="marketing-container py-14 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <span className="marketing-eyebrow">Questions &amp; Answers</span>
            <h2 className="marketing-h3 text-[#081B38]">{heading}</h2>
            <p className="text-sm leading-relaxed text-[#475467]">
              Practical details grounded in the current Arclivo School Cloud implementation.
            </p>
          </div>

          <div className="overflow-hidden rounded-[12px] border border-[#E4E7EC] bg-[#F8FAFC] lg:col-span-8">
            {items.map((item, idx) => {
              const open = openIdx === idx;
              return (
                <div key={item.question} className="border-b last:border-b-0 border-[#E4E7EC] bg-[#FFFFFF]">
                  <h3>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenIdx(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4.5 text-left hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <span className="marketing-font-display text-sm sm:text-base font-bold text-[#081B38]">
                        {item.question}
                      </span>
                      <span
                        aria-hidden="true"
                        className="flex size-7 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38]"
                      >
                        {open ? <Minus className="size-3.5" /> : <Plus className="size-3.5" />}
                      </span>
                    </button>
                  </h3>
                  <SmoothDisclosure open={open}>
                    <div className="px-5 pb-5 pr-10 text-sm leading-relaxed text-[#475467]">
                      {item.answer}
                    </div>
                  </SmoothDisclosure>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function RelatedDestinationsBand({
  eyebrow = "Connected Across the Platform",
  heading = "Related Products & Solutions",
  items,
  prevLink,
  nextLink,
}: {
  eyebrow?: string;
  heading?: string;
  items: readonly RelatedLinkItem[];
  prevLink?: { label: string; href: string };
  nextLink?: { label: string; href: string };
}) {
  return (
    <section className="border-t border-[#E4E7EC] bg-[#F8FAFC]">
      <div className="marketing-container py-14 lg:py-18 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E7EC] pb-4">
          <div>
            <span className="marketing-eyebrow">{eyebrow}</span>
            <h2 className="mt-1 marketing-h3 text-[#081B38]">{heading}</h2>
          </div>
          {(prevLink || nextLink) && (
            <nav aria-label="Module sequence navigation" className="flex items-center gap-3 text-xs font-semibold">
              {prevLink && (
                <Link
                  href={prevLink.href}
                  className="rounded-[6px] border border-[#E4E7EC] bg-[#FFFFFF] px-3 py-1.5 text-[#081B38] hover:border-[#1746D1] hover:text-[#1746D1]"
                >
                  ← {prevLink.label}
                </Link>
              )}
              {nextLink && (
                <Link
                  href={nextLink.href}
                  className="rounded-[6px] border border-[#E4E7EC] bg-[#FFFFFF] px-3 py-1.5 text-[#081B38] hover:border-[#1746D1] hover:text-[#1746D1]"
                >
                  {nextLink.label} →
                </Link>
              )}
            </nav>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {items.map((item) => (
            <Link
              key={item.href + item.title}
              href={item.href}
              className="group flex flex-col justify-between rounded-[12px] border border-[#E4E7EC] bg-[#FFFFFF] p-6 transition-colors hover:border-[#1746D1]"
            >
              <div className="space-y-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#1746D1]">
                  {item.category}
                </span>
                <h3 className="marketing-font-display text-lg font-bold text-[#081B38] group-hover:text-[#1746D1]">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#475467]">{item.summary}</p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[#E4E7EC] pt-3.5 text-xs font-semibold text-[#081B38] group-hover:text-[#1746D1]">
                <span>Explore</span>
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
