"use client";

import Link from "next/link";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ArclivoBrandMark } from "../brand/ArclivoBrandMark";
import {
  marketingAvailabilityLabels,
  marketingCompanyLinks,
  marketingResourceLinks,
  marketingRoutes,
  marketingSolutionLinks,
  platformMegaMenuGroups,
} from "../config/marketing-config";

interface MobileMarketingMenuProps {
  open: boolean;
  onClose: () => void;
}

export function MobileMarketingMenu({
  open,
  onClose,
}: MobileMarketingMenuProps) {
  const [expandedGroup, setExpandedGroup] = useState<string | null>("Manage");
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      ref={drawerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Mobile marketing navigation"
      className="fixed inset-0 z-50 flex flex-col bg-[#F5F3EE] text-[#161B22] lg:hidden overflow-y-auto"
    >
      {/* Top Bar */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#DCDCD5] px-5">
        <Link href={marketingRoutes.home} onClick={onClose} aria-label="Arclivo School Cloud home">
          <ArclivoBrandMark />
        </Link>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="inline-flex size-11 items-center justify-center border border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] cursor-pointer"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      {/* Expandable Platform Groups + Top Links */}
      <div className="flex-1 px-5 py-6 space-y-6">
        <div className="space-y-1">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#565D69] uppercase">
            Platform Directory
          </p>
          <div className="divide-y divide-[#DCDCD5] border-y border-[#DCDCD5]">
            {platformMegaMenuGroups.map((group) => {
              const isOpen = expandedGroup === group.category;
              return (
                <div key={group.category} className="py-1">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedGroup(isOpen ? null : group.category)}
                    className="flex w-full items-center justify-between py-3 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <span className="font-mono text-xs text-[#3156D8]">{group.number}</span>
                      <span className="marketing-font-display text-xl font-semibold text-[#161B22]">
                        {group.category}
                      </span>
                    </span>
                    <ChevronDown
                      className={`size-4 text-[#565D69] transition-transform ${isOpen ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <ul className="mb-3 space-y-2.5 pl-7">
                      {group.items.map((item) => (
                        <li key={item.title}>
                          <Link
                            href={item.href}
                            onClick={onClose}
                            className="flex items-center justify-between gap-2 py-1 text-base font-medium text-[#161B22]"
                          >
                            <span>{item.title}</span>
                            {item.status !== "AVAILABLE" && (
                              <span className="border border-[#DCDCD5] bg-white px-2 py-0.5 text-[10px] text-[#565D69]">
                                {marketingAvailabilityLabels[item.status]}
                              </span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#565D69] uppercase">
            Solutions
          </p>
          <div className="grid gap-2">
            {marketingSolutionLinks.map((sol) => (
              <Link
                key={sol.href}
                href={sol.href}
                onClick={onClose}
                className="flex flex-col border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3"
              >
                <span className="marketing-font-display text-base font-semibold text-[#161B22]">
                  {sol.title}
                </span>
                <span className="text-xs text-[#565D69]">{sol.subtitle}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#565D69] uppercase">
            Commercial &amp; Exploration
          </p>
          <div className="grid gap-2">
            <Link
              href={marketingRoutes.pricing}
              onClick={onClose}
              className="flex flex-col border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3"
            >
              <span className="marketing-font-display text-base font-semibold text-[#161B22]">
                Pricing &amp; Plans
              </span>
              <span className="text-xs text-[#565D69]">Interactive institutional scale configurator</span>
            </Link>
            {marketingResourceLinks.map((res) => (
              <Link
                key={res.href}
                href={res.href}
                onClick={onClose}
                className="flex flex-col border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3"
              >
                <span className="marketing-font-display text-base font-semibold text-[#161B22]">
                  {res.title}
                </span>
                <span className="text-xs text-[#565D69]">{res.subtitle}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#565D69] uppercase">
            Company &amp; Trust
          </p>
          <div className="grid gap-2">
            {marketingCompanyLinks.map((comp) => (
              <Link
                key={comp.href}
                href={comp.href}
                onClick={onClose}
                className="flex flex-col border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3"
              >
                <span className="marketing-font-display text-base font-semibold text-[#161B22]">
                  {comp.title}
                </span>
                <span className="text-xs text-[#565D69]">{comp.subtitle}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Sticky Actions */}
      <div className="border-t border-[#DCDCD5] bg-[#FFFFFF] px-5 py-5 space-y-3">
        <Link
          href={marketingRoutes.sections.bookDemo}
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center bg-[#3156D8] px-4 text-sm font-semibold text-white hover:bg-[#2746B9]"
        >
          Book a Demo
        </Link>
        <Link
          href={marketingRoutes.login}
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center border border-[#DCDCD5] bg-[#F5F3EE] px-4 text-sm font-semibold text-[#161B22]"
        >
          Portal Login
        </Link>
      </div>
    </div>
  );
}
