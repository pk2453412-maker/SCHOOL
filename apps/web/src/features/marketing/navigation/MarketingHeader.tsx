"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown, Menu } from "lucide-react";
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
  const [scrolled, setScrolled] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);
  const platformTriggerRef = useRef<HTMLButtonElement | null>(null);
  const solutionsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const resourcesTriggerRef = useRef<HTMLButtonElement | null>(null);
  const companyTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-[#161B22] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <header
        ref={headerRef}
        className={cn(
          "sticky top-0 z-40 border-b transition-colors duration-200",
          scrolled || openMenu
            ? "border-[#DCDCD5] bg-[#FFFFFF]/95 backdrop-blur-sm"
            : "border-[#DCDCD5]/80 bg-[#F5F3EE]",
        )}
      >
        <div
          className={cn(
            "marketing-container flex items-center justify-between gap-6 transition-[height] duration-200",
            scrolled ? "h-15" : "h-[74px]",
          )}
        >
          <Link
            href={marketingRoutes.home}
            aria-label="Arclivo School Cloud — Home"
            onClick={() => setOpenMenu(null)}
          >
            <ArclivoBrandMark />
          </Link>

          {/* Desktop Navigation Grid */}
          <nav aria-label="Primary marketing navigation" className="hidden lg:flex items-center gap-1">
            {marketingTopNavigation.map((item) => {
              if (item.hasMegaMenu) {
                const menuKey = item.id as HeaderMenuKey;
                const isMenuOpen = openMenu === menuKey;
                const isRouteMatch =
                  menuKey === "platform"
                    ? pathname === "/product" || pathname.startsWith("/products") || pathname === "/features"
                    : menuKey === "solutions"
                      ? pathname.startsWith("/solutions")
                      : menuKey === "resources"
                        ? pathname.startsWith("/resources") ||
                          pathname.startsWith("/templates") ||
                          pathname === "/demo" ||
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
                      "inline-flex h-10 items-center gap-1.5 px-3.5 text-sm font-medium transition-colors cursor-pointer",
                      isMenuOpen
                        ? "bg-[#161B22] text-white"
                        : isRouteMatch
                          ? "text-[#3156D8]"
                          : "text-[#161B22] hover:text-[#3156D8]",
                    )}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={cn("size-3.5 transition-transform", isMenuOpen && "rotate-180")}
                      aria-hidden="true"
                    />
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
                    "inline-flex h-10 items-center px-3.5 text-sm font-medium transition-colors",
                    active ? "text-[#3156D8]" : "text-[#161B22] hover:text-[#3156D8]",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Secondary + Primary CTA */}
          <div className="hidden lg:flex items-center gap-3 border-l border-[#DCDCD5] pl-5">
            <Link
              href={marketingRoutes.login}
              className="inline-flex h-10 items-center px-3 text-sm font-medium text-[#161B22] transition-colors hover:text-[#3156D8]"
            >
              Login
            </Link>
            <Link
              href={marketingRoutes.sections.bookDemo}
              className="inline-flex h-10 items-center bg-[#3156D8] px-4.5 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
            >
              Book a Demo
            </Link>
          </div>

          {/* Mobile Trigger */}
          <button
            ref={mobileTriggerRef}
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex size-11 items-center justify-center border border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] lg:hidden cursor-pointer"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
        </div>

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
            className="border-t border-b border-[#DCDCD5] bg-[#FFFFFF]"
          >
            <div className="marketing-container py-6">
              <div className="grid gap-6 sm:grid-cols-2 lg:max-w-3xl">
                {marketingSolutionLinks.map((sol, idx) => (
                  <Link
                    key={sol.href}
                    href={sol.href}
                    onClick={() => setOpenMenu(null)}
                    className="group flex items-start justify-between gap-4 border border-[#DCDCD5] bg-[#F5F3EE] p-5 transition-colors hover:border-[#3156D8]"
                  >
                    <div>
                      <span className="font-mono text-[10px] font-semibold text-[#3156D8]">
                        SOLUTION 0{idx + 1}
                      </span>
                      <p className="mt-1 marketing-font-display text-lg font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                        {sol.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#565D69]">{sol.subtitle}</p>
                    </div>
                    <ArrowUpRight className="mt-1 size-4 shrink-0 text-[#161B22] group-hover:text-[#3156D8]" aria-hidden="true" />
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
            className="border-t border-b border-[#DCDCD5] bg-[#FFFFFF]"
          >
            <div className="marketing-container py-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {marketingResourceLinks.map((res, idx) => (
                  <Link
                    key={res.href}
                    href={res.href}
                    onClick={() => setOpenMenu(null)}
                    className="group flex flex-col justify-between border border-[#DCDCD5] bg-[#F5F3EE] p-4 transition-colors hover:border-[#3156D8]"
                  >
                    <div>
                      <span className="font-mono text-[10px] font-semibold text-[#3156D8]">
                        0{idx + 1}
                      </span>
                      <p className="mt-1 marketing-font-display text-base font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                        {res.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#565D69]">{res.subtitle}</p>
                    </div>
                    <ArrowUpRight className="mt-3 size-3.5 text-[#161B22] group-hover:text-[#3156D8]" aria-hidden="true" />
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
            className="border-t border-b border-[#DCDCD5] bg-[#FFFFFF]"
          >
            <div className="marketing-container py-6">
              <div className="grid gap-6 sm:grid-cols-3 lg:max-w-5xl">
                {marketingCompanyLinks.map((comp, idx) => (
                  <Link
                    key={comp.href}
                    href={comp.href}
                    onClick={() => setOpenMenu(null)}
                    className="group flex items-start justify-between gap-4 border border-[#DCDCD5] bg-[#F5F3EE] p-5 transition-colors hover:border-[#3156D8]"
                  >
                    <div>
                      <span className="font-mono text-[10px] font-semibold text-[#3156D8]">
                        0{idx + 1}
                      </span>
                      <p className="mt-1 marketing-font-display text-lg font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                        {comp.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#565D69]">{comp.subtitle}</p>
                    </div>
                    <ArrowUpRight className="mt-1 size-4 shrink-0 text-[#161B22] group-hover:text-[#3156D8]" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      <MobileMarketingMenu
        open={mobileOpen}
        onClose={() => {
          setMobileOpen(false);
          requestAnimationFrame(() => mobileTriggerRef.current?.focus());
        }}
      />
    </>
  );
}
