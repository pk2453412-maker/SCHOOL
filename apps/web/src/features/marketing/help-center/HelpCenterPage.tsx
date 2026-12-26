"use client";
import Link from "next/link";
import { useState, useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import { useMarketingLocale } from "../localization";
import { Find, Empty } from "../reading/Library";
import { EndLinks } from "../reading/Reader";
import s from "../reading/reading.module.css";
import { helpCategories, type HelpCategoryInfo } from "./help-catalog";
export interface PublicHelpArticleView {
  slug: string;
  categorySlug: string;
  title: string;
  summary: string;
  productName: string;
  productRoute: string;
  lastReviewed: string;
  curatedPopular?: boolean;
  previewNotice?: string;
}

export function HelpCenterPage({
  articles,
  categories = helpCategories,
  initialCategory = "all",
}: {
  articles: readonly PublicHelpArticleView[];
  categories?: readonly HelpCategoryInfo[];
  initialCategory?: string;
}) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(
    categories.some((c) => c.slug === initialCategory) ? initialCategory : "all",
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.slug, c.title);
    }
    return map;
  }, [categories]);

  const curatedGuides = useMemo(
    () => articles.filter((a) => a.curatedPopular).slice(0, 6),
    [articles],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((item) => {
      const catOk = selectedCategory === "all" || item.categorySlug === selectedCategory;
      const qOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q) ||
        (categoryMap.get(item.categorySlug) ?? item.categorySlug).toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [articles, categoryMap, query, selectedCategory]);

  const hi = useMarketingLocale().locale === "hi";
  const clear = () => {
    setQuery("");
    setSelectedCategory("all");
  };
  const popular = selectedCategory === "all" && !query.trim() ? curatedGuides.slice(0, 3) : [];
  return (
    <main id="main-content" className={s.page}>
      <section className={s.assist}>
        <div className="marketing-container">
          <p className={s.kicker}>{hi ? "सहायता केंद्र" : "Arclivo Help Centre"}</p>
          <h1>
            {hi ? "हम आपकी" : "How can we"} <em>{hi ? "क्या मदद करें?" : "help?"}</em>
          </h1>
          <Find
            value={query}
            change={setQuery}
            label={hi ? "सहायता खोजें" : "Search help articles"}
            hint={hi ? "लॉगिन, फ़ीस, हाज़िरी..." : "Search login, fees, attendance…"}
          />
          <nav aria-label="More help">
            <Link href="/docs">{hi ? "दस्तावेज़" : "Documentation"}</Link>
            <Link href="/academy">{hi ? "ट्यूटोरियल" : "Tutorials"}</Link>
            <Link href="/faq">{hi ? "आम सवाल" : "FAQs"}</Link>
          </nav>
        </div>
      </section>
      {popular.length > 0 && (
        <section className={"marketing-container " + s.popular} aria-label="Popular guides">
          {popular.map((item, i) => (
            <Link key={item.slug} href={"/help/" + item.slug}>
              <small>
                0{i + 1} / {categoryMap.get(item.categorySlug) ?? item.productName}
              </small>
              <span>
                {item.title}
                <ArrowUpRight size={21} aria-hidden />
              </span>
            </Link>
          ))}
        </section>
      )}
      <section className={"marketing-container " + s.directory}>
        <aside>
          <label className={s.mobilePicker}>
            {hi ? "विषय" : "Topic"}
            <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
              <option value="all">{hi ? "सभी विषय" : "All topics"}</option>
              {categories.map((c) => (
                <option value={c.slug} key={c.slug}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <nav className={s.side} aria-label="Help documentation categories">
            <p>{hi ? "विषय" : "Browse by topic"}</p>
            {[{ slug: "all", title: hi ? "सभी विषय" : "All topics" }, ...categories].map((c) => (
              <button
                key={c.slug}
                onClick={() => setSelectedCategory(c.slug)}
                aria-pressed={selectedCategory === c.slug}
              >
                {c.title}
                <small>
                  {c.slug === "all"
                    ? articles.length
                    : articles.filter((a) => a.categorySlug === c.slug).length}
                </small>
              </button>
            ))}
          </nav>
        </aside>
        <div>
          <div className={s.bar}>
            <h2>{categoryMap.get(selectedCategory) ?? (hi ? "सभी गाइड" : "All guides")}</h2>
            <span role="status">
              {filtered.length} {hi ? "गाइड" : filtered.length === 1 ? "guide" : "guides"}
            </span>
          </div>
          {filtered.length ? (
            filtered.map((guide) => (
              <Link
                className={s.row}
                key={guide.slug}
                prefetch={false}
                href={"/help/" + guide.slug}
              >
                <div>
                  <p className={s.meta}>
                    {categoryMap.get(guide.categorySlug) ?? guide.categorySlug}
                    {guide.previewNotice && <strong>Preview Readiness</strong>}
                  </p>
                  <h3>{guide.title}</h3>
                  <p>{guide.summary}</p>
                </div>
                <ArrowUpRight size={22} aria-hidden />
              </Link>
            ))
          ) : (
            <Empty reset={clear} />
          )}
        </div>
      </section>
      <EndLinks
        links={[
          ["Sign in for support", "/login"],
          ["Contact us", "/contact"],
          ["Book a demo", "/book-demo?source=help-center"],
        ]}
      />
    </main>
  );
}
