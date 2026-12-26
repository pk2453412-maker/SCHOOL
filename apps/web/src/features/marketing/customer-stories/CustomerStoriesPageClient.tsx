"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, FileCheck2 } from "lucide-react";

import { StartPanel } from "../public-pages/Editorial";
import s from "../reading/reading.module.css";
import type { ApprovedCustomerStory } from "./customer-stories-registry";

export function CustomerStoriesPageClient({
  stories,
}: {
  stories: readonly ApprovedCustomerStory[];
}) {
  return (
    <main className={s.page + " " + s.lessons} id="main-content">
      <StartPanel
        en={[
          "Customer stories",
          "In their",
          "own words.",
          "School stories are published here once the school has reviewed and approved them.",
        ]}
        hi={[
          "स्कूलों की कहानियाँ",
          "स्कूलों की",
          "अपनी ज़ुबानी।",
          "स्कूल से स्वीकृति मिलने के बाद ही उनकी कहानी यहाँ प्रकाशित होती है।",
        ]}
      />{" "}
      <section className="marketing-container py-12 lg:py-16">
        {stories.length === 0 ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-5 rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-8 lg:col-span-7">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#B45309] uppercase">
                <FileCheck2 className="size-4" aria-hidden="true" />
                Demo school
              </div>
              <h2 className="marketing-h3 text-[#161B22]">Take a look inside a sample school.</h2>
              <p className="text-sm leading-relaxed text-[#565D69]">
                Explore a fictional school with sample records. Follow a class, check attendance or
                see the school website as a parent would.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link href="/demo/school" className="marketing-action">
                  Explore the demo school <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
                <Link href="/studio" className={s.textLink}>
                  Open School Studio
                </Link>
              </div>
            </div>

            <aside className="space-y-3 rounded-[4px] border border-[#DCDCD5] bg-[#FAF9F5] p-6 text-xs lg:col-span-5">
              <p className="font-mono font-semibold text-[#3156D8] uppercase">
                How we review each story
              </p>
              {[
                "The school gives written permission to publish.",
                "We exclude identifying details about children and private student records.",
                "We check permission for every photograph.",
                "We verify reported results against school activity records.",
              ].map((gate) => (
                <p key={gate} className="flex items-start gap-2 text-[#161B22]">
                  <CheckCircle2
                    className="mt-0.5 size-3.5 shrink-0 text-[#0F766E]"
                    aria-hidden="true"
                  />
                  <span>{gate}</span>
                </p>
              ))}
              <p className="border-t border-[#DCDCD5] pt-3 text-[#475467]">
                Zero approved external stories currently published.
              </p>
            </aside>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {stories.map((st) => (
              <article key={st.slug} className="rounded-[4px] border border-[#DCDCD5] bg-white p-6">
                <h2 className="marketing-h3 text-[#161B22]">{st.schoolName}</h2>
                <p className="mt-2 text-sm text-[#565D69]">{st.summary}</p>
                <Link
                  href={`/customers/${st.slug}`}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#3156D8]"
                >
                  Read story →
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
