"use client";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUpRight, Check, Copy, Download } from "lucide-react";
import { ArclivoBrandMark } from "../brand/ArclivoBrandMark";
import { brandAssets, brandColors } from "../brand/identity";
import { verifiedCompanyRegistry as names } from "../company/company-registry";
import { useMarketingLocale } from "../localization";
import styles from "./brand-center.module.css";

const marks = [
  {
    asset: "light-bg",
    en: "Primary horizontal wordmark",
    hi: "मुख्य लोगो",
    use: "For light backgrounds",
    useHi: "हल्के बैकग्राउंड पर",
  },
  {
    asset: "dark-bg",
    en: "Reversed wordmark",
    hi: "सफ़ेद लोगो",
    use: "For dark backgrounds",
    useHi: "गहरे बैकग्राउंड पर",
  },
  {
    asset: "symbol",
    en: "School gate symbol",
    hi: "स्कूल गेट का चिह्न",
    use: "For small spaces and icons",
    useHi: "आइकन और छोटी जगहों के लिए",
  },
  {
    asset: "mono",
    en: "Single-colour wordmark",
    hi: "एक रंग का लोगो",
    use: "For one-colour printing",
    useHi: "एक रंग में छपाई के लिए",
  },
] as const;

const palette = [
  ["navy", "Midnight navy", "Headings and dark surfaces", "शीर्षक और गहरे बैकग्राउंड"],
  ["gold", "Warm gold", "Highlights and key actions", "ज़रूरी बटन और संकेत"],
  ["ivory", "Ivory", "Page backgrounds", "पेज का बैकग्राउंड"],
  ["paper", "Paper white", "Forms and documents", "फ़ॉर्म और दस्तावेज़"],
  ["slate", "Slate", "Body text and captions", "टेक्स्ट और कैप्शन"],
  ["cobalt", "Cobalt", "Links and focus rings", "लिंक और फ़ोकस"],
] as const;

const naming = [
  [names.parentBrandName, "Company", "कंपनी"],
  [names.productName, "School management software", "स्कूल प्रबंधन सॉफ़्टवेयर"],
  [names.studioProductName, "Website and app design", "वेबसाइट और ऐप डिज़ाइन"],
  [names.creativeConcept, "Brand theme", "ब्रांड की थीम"],
];

