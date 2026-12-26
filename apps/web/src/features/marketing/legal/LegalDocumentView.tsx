import Link from "next/link";
import type { LegalDocumentDefinition } from "./legal-documents-data";
import { Contents, EndLinks } from "../reading/Reader";
import s from "../reading/reading.module.css";
import { PrintPolicy } from "../reading/PrintPolicy";
import { LegalLanguageNotice } from "../localization";

const POLICY_NAV_LINKS = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Refund Policy", href: "/refund-policy" },
  { label: "Cancellation Policy", href: "/cancellation-policy" },
  { label: "Cookie Policy", href: "/cookie-policy" },
  { label: "Acceptable Use", href: "/acceptable-use" },
  { label: "Data Protection", href: "/data-protection" },
] as const;

export function LegalDocumentView({ document }: { document: LegalDocumentDefinition }) {
  return (
    <main id="main-content" className={s.page}>
      <header className={s.policy}>
        <div className="marketing-container">
          <div>
            <Link href="/security" className={s.kicker}>
              Trust &amp; policies
            </Link>
            <h1>{document.title}</h1>
            <p className={s.deck}>{document.summary}</p>
            <LegalLanguageNotice />
          </div>
          <div className={s.stamp}>
            <strong>{document.approvalStatus.replaceAll("_", " ")}</strong>
            <span>Version {document.versionLabel}</span>
            <span>Updated {document.lastUpdated}</span>
            <PrintPolicy />
          </div>
        </div>
      </header>
      <div className={"marketing-container " + s.reader}>
        <aside>
          <Contents label="Document sections" sections={document.sections} />
          <details className={s.policies}>
            <summary>All policies</summary>
            <nav className={s.related} aria-label="Legal policies">
              {POLICY_NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={link.href === document.route ? "page" : undefined}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </details>
        </aside>
        <article className={s.prose}>
          <div role="note" className={s.warning}>
            <strong>Pending Authorized Legal / Commercial Sign-Off</strong>
            <p>{document.reviewNotice}</p>
          </div>
          {document.sections.map((section) => (
            <section id={section.id} key={section.id}>
              <h2>{section.heading}</h2>
              {section.body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </section>
          ))}
        </article>
      </div>
      <EndLinks
        links={[
          ["Trust Center", "/security"],
          ["Contact us", "/contact"],
        ]}
      />
    </main>
  );
}
