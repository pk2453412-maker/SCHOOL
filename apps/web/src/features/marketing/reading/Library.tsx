"use client";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import { useMarketingLocale } from "../localization";
import type { EditorialPhoto } from "../shared/EditorialImage";

import { editorialPhotos } from "../content/editorial-photos";
import { resourceCovers } from "../resources/resource-covers";
import { EndLinks } from "./Reader";
import s from "./reading.module.css";

type Listing = {
  slug: string;
  title: string;
  summary: string;
  subtitle: string;
  categorySlug: string;
  byline: string;
  readingMinutes: number;
  featured: boolean;
  cover?: EditorialPhoto | undefined;
};
export function Find({
  value,
  change,
  label,
  hint,
}: {
  value: string;
  change: (v: string) => void;
  label: string;
  hint?: string;
}) {
  return (
    <div className={s.find}>
      <Search size={19} aria-hidden />
      <input
        type="search"
        aria-label={label}
        placeholder={hint ?? label}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => change("")}>
          <X size={18} aria-hidden />
        </button>
      )}
    </div>
  );
}
export function Empty({ reset }: { reset: () => void }) {
  const hi = useMarketingLocale().locale === "hi";
  return (
    <div className={s.empty}>
      <p>{hi ? "कोई नतीजा नहीं मिला।" : "No matches. Try a different word or topic."}</p>
      <button type="button" className={s.textLink} onClick={reset}>
        {hi ? "फ़िल्टर हटाएँ" : "Clear all filters"} <X size={16} aria-hidden />
      </button>
    </div>
  );
}
export function Library({
  kind,
  items,
  topics,
}: {
  kind: "blog" | "resources";
  items: readonly Listing[];
  topics: readonly { slug: string; label: string }[];
}) {
  const hi = useMarketingLocale().locale === "hi",
    journal = kind === "blog";
  const [topic, select] = useState("all"),
    [query, search] = useState("");
  const term = query.trim().toLowerCase();
  const labels = new Map(topics.map((t) => [t.slug, t.label]));
  const filtered = items.filter(
    (a) =>
      (topic === "all" || a.categorySlug === topic) &&
      [a.title, a.summary, a.subtitle, a.byline, labels.get(a.categorySlug)]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
  const featured = items.find((a) => a.featured) ?? items[0];
  const lead = journal ? featured : undefined;
  const photo = (a: Listing) =>
    a.cover ?? resourceCovers[a.slug] ?? editorialPhotos["campus-library-collaboration"];
  const base = "/" + kind + "/";
  const clear = () => {
    search("");
    select("all");
  };
  const title = journal ? (hi ? "आर्कलिवो ब्लॉग" : "Arclivo Blog") : hi ? "संसाधन केंद्र" : "Resources";
  const searchLabel = journal
    ? hi
      ? "लेख खोजें"
      : "Search articles"
    : hi
      ? "गाइड खोजें"
      : "Search resources";
  return (
    <main id="main-content" className={s.page}>
      {lead ? (
        <section className={s.feature}>
          <div className={"marketing-container " + s.spread}>
            <div>
              <p className={s.kicker}>{title}</p>
              <h1>
                <Link href={base + lead.slug}>{lead.title}</Link>
              </h1>
              <p className={s.deck}>{lead.subtitle || lead.summary}</p>
              <div className={s.byline}>
                <Link className="marketing-action" href={base + lead.slug}>
                  {hi ? "लेख पढ़ें" : "Read article"} <ArrowRight size={17} aria-hidden />
                </Link>
                <span>
                  {lead.readingMinutes} {hi ? "मिनट" : "min read"}
                </span>
              </div>
            </div>
            <div className={s.cover}>
              <Image
                src={photo(lead).src}
                alt={photo(lead).alt}
                fill
                sizes="(max-width:800px) 100vw, 49vw"
                preload
              />
              <span>
                {hi ? "विशेष लेख" : "Featured"} <i /> {labels.get(lead.categorySlug)}
              </span>
            </div>
          </div>
        </section>
      ) : (
        <section className={s.hub}>
          <div className={"marketing-container " + s.spread}>
            <div>
              <p className={s.kicker}>{title}</p>
              <h1>
                {hi ? "स्कूल चलाने की" : "A practical guide"}{" "}
                <em>{hi ? "काम की गाइड।" : "to running a school."}</em>
              </h1>
              <p className={s.deck}>
                {hi
                  ? "दाख़िले से फ़ीस की रसीद तक, अपने काम के लिए सही गाइड चुनें।"
                  : "Plan a rollout, bring your records together or help a family get started with the school app."}
              </p>
              <a href="#browse" className="marketing-action" data-variant="gold">
                {hi ? "गाइड देखें" : "Browse guides"} <ArrowRight size={18} aria-hidden />
              </a>
            </div>
            <nav aria-label="Resource collections" className={s.collections}>
              {[
                ["Blog", "ब्लॉग", "/blog"],
                ["Help centre", "सहायता", "/help"],
                ["Documentation", "दस्तावेज़", "/docs"],
                ["Tutorials", "ट्यूटोरियल", "/tutorials"],
                ["Implementation", "शुरुआत करें", "/implementation"],
                ["Product updates", "अपडेट", "/updates"],
              ].map(([en, hindi, url], i) => (
                <Link key={url} href={url!}>
                  <small>0{i + 1}</small>
                  {hi ? hindi : en}
                  <ArrowUpRight size={19} aria-hidden />
                </Link>
              ))}
            </nav>
          </div>
        </section>
      )}
      <section className={"marketing-container " + s.browse} id="browse">
        <div className={s.bar}>
          <h2>{journal ? (hi ? "सभी लेख" : "All articles") : hi ? "स्कूल गाइड" : "School guides"}</h2>
          <Find value={query} change={search} label={searchLabel} />
        </div>
        <div className={s.filters} role="group" aria-label={hi ? "विषय" : "Filter by topic"}>
          {[
            { slug: "all", label: hi ? "सभी" : "All topics" },
            ...topics.filter((t) => items.some((a) => a.categorySlug === t.slug)),
          ].map((t) => (
            <button key={t.slug} aria-pressed={topic === t.slug} onClick={() => select(t.slug)}>
              {t.label}
            </button>
          ))}
        </div>
        {(term || topic !== "all") && (
          <p className={s.count} role="status">
            {filtered.length} {hi ? "नतीजे" : filtered.length === 1 ? "result" : "results"}
          </p>
        )}
        {filtered.length ? (
          <div className={s.tiles}>
            {filtered.map((a) => (
              <Link key={a.slug} prefetch={false} href={base + a.slug}>
                <div>
                  <Image
                    src={photo(a).src}
                    alt=""
                    fill
                    sizes="(max-width:600px) 93vw,(max-width:940px) 46vw,31vw"
                  />
                </div>
                <p className={s.meta}>
                  {labels.get(a.categorySlug) ?? a.categorySlug}
                  <i />
                  {a.readingMinutes} {hi ? "मिनट" : "min read"}
                </p>
                <h3>
                  {a.title} <ArrowUpRight size={20} aria-hidden />
                </h3>
                <p>{a.subtitle || a.summary}</p>
              </Link>
            ))}
          </div>
        ) : (
          <Empty reset={clear} />
        )}
      </section>
      <EndLinks
        links={
          journal
            ? [
                ["All resources", "/resources"],
                ["Book a demo", "/book-demo"],
              ]
            : [
                ["Interactive demo", "/demo"],
                ["Book a demo", "/book-demo?source=resources"],
              ]
        }
      />
    </main>
  );
}
