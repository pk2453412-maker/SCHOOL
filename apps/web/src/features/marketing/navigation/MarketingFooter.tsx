"use client";

import Link from "next/link";
import { ArrowUp, ArrowUpRight, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { ArclivoBrandMark } from "../brand/ArclivoBrandMark";
import { marketingRoutes as r } from "../config/marketing-config";
import { useMarketingLocale } from "../localization";
import { footerGroups, label, type Group } from "./directory";
import s from "./footer.module.css";

const policies = [
  { href: r.privacyPolicy, title: "Privacy Policy" },
  { href: r.terms, title: "Terms & Conditions" },
  { href: r.refundPolicy, title: "Refund Policy" },
  { href: r.cancellationPolicy, title: "Cancellation Policy" },
  { href: r.cookiePolicy, title: "Cookie Policy" },
  { href: r.acceptableUse, title: "Acceptable Use" },
  { href: r.dataProtection, title: "Data Protection" },
];

function FooterGroup({ group, id, hi }: { group: Group; id: string; hi: boolean }) {
  const [open, setOpen] = useState(false);
  const heading = hi ? group.hindi : group.title;
  const Icon = open ? Minus : Plus;
  return (
    <section className={s.group}>
      <h2>
        <span>{heading}</span>
        <button
          type="button"
          aria-label={hi ? heading + " के लिंक" : heading + " links"}
          aria-controls={id}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {heading} <Icon size={18} aria-hidden />
        </button>
      </h2>
      <ul id={id} data-open={open}>
        {group.items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} prefetch={false}>
              {label(item, hi)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MarketingFooter() {
  const { locale, t } = useMarketingLocale();
  const hi = locale === "hi";
  return (
    <footer className={`marketing-inverse ${s.footer}`}>
      <div className="marketing-container">
        <div className={s.mast}>
          <Link href="/" aria-label={hi ? "आर्कलिवो होम" : "Arclivo School Cloud home"}>
            <ArclivoBrandMark variant="dark-bg" />
          </Link>
          <div className={s.actions}>
            <Link href={r.login} className={s.login}>
              {hi ? "पोर्टल लॉगिन" : "Portal login"}
              <ArrowUpRight size={16} aria-hidden />
            </Link>
            <Link
              href={r.bookDemo}
              className="marketing-action"
              data-variant="gold"
              data-size="small"
            >
              {t("navBookDemo")} <ArrowUpRight size={16} aria-hidden />
            </Link>
            <button
              className={s.top}
              type="button"
              aria-label={hi ? "ऊपर जाएँ" : "Back to top"}
              onClick={() => {
                window.scrollTo({
                  top: 0,
                  behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "instant"
                    : "smooth",
                });
                document
                  .querySelector<HTMLElement>(".marketing-theme header a")
                  ?.focus({ preventScroll: true });
              }}
            >
              <ArrowUp aria-hidden size={19} />
            </button>
          </div>
        </div>
        <nav className={s.columns} aria-label={hi ? "सभी पेज" : "Footer navigation"}>
          {footerGroups.map((group, index) => (
            <FooterGroup key={group.title} group={group} id={"footer-links-" + index} hi={hi} />
          ))}
        </nav>
      </div>
      <div className={s.campus} aria-hidden />
      <div className={`marketing-container ${s.bottom}`}>
        <p>© {new Date().getFullYear()} ArclivoLabs</p>
        <nav aria-label={hi ? "नीतियाँ" : "Legal and support footer links"}>
          {policies.map((item) => (
            <Link key={item.href} prefetch={false} href={item.href}>
              {label(item, hi)}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
