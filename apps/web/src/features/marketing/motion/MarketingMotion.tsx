"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { MotionConfig, motion } from "motion/react";

/**
 * Editorial studio motion curve — restrained, architectural, zero bounce.
 */
export const STUDIO_EASE = [0.22, 1, 0.36, 1] as const;

const ReducedMotion = createContext(false);
const preference = "(prefers-reduced-motion: reduce)";

function subscribe(notify: () => void) {
  const media = window.matchMedia?.(preference);
  media?.addEventListener?.("change", notify);
  return () => media?.removeEventListener?.("change", notify);
}

export function useMarketingReducedMotion() {
  return useContext(ReducedMotion);
}

export function MarketingMotionProvider({ children }: { children: ReactNode }) {
  // Match the server tree during hydration. CSS honours the preference from first paint.
  const reduce = useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(preference).matches ?? false,
    () => false,
  );
  return (
    <ReducedMotion.Provider value={reduce}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ReducedMotion.Provider>
  );
}

/**
 * Scroll-activated editorial framing reveal.
 * Preserves readable contrast and opacity on SSR, full-page captures, and anchor jumps
 * while gliding smoothly into alignment when scrolled into view.
 */
export function EditorialReveal({
  children,
  className,
  delay = 0,
  yOffset = 14,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}) {
  const prefersReduced = useMarketingReducedMotion();

  return (
    <motion.div
      data-marketing-reveal=""
      initial={prefersReduced ? false : { y: yOffset, opacity: 0.94 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.48, delay, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Staggered architectural entrance specifically tailored for Hero content blocks.
 * Never starts at opacity 0 so primary headline renders immediately for LCP and static capture.
 */
export function HeroEntranceBlock({
  children,
  className,
  delay = 0,
  yOffset = 10,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}) {
  const prefersReduced = useMarketingReducedMotion();

  return (
    <motion.div
      data-marketing-reveal=""
      initial={prefersReduced ? false : { opacity: 0.94, y: yOffset }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Documentary photograph reveal container: gently settles subtle scale from 1.025 -> 1
 * while preserving exact layout dimensions to eliminate CLS.
 */
export function PhotoRevealFrame({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useMarketingReducedMotion();

  return (
    <motion.div
      data-marketing-reveal=""
      initial={prefersReduced ? false : { scale: 1.025, opacity: 0.95 }}
      whileInView={{ scale: 1, opacity: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.62, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Controlled SVG path-drawing primitive for campus architecture conduits and workflow schematics.
 */
export function SvgPathDraw({
  d,
  stroke = "#1746D1",
  strokeWidth = 1.6,
  strokeOpacity = 1,
  strokeDasharray,
  duration = 0.65,
  className,
}: {
  d: string;
  stroke?: string;
  strokeWidth?: number | string;
  strokeOpacity?: number | string;
  strokeDasharray?: string;
  duration?: number;
  className?: string;
}) {
  const prefersReduced = useMarketingReducedMotion();

  if (prefersReduced) {
    return (
      <path
        d={d}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeOpacity={strokeOpacity}
        strokeDasharray={strokeDasharray}
        className={className}
        fill="none"
      />
    );
  }

  return (
    <motion.path
      d={d}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeOpacity={strokeOpacity}
      strokeDasharray={strokeDasharray}
      fill="none"
      initial={{ pathLength: 0.18, opacity: 0.55 }}
      whileInView={{ pathLength: 1, opacity: Number(strokeOpacity) || 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration, ease: STUDIO_EASE }}
      className={className}
    />
  );
}

/**
 * Subtle staggered cell container for grids and checklists.
 */
export function StaggeredCell({
  children,
  index = 0,
  className,
}: {
  children: ReactNode;
  index?: number;
  className?: string;
}) {
  const prefersReduced = useMarketingReducedMotion();
  const cappedDelay = Math.min(index * 0.045, 0.24);

  return (
    <motion.div
      data-marketing-reveal=""
      initial={prefersReduced ? false : { y: 10, opacity: 0.94 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.36, delay: cappedDelay, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Interactive content switcher transition for tabs, chapters, and preview slates.
 * Mounts updated content immediately while gliding cleanly into focus so screen readers
 * and interactive state stay responsive with zero input-blocking exit delays.
 */
export function PlateSwitchPanel({
  switchKey,
  children,
  className,
}: {
  switchKey: string | number;
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useMarketingReducedMotion();

  return (
    <motion.div
      data-marketing-reveal=""
      key={switchKey}
      initial={prefersReduced ? false : { opacity: 0.78, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth vertical reveal for accordions, FAQ answers, and feature explanations.
 */
export function SmoothDisclosure({
  open,
  children,
  className,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useMarketingReducedMotion();
  if (!open) return null;

  return (
    <motion.div
      data-marketing-reveal=""
      initial={prefersReduced ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Animated dropdown / popover reveal for desktop navigation mega-menus.
 */
export function DropdownReveal({
  openKey,
  children,
}: {
  openKey: string | null;
  children: ReactNode;
}) {
  const prefersReduced = useMarketingReducedMotion();
  if (!openKey) return null;

  return (
    <motion.div
      data-marketing-reveal=""
      key={openKey}
      initial={prefersReduced ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: STUDIO_EASE }}
    >
      {children}
    </motion.div>
  );
}
