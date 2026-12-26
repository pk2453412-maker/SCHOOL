import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { ArrowUpRight, ArrowLeft, ArrowRight } from "lucide-react";
import type { EditorialPhoto } from "../shared/EditorialImage";
import s from "./reading.module.css";

export function EndLinks({ links }: { links: readonly [string, string][] }) {
  return (
    <nav aria-label="Explore Arclivo" className={s.end}>
      <div className="marketing-container">
        {links.map(([label, url]) => (
          <Link key={url} href={url}>
            {label}
            <ArrowUpRight size={22} aria-hidden />
          </Link>
        ))}
      </div>
    </nav>
  );
}
export function Contents({
  sections,
  label = "On this page",
}: {
  sections: readonly { id: string; heading: string }[];
  label?: string;
}) {
  return (
    <nav aria-label={label} className={s.contents}>
      <p>{label}</p>
      {sections.map((section, i) => (
        <a key={section.id} href={"#" + section.id}>
          <small>{String(i + 1).padStart(2, "0")}</small>
          {section.heading.replace(/^\d+\.\s+/, "")}
        </a>
      ))}
    </nav>
  );
}
export function ReaderHeader({
  home,
  title,
  intro,
  children,
  photo,
  dark = false,
}: {
  home: [string, string];
  title: string;
  intro: string;
  children?: ReactNode;
  photo?: EditorialPhoto;
  dark?: boolean;
}) {
  return (
    <header className={s.header} data-dark={dark}>
      <div className={"marketing-container " + (photo ? s.split : s.head)}>
        <div>
          <Link className={s.back} href={home[1]}>
            <ArrowLeft size={16} aria-hidden />
            {home[0]}
          </Link>
          <h1>{title}</h1>
          <p className={s.deck}>{intro}</p>
          {children}
        </div>
        {photo && (
          <div className={s.cover}>
            <Image
              fill
              preload
              sizes="(max-width:800px) 100vw,42vw"
              src={photo.src}
              alt={photo.alt}
            />
          </div>
        )}
      </div>
    </header>
  );
}
type LabelledLink = { title: string; slug: string };
export function PageTurns({
  base,
  previous,
  next,
}: {
  base: string;
  previous: LabelledLink | null;
  next: LabelledLink | null;
}) {
  return (
    <nav aria-label="Previous and next" className={s.turns}>
      {previous && (
        <Link href={base + previous.slug}>
          <small>
            <ArrowLeft size={15} aria-hidden />
            Previous
          </small>
          {previous.title}
        </Link>
      )}
      {next && (
        <Link href={base + next.slug}>
          <small>
            Next <ArrowRight size={15} aria-hidden />
          </small>
          {next.title}
        </Link>
      )}
    </nav>
  );
}
export function Story({
  home,
  title,
  subtitle,
  byline,
  publishedAt,
  minutes,
  category,
  photo,
  sections,
  related,
  products,
}: {
  home: [string, string];
  title: string;
  subtitle: string;
  byline: string;
  publishedAt?: string;
  minutes: number;
  category: string;
  photo: EditorialPhoto;
  sections: readonly {
    id: string;
    heading: string;
    paragraphs: readonly string[];
    checklist?: readonly string[];
  }[];
  related: readonly LabelledLink[];
  products: readonly { label: string; href: string }[];
}) {
  const blog = home[1] === "/blog";
  return (
    <main id="main-content" className={s.page}>
      <ReaderHeader home={home} title={title} intro={subtitle} photo={photo} dark={!blog}>
        <p className={s.meta}>
          {category}
          <i />
          {minutes} min read
        </p>
        <p className={s.author}>
          {byline}
          {publishedAt && " · " + publishedAt}
        </p>
      </ReaderHeader>
      <div className={"marketing-container " + s.reader}>
        <aside>
          <Contents sections={sections} label="In this article" />
          {products.length > 0 && (
            <nav className={s.related} aria-label="Related products">
              <p>Related products</p>
              {products.map((p) => (
                <Link key={p.href} href={p.href}>
                  {p.label}
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              ))}
            </nav>
          )}
        </aside>
        <article className={s.prose}>
          {sections.map((sec) => (
            <section key={sec.id} id={sec.id}>
              <h2>{sec.heading}</h2>
              {sec.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {sec.checklist?.length ? (
                <ul>
                  {sec.checklist.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
          {related.length > 0 && (
            <nav className={s.related} aria-label="Keep reading">
              <p>Keep reading</p>
              {related.map((r) => (
                <Link key={r.slug} href={home[1] + "/" + r.slug}>
                  {r.title}
                  <ArrowRight size={18} aria-hidden />
                </Link>
              ))}
            </nav>
          )}
        </article>
      </div>
      <EndLinks
        links={
          blog
            ? [
                ["Book a demo", "/book-demo"],
                ["Try the demo school", "/demo/school"],
              ]
            : [
                ["Book a demo", "/book-demo?source=resource-article"],
                ["Contact us", "/contact"],
              ]
        }
      />
    </main>
  );
}
