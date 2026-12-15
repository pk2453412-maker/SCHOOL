"use client";

import type { ReactNode } from "react";
import { MotionConfig, motion } from "motion/react";

/**
 * Editorial studio motion curve — restrained, architectural, zero bounce.
 */
export const STUDIO_EASE = [0.22, 1, 0.36, 1] as const;

export function MarketingMotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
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
  return (
    <motion.div
      initial={{ y: yOffset, opacity: 0.94 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.48, delay, ease: STUDIO_EASE }}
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
  return (
    <motion.div
      key={switchKey}
      initial={{ opacity: 0.72, y: 8 }}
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
  if (!open) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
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
  if (!openKey) return null;

  return (
    <motion.div
      key={openKey}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: STUDIO_EASE }}
    >
      {children}
    </motion.div>
  );
}