function download(url: string, fileName: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function downloadGuide(hi: boolean) {
  const text = [
    names.productName,
    "",
    ...naming.map(([term, en, hindi]) => `${term} — ${hi ? hindi : en}`),
    "",
    hi
      ? "लोगो के चारों ओर चिह्न की ऊँचाई जितनी जगह खाली रखें।"
      : "Leave one symbol height of clear space on each side of the logo.",
    ...marks.map(
      (mark) => `${brandAssets[mark.asset].split("/").pop()} — ${hi ? mark.useHi : mark.use}`,
    ),
    "",
    ...palette.map(
      ([key, name, use, useHi]) => `${name}  ${brandColors[key]}  ${hi ? useHi : use}`,
    ),
    "",
    hi
      ? "शीर्षकों के लिए Newsreader, टेक्स्ट और बटन के लिए Inter और हिंदी के लिए Noto Sans Devanagari का इस्तेमाल करें।"
      : "Use Newsreader for headlines, Inter for text and controls, and Noto Sans Devanagari for Hindi.",
  ].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  download(url, "arclivo-brand-guidelines.txt");
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function GateStudy() {
  return (
    <div className={styles.study} aria-hidden="true">
      <svg viewBox="0 0 560 380" fill="none">
        <g stroke="currentColor" strokeWidth="0.85" opacity=".36">
          <circle cx="280" cy="190" r="166" />
          <circle cx="280" cy="190" r="114" />
          <path d="M12 79H548M12 151H548M12 299H548M168 16V364M392 16V364M228 16V364M332 16V364" />
          <path
            strokeDasharray="5 5"
            d="M280 0V380M0 190H560M34 239L365 10M526 239L195 10M34 327L465 29M526 327L95 29"
          />
        </g>
        <g stroke="var(--marketing-gold)" strokeWidth="1.4">
          <path d="M22 28h12m-6 -6v12M526 28h12m-6 -6v12M22 352h12m-6 -6v12M526 352h12m-6 -6v12" />
        </g>
        <image href={brandAssets.darkSymbol} x="120" y="27" width="320" height="320" />
      </svg>
    </div>
  );
}

export function BrandCenterPage() {
  const hi = useMarketingLocale().locale === "hi";
  const [feedback, setFeedback] = useState<{ hex: string; success: boolean } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  async function copyHex(hex: string) {
    try {
      await navigator.clipboard.writeText(hex);
      setFeedback({ hex, success: true });
    } catch {
      setFeedback({ hex, success: false });
    }
  }

  return (
    <main id="main-content" className={styles.page + " " + s.brand}>
      {" "}
      <section className={styles.cover}>
        <div className={`marketing-container ${styles.spread}`}>
          <div>
            <p className="marketing-kicker marketing-eyebrow">{names.productName}</p>
            <h1 className="marketing-hero-h1">
              {hi ? "आर्कलिवो ब्रांड" : "Arclivo Brand"}{" "}
              <span className="marketing-serif-emphasis">
                {hi ? "और मीडिया सेंटर" : "& Media Center"}
              </span>
            </h1>
            <p className="marketing-lead">
              {hi
                ? "स्कूल के सर्कुलर, प्रेज़ेंटेशन और समाचारों में इस्तेमाल के लिए हमारे लोगो, रंग और फ़ॉन्ट यहाँ मिलेंगे।"
                : "Logos, colours and type for school circulars, presentations and stories about Arclivo."}
            </p>
            <div className={styles.actions}>
              <button type="button" onClick={() => downloadGuide(hi)} className="marketing-action">
                <Download size={17} aria-hidden="true" />
                {hi ? "ब्रांड गाइड डाउनलोड करें" : "Download brand guide"} <small>TXT</small>
              </button>
              <a className={styles.textLink} href="#logos">
                {hi ? "लोगो देखें" : "View logos"} <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
          <GateStudy />
        </div>
      </section>
      <div className={`marketing-container ${styles.library}`}>
        <section id="logos">
          <div className={styles.sectionTop}>
            <h2 className="marketing-section-h2">{hi ? "लोगो" : "Logos"}</h2>
            <p>
              {hi
                ? "लोगो के चारों ओर चिह्न की ऊँचाई जितनी जगह खाली रखें।"
                : "Leave one symbol height of clear space on each side."}
            </p>
          </div>
          <div className={styles.marks}>
            {marks.map((mark) => {
              const symbol = mark.asset === "symbol";
              const src = brandAssets[mark.asset];
              const label = hi ? mark.hi : mark.en;
              return (
                <article key={mark.asset}>
                  <div className={styles.sample} data-asset={mark.asset}>
                    <ArclivoBrandMark variant={symbol ? "light-bg" : mark.asset} compact={symbol} />
                  </div>
                  <h3>{label}</h3>
                  <p>{hi ? mark.useHi : mark.use}</p>
                  <button
                    type="button"
                    className={styles.textLink}
                    aria-label={hi ? `${label} SVG डाउनलोड करें` : `Download ${label} SVG`}
                    onClick={() => download(src, src.split("/").pop()!)}
                  >
                    <Download size={16} aria-hidden="true" /> SVG
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        <section>
          <div className={styles.sectionTop}>
            <h2 className="marketing-section-h2">{hi ? "रंग" : "Colour palette"}</h2>
            <p>
              {hi ? "रंग का कोड कॉपी करने के लिए उसे चुनें।" : "Select a colour to copy its hex code."}
            </p>
          </div>
          <div className={styles.palette}>
            {palette.map(([key, name, usage, useHi]) => {
              const hex = brandColors[key];
              const copied = feedback?.hex === hex && feedback.success;
              const Icon = copied ? Check : Copy;
              return (
                <div key={hex}>
                  <button
                    type="button"
                    style={{ background: hex }}
                    data-colour={key}
                    aria-label={`${hi ? "कॉपी करें" : "Copy"} ${name} ${hex}`}
                    onClick={() => void copyHex(hex)}
                  >
                    <span>{hex}</span> <Icon size={16} aria-hidden="true" />
                  </button>
                  <h3>{name}</h3>
                  <p>{hi ? useHi : usage}</p>
                </div>
              );
            })}
          </div>
          <div role="status" className={styles.message}>
            {feedback &&
              (feedback.success
                ? hi
                  ? `${feedback.hex} कॉपी हो गया।`
                  : `Copied ${feedback.hex}`
                : hi
                  ? `कोड खुद कॉपी करें — ${feedback.hex}`
                  : `Copy this code manually — ${feedback.hex}`)}
          </div>
        </section>

        <section>
          <h2 className="marketing-section-h2">{hi ? "फ़ॉन्ट" : "Typography"}</h2>
          <dl className={styles.specimens}>
            <div>
              <dt>Newsreader</dt>
              <dd lang="en">
                From the <em>first bell.</em>
              </dd>
            </div>
            <div>
              <dt>Inter</dt>
              <dd lang="en">Class VIII meets in the library at 10 am.</dd>
            </div>
            <div>
              <dt>Noto Sans Devanagari</dt>
              <dd className="marketing-font-devanagari" lang="hi">
                आज की पहली कक्षा लाइब्रेरी में है।
              </dd>
            </div>
          </dl>
        </section>

        <section className={styles.names}>
          <h2 className="marketing-section-h2">{hi ? "ब्रांड के नाम" : "How to refer to us"}</h2>
          <dl>
            {naming.map(([term, english, hindi]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{hi ? hindi : english}</dd>
              </div>
            ))}
          </dl>
          <Link href="/studio" className={styles.textLink}>
            {hi ? "स्कूल स्टूडियो खोलें" : "Explore School Studio"}{" "}
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </main>
  );
}
