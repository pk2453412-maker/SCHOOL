"use client";

import { useEffect, useState } from "react";
import { useReducedMotionPreference } from "../common/useReducedMotionPreference";

export function MotionNumberCounter({
  displayValue,
  animate = true,
}: {
  displayValue: string;
  animate?: boolean;
}) {
  const prefersReducedMotion = useReducedMotionPreference();
  const numericMatch = /^(\d+)([^\d]*)$/.exec(displayValue.trim());
  const targetNum = numericMatch ? Number(numericMatch[1]) : null;
  const suffix = numericMatch?.[2] ?? "";
  const shouldAnimate = animate && !prefersReducedMotion && targetNum !== null && targetNum > 0 && targetNum <= 100000;
  if (!shouldAnimate || targetNum === null) return <span>{displayValue}</span>;
  return <AnimatedNumber targetNum={targetNum} suffix={suffix} displayValue={displayValue} />;
}

function AnimatedNumber({ targetNum, suffix, displayValue }: { targetNum: number; suffix: string; displayValue: string }) {
  const [shown, setShown] = useState<string>(`0${suffix}`);
  useEffect(() => {
    let frame = 0;
    const totalFrames = 14;
    const id = setInterval(() => {
      frame += 1;
      const val = Math.round((targetNum * frame) / totalFrames);
      setShown(`${val}${suffix}`);
      if (frame >= totalFrames) {
        clearInterval(id);
        setShown(displayValue);
      }
    }, 30);
    return () => clearInterval(id);
  }, [displayValue, suffix, targetNum]);

  return <span>{shown}</span>;
}

export function StatisticCard({
  value,
  label,
  detail,
  animate = false,
  compact = false,
}: {
  value: string;
  label: string;
  detail?: string;
  animate?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      className={compact ? undefined : "ws-card"}
      style={{
        textAlign: "center",
        display: "grid",
        gap: "0.35rem",
        padding: compact ? "0.75rem" : undefined,
      }}
    >
      <div
        style={{
          fontSize: compact ? "clamp(1.35rem, 3cqi, 2.1rem)" : "clamp(1.5rem, 3.5cqi, 2.75rem)",
          fontWeight: 800,
          color: "var(--website-primary)",
          lineHeight: 1.1,
        }}
      >
        <MotionNumberCounter displayValue={value} animate={animate} />
      </div>
      <div style={{ fontWeight: 700, color: "var(--website-heading)" }}>{label}</div>
      {detail ? <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--website-muted)" }}>{detail}</p> : null}
    </div>
  );
}
