"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown, Globe2, Menu as MenuIcon, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArclivoBrandMark } from "../brand/ArclivoBrandMark";
import { marketingRoutes as r, marketingTopNavigation } from "../config/marketing-config";
import { GlobalSearchModal } from "../global-search";
import { useMarketingLocale } from "../localization";
import { menuLabels, sections, type Menu } from "./directory";
import { MobileMarketingMenu } from "./MobileMarketingMenu";
import { PlatformMegaMenu } from "./PlatformMegaMenu";
import s from "./navigation.module.css";

function currentMenu(path: string) {
  if (path === r.pricing) return "pricing";
  if (path.startsWith("/products") || path === r.product || path === r.features) return "products";
  if (path.startsWith("/solutions")) return "solutions";
  if (
    [r.gettingStarted, r.tour, r.changelog, r.demo].some(
      (p) => path === p || path.startsWith(p + "/"),
    )
  )
    return "resources";
  if (path === r.customers || path === r.dataProtection) return "company";
  return (Object.keys(sections) as Menu[]).find((key) =>
    sections[key].some((group) =>
      group.items.some(({ href }) => path === href || path.startsWith(href + "/")),
    ),
  );
}

export function MarketingHeader() {
  const pathname = usePathname() ?? "/";
  return <HeaderControls key={pathname} path={pathname} />;
}

function HeaderControls({ path }: { path: string }) {
  const { locale, t, toggleLocale } = useMarketingLocale();
  const hi = locale === "hi";
  const active = currentMenu(path);
  const [overlay, setOverlay] = useState<Menu | "mobile" | "search" | null>(null);
  const header = useRef<HTMLElement>(null);
  const hamburger = useRef<HTMLButtonElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const menu = overlay === "mobile" || overlay === "search" ? null : overlay;
  const close = useCallback(() => setOverlay(null), []);
  const closeMobile = useCallback(() => {
    close();
    hamburger.current?.focus();
  }, [close]);
  const closeSearch = useCallback(() => {
    close();
    searchButton.current?.focus();
  }, [close]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (overlay === "search") closeSearch();
        else setOverlay("search");
      } else if (menu && e.key === "Escape") {
        close();
        header.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      }
    };
    const outside = (e: Event) => {
      if (menu && e.target instanceof Node && !header.current?.contains(e.target)) close();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", outside);
    document.addEventListener("touchstart", outside);
    document.addEventListener("focusin", outside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("touchstart", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [overlay, menu, close, closeSearch]);

  useEffect(() => {
    const desktop = window.matchMedia?.("(min-width: 1024px)");
    const resize = () => setOverlay((prev) => (prev === "search" ? prev : null));
    desktop?.addEventListener?.("change", resize);
    return () => desktop?.removeEventListener?.("change", resize);
  }, []);

  return (
    <>
      <a href="#main-content" className={s.skip}>
        {hi ? "सीधे पेज पर जाएँ" : "Skip to content"}
      </a>
      <header ref={header} className={s.header}>
        <div className={`marketing-container ${s.bar}`}>
          <Link
            className={s.brand}
            href={r.home}
            onClick={close}
            aria-label={hi ? "आर्कलिवो होम" : "Arclivo School Cloud home"}
          >
            <ArclivoBrandMark />
          </Link>
          <nav className={s.desktop} aria-label={hi ? "मुख्य मेन्यू" : "Primary marketing navigation"}>
            {marketingTopNavigation.map(({ id, href }) => {
              const title = t(menuLabels[id]);
              if (id === "pricing")
                return (
                  <Link
                    key={id}
                    className={s.trigger}
                    href={href}
                    aria-current={active === id ? "page" : undefined}
                    onClick={close}
                  >
                    {title}
                  </Link>
                );
              const open = menu === id;
              return (
                <div key={id} className={s.item}>
                  <button
                    type="button"
                    className={s.trigger}
                    aria-expanded={open}
                    data-current={active === id}
                    aria-controls={open ? id + "-dropdown" : undefined}
                    onClick={() => setOverlay(open ? null : id)}
                    onKeyDown={(event) => {
                      if (event.key !== "ArrowDown") return;
                      event.preventDefault();
                      setOverlay(id);
                      requestAnimationFrame(() =>
                        document
                          .getElementById(id + "-dropdown")
                          ?.querySelector("a")
                          ?.focus(),
                      );
                    }}
                  >
                    {title} <ChevronDown aria-hidden size={14} />
                  </button>
                  {open && <PlatformMegaMenu menu={id} onClose={close} />}
                </div>
              );
            })}
          </nav>
          <div className={s.tools}>
            <button
              className={s.iconBtn}
              ref={searchButton}
              type="button"
              title={t("searchTriggerLabel") + " (Ctrl+K)"}
              aria-label={t("searchTriggerAria")}
              onClick={() => setOverlay("search")}
            >
              <Search size={20} aria-hidden />
            </button>
            <button
              className={s.iconBtn}
              type="button"
              aria-label={t("languageToggleAria")}
              onClick={toggleLocale}
            >
              <Globe2 size={17} aria-hidden />
              {t("languageToggleLabel")}
            </button>
            <Link className={s.login} href={r.login} onClick={close}>
              {t("navLogin")}
            </Link>
            <Link className={s.demo} href={r.bookDemo} onClick={close}>
              {t("navBookDemo")} <ArrowUpRight aria-hidden size={17} />
            </Link>
            <button
              ref={hamburger}
              type="button"
              aria-label={hi ? "मेन्यू खोलें" : "Open navigation menu"}
              aria-expanded={overlay === "mobile"}
              className={s.hamburger}
              onClick={() => setOverlay("mobile")}
            >
              <MenuIcon size={24} aria-hidden />
            </button>
          </div>
        </div>
      </header>
      {menu && <div aria-hidden className={s.scrim} />}
      {overlay === "mobile" && <MobileMarketingMenu onClose={closeMobile} />}
      {overlay === "search" && <GlobalSearchModal open onClose={closeSearch} />}
    </>
  );
}
