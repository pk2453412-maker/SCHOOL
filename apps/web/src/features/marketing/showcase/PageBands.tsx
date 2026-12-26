"use client";

import Link from "next/link";
import Image from "next/image";
import { useId, useState } from "react";
import { ArrowRight, ArrowLeft, ArrowUpRight, Plus, Minus } from "lucide-react";
import { editorialPhotos } from "../content/editorial-photos";
import { useMarketingLocale } from "../localization";
import type { MarketingProductEntry } from "../product-content/product-registry";
import type { PageFaqEntry, RelatedLinkItem } from "../shared/ProductPageBands";
import { pageAt, pages, type PageKey } from "./pages";
import { hindiNames } from "./hindi";
import s from "./showcase.module.css";

export function ProductFaqSection({
  heading = "Frequently asked questions",
  items,
}: {
  heading?: string;
  items: readonly PageFaqEntry[];
}) {
  const [active, set] = useState<number | null>(0);
  const id = useId();
  return (
    <section className={s.faq}>
      <div className="marketing-container">
        <div>
          <p className={s.eyebrow}>FAQs</p>
          <h2 className={s.title}>{heading}</h2>
          <Link href="/help" className={s.textLink}>
            Visit the help centre
            <ArrowUpRight size={16} aria-hidden />
          </Link>
        </div>
        <div>
          {items.map(({ question, answer }, i) => {
            const open = active === i,
              Icon = open ? Minus : Plus;
            return (
              <div key={question}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={id + i}
                    onClick={() => set(open ? null : i)}
                  >
                    {question}
                    <Icon size={19} aria-hidden />
                  </button>
                </h3>
                <p hidden={!open} id={id + i}>
                  {answer}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

type Destination = { label: string; href: string };
export function RelatedDestinationsBand({
  items,
  prevLink,
  nextLink,
  heading = "Explore more of Arclivo",
  eyebrow = "Related pages",
}: {
  eyebrow?: string;
  heading?: string;
  items: readonly RelatedLinkItem[];
  prevLink?: Destination;
  nextLink?: Destination;
}) {
  return (
    <section className={s.related}>
      <div className="marketing-container">
        <div className={s.bar}>
          <div>
            <p className={s.eyebrow}>{eyebrow}</p>
            <h2 className={s.title}>{heading}</h2>
          </div>
          <nav aria-label="More pages" className={s.actions}>
            {prevLink && (
              <Link className={s.textLink} href={prevLink.href}>
                <ArrowLeft size={17} aria-hidden />
                {prevLink.label}
              </Link>
            )}
            {nextLink && (
              <Link className={s.textLink} href={nextLink.href}>
                {nextLink.label}
                <ArrowRight size={17} aria-hidden />
              </Link>
            )}
          </nav>
        </div>
        <div className={s.cards}>
          {items.map((item, i) => {
            const info = pageAt(item.href);
            const photo =
              editorialPhotos[
                info?.photo ??
                  (
                    [
                      "campus-network-primary",
                      "education-future-architecture",
                      "campus-library-collaboration",
                    ] as const
                  )[i % 3]!
              ];
            return (
              <Link prefetch={false} key={item.href} href={item.href}>
                <div>
                  <Image
                    src={photo.src}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 95vw, (max-width:980px) 48vw, 31vw"
                  />
                </div>
                <h3>
                  {item.title}
                  {info === pages["mobile-apps"] && <small>Preview</small>}
                  <ArrowUpRight size={21} aria-hidden />
                </h3>
                <p>{info?.description ?? item.summary}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ProductCrossNavigation({
  heading,
  related,
}: {
  heading?: string;
  related: readonly MarketingProductEntry[];
}) {
  return (
    <RelatedDestinationsBand
      heading={heading ?? "Where to go next"}
      eyebrow="Explore Arclivo"
      items={related.map((item) => ({
        href: item.route,
        title: pageAt(item.route)?.label ?? item.displayName,
        category: item.category,
        summary: item.shortDescription,
      }))}
      nextLink={{ label: "All features", href: "/features" }}
    />
  );
}

export function PageClose({
  page,
  primaryHref = "/book-demo",
  secondaryHref,
  secondaryLabel,
}: {
  page: PageKey;
  primaryHref?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}) {
  const { t, locale } = useMarketingLocale();
  const hi = locale === "hi";
  const item = pages[page];
  const book = primaryHref.startsWith("/book-demo") ? primaryHref : "/book-demo";
  const side =
    secondaryHref ??
    (primaryHref === book || primaryHref === "/#book-demo" ? "/tour" : primaryHref);
  const label = secondaryLabel ?? pageAt(side)?.label ?? "Take a tour";
  return (
    <section className={s.closing}>
      <div className="marketing-container">
        <div>
          <p className={s.eyebrow}>{hi ? (hindiNames[item.href] ?? item.label) : item.label}</p>
          <h2 className={s.title}>
            {hi ? (
              <>
                अपने स्कूल के लिए <em>डेमो देखें।</em>
              </>
            ) : (
              <>
                See how it works <em>at your school.</em>
              </>
            )}
          </h2>
        </div>
        <div className={s.actions}>
          <Link href={book} className="marketing-action">
            {t("navBookDemo")}
            <ArrowRight size={17} aria-hidden />
          </Link>
          <Link href={side} className={s.textLink}>
            {hi ? (hindiNames[side] ?? label) : label}
            <ArrowUpRight size={17} aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
