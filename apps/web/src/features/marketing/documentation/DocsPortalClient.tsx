"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronDown, ArrowRight } from "lucide-react";
import { useMarketingLocale } from "../localization";
import { Find, Empty } from "../reading/Library";
import { Contents, PageTurns, EndLinks } from "../reading/Reader";
import s from "../reading/reading.module.css";
import { DOC_SECTION_GROUPS, type DocumentationArticle } from "./docs-catalog";

function renderInlineCodeSegments(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) =>
    part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
      <code
        key={idx}
        className="mx-0.5 rounded-[2px] border border-[#E4E7EC] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[0.86em] text-[#081B38]"
      >
        {part.slice(1, -1)}
      </code>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

export function DocsPortalClient({
  articles,
  activeDoc,
  previous,
  next,
}: {
  articles: readonly DocumentationArticle[];
  activeDoc: DocumentationArticle;
  previous: DocumentationArticle | null;
  next: DocumentationArticle | null;
}) {
  const { locale } = useMarketingLocale();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("ALL");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const products = useMemo(
    () => ["ALL", ...Array.from(new Set(articles.map((a) => a.productLabel)))],
    [articles],
  );

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((doc) => {
      if (selectedProduct !== "ALL" && doc.productLabel !== selectedProduct) return false;
      if (!q) return true;
      return `${doc.title} ${doc.summary} ${doc.productLabel} ${doc.groupId} ${doc.blocks.map((b) => b.heading).join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [articles, searchQuery, selectedProduct]);

  const query = searchQuery.trim().toLowerCase();
  const matchesTitle = (a: DocumentationArticle) => a.title.toLowerCase().includes(query);
  const groups = query
    ? [
        {
          id: "titles",
          title: locale === "hi" ? "शीर्षक" : "Matching titles",
          docs: filteredArticles
            .filter(matchesTitle)
            .sort(
              (a, b) =>
                Number(b.title.toLowerCase() === query) - Number(a.title.toLowerCase() === query),
            ),
        },
        {
          id: "related",
          title: locale === "hi" ? "अन्य" : "Other matches",
          docs: filteredArticles.filter((a) => !matchesTitle(a)),
        },
      ]
    : DOC_SECTION_GROUPS.map((group) => ({
        ...group,
        docs: filteredArticles.filter((a) => a.groupId === group.id),
      }));

  const activeGroup = DOC_SECTION_GROUPS.find((g) => g.id === activeDoc.groupId);

  const hi = locale === "hi";
  return (
    <main className={s.page} id="main-content">
      <header className={s.docsTop}>
        <div className="marketing-container">
          <Link href="/docs" className={s.kicker}>
            {hi ? "आर्कलिवो दस्तावेज़" : "Arclivo Docs"}
          </Link>
          <nav aria-label="More guides">
            <Link href="/getting-started">{hi ? "शुरुआत करें" : "Getting started"}</Link>
            <Link href="/help">{hi ? "सहायता" : "Help centre"}</Link>
          </nav>
        </div>
      </header>
      <div className={"marketing-container " + s.docs}>
        <aside className={s.tree}>
          <button
            className={s.mobileNav}
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-controls="doc-menu"
            aria-expanded={mobileNavOpen}
          >
            {hi ? "दस्तावेज़ खोजें" : "Browse & search docs"}
            <ChevronDown size={18} aria-hidden />
          </button>
          <div id="doc-menu" data-open={mobileNavOpen}>
            <Find
              label={hi ? "दस्तावेज़ खोजें" : "Search docs"}
              value={searchQuery}
              change={setSearchQuery}
            />
            <select
              aria-label={hi ? "उत्पाद" : "Product area"}
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
            >
              {products.map((p) => (
                <option key={p} value={p}>
                  {p === "ALL" ? (hi ? "सभी उत्पाद" : "All products") : p}
                </option>
              ))}
            </select>
            <nav aria-label="Documentation tree navigation" className={s.side}>
              {groups.map((g) => {
                const docs = g.docs;
                return docs.length ? (
                  <div key={g.id}>
                    <p>{g.title}</p>
                    {docs.map((doc) => (
                      <Link
                        prefetch={false}
                        href={"/docs/" + doc.slug}
                        aria-current={doc.slug === activeDoc.slug ? "page" : undefined}
                        key={doc.slug}
                        onClick={() => setMobileNavOpen(false)}
                      >
                        {doc.title}
                      </Link>
                    ))}
                  </div>
                ) : null;
              })}
              {!filteredArticles.length && (
                <Empty
                  reset={() => {
                    setSearchQuery("");
                    setSelectedProduct("ALL");
                  }}
                />
              )}
            </nav>
          </div>
        </aside>
        <article className={s.prose}>
          <header>
            <p className={s.meta}>
              {activeGroup?.title}
              <i />
              {activeDoc.versionLabel}
            </p>
            <h1>{activeDoc.title}</h1>
            <p className={s.deck}>{activeDoc.summary}</p>
            <small>Reviewed {activeDoc.lastReviewed}</small>
          </header>
          {activeDoc.previewNotice && (
            <div className={s.warning}>
              <strong>Architecture preview</strong>
              <p>{activeDoc.previewNotice}</p>
            </div>
          )}
          {activeDoc.helpCanonicalSlug && (
            <Link className={s.guide} href={"/help/" + activeDoc.helpCanonicalSlug}>
              Open the step-by-step help guide <ArrowRight size={17} aria-hidden />
            </Link>
          )}
          {activeDoc.blocks.map((b) => (
            <section key={b.id} id={b.id}>
              <h2>{b.heading}</h2>
              {b.paragraphs.map((p, i) => (
                <p key={i}>{renderInlineCodeSegments(p)}</p>
              ))}
              {b.steps?.length ? (
                <ol>
                  {b.steps.map((step, i) => (
                    <li key={i}>{renderInlineCodeSegments(step)}</li>
                  ))}
                </ol>
              ) : null}
              {b.codeExample && (
                <pre>
                  <code>{b.codeExample}</code>
                </pre>
              )}
            </section>
          ))}
          <PageTurns base="/docs/" previous={previous} next={next} />
        </article>
        <aside className={s.outline}>
          <Contents sections={activeDoc.blocks} />
          {activeDoc.relatedSlugs.length > 0 && (
            <nav className={s.related} aria-label="Related references">
              <p>Related references</p>
              {activeDoc.relatedSlugs.map((slug) => {
                const doc = articles.find((a) => a.slug === slug);
                return doc ? (
                  <Link href={"/docs/" + slug} key={slug}>
                    {doc.title}
                  </Link>
                ) : null;
              })}
            </nav>
          )}
        </aside>
      </div>
      <EndLinks
        links={[
          ["Getting started", "/getting-started"],
          ["Tutorials", "/academy"],
          ["Help centre", "/help"],
        ]}
      />
    </main>
  );
}
