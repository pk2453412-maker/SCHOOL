"use client";

import { motion } from "motion/react";
import { cn } from "@arclivo/ui";
import { campusBuildings, type CampusBuilding } from "../content/campus-data";
import { SvgPathDraw, useMarketingReducedMotion } from "../motion/MarketingMotion";

interface CampusMasterIllustrationProps {
  selectedId: CampusBuilding["id"];
  onSelect: (id: CampusBuilding["id"]) => void;
  className?: string;
}

/**
 * Phase 3 architectural isometric Connected Campus illustration for Arclivo School Cloud.
 * Strictly isolated inside marketing routes using Royal Blue (#1746D1), Deep Navy (#081B38),
 * Soft Blue (#EFF5FF), and Slate Borders (#E4E7EC) with accessible keyboard/touch zones.
 */
export function CampusMasterIllustration({
  selectedId,
  onSelect,
  className,
}: CampusMasterIllustrationProps) {
  const prefersReduced = useMarketingReducedMotion();
  const selected =
    campusBuildings.find((building) => building.id === selectedId) ?? campusBuildings[0]!;

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] shadow-[0_24px_56px_-26px_rgba(8,27,56,0.16)]",
        className,
      )}
    >
      {/* Top architectural drafting header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] bg-[#F8FAFC] px-4 py-3 text-[11px] font-semibold tracking-[0.06em] text-[#475467] uppercase">
        <span className="whitespace-nowrap">Connected Campus Architecture · Interactive Plan</span>
        <span className="font-mono font-bold text-[#1746D1] whitespace-nowrap">
          Zone {selected.code} · {selected.name}
        </span>
      </div>

      {/* Isometric Canvas Container */}
      <div className="relative aspect-[800/540] w-full bg-[#F8FAFC]">
        <svg
          viewBox="0 0 800 560"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-labelledby="campus-diagram-title campus-diagram-desc"
          className="h-full w-full select-none"
        >
          <title id="campus-diagram-title">Arclivo Connected Campus Architectural Map</title>
          <desc id="campus-diagram-desc">
            Interactive axonometric school campus diagram showing Reception and Administration, Academic Wing and Classrooms, Finance Desk, Library and Computer Lab, School Gate and Transport Bay, Hostel and Sports Grounds, and the Principal Hub.
          </desc>

          <defs>
            <pattern id="campus-grid-pattern" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" stroke="#081B38" strokeOpacity="0.045" strokeWidth="0.75" />
            </pattern>
            <radialGradient id="campus-glow" cx="50%" cy="49%" r="48%">
              <stop offset="0%" stopColor="#1746D1" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="800" height="560" fill="#F8FAFC" />
          <rect width="800" height="560" fill="url(#campus-grid-pattern)" />
          <rect width="800" height="560" fill="url(#campus-glow)" />

          {/* Architectural boundary contour */}
          <polygon
            points="400,44 738,274 400,516 62,274"
            fill="#FFFFFF"
            fillOpacity="0.82"
            stroke="#CBD5E1"
            strokeWidth="1.25"
          />
          <polygon
            points="400,72 702,274 400,490 98,274"
            fill="none"
            stroke="#081B38"
            strokeOpacity="0.09"
            strokeDasharray="3 4"
            strokeWidth="1"
          />

          {/* Central courtyard quadrangle & sports turf patch */}
          <polygon
            points="400,192 508,274 400,356 292,274"
            fill="#EFF5FF"
            stroke="#93C5FD"
            strokeWidth="1.1"
          />
          <polygon
            points="546,412 608,448 546,484 484,448"
            fill="#DCFCE7"
            fillOpacity="0.7"
            stroke="#86EFAC"
            strokeWidth="1"
          />

          {/* Connecting animated conduits from every campus zone to Principal Core (400, 274) */}
          {campusBuildings
            .filter((b) => b.id !== "infrastructure")
            .map((building) => {
              const isSelected = building.id === selectedId || selectedId === "infrastructure";
              const pathD = `M ${building.coords.x} ${building.coords.y} L 400 274`;

              return (
                <g key={`conduit-${building.id}`}>
                  <SvgPathDraw
                    d={pathD}
                    stroke={isSelected ? "#1746D1" : "#CBD5E1"}
                    strokeWidth={isSelected ? 2.6 : 1.35}
                    strokeOpacity={isSelected ? 0.95 : 0.7}
                    strokeDasharray={isSelected ? "5 4" : undefined}
                    duration={0.55}
                    className={isSelected ? "marketing-conduit-animated" : undefined}
                  />
                  {building.id === selectedId && !prefersReduced && (
                    <motion.circle
                      r="4.5"
                      fill="#1746D1"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                      initial={{ cx: building.coords.x, cy: building.coords.y }}
                      animate={{
                        cx: [building.coords.x, 400],
                        cy: [building.coords.y, 274],
                      }}
                      transition={{
                        duration: 2.2,
                        repeat: Infinity,
                        repeatType: "reverse",
                        ease: "easeInOut",
                      }}
                    />
                  )}
                  <circle
                    cx={(building.coords.x + 400) / 2}
                    cy={(building.coords.y + 274) / 2}
                    r={isSelected ? 4 : 2.5}
                    fill={isSelected ? "#1746D1" : "#CBD5E1"}
                    stroke="#FFFFFF"
                    strokeWidth="1"
                  />
                </g>
              );
            })}

          {/* 01: RECEPTION & ADMIN OFFICE */}
          <g className="cursor-pointer" onClick={() => onSelect("administration")}>
            <polygon points="185,126 250,162 185,204 120,162" fill="#EFF5FF" stroke="#CBD5E1" strokeWidth="1" />
            <polygon points="145,152 185,175 185,212 145,189" fill="#E2E8F0" stroke="#081B38" strokeWidth="1.35" />
            <polygon points="185,175 225,152 225,189 185,212" fill="#CBD5E1" stroke="#081B38" strokeWidth="1.35" />
            <polygon
              points="185,128 225,152 185,175 145,152"
              fill={selectedId === "administration" ? "#1746D1" : "#FFFFFF"}
              stroke="#081B38"
              strokeWidth="1.45"
            />
            <line x1="157" y1="168" x2="157" y2="188" stroke="#081B38" strokeWidth="1.2" />
            <line x1="170" y1="175" x2="170" y2="195" stroke="#081B38" strokeWidth="1.2" />
            <circle cx="185" cy="151" r="4.5" fill={selectedId === "administration" ? "#FFFFFF" : "#1746D1"} />
          </g>

          {/* 02: ACADEMIC WING & CLASSROOMS */}
          <g className="cursor-pointer" onClick={() => onSelect("academics")}>
            <polygon points="400,66 472,106 400,146 328,106" fill="#EFF5FF" stroke="#CBD5E1" strokeWidth="1" />
            <polygon points="354,102 400,128 400,164 354,138" fill="#E2E8F0" stroke="#081B38" strokeWidth="1.35" />
            <polygon points="400,128 446,102 446,138 400,164" fill="#CBD5E1" stroke="#081B38" strokeWidth="1.35" />
            <polygon
              points="400,76 446,102 400,128 354,102"
              fill={selectedId === "academics" ? "#1746D1" : "#FFFFFF"}
              stroke="#081B38"
              strokeWidth="1.45"
            />
            <polygon points="400,88 416,97 400,106 384,97" fill={selectedId === "academics" ? "#FFFFFF" : "#EFF5FF"} stroke="#081B38" strokeWidth="1" />
          </g>

          {/* 03: FINANCE & ACCOUNTS DESK */}
          <g className="cursor-pointer" onClick={() => onSelect("finance")}>
            <polygon points="615,134 676,168 615,206 554,168" fill="#EFF5FF" stroke="#CBD5E1" strokeWidth="1" />
            <polygon points="576,160 615,182 615,216 576,194" fill="#E2E8F0" stroke="#081B38" strokeWidth="1.35" />
            <polygon points="615,182 654,160 654,194 615,216" fill="#CBD5E1" stroke="#081B38" strokeWidth="1.35" />
            <polygon
              points="615,138 654,160 615,182 576,160"
              fill={selectedId === "finance" ? "#1746D1" : "#FFFFFF"}
              stroke="#081B38"
              strokeWidth="1.45"
            />
            <rect x="609" y="154" width="12" height="12" rx="2" fill={selectedId === "finance" ? "#FFFFFF" : "#1746D1"} />
          </g>

          {/* 04: LIBRARY & COMPUTER LAB */}
          <g className="cursor-pointer" onClick={() => onSelect("learning")}>
            <polygon points="122,334 165,358 165,392 122,368" fill="#E2E8F0" stroke="#081B38" strokeWidth="1.35" />
            <polygon points="165,358 208,334 208,368 165,392" fill="#CBD5E1" stroke="#081B38" strokeWidth="1.35" />
            <polygon
              points="165,310 208,334 165,358 122,334"
              fill={selectedId === "learning" ? "#1746D1" : "#EFF5FF"}
              stroke="#081B38"
              strokeWidth="1.45"
            />
            <line x1="165" y1="322" x2="188" y2="335" stroke={selectedId === "learning" ? "#FFFFFF" : "#081B38"} strokeWidth="1.2" />
            <line x1="146" y1="333" x2="168" y2="345" stroke={selectedId === "learning" ? "#FFFFFF" : "#081B38"} strokeWidth="1.2" />
          </g>

          {/* 05: SCHOOL GATE & TRANSPORT BAY */}
          <g className="cursor-pointer" onClick={() => onSelect("transport")}>
            <polygon points="588,342 632,366 632,398 588,374" fill="#E2E8F0" stroke="#081B38" strokeWidth="1.35" />
            <polygon points="632,366 676,342 676,374 632,398" fill="#CBD5E1" stroke="#081B38" strokeWidth="1.35" />
            <polygon
              points="632,316 676,342 632,366 588,342"
              fill={selectedId === "transport" ? "#1746D1" : "#FEF3C7"}
              stroke="#081B38"
              strokeWidth="1.45"
            />
            <polygon points="632,327 654,340 632,353 610,340" fill={selectedId === "transport" ? "#FFFFFF" : "#081B38"} />
          </g>

          {/* 06: HOSTEL & SPORTS GROUNDS */}
          <g className="cursor-pointer" onClick={() => onSelect("hostel")}>
            <polygon points="454,412 486,430 486,472 454,454" fill="#E2E8F0" stroke="#081B38" strokeWidth="1.35" />
            <polygon points="486,430 518,412 518,454 486,472" fill="#CBD5E1" stroke="#081B38" strokeWidth="1.35" />
            <polygon
              points="486,394 518,412 486,430 454,412"
              fill={selectedId === "hostel" ? "#1746D1" : "#FFFFFF"}
              stroke="#081B38"
              strokeWidth="1.45"
            />
            <circle cx="486" cy="412" r="5" fill={selectedId === "hostel" ? "#FFFFFF" : "#1746D1"} />
          </g>

          {/* 07: PRINCIPAL OFFICE & DIGITAL HUB (CENTER) */}
          <g className="cursor-pointer" onClick={() => onSelect("infrastructure")}>
            <polygon points="354,264 400,290 400,328 354,302" fill="#0E274E" stroke="#081B38" strokeWidth="1.45" />
            <polygon points="400,290 446,264 446,302 400,328" fill="#081B38" stroke="#081B38" strokeWidth="1.45" />
            <polygon
              points="400,238 446,264 400,290 354,264"
              fill={selectedId === "infrastructure" ? "#1746D1" : "#081B38"}
              stroke="#081B38"
              strokeWidth="1.5"
            />
            <polygon points="400,250 422,262 400,274 378,262" fill="#3568E8" />
            <circle cx="400" cy="262" r="4" fill="#FFFFFF" />
          </g>

          {/* Architectural Compass Rose */}
          <g transform="translate(58, 72)" opacity="0.72">
            <circle cx="0" cy="0" r="16" stroke="#081B38" strokeWidth="1" />
            <path d="M0 -20V20M-20 0H20" stroke="#081B38" strokeWidth="0.9" />
            <polygon points="0,-14 3.5,0 -3.5,0" fill="#1746D1" />
            <text x="14" y="-12" fill="#475467" fontSize="9" fontFamily="monospace">N</text>
          </g>
        </svg>

        {/* Synchronized non-focusable blueprint plate labels */}
        {campusBuildings.map((building) => {
          const isSelected = building.id === selectedId;
          const leftPct = (building.coords.x / 800) * 100;
          const topPct = (building.coords.y / 560) * 100;

          return (
            <span
              key={building.id}
              aria-hidden="true"
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className={cn(
                "pointer-events-none absolute -translate-x-1/2 translate-y-3 sm:translate-y-6 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[9px] sm:text-[10px] font-semibold transition-colors",
                isSelected
                  ? "z-20 border-[#1746D1] bg-[#081B38] text-white shadow-sm"
                  : "z-10 border-[#E4E7EC] bg-white/95 text-[#081B38]",
              )}
            >
              <span
                className={cn(
                  "font-mono text-[9px] sm:text-[10px]",
                  isSelected ? "text-[#93C5FD]" : "text-[#1746D1]",
                )}
              >
                {building.code}
              </span>
              <span className="hidden sm:inline whitespace-nowrap">{building.name}</span>
            </span>
          );
        })}
      </div>

      {/* Bottom text-accessible quick-switch bar for keyboard/mobile accessibility */}
      <div className="border-t border-[#E4E7EC] bg-[#FFFFFF] px-3 py-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Campus wing selector">
          {campusBuildings.map((building) => {
            const active = building.id === selectedId;
            return (
              <button
                key={`pill-${building.id}`}
                type="button"
                onClick={() => onSelect(building.id)}
                aria-pressed={active}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-[#081B38] bg-[#081B38] text-white"
                    : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1] hover:bg-[#EFF5FF]",
                )}
              >
                <span className={cn("font-mono text-[10px]", active ? "text-[#93C5FD]" : "text-[#1746D1]")}>
                  {building.code}
                </span>
                <span>{building.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
