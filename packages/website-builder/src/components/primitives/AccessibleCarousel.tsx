"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";

export function AccessibleCarousel<T>({
  items,
  label,
  autoAdvance = false,
  intervalMs = 6000,
  renderSlide,
}: {
  items: readonly T[];
  label: string;
  autoAdvance?: boolean;
  intervalMs?: number;
  renderSlide: (item: T, index: number) => ReactNode;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(!autoAdvance || Boolean(prefersReducedMotion));
  const safeCount = items.length;
  const boundedIndex = safeCount > 0 ? activeIndex % safeCount : 0;

  useEffect(() => {
    if (paused || prefersReducedMotion || safeCount <= 1) return;
    const id = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeCount);
    }, Math.max(4000, intervalMs));
    return () => clearInterval(id);
  }, [intervalMs, paused, prefersReducedMotion, safeCount]);

  if (safeCount === 0) return null;

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          setActiveIndex((prev) => (prev - 1 + safeCount) % safeCount);
        } else if (e.key === "ArrowRight") {
          setActiveIndex((prev) => (prev + 1) % safeCount);
        }
      }}
      tabIndex={0}
      style={{ display: "grid", gap: "1rem" }}
    >
      <div aria-live="polite">{renderSlide(items[boundedIndex]!, boundedIndex)}</div>

      {safeCount > 1 ? (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <button
              type="button"
              className="ws-btn ws-btn-secondary"
              style={{ minHeight: "38px", padding: "0.35rem 0.75rem" }}
              onClick={() => setActiveIndex((prev) => (prev - 1 + safeCount) % safeCount)}
              aria-label={`Previous item in ${label}`}
            >
              <ChevronLeft size={15} aria-hidden="true" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              className="ws-btn ws-btn-secondary"
              style={{ minHeight: "38px", padding: "0.35rem 0.75rem" }}
              onClick={() => setActiveIndex((prev) => (prev + 1) % safeCount)}
              aria-label={`Next item in ${label}`}
            >
              <span>Next</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
            {autoAdvance ? (
              <button
                type="button"
                className="ws-btn ws-btn-secondary"
                style={{ minHeight: "38px", padding: "0.35rem 0.75rem" }}
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Play slideshow" : "Pause slideshow"}
              >
                {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
                <span>{paused ? "Play" : "Pause"}</span>
              </button>
            ) : null}
          </div>

          <span style={{ fontSize: "0.85rem", color: "var(--website-muted)" }}>
            Slide {boundedIndex + 1} of {safeCount}
          </span>
        </div>
      ) : null}
    </div>
  );
}
