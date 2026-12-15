"use client";

import Link from "next/link";
import { ChevronDown, X } from "lucide-react";
import { motion } from "motion/react";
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
import { STUDIO_EASE, SmoothDisclosure } from "../motion/MarketingMotion";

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

  if (!open) return null;

  return (
    <motion.div
      ref={drawerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Mobile marketing navigation"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: STUDIO_EASE }}
      className="fixed inset-0 z-50 flex flex-col bg-[#F5F3EE] text-[#161B22] lg:hidden overflow-y-auto"
    >
          {/* Top Bar */}
          <div className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b border-[#DCDCD5] bg-[#F5F3EE]/95 backdrop-blur-sm px-5">
            <Link href={marketingRoutes.home} onClick={onClose} aria-label="Arclivo School Cloud home">
              <ArclivoBrandMark />
            </Link>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="inline-flex size-11 items-center justify-center rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] cursor-pointer"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          {/* Expandable Platform Groups + Top Links */}
          <div className="flex-1 px-5 py-6 space-y-6">
            <div className="space-y-2">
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
                        className="flex min-h-12 w-full items-center justify-between py-2.5 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-3">
                          <span className="font-mono text-xs text-[#3156D8]">{group.number}</span>
                          <span className="marketing-font-display text-lg font-semibold text-[#161B22]">
                            {group.category}
                          </span>
                        </span>
                        <ChevronDown
                          className={`size-4 text-[#565D69] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                      <SmoothDisclosure open={isOpen}>
                        <ul className="mb-3 space-y-1.5 pl-7">
                          {group.items.map((item) => (
                            <li key={item.title}>
                              <Link
                                href={item.href}
                                onClick={onClose}
                                className="flex min-h-10 items-center justify-between gap-2 rounded-[3px] px-2 py-1.5 text-base font-medium text-[#161B22] hover:bg-[#FFFFFF]"
                              >
                                <span>{item.title}</span>
                                {item.status !== "AVAILABLE" && (
                                  <span className="shrink-0 whitespace-nowrap rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/35 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3D2800]">
                                    {marketingAvailabilityLabels[item.status]}
                                  </span>
                                )}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </SmoothDisclosure>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#565D69] uppercase">
                Solutions
              </p>
              <div className="grid gap-2">
                {marketingSolutionLinks.map((sol) => (
                  <Link
                    key={sol.href}
                    href={sol.href}
                    onClick={onClose}
                    className="flex flex-col rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3.5"
                  >
                    <span className="marketing-font-display text-base font-semibold text-[#161B22]">
                      {sol.title}
                    </span>
                    <span className="mt-0.5 text-xs text-[#565D69]">{sol.subtitle}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#565D69] uppercase">
                Commercial &amp; Exploration
              </p>
              <div className="grid gap-2">
                <Link
                  href={marketingRoutes.pricing}
                  onClick={onClose}
                  className="flex flex-col rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3.5"
                >
                  <span className="marketing-font-display text-base font-semibold text-[#161B22]">
                    Pricing &amp; Plans
                  </span>
                  <span className="mt-0.5 text-xs text-[#565D69]">
                    Interactive institutional scale configurator
                  </span>
                </Link>
                {marketingResourceLinks.map((res) => (
                  <Link
                    key={res.href}
                    href={res.href}
                    onClick={onClose}
                    className="flex flex-col rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3.5"
                  >
                    <span className="marketing-font-display text-base font-semibold text-[#161B22]">
                      {res.title}
                    </span>
                    <span className="mt-0.5 text-xs text-[#565D69]">{res.subtitle}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#565D69] uppercase">
                Company &amp; Trust
              </p>
              <div className="grid gap-2">
                {marketingCompanyLinks.map((comp) => (
                  <Link
                    key={comp.href}
                    href={comp.href}
                    onClick={onClose}
                    className="flex flex-col rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3.5"
                  >
                    <span className="marketing-font-display text-base font-semibold text-[#161B22]">
                      {comp.title}
                    </span>
                    <span className="mt-0.5 text-xs text-[#565D69]">{comp.subtitle}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#565D69] uppercase">
                Status &amp; Policies
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Link
                  href={marketingRoutes.systemStatus}
                  onClick={onClose}
                  className="rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-2.5 font-medium text-[#161B22]"
                >
                  Platform Status
                </Link>
                <Link
                  href={marketingRoutes.dataProtection}
                  onClick={onClose}
                  className="rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-2.5 font-medium text-[#161B22]"
                >
                  Data Protection
                </Link>
                <Link
                  href={marketingRoutes.privacyPolicy}
                  onClick={onClose}
                  className="rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-2.5 font-medium text-[#161B22]"
                >
                  Privacy Policy
                </Link>
                <Link
                  href={marketingRoutes.terms}
                  onClick={onClose}
                  className="rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-2.5 font-medium text-[#161B22]"
                >
                  Terms &amp; Contact
                </Link>
              </div>
            </div>
          </div>

          {/* Bottom Sticky Actions */}
          <div className="sticky bottom-0 border-t border-[#DCDCD5] bg-[#FFFFFF] px-5 py-4 space-y-2.5">
            <Link
              href={marketingRoutes.sections.bookDemo}
              onClick={onClose}
              className="flex h-12 w-full items-center justify-center rounded-[3px] bg-[#3156D8] px-4 text-sm font-semibold text-white hover:bg-[#2746B9]"
            >
              Book a Demo
            </Link>
            <Link
              href={marketingRoutes.login}
              onClick={onClose}
              className="flex h-12 w-full items-center justify-center rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-4 text-sm font-semibold text-[#161B22]"
            >
              Portal Login
            </Link>
          </div>
    </motion.div>
  );
}
