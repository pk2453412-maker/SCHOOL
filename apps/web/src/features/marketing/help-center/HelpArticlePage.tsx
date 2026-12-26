import Link from "next/link";
import { Contents, ReaderHeader, EndLinks, PageTurns } from "../reading/Reader";
import s from "../reading/reading.module.css";
import { helpCategories } from "./help-catalog";
import { HelpArticleFeedback } from "./HelpArticleFeedback";
export interface PublicHelpDetailView {
  slug: string;
  categorySlug: string;
  title: string;
  summary: string;
  productName: string;
  productRoute: string;
  lastReviewed: string;
  previewNotice?: string;
  prerequisites: readonly string[];
  steps: readonly string[];
  troubleshooting: string;
}

export function HelpArticlePage({
  guide,
  siblingGuides,
  prevGuide,
  nextGuide,
}: {
  guide: PublicHelpDetailView;
  siblingGuides: readonly { slug: string; title: string }[];
  prevGuide: { slug: string; title: string } | null;
  nextGuide: { slug: string; title: string } | null;
}) {
  const categoryTitle =
    helpCategories.find((c) => c.slug === guide.categorySlug)?.title ?? guide.categorySlug;

  const related = siblingGuides.filter((item) => item.slug !== guide.slug);
  const sections = [
    { id: "prerequisites", heading: "Before you start" },
    { id: "steps", heading: "Step by step" },
    { id: "troubleshooting", heading: "Troubleshooting" },
  ];
  return (
    <main id="main-content" className={s.page}>
      <ReaderHeader home={["Help centre", "/help"]} title={guide.title} intro={guide.summary}>
        <p className={s.meta}>
          <Link href={"/help/" + guide.categorySlug}>{categoryTitle}</Link>
          <i />
          Reviewed {guide.lastReviewed}
        </p>
      </ReaderHeader>
      <div className={"marketing-container " + s.reader}>
        <aside>
          <Contents sections={sections} />
          <nav className={s.related} aria-label="Related links">
            <p>{related.length ? "More in " + categoryTitle : "Related product"}</p>
            {related.map((item) => (
              <Link key={item.slug} href={"/help/" + item.slug}>
                {item.title}
              </Link>
            ))}
            <Link href={guide.productRoute}>{guide.productName} →</Link>
          </nav>
        </aside>
        <article className={s.prose}>
          {guide.previewNotice && (
            <div className={s.warning}>
              <strong>Preview &amp; Operational Readiness Notice</strong>
              <p>{guide.previewNotice}</p>
            </div>
          )}
          <section id="prerequisites">
            <h2>Before you start</h2>
            <ul>
              {guide.prerequisites.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
          <section id="steps">
            <h2>Step by step</h2>
            <ol>
              {guide.steps.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ol>
          </section>
          <section id="troubleshooting">
            <h2>Troubleshooting</h2>
            <p>{guide.troubleshooting}</p>
            <HelpArticleFeedback slug={guide.slug} />
          </section>
          <PageTurns base="/help/" previous={prevGuide} next={nextGuide} />
        </article>
      </div>
      <EndLinks
        links={[
          ["Sign in for support", "/login"],
          ["Contact us", "/contact"],
        ]}
      />
    </main>
  );
}
