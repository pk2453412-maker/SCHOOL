"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight, X } from "lucide-react";
import { useRef, useState } from "react";
import { ArclivoBrandMark } from "../brand/ArclivoBrandMark";
import { marketingRoutes as r, marketingTopNavigation } from "../config/marketing-config";
import { useMarketingLocale } from "../localization";
import { label, menuLabels, panels, sections, type Menu } from "./directory";
import { MenuFeature, MenuLink } from "./PlatformMegaMenu";
import { useModalFocus } from "./useModalFocus";
import s from "./navigation.module.css";

export function MobileMarketingMenu({ onClose }: { onClose: () => void }) {
  const [menu, select] = useState<Menu | null>(null);
  const { t, locale } = useMarketingLocale();
  const hi = locale === "hi";
  const drawer = useRef<HTMLDivElement>(null);
  useModalFocus(drawer, true, onClose);
  function show(next: Menu | null) {
    select(next);
    requestAnimationFrame(() => {
      drawer.current
        ?.querySelector<HTMLButtonElement>(next ? "[data-back]" : '[data-section="' + menu + '"]')
        ?.focus();
    });
  }

  return (
    <div
      className={s.drawer}
      ref={drawer}
      role="dialog"
      aria-modal="true"
      aria-label={hi ? "मोबाइल मेन्यू" : "Mobile marketing navigation"}
    >
      <div className={s.drawerTop}>
        {menu ? (
          <button className={s.back} data-back onClick={() => show(null)}>
            <ArrowLeft size={18} aria-hidden />
            {hi ? "मुख्य मेन्यू" : "Main menu"}
          </button>
        ) : (
          <Link href={r.home} onClick={onClose} className={s.brand}>
            <ArclivoBrandMark />
          </Link>
        )}
        <button
          data-initial-focus
          className={s.close}
          type="button"
          aria-label={hi ? "मेन्यू बंद करें" : "Close navigation menu"}
          onClick={onClose}
        >
          <X size={23} aria-hidden />
        </button>
      </div>
      <nav
        key={menu ?? "root"}
        className={s.drawerBody}
        aria-label={menu ? t(menuLabels[menu]) : hi ? "मुख्य मेन्यू" : "Main menu"}
      >
        {menu ? (
          <>
            <h2 className="marketing-section-h2">{t(menuLabels[menu])}</h2>
            {sections[menu].map(({ title, hindi, items, icon: Icon }) => (
              <section className={s.subgroup} key={title}>
                <h3>
                  <Icon aria-hidden size={18} />
                  {hi ? hindi : title}
                </h3>
                {items.map((item) => (
                  <MenuLink key={item.href} item={item} onClose={onClose} />
                ))}
              </section>
            ))}
            <div className={s.shortcuts}>
              {panels[menu].shortcuts.map((item) => (
                <Link prefetch={false} key={item.href} href={item.href} onClick={onClose}>
                  {label(item, hi)} <ArrowUpRight size={16} aria-hidden />
                </Link>
              ))}
            </div>
          </>
        ) : (
          marketingTopNavigation.map(({ id, href }) =>
            id === "pricing" ? (
              <Link key={id} className={s.mobileRow} href={href} onClick={onClose}>
                {t(menuLabels[id])}
                <ArrowUpRight size={21} aria-hidden />
              </Link>
            ) : (
              <button
                className={s.mobileRow}
                data-section={id}
                key={id}
                type="button"
                onClick={() => show(id)}
              >
                {t(menuLabels[id])}
                <ChevronRight size={21} aria-hidden />
              </button>
            ),
          )
        )}
        <MenuFeature menu={menu ?? "products"} onClose={onClose} />
      </nav>
      <div className={s.drawerActions}>
        <Link href={r.login} className="marketing-action" data-variant="outline" onClick={onClose}>
          {t("navLogin")}
        </Link>
        <Link href={r.bookDemo} className="marketing-action" onClick={onClose}>
          {t("navBookDemo")} <ArrowRight size={17} aria-hidden />
        </Link>
      </div>
    </div>
  );
}
