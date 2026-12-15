"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown, Languages, Menu, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@arclivo/ui";
import { ArclivoBrandMark } from "../brand/ArclivoBrandMark";
import {
  marketingCompanyLinks,
  marketingResourceLinks,
  marketingRoutes,
  marketingSolutionLinks,
  marketingTopNavigation,
} from "../config/marketing-config";
import { GlobalSearchModal } from "../global-search";
import { useMarketingLocale } from "../localization";
import { DropdownReveal } from "../motion/MarketingMotion";
import { MobileMarketingMenu } from "./MobileMarketingMenu";
import { PlatformMegaMenu } from "./PlatformMegaMenu";

type HeaderMenuKey = "platform" | "solutions" | "resources" | "company";

export function MarketingHeader() {
  const pathname = usePathname() ?? "/";
  const [menuState, setMenuState] = useState<{
    menu: HeaderMenuKey | null;
    forPath: string;
  }>({ menu: null, forPath: pathname });
  const openMenu = menuState.forPath === pathname ? menuState.menu : null;
  const setOpenMenu = useCallback(
    (
      next:
        | HeaderMenuKey
        | null
        | ((prev: HeaderMenuKey | null) => HeaderMenuKey | null),
    ) => {
      setMenuState((prev) => {
        const current = prev.forPath === pathname ? prev.menu : null;
        return {
          menu: typeof next === "function" ? next(current) : next,
          forPath: pathname,
        };
      });
    },
    [pathname],
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { locale, toggleLocale, t } = useMarketingLocale();

  const headerRef = useRef<HTMLElement | null>(null);
  const platformTriggerRef = useRef<HTMLButtonElement | null>(null);
  const solutionsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const resourcesTriggerRef = useRef<HTMLButtonElement | null>(null);
  const companyTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const searchTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpenMenu(null);
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [setOpenMenu]);

  useEffect(() => {
    if (!openMenu) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        const current = openMenu;
        setOpenMenu(null);
        if (current === "platform") platformTriggerRef.current?.focus();
        if (current === "solutions") solutionsTriggerRef.current?.focus();
        if (current === "resources") resourcesTriggerRef.current?.focus();
        if (current === "company") companyTriggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu, setOpenMenu]);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[3px] focus:bg-[#161B22] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <header
        ref={headerRef}
        className={cn(
          "sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-200",
          scrolled || openMenu
            ? "border-[#DCDCD5] bg-[#FFFFFF]/96 shadow-[0_8px_28px_-20px_rgba(22,27,34,0.18)] backdrop-blur-md"
            : "border-[#DCDCD5]/85 bg-[#F5F3EE]/95 backdrop-blur-sm",
        )}
      >
        <div
          className={cn(
            "marketing-container flex items-center justify-between gap-4 xl:gap-6 transition-[height] duration-200",
            scrolled ? "h-16" : "h-[74px]",
          )}
        >
          <Link
            href={marketingRoutes.home}
            aria-label="Arclivo School Cloud — Home"
            onClick={() => setOpenMenu(null)}
            className="shrink-0"
          >
            <ArclivoBrandMark />
          </Link>

          {/* Desktop Navigation Rail */}
          <nav
            aria-label="Primary marketing navigation"
            className="hidden lg:flex items-center gap-0.5 xl:gap-1"
          >
            {marketingTopNavigation.map((item) => {
              if (item.hasMegaMenu) {
                const menuKey = item.id as HeaderMenuKey;
                const isMenuOpen = openMenu === menuKey;
                const isRouteMatch =
                  menuKey === "platform"
                    ? pathname === "/product" ||
                      pathname.startsWith("/products") ||
                      pathname === "/features"
                    : menuKey === "solutions"
                      ? pathname.startsWith("/solutions")
                      : menuKey === "resources"
                        ? pathname.startsWith("/resources") ||
                          pathname.startsWith("/templates") ||
                          pathname.startsWith("/demo") ||
                          pathname.startsWith("/studio") ||
                          pathname.startsWith("/tools") ||
                          pathname === "/tour" ||
                          pathname === "/compare" ||
                          pathname.startsWith("/help") ||
                          pathname === "/faq"
                        : pathname === "/about" ||
                          pathname === "/security" ||
                          pathname === "/contact";

                const triggerRef =
                  menuKey === "platform"
                    ? platformTriggerRef
                    : menuKey === "solutions"
                      ? solutionsTriggerRef
                      : menuKey === "resources"
                        ? resourcesTriggerRef
                        : companyTriggerRef;

                return (
                  <button
                    key={item.id}
                    ref={triggerRef}
                    type="button"
                    aria-expanded={isMenuOpen}
                    aria-controls={`${menuKey}-dropdown`}
                    onClick={() => setOpenMenu((prev) => (prev === menuKey ? null : menuKey))}
                    className={cn(
                      "relative inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[3px] px-2.5 xl:px-3.5 text-sm font-medium transition-colors cursor-pointer",
                      isMenuOpen
                        ? "bg-[#161B22] text-white"
                        : isRouteMatch
                          ? "bg-[#FFFFFF]/80 text-[#3156D8]"
                          : "text-[#161B22] hover:bg-[#FFFFFF]/70 hover:text-[#3156D8]",
                    )}
                  >
                    <span>
                      {menuKey === "platform"
                        ? t("navPlatform")
                        : menuKey === "solutions"
                          ? t("navSolutions")
                          : menuKey === "resources"
                            ? t("navResources")
                            : t("navCompany")}
                    </span>
                    <ChevronDown
                      className={cn(
                        "size-3.5 transition-transform duration-200",
                        isMenuOpen && "rotate-180",
                      )}
                      aria-hidden="true"
                    />
                    {isRouteMatch && !isMenuOpen ? (
                      <span
                        aria-hidden="true"
                        className="absolute right-3 bottom-1 left-3 h-[2px] bg-[#3156D8]"
                      />
                    ) : null}
                  </button>
                );
              }

              const active = pathname === item.href;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setOpenMenu(null)}
                  title={item.forthcomingNote}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-[3px] px-2.5 xl:px-3.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-[#FFFFFF]/80 text-[#3156D8]"
                      : "text-[#161B22] hover:bg-[#FFFFFF]/70 hover:text-[#3156D8]",
                  )}
                >
                  <span>{item.id === "pricing" ? t("navPricing") : item.label}</span>
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-3 bottom-1 left-3 h-[2px] bg-[#3156D8]"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Secondary + Utility + Primary CTA */}
          <div className="hidden lg:flex shrink-0 items-center gap-1.5 xl:gap-2.5 border-l border-[#DCDCD5] pl-3 xl:pl-4">
            <button
              ref={searchTriggerRef}
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setSearchOpen(true);
              }}
              aria-label={t("searchTriggerAria")}
              title="Search (Ctrl+K)"
              className="cursor-pointer inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#161B22] transition-colors hover:border-[#3156D8]"
            >
              <Search className="size-3.5 text-[#3156D8]" aria-hidden="true" />
              <span className="hidden xl:inline font-mono text-[10px] text-[#565D69]">Ctrl+K</span>
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t("languageToggleAria")}
              className="cursor-pointer inline-flex h-9 shrink-0 items-center gap-1 rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#161B22] transition-colors hover:border-[#3156D8]"
            >
              <Languages className="size-3.5 text-[#565D69]" aria-hidden="true" />
              <span>{t("languageToggleLabel")}</span>
            </button>

            <Link
              href={marketingRoutes.login}
              className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-[3px] px-2.5 xl:px-3 text-sm font-medium text-[#161B22] transition-colors hover:bg-[#FFFFFF]/70 hover:text-[#3156D8]"
            >
              {t("navLogin")}
            </Link>
            <Link
              href={marketingRoutes.sections.bookDemo}
              className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-[3px] bg-[#3156D8] px-3.5 xl:px-4 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
            >
              {t("navBookDemo")}
            </Link>
          </div>

          {/* Mobile Utility + Trigger */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t("searchTriggerAria")}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] cursor-pointer"
            >
              <Search className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t("languageToggleAria")}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#161B22] cursor-pointer"
            >
              {locale === "en" ? "हिं" : "EN"}
            </button>
            <button
              ref={mobileTriggerRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] transition-colors hover:border-[#161B22] cursor-pointer"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <DropdownReveal openKey={openMenu}>
          {openMenu === "platform" && (
            <PlatformMegaMenu
              id="platform-dropdown"
              onClose={() => setOpenMenu(null)}
            />
          )}

          {openMenu === "solutions" && (
            <div
              id="solutions-dropdown"
              role="region"
              aria-label="School solutions directory"
              className="border-t border-b border-[#DCDCD5] bg-[#FFFFFF] shadow-[0_24px_48px_-24px_rgba(22,27,34,0.18)]"
            >
              <div className="marketing-container py-7">
                <div className="grid gap-5 sm:grid-cols-2 lg:max-w-4xl">
                  {marketingSolutionLinks.map((sol, idx) => (
                    <Link
                      key={sol.href}
                      href={sol.href}
                      onClick={() => setOpenMenu(null)}
                      className="group flex items-start justify-between gap-4 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE]/80 p-5 transition-colors hover:border-[#3156D8] hover:bg-[#FFFFFF]"
                    >
                      <div>
                        <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#3156D8]">
                          SOLUTION 0{idx + 1}
                        </span>
                        <p className="mt-1 marketing-font-display text-lg font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                          {sol.title}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#565D69]">
                          {sol.subtitle}
                        </p>
                      </div>
                      <ArrowUpRight
                        className="mt-1 size-4 shrink-0 text-[#161B22] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#3156D8]"
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}

          {openMenu === "resources" && (
            <div
              id="resources-dropdown"
              role="region"
              aria-label="Resources and exploration directory"
              className="border-t border-b border-[#DCDCD5] bg-[#FFFFFF] shadow-[0_24px_48px_-24px_rgba(22,27,34,0.18)]"
            >
              <div className="marketing-container py-7">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {marketingResourceLinks.map((res, idx) => (
                    <Link
                      key={res.href}
                      href={res.href}
                      onClick={() => setOpenMenu(null)}
                      className="group flex flex-col justify-between rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE]/80 p-4.5 transition-colors hover:border-[#3156D8] hover:bg-[#FFFFFF]"
                    >
                      <div>
                        <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#3156D8]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <p className="mt-1 marketing-font-display text-base font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                          {res.title}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#565D69]">
                          {res.subtitle}
                        </p>
                      </div>
                      <ArrowUpRight
                        className="mt-4 size-3.5 text-[#161B22] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#3156D8]"
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}

          {openMenu === "company" && (
            <div
              id="company-dropdown"
              role="region"
              aria-label="Company and trust directory"
              className="border-t border-b border-[#DCDCD5] bg-[#FFFFFF] shadow-[0_24px_48px_-24px_rgba(22,27,34,0.18)]"
            >
              <div className="marketing-container py-7">
                <div className="grid gap-5 sm:grid-cols-3 lg:max-w-5xl">
                  {marketingCompanyLinks.map((comp, idx) => (
                    <Link
                      key={comp.href}
                      href={comp.href}
                      onClick={() => setOpenMenu(null)}
                      className="group flex items-start justify-between gap-4 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE]/80 p-5 transition-colors hover:border-[#3156D8] hover:bg-[#FFFFFF]"
                    >
                      <div>
                        <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#3156D8]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <p className="mt-1 marketing-font-display text-lg font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                          {comp.title}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#565D69]">
                          {comp.subtitle}
                        </p>
                      </div>
                      <ArrowUpRight
                        className="mt-1 size-4 shrink-0 text-[#161B22] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#3156D8]"
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#DCDCD5] pt-4 text-xs text-[#565D69]">
                  <div className="flex flex-wrap items-center gap-5">
                    <Link
                      href={marketingRoutes.gettingStarted}
                      onClick={() => setOpenMenu(null)}
                      className="font-medium text-[#161B22] hover:text-[#3156D8]"
                    >
                      Role Getting Started
                    </Link>
                    <Link
                      href={marketingRoutes.customers}
                      onClick={() => setOpenMenu(null)}
                      className="font-medium text-[#161B22] hover:text-[#3156D8]"
                    >
                      School Case Studies
                    </Link>
                    <Link
                      href={marketingRoutes.systemStatus}
                      onClick={() => setOpenMenu(null)}
                      className="font-medium text-[#161B22] hover:text-[#3156D8]"
                    >
                      Platform Status
                    </Link>
                    <Link
                      href={marketingRoutes.contact}
                      onClick={() => setOpenMenu(null)}
                      className="font-medium text-[#161B22] hover:text-[#3156D8]"
                    >
                      Contact Team
                    </Link>
                  </div>
                  <span className="font-mono text-[10px] tracking-[0.12em] text-[#626976] uppercase">
                    ArclivoLabs · Verified Transparency Surfaces
                  </span>
                </div>
              </div>
            </div>
          )}
        </DropdownReveal>
      </header>

      <MobileMarketingMenu
        open={mobileOpen}
        onClose={() => {
          setMobileOpen(false);
          requestAnimationFrame(() => mobileTriggerRef.current?.focus());
        }}
      />

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          requestAnimationFrame(() => searchTriggerRef.current?.focus());
        }}
      />
    </>
  );
}
