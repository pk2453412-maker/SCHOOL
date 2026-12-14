"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { editorialFaqItems } from "../content/roles-automation-data";

export function Section12FaqAccordion() {
  const [openId, setOpenId] = useState<string | null>(editorialFaqItems[0]?.id ?? null);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-b border-[#DCDCD5] bg-[#F5F3EE]"
    >
      <div className="marketing-container py-20 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Left Sticky Editorial Index Header */}
          <div className="lg:col-span-4 space-y-4">
            <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#3156D8] uppercase">
              12 / COMMON QUESTIONS
            </span>
            <h2 id="faq-heading" className="marketing-section-h2 text-[#161B22]">
              Practical answers for leadership teams.
            </h2>
            <p className="text-sm leading-relaxed text-[#565D69]">
              Straightforward clarity on multi-tenancy, white-label school websites, guardian separation, and daily faculty workflows.
            </p>
          </div>

          {/* Right Accessible Fine-Ruled Disclosure List */}
          <div className="lg:col-span-8 border-t border-[#161B22]">
            {editorialFaqItems.map((item) => {
              const isOpen = openId === item.id;
              const panelId = `faq-panel-${item.id}`;
              const triggerId = `faq-trigger-${item.id}`;

              return (
                <div key={item.id} className="border-b border-[#DCDCD5] bg-[#FFFFFF]/60">
                  <h3>
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="flex w-full items-center justify-between gap-6 px-5 py-6 text-left transition-colors hover:bg-[#FFFFFF] cursor-pointer"
                    >
                      <span className="marketing-font-display text-lg font-semibold text-[#161B22]">
                        {item.question}
                      </span>
                      <span
                        aria-hidden="true"
                        className="flex size-8 shrink-0 items-center justify-center border border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22]"
                      >
                        {isOpen ? <Minus className="size-4" /> : <Plus className="size-4" />}
                      </span>
                    </button>
                  </h3>

                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={triggerId}
                      className="px-5 pb-6 pr-14 text-sm leading-relaxed text-[#565D69]"
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
