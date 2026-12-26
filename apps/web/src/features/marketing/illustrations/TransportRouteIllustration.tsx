"use client";

import { useState } from "react";
import { Bus, CheckCircle2, Clock, MapPin, ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { sampleTransportStops } from "../content/homepage-phase1-data";
import { SvgPathDraw } from "../motion/MarketingMotion";

export function TransportRouteIllustration() {
  const [selectedStopId, setSelectedStopId] = useState(sampleTransportStops[1]!.id);
  const activeStop =
    sampleTransportStops.find((s) => s.id === selectedStopId) ?? sampleTransportStops[0]!;

  return (
    <div className="overflow-hidden rounded-[12px] border border-[#E4E7EC] bg-[#FFFFFF] shadow-[0_18px_40px_-24px_rgba(8,27,56,0.16)]">
      {/* Top Route Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] bg-[#F8FAFC] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-[6px] bg-[#1746D1] text-white">
            <Bus className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold text-[#081B38]">
              Route R-04 · Shastri Nagar Corridor
            </p>
            <p className="text-[11px] text-[#475467]">
              Vehicle MH-12-SC-4082 · Capacity 40 Seats · 34 Allocated
            </p>
          </div>
        </div>
        <span className="rounded-[4px] bg-[#EFF5FF] px-2.5 py-1 text-[11px] font-semibold text-[#1746D1]">
          Pre-Trip Checked
        </span>
      </div>

      {/* Original SVG Route Illustration */}
      <div className="border-b border-[#E4E7EC] bg-[#F8FAFC] px-4 py-5">
        <svg
          viewBox="0 0 720 156"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Interactive illustrated school bus route across 5 stops ending at Main School Campus"
          className="h-auto w-full select-none"
        >
          <defs>
            <pattern id="route-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" stroke="#1746D1" strokeOpacity="0.06" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="720" height="156" rx="8" fill="#EFF5FF" fillOpacity="0.45" />
          <rect width="720" height="156" rx="8" fill="url(#route-grid)" />

          {/* Smooth Animated Bus Route Curve */}
          <path
            d="M 64 96 C 150 96, 170 52, 224 52 C 282 52, 310 100, 372 100 C 436 100, 464 56, 520 56 C 578 56, 608 86, 656 86"
            stroke="#CBD5E1"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <SvgPathDraw
            d="M 64 96 C 150 96, 170 52, 224 52 C 282 52, 310 100, 372 100 C 436 100, 464 56, 520 56 C 578 56, 608 86, 656 86"
            stroke="#1746D1"
            strokeWidth={3}
            strokeDasharray="6 6"
            duration={0.8}
          />

          {/* Stop Nodes */}
          {[
            { id: "stop-1", x: 64, y: 96, label: "01 · 07:10 AM" },
            { id: "stop-2", x: 224, y: 52, label: "02 · 07:22 AM" },
            { id: "stop-3", x: 372, y: 100, label: "03 · 07:35 AM" },
            { id: "stop-4", x: 520, y: 56, label: "04 · 07:48 AM" },
            { id: "stop-5", x: 656, y: 86, label: "Campus · 08:05" },
          ].map((node, index) => {
            const active = node.id === selectedStopId;
            const isCampus = index === 4;
            return (
              <g
                key={node.id}
                onClick={() => setSelectedStopId(node.id)}
                className="cursor-pointer"
              >
                {active && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="18"
                    fill="#1746D1"
                    fillOpacity="0.14"
                  />
                )}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isCampus ? 12 : 10}
                  fill={active ? "#1746D1" : isCampus ? "#081B38" : "#FFFFFF"}
                  stroke={active ? "#081B38" : "#1746D1"}
                  strokeWidth="2.5"
                />
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="3.5"
                  fill={active || isCampus ? "#FFFFFF" : "#1746D1"}
                />
                <rect
                  x={node.x - 42}
                  y={node.y + 18}
                  width="84"
                  height="20"
                  rx="4"
                  fill={active ? "#081B38" : "#FFFFFF"}
                  stroke={active ? "#081B38" : "#E4E7EC"}
                />
                <text
                  x={node.x}
                  y={node.y + 31}
                  textAnchor="middle"
                  fill={active ? "#FFFFFF" : "#101828"}
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Stop Buttons + Selected Stop Roster Card */}
      <div className="p-5 space-y-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select route stop">
          {sampleTransportStops.map((stop) => {
            const active = stop.id === selectedStopId;
            return (
              <button
                key={stop.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedStopId(stop.id)}
                className={cn(
                  "cursor-pointer rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-[#1746D1] bg-[#1746D1] text-white"
                    : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                )}
              >
                {stop.order}. {stop.name}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 rounded-[8px] border border-[#E4E7EC] bg-[#F8FAFC] p-4 sm:grid-cols-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475467]">
              <MapPin className="size-3.5 text-[#1746D1]" aria-hidden="true" />
              Stop &amp; Landmark
            </span>
            <p className="text-sm font-bold text-[#081B38]">{activeStop.name}</p>
            <p className="text-xs text-[#475467]">{activeStop.landmark}</p>
          </div>
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475467]">
              <Clock className="size-3.5 text-[#1746D1]" aria-hidden="true" />
              Scheduled Timings
            </span>
            <p className="text-sm font-bold text-[#081B38]">
              Pickup {activeStop.pickupTime}
            </p>
            <p className="text-xs text-[#475467]">Drop {activeStop.dropTime}</p>
          </div>
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475467]">
              <CheckCircle2 className="size-3.5 text-[#065F46]" aria-hidden="true" />
              Allocation &amp; Handover
            </span>
            <p className="text-sm font-bold text-[#081B38]">
              {activeStop.assignedStudents} Allocated Students
            </p>
            <p className="text-xs text-[#475467]">Driver &amp; attendant verified</p>
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs text-[#475467]">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#1746D1]" aria-hidden="true" />
          <p>
            Includes vehicle document expiry alerts (RC, Insurance, Fitness, Permit), pre-trip checklists, and delay notices. Dedicated external live vehicle GPS tracking requires separate GPS hardware integration.
          </p>
        </div>
      </div>
    </div>
  );
}
