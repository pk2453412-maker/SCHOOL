"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import type { AnimationPreset } from "../../types";
import { useReducedMotionPreference } from "./useReducedMotionPreference";

export function MotionReveal({
  preset = "fade-up",
  duration = "normal",
  delay = "none",
  children,
}: {
  preset?: AnimationPreset;
  duration?: "fast" | "normal" | "slow";
  delay?: "none" | "short" | "medium";
  children: ReactNode;
}) {
  const prefersReducedMotion = useReducedMotionPreference();

  if (prefersReducedMotion || preset === "none") {
    return <>{children}</>;
  }

  const initial =
    preset === "fade"
      ? { opacity: 0.92 }
      : preset === "fade-down"
        ? { opacity: 0.92, y: -12 }
        : preset === "slide-left"
          ? { opacity: 0.92, x: 14 }
          : preset === "slide-right" || preset === "slide-in"
            ? { opacity: 0.92, x: -14 }
            : preset === "scale" || preset === "image-reveal"
              ? { opacity: 0.94, scale: 0.985 }
              : { opacity: 0.92, y: 12 };

  const dur = duration === "fast" ? 0.18 : duration === "slow" ? 0.42 : 0.28;
  const del = delay === "short" ? 0.08 : delay === "medium" ? 0.16 : 0;

  return (
    <motion.div
      className="ws-motion-reveal"
      initial={initial}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: dur, delay: del, ease: [0.2, 0, 0, 1] }}
    >
      {children}
    </motion.div>
  );
}
