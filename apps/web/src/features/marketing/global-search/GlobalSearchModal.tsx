"use client";

import Link from "next/link";
import { type KeyboardEvent, useMemo, useRef, useState } from "react";
import { ArrowRight, Clock, Search, X } from "lucide-react";
import { useModalFocus } from "../navigation/useModalFocus";
import { marketingRoutes as r } from "../config/marketing-config";
import styles from "./search.module.css";
import { useMarketingLocale } from "@/features/marketing/localization";
import { searchPublicMarketingIndex, type PublicSearchCategory } from "./public-search-index";

const RECENT_SEARCHES_KEY = "arclivo.marketing.recentSearch.v1";

const destinations = [
  [r.studio, "School Studio", "स्कूल स्टूडियो"],
  [r.demoSchool, "Try the demo school", "डेमो स्कूल खोलें"],
  [r.toolsReadiness, "Check digital readiness", "डिजिटल तैयारी जाँचें"],
  [r.toolsWebsiteAudit, "Check your school website", "स्कूल की वेबसाइट जाँचें"],
  [r.compare, "Compare school systems", "स्कूल सॉफ़्टवेयर की तुलना करें"],
  [r.tour, "Take a product tour", "प्रोडक्ट टूर देखें"],
] as const;
const categories: Record<PublicSearchCategory, string> = {
  Products: "उत्पाद",
  Features: "सुविधाएँ",
  Documentation: "दस्तावेज़",
  Academy: "अकादमी",
  Changelog: "नए अपडेट",
  Company: "कंपनी",
  Tools: "टूल",
  Templates: "टेम्पलेट",
  Help: "सहायता",
  Resources: "संसाधन",
};

function HighlightMatches({ text, query }: { text: string; query: string }) {
  const cleanQuery = query.trim();
  if (!cleanQuery || cleanQuery.length < 2) return <>{text}</>;
  const escaped = cleanQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === cleanQuery.toLowerCase() ? (
          <mark key={idx}>{part}</mark>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
    </>
  );
}

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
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

  useModalFocus(containerRef, open, onClose);
  const hi = locale === "hi";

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

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    const count = searchOut.totalCount;
    if (!count || event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      document.getElementById("public-result-" + activeIndex)?.click();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = (activeIndex + (event.key === "ArrowDown" ? 1 : -1) + count) % count;
      setActiveIndex(next);
      document.getElementById("public-result-" + next)?.scrollIntoView?.({ block: "nearest" });
    }
  }

  function updateQuery(value: string) {
    setQuery(value);
    setActiveIndex(0);
    inputRef.current?.focus();
  }

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("searchModalTitle")}
      className={styles.overlay}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.panel} ref={containerRef}>
        <div className={styles.bar}>
          <Search size={21} aria-hidden />
          <input
            ref={inputRef}
            data-initial-focus
            type="search"
            aria-label={t("searchModalTitle")}
            value={query}
            onKeyDown={handleKey}
            onChange={(e) => updateQuery(e.target.value)}
            aria-controls={searchOut.totalCount ? "public-results" : undefined}
            aria-activedescendant={
              searchOut.totalCount ? "public-result-" + activeIndex : undefined
            }
            placeholder={hi ? "आर्कलिवो में खोजें" : "Search Arclivo"}
          />
          {query && (
            <button type="button" onClick={() => updateQuery("")}>
              {hi ? "हटाएँ" : "Clear"}
            </button>
          )}
          <button
            type="button"
            aria-label={hi ? "खोज बंद करें" : "Close search dialog"}
            onClick={onClose}
          >
            <X size={20} aria-hidden />
          </button>
        </div>
        <div
          className={styles.body}
          key={query}
          role={searchOut.totalCount ? "listbox" : undefined}
          aria-label={searchOut.totalCount ? (hi ? "खोज के नतीजे" : "Search results") : undefined}
          id="public-results"
        >
          {!query.trim() ? (
            <>
              {recentQueries.length > 0 && (
                <>
                  <h3>{hi ? "हाल की खोज" : "Recent searches"}</h3>
                  <div className={styles.recent}>
                    {recentQueries.map((item) => (
                      <button type="button" key={item} onClick={() => updateQuery(item)}>
                        <Clock size={15} aria-hidden />
                        {item}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <h3>{hi ? "सीधे यहाँ जाएँ" : "Quick links"}</h3>
              <div className={styles.links}>
                {destinations.map(([href, en, hindi]) => (
                  <Link key={href} href={href} prefetch={false} onClick={onClose}>
                    {hi ? hindi : en}
                    <ArrowRight size={16} aria-hidden />
                  </Link>
                ))}
              </div>
            </>
          ) : !searchOut.totalCount ? (
            <p role="status">
              {hi
                ? "कोई नतीजा नहीं मिला। कोई दूसरा शब्द खोजें।"
                : "No matches. Try a topic like attendance or fees."}
            </p>
          ) : (
            searchOut.groups.map((group) => (
              <section
                key={group.category}
                role="group"
                aria-label={hi ? categories[group.category] : group.category}
              >
                <h3>{hi ? categories[group.category] : group.category}</h3>
                <ul role="presentation">
                  {group.items.map((item) => {
                    const index = searchOut.flatItems.indexOf(item);
                    return (
                      <li role="presentation" key={item.id}>
                        <Link
                          href={item.href}
                          prefetch={false}
                          role="option"
                          id={"public-result-" + index}
                          aria-selected={activeIndex === index}
                          onFocus={() => setActiveIndex(index)}
                          onMouseMove={() => setActiveIndex(index)}
                          onClick={() => {
                            commitRecentQuery(query);
                            onClose();
                          }}
                        >
                          <span>
                            <strong>
                              <HighlightMatches
                                text={hi && item.titleHi ? item.titleHi : item.title}
                                query={query}
                              />
                            </strong>
                            <small>
                              <HighlightMatches text={item.description} query={query} />
                            </small>
                          </span>
                          <ArrowRight size={16} aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </div>
        <div className={styles.hint}>
          {hi ? "↑ ↓ चुनें　 Enter खोलें　 Esc बंद करें" : "↑ ↓ Select　 Enter Open　 Esc Close"}
        </div>
      </div>
    </div>
  );
}
