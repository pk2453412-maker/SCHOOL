"use client";

import { useState } from "react";
import { cn } from "@arclivo/ui";
import {
  productExperienceTabs,
  type ProductWorkspaceTab,
} from "../content/product-experience-data";

export function Section05ProductExperience() {
  const [selectedTabId, setSelectedTabId] =
    useState<ProductWorkspaceTab["id"]>("overview");

  const activeTab =
    productExperienceTabs.find((tab) => tab.id === selectedTabId) ??
    productExperienceTabs[0]!;

  return (
    <section
      id="product-experience"
      aria-labelledby="product-experience-heading"
      className="border-b border-[#DCDCD5] bg-[#FFFFFF]"
    >
      <div className="marketing-container py-20 lg:py-28">
        <div className="max-w-3xl space-y-3 mb-12">
          <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#3156D8] uppercase">
            05 / INTERACTIVE WORKSPACE PREVIEW
          </span>
          <h2 id="product-experience-heading" className="marketing-section-h2 text-[#161B22]">
            Inspect how clarity carries across every daily module.
          </h2>
          <p className="text-base leading-relaxed text-[#565D69]">
            Switch across core ERP workspaces below to examine the actual rules, safeguards, and layout philosophy built into Arclivo. All samples represent illustrative product previews.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Architectural Selector Rail */}
          <div
            role="tablist"
            aria-label="Product workspace switchers"
            className="flex flex-col border border-[#DCDCD5] bg-[#F5F3EE] lg:col-span-4 divide-y divide-[#DCDCD5]"
          >
            {productExperienceTabs.map((tab) => {
              const selected = tab.id === selectedTabId;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSelectedTabId(tab.id)}
                  className={cn(
                    "flex items-center justify-between px-5 py-4 text-left transition-colors cursor-pointer",
                    selected
                      ? "bg-[#161B22] text-white"
                      : "bg-transparent text-[#161B22] hover:bg-[#FFFFFF]",
                  )}
                >
                  <div>
                    <span
                      className={cn(
                        "block font-mono text-[10px] tracking-[0.12em]",
                        selected ? "text-[#FFCB70]" : "text-[#565D69]",
                      )}
                    >
                      {tab.code}
                    </span>
                    <span className="marketing-font-display text-base font-semibold">
                      {tab.label}
                    </span>
                  </div>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "font-mono text-xs",
                      selected ? "text-[#BCE6CB]" : "text-[#565D69]",
                    )}
                  >
                    {selected ? "ACTIVE" : "VIEW →"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Framed Product Workbench Window */}
          <div
            role="tabpanel"
            aria-label={`${activeTab.label} preview`}
            className="border border-[#161B22] bg-[#F5F3EE] lg:col-span-8"
          >
            {/* Window Top Frame */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] bg-[#FFFFFF] px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-semibold text-[#3156D8]">
                  {activeTab.previewHeader.routeTag}
                </span>
                <span className="hidden sm:inline text-xs text-[#565D69]">
                  {activeTab.previewHeader.contextLabel}
                </span>
              </div>
              <span className="border border-[#DCDCD5] bg-[#BCE6CB]/40 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0F3B24]">
                {activeTab.previewHeader.badgeText}
              </span>
            </div>

            <div className="p-6 lg:p-8 space-y-6">
              <div className="space-y-2">
                <h3 className="marketing-h3 text-[#161B22]">{activeTab.headline}</h3>
                <p className="text-sm leading-relaxed text-[#565D69]">{activeTab.summary}</p>
              </div>

              {/* Architecture Highlights Strip */}
              <div className="grid gap-3 sm:grid-cols-3">
                {activeTab.metrics.map((metric) => (
                  <div key={metric.label} className="border border-[#DCDCD5] bg-[#FFFFFF] p-4">
                    <p className="font-mono text-[10px] tracking-[0.1em] text-[#565D69] uppercase">
                      {metric.label}
                    </p>
                    <p className="mt-1 marketing-font-display text-lg font-semibold text-[#161B22]">
                      {metric.value}
                    </p>
                    <p className="mt-1 text-xs text-[#565D69]">{metric.note}</p>
                  </div>
                ))}
              </div>

              {/* Structured Table Preview */}
              <div className="border border-[#DCDCD5] bg-[#FFFFFF]">
                <div className="border-b border-[#DCDCD5] bg-[#F9F8F4] px-4 py-2 font-mono text-[11px] font-medium text-[#565D69] uppercase">
                  Sample Module Operations
                </div>
                <ul className="divide-y divide-[#DCDCD5]">
                  {activeTab.rows.map((row) => (
                    <li
                      key={row.title}
                      className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#161B22]">{row.title}</p>
                        <p className="text-xs text-[#565D69]">{row.subtitle}</p>
                      </div>
                      <span
                        className={cn(
                          "w-fit border px-2.5 py-1 font-mono text-[11px] font-medium",
                          row.tone === "cobalt" && "border-[#3156D8]/30 bg-[#3156D8]/10 text-[#3156D8]",
                          row.tone === "mint" && "border-[#82C9A0] bg-[#BCE6CB]/45 text-[#0F3B24]",
                          row.tone === "amber" && "border-[#E3B252] bg-[#FFCB70]/45 text-[#3D2800]",
                          row.tone === "neutral" && "border-[#DCDCD5] bg-[#F5F3EE] text-[#565D69]",
                        )}
                      >
                        {row.meta}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Controls List */}
              <div className="border-t border-[#DCDCD5] pt-4">
                <p className="mb-2 font-mono text-[11px] font-semibold tracking-[0.1em] text-[#565D69] uppercase">
                  Enforced Server Safeguards
                </p>
                <ul className="grid gap-2 sm:grid-cols-3 text-xs text-[#161B22]">
                  {activeTab.keyControls.map((control) => (
                    <li key={control} className="flex items-start gap-2">
                      <span aria-hidden="true" className="mt-1 size-1.5 shrink-0 bg-[#3156D8]" />
                      <span>{control}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
