"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Clock, Search, X } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { searchPublicMarketingIndex } from "./public-search-index";

const RECENT_SEARCHES_KEY = "arclivo.marketing.recentSearch.v1";

function HighlightMatches({ text, query }: { text: string; query: string }) {
  const cleanQuery = query.trim();
  if (!cleanQuery || cleanQuery.length < 2) return <>{text}</>;
  const escaped = cleanQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === cleanQuery.toLowerCase() ? (
          <mark key={idx} className="rounded-[2px] bg-[#FFCB70]/60 px-0.5 text-[#161B22]">
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
    </>
  );
}

export function GlobalSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { locale, t } = useMarketingLocale();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentQueries, setRecentQueries] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter((v): v is string => typeof v === "string").slice(0, 5);
        }
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  const searchOut = useMemo(() => searchPublicMarketingIndex(query), [query]);

  function commitRecentQuery(text: string) {
    const clean = text.trim();
    if (clean.length < 2) return;
    const next = [clean, ...recentQueries.filter((r) => r !== clean)].slice(0, 5);
    setRecentQueries(next);
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }

  function navigateToResult(href: string) {
    commitRecentQuery(query);
    onClose();
    const link = containerRef.current?.querySelector(`a[href="${CSS.escape(href)}"]`);
    if (link instanceof HTMLAnchorElement) {
      link.click();
    } else if (typeof window !== "undefined") {
      window.location.assign(href);
    }
  }

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowDown" && searchOut.flatItems.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % searchOut.flatItems.length);
        return;
      }
      if (event.key === "ArrowUp" && searchOut.flatItems.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) =>
          (prev - 1 + searchOut.flatItems.length) % searchOut.flatItems.length,
        );
        return;
      }
      if (event.key === "Enter" && searchOut.flatItems.length > 0) {
        const target = searchOut.flatItems[activeIndex];
        if (target) {
          event.preventDefault();
          navigateToResult(target.href);
        }
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, searchOut.flatItems, activeIndex]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("searchModalTitle")}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#161B22]/55 px-4 pt-16 sm:pt-24 backdrop-blur-[2px]"
    >
      <div
        ref={containerRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-[6px] border border-[#161B22] bg-[#FFFFFF] shadow-2xl"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-[#DCDCD5] px-4 py-3.5">
          <Search className="size-4 shrink-0 text-[#3156D8]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            aria-label={t("searchModalTitle")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder={t("searchPlaceholder")}
            className="flex-1 bg-transparent text-sm text-[#161B22] outline-none placeholder:text-[#565D69]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
              }}
              className="cursor-pointer rounded-[2px] border border-[#DCDCD5] px-2 py-0.5 text-[11px] font-medium text-[#565D69] hover:text-[#161B22]"
            >
              Clear
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search dialog"
            className="cursor-pointer rounded-[3px] p-1 text-[#565D69] hover:text-[#161B22]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Results or Recent Searches */}
        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {!query.trim() ? (
            <div className="space-y-4">
              {recentQueries.length > 0 ? (
                <div className="space-y-2">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#565D69]">
                    Recent Searches
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {recentQueries.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setQuery(item)}
                        className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1 text-xs text-[#161B22] hover:border-[#3156D8]"
                      >
                        <Clock className="size-3 text-[#565D69]" aria-hidden="true" />
                        <span>{item}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3156D8]">
                  Popular Public Destinations
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { label: "School Studio (/studio)", href: "/studio" },
                    { label: "Arclivo Demo Academy (/demo/school)", href: "/demo/school" },
                    { label: "Digital Readiness Audit (/tools/readiness)", href: "/tools/readiness" },
                    { label: "Website Hygiene Audit (/tools/website-audit)", href: "/tools/website-audit" },
                    { label: "Compare Campus Systems (/compare)", href: "/compare" },
                    { label: "10-Chapter Tour (/tour)", href: "/tour" },
                  ].map((dest) => (
                    <Link
                      key={dest.href}
                      href={dest.href}
                      onClick={() => onClose()}
                      className="cursor-pointer flex items-center justify-between rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] px-3 py-2 text-left text-xs font-medium text-[#161B22] hover:border-[#3156D8]"
                    >
                      <span>{dest.label}</span>
                      <ArrowRight className="size-3.5 text-[#3156D8]" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : searchOut.totalCount === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#161B22]">
                No approved public matches found for “{searchOut.query}”
              </p>
              <p className="text-xs text-[#565D69]">
                Try searching for attendance, fees, website templates, School Studio, readiness, or Hindi terms like शुल्क / वेबसाइट.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {searchOut.groups.map((group) => (
                <div key={group.category} className="space-y-2">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3156D8]">
                    {group.category}
                  </p>
                  <ul className="space-y-1.5" role="listbox" aria-label={`${group.category} results`}>
                    {group.items.map((item) => {
                      const flatIdx = searchOut.flatItems.findIndex((f) => f.id === item.id);
                      const isSelected = flatIdx === activeIndex;
                      const displayTitle =
                        locale === "hi" && item.titleHi ? item.titleHi : item.title;

                      return (
                        <li key={item.id}>
                          <Link
                            href={item.href}
                            role="option"
                            aria-selected={isSelected}
                            onMouseEnter={() => setActiveIndex(flatIdx)}
                            onClick={() => {
                              commitRecentQuery(query);
                              onClose();
                            }}
                            className={cn(
                              "cursor-pointer flex w-full items-start justify-between gap-3 rounded-[3px] border p-2.5 text-left transition-colors",
                              isSelected
                                ? "border-[#3156D8] bg-[#F5F7FF]"
                                : "border-transparent bg-[#FAF9F5] hover:border-[#DCDCD5]",
                            )}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#161B22]">
                                <HighlightMatches text={displayTitle} query={query} />
                              </p>
                              <p className="mt-0.5 line-clamp-1 text-[11px] text-[#565D69]">
                                <HighlightMatches text={item.description} query={query} />
                              </p>
                            </div>
                            <span className="shrink-0 font-mono text-[10px] text-[#565D69]">
                              {item.href}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCDCD5] bg-[#FAF9F5] px-4 py-2 text-[11px] text-[#565D69]">
          <span>Navigate: ↑ ↓ · Open: Enter · Close: Esc</span>
          <span className="font-mono">Public Index Only · Draft &amp; Private Routes Excluded</span>
        </div>
      </div>
    </div>
  );
}
