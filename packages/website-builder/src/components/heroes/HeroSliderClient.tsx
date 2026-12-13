"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { WebsiteButton } from "../common/WebsiteButton";

export interface ResolvedHeroSlide {
  id: string;
  eyebrow?: string;
  heading: string;
  description?: string;
  imageUrl?: string;
  imageAlt: string;
  primaryLabel?: string;
  primaryHref?: string;
}

export function HeroSliderClient({
  slides,
  autoAdvance = false,
  intervalMs = 6000,
}: {
  slides: readonly ResolvedHeroSlide[];
  autoAdvance?: boolean;
  intervalMs?: number;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(!autoAdvance);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || paused || slides.length <= 1) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, Math.max(4000, intervalMs));
    return () => window.clearInterval(timer);
  }, [paused, intervalMs, slides.length]);

  const current = slides[activeIndex] ?? slides[0];
  if (!current) return null;

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="School highlights slider"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          goPrev();
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          goNext();
        }
      }}
    >
      <div className="ws-hero-split-grid" style={{ alignItems: "center" }}>
        <div style={{ display: "grid", gap: "1rem" }} aria-live="polite">
          {current.eyebrow ? <span className="ws-eyebrow">{current.eyebrow}</span> : null}
          <h1>{current.heading}</h1>
          {current.description ? (
            <p style={{ margin: 0, fontSize: "1.0625rem", maxWidth: "54ch" }}>{current.description}</p>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", paddingTop: "0.25rem" }}>
            {current.primaryLabel && current.primaryHref ? (
              <WebsiteButton href={current.primaryHref} label={current.primaryLabel} variant="primary" />
            ) : null}
          </div>
          {slides.length > 1 ? (
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem", paddingTop: "0.5rem" }}>
              <button
                type="button"
                className="ws-btn ws-btn-secondary"
                onClick={goPrev}
                aria-label="Previous slide"
              >
                <ChevronLeft aria-hidden="true" size={18} />
              </button>
              <button
                type="button"
                className="ws-btn ws-btn-secondary"
                onClick={goNext}
                aria-label="Next slide"
              >
                <ChevronRight aria-hidden="true" size={18} />
              </button>
              <button
                type="button"
                className="ws-btn ws-btn-secondary"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Play slide transitions" : "Pause slide transitions"}
              >
                {paused ? <Play aria-hidden="true" size={16} /> : <Pause aria-hidden="true" size={16} />}
              </button>
              <div role="tablist" aria-label="Choose slide" style={{ display: "flex", gap: "0.4rem", marginLeft: "0.35rem" }}>
                {slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeIndex}
                    aria-label={`Slide ${idx + 1}: ${slide.heading}`}
                    onClick={() => setActiveIndex(idx)}
                    style={{
                      width: idx === activeIndex ? "26px" : "10px",
                      height: "10px",
                      borderRadius: "9999px",
                      border: "none",
                      cursor: "pointer",
                      backgroundColor:
                        idx === activeIndex
                          ? "var(--website-primary, #172554)"
                          : "var(--website-border, #cbd5e1)",
                      transition: "width 180ms ease",
                    }}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <div>
          {current.imageUrl ? (
            <div style={{ aspectRatio: "16 / 10", overflow: "hidden", borderRadius: "var(--website-radius, 0.75rem)" }}>
              <img
                src={current.imageUrl}
                alt={current.imageAlt}
                loading={activeIndex === 0 ? "eager" : "lazy"}
                fetchPriority={activeIndex === 0 ? "high" : "auto"}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
          ) : (
            <div
              role="img"
              aria-label={current.imageAlt}
              style={{
                aspectRatio: "16 / 10",
                borderRadius: "var(--website-radius, 0.75rem)",
                border: "1px solid var(--website-border, #cbd5e1)",
                background:
                  "linear-gradient(135deg, var(--website-surface, #f8fafc), color-mix(in srgb, var(--website-primary, #172554) 14%, var(--website-surface, #f8fafc)))",
                display: "grid",
                placeItems: "center",
                padding: "1.5rem",
                textAlign: "center",
                color: "var(--website-muted, #64748b)",
              }}
            >
              <span>{current.heading}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
