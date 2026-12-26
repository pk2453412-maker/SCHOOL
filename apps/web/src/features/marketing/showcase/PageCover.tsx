"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ChevronRight } from "lucide-react";
import { editorialPhotos } from "../content/editorial-photos";
import { useMarketingLocale } from "../localization";
import { hindiCopy, hindiNames } from "./hindi";
import { pages, type PageKey } from "./pages";
import s from "./showcase.module.css";

export function PageCover({ page, demo = "/book-demo" }: { page: PageKey; demo?: string }) {
  const item = pages[page],
    photo = editorialPhotos[item.photo];
  const solution = item.href.startsWith("/solutions");
  const directory = page === "overview" || page === "Solutions";
  const { t, locale } = useMarketingLocale();
  const hi = locale === "hi";
  const copy = hi ? hindiCopy[page] : item;
  const section = solution ? t("navSolutions") : t("navProducts");
  return (
    <header className={s.cover} data-kind={solution ? "solutions" : "products"} data-page={page}>
      <div className={"marketing-container " + s.frame}>
        <div className={s.message}>
          <nav aria-label="Breadcrumb" className={s.crumb}>
            <Link href="/">{hi ? "होम" : "Home"}</Link>
            <ChevronRight size={14} aria-hidden />
            {directory ? (
              <span aria-current="page">{section}</span>
            ) : (
              <>
                <Link href={solution ? "/solutions" : "/products"}>{section}</Link>
                <ChevronRight size={14} aria-hidden />
                <span aria-current="page">
                  {hi ? (hindiNames[item.href] ?? item.label) : item.label}
                </span>
              </>
            )}
          </nav>
          <div className={s.summary}>
            {page === "mobile-apps" && (
              <p className={s.preview}>{hi ? "ऐप की प्रस्तावित रूपरेखा" : "Architecture Preview"}</p>
            )}
            <h1 lang={locale}>
              {copy.title} <em>{copy.emphasis}</em>
            </h1>
            <p className={s.copy} lang={locale}>
              {copy.description}
            </p>
            <div className={s.actions}>
              <a
                href="#explore"
                className="marketing-action"
                data-variant={solution ? undefined : "gold"}
              >
                {hi
                  ? page === "Solutions"
                    ? "भूमिका चुनें"
                    : page === "overview"
                      ? "उत्पाद देखें"
                      : page === "catalog"
                        ? "सुविधा खोजें"
                        : "उदाहरण देखें"
                  : item.action}
                <ArrowDown aria-hidden size={18} />
              </a>
              <Link className={s.textLink} href={demo === "/#book-demo" ? "/book-demo" : demo}>
                {t("navBookDemo")}
                <ArrowRight size={18} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
        <div className={s.picture}>
          <div>
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              sizes="(max-width:760px) 100vw, 52vw"
              preload
            />
          </div>
          <svg
            className={s.rays}
            width="70"
            height="62"
            aria-hidden
            viewBox="0 0 70 62"
            fill="none"
          >
            <path
              d="M5 47L31 53M24 17L42 37M55 4L57 25"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </header>
  );
}
