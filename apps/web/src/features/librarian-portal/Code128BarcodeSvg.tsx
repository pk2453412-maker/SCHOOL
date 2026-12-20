"use client";

import { useMemo } from "react";
import { encodeCode128B, getCode128Bars, isEncodableCode128B } from "@arclivo/library/barcode";

export function Code128BarcodeSvg({
  value,
  height = 42,
  quietZone = 8,
  showText = true,
  className = "",
}: {
  value: string;
  height?: number;
  quietZone?: number;
  showText?: boolean;
  className?: string;
}) {
  const encoded = useMemo(() => {
    if (!isEncodableCode128B(value)) return null;
    try {
      const sym = encodeCode128B(value);
      return { sym, bars: getCode128Bars(sym) };
    } catch {
      return null;
    }
  }, [value]);

  if (!encoded) {
    return (
      <div className="rounded border border-dashed border-border px-2 py-1 text-[11px] text-muted-foreground">
        Unsupported barcode characters
      </div>
    );
  }

  const totalW = encoded.sym.totalModules + quietZone * 2;
  const textH = showText ? 14 : 0;

  return (
    <svg
      role="img"
      aria-label={`Code 128 barcode for ${value}`}
      viewBox={`0 0 ${totalW} ${height + textH}`}
      className={`block max-w-full bg-white ${className}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x="0" y="0" width={totalW} height={height + textH} fill="#FFFFFF" />
      {encoded.bars.map((bar, idx) => (
        <rect key={idx} x={quietZone + bar.x} y={2} width={bar.width} height={height - 4} fill="#000000" />
      ))}
      {showText ? (
        <text
          x={totalW / 2}
          y={height + 10}
          textAnchor="middle"
          fontSize="10"
          fontFamily="monospace"
          fill="#111815"
        >
          {encoded.sym.value}
        </text>
      ) : null}
    </svg>
  );
}
