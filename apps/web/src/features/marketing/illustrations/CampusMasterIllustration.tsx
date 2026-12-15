"use client";

import { motion } from "motion/react";
import { cn } from "@arclivo/ui";
import { campusBuildings, type CampusBuilding } from "../content/campus-data";

interface CampusMasterIllustrationProps {
  selectedId: CampusBuilding["id"];
  onSelect: (id: CampusBuilding["id"]) => void;
  className?: string;
}

/**
 * Original architectural isometric campus illustration for Arclivo School Cloud.
 * Uses consistent top-left daylight shading, unified blueprint line weights,
 * animated active data conduit, and keyboard/touch-accessible building markers.
 */
export function CampusMasterIllustration({
  selectedId,
  onSelect,
  className,
}: CampusMasterIllustrationProps) {
  const selected =
    campusBuildings.find((building) => building.id === selectedId) ?? campusBuildings[0]!;

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] shadow-[0_20px_48px_-30px_rgba(22,27,34,0.22)]",
        className,
      )}
    >
      {/* Top architectural drafting title strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] bg-[#F8F6F1] px-4 py-2.5 text-[10px] sm:text-[11px] font-medium tracking-[0.1em] text-[#565D69] uppercase">
        <span className="whitespace-nowrap">Axonometric Campus · Plate 01</span>
        <span className="font-mono font-semibold text-[#161B22] whitespace-nowrap">
          Wing {selected.code} · {selected.name}
        </span>
      </div>

      {/* Isometric Canvas Container */}
      <div className="relative aspect-[800/540] w-full bg-[#F5F3EE]">
        <svg
          viewBox="0 0 800 560"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-labelledby="campus-diagram-title campus-diagram-desc"
          className="h-full w-full select-none"
        >
          <title id="campus-diagram-title">Arclivo Connected Campus Architecture</title>
          <desc id="campus-diagram-desc">
            Architectural isometric illustration showing seven connected school buildings linked to
            the central platform hub: Administration Wing, Academic Hall, Finance Office, Learning
            Pavilion, Digital Publishing Studio, Connected App Tower, and Central Dispatch Core.
          </desc>

          <defs>
            <pattern id="campus-grid-pattern" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" stroke="#161B22" strokeOpacity="0.055" strokeWidth="0.75" />
            </pattern>
            <radialGradient id="campus-glow" cx="50%" cy="49%" r="48%">
              <stop offset="0%" stopColor="#3156D8" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#F5F3EE" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle blueprint background & radial center highlight */}
          <rect width="800" height="560" fill="#F5F3EE" />
          <rect width="800" height="560" fill="url(#campus-grid-pattern)" />
          <rect width="800" height="560" fill="url(#campus-glow)" />

          {/* Architectural boundary diamond & elevation contour */}
          <polygon
            points="400,44 738,274 400,516 62,274"
            fill="#FFFFFF"
            fillOpacity="0.68"
            stroke="#DCDCD5"
            strokeWidth="1.25"
          />
          <polygon
            points="400,72 702,274 400,490 98,274"
            fill="none"
            stroke="#161B22"
            strokeOpacity="0.1"
            strokeDasharray="3 4"
            strokeWidth="1"
          />

          {/* Mint landscaped campus quadrangle around central core */}
          <polygon
            points="400,192 508,274 400,356 292,274"
            fill="#BCE6CB"
            fillOpacity="0.48"
            stroke="#82C9A0"
            strokeWidth="1"
          />
          <polygon
            points="160,308 214,344 160,380 106,344"
            fill="#BCE6CB"
            fillOpacity="0.32"
          />

          {/* Connecting architectural conduits from each wing to Central Dispatch (400, 274) */}
          {campusBuildings
            .filter((b) => b.id !== "infrastructure")
            .map((building) => {
              const isSelected = building.id === selectedId || selectedId === "infrastructure";
              const strokeColor =
                building.id === selectedId
                  ? "#3156D8"
                  : selectedId === "infrastructure"
                    ? "#3156D8"
                    : "#9DA4B0";
              return (
                <g key={`conduit-${building.id}`}>
                  <line
                    x1={building.coords.x}
                    y1={building.coords.y}
                    x2={400}
                    y2={274}
                    stroke={strokeColor}
                    strokeWidth={isSelected ? "2.4" : "1.25"}
                    strokeOpacity={isSelected ? "0.95" : "0.4"}
                    className={isSelected ? "marketing-conduit-animated" : undefined}
                  />
                  {building.id === selectedId && (
                    <motion.circle
                      r="4.5"
                      fill="#FFCB70"
                      stroke="#161B22"
                      strokeWidth="1.2"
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
                    fill={isSelected ? "#3156D8" : "#DCDCD5"}
                    stroke="#FFFFFF"
                    strokeWidth="1"
                  />
                </g>
              );
            })}

          {/* 01: ADMINISTRATION WING */}
          <g className="cursor-pointer" onClick={() => onSelect("administration")}>
            <polygon points="185,126 250,162 185,204 120,162" fill="#EFEDE6" stroke="#DCDCD5" strokeWidth="1" />
            <polygon points="145,152 185,175 185,212 145,189" fill="#EFECE5" stroke="#161B22" strokeWidth="1.35" />
            <polygon points="185,175 225,152 225,189 185,212" fill="#D5D9E2" stroke="#161B22" strokeWidth="1.35" />
            <polygon
              points="185,128 225,152 185,175 145,152"
              fill={selectedId === "administration" ? "#3156D8" : "#FFFFFF"}
              stroke="#161B22"
              strokeWidth="1.45"
            />
            <line x1="157" y1="168" x2="157" y2="188" stroke="#161B22" strokeWidth="1.2" />
            <line x1="170" y1="175" x2="170" y2="195" stroke="#161B22" strokeWidth="1.2" />
            <circle cx="185" cy="151" r="4" fill={selectedId === "administration" ? "#FFCB70" : "#3156D8"} />
          </g>

          {/* 02: ACADEMIC HALL */}
          <g className="cursor-pointer" onClick={() => onSelect("academics")}>
            <polygon points="400,66 472,106 400,146 328,106" fill="#EFEDE6" stroke="#DCDCD5" strokeWidth="1" />
            <polygon points="354,102 400,128 400,164 354,138" fill="#EFECE5" stroke="#161B22" strokeWidth="1.35" />
            <polygon points="400,128 446,102 446,138 400,164" fill="#CBD5E8" stroke="#161B22" strokeWidth="1.35" />
            <polygon
              points="400,76 446,102 400,128 354,102"
              fill={selectedId === "academics" ? "#3156D8" : "#FFFFFF"}
              stroke="#161B22"
              strokeWidth="1.45"
            />
            <polygon points="400,88 416,97 400,106 384,97" fill="#FFCB70" stroke="#161B22" strokeWidth="1" />
          </g>

          {/* 03: FINANCE OFFICE */}
          <g className="cursor-pointer" onClick={() => onSelect("finance")}>
            <polygon points="615,134 676,168 615,206 554,168" fill="#EFEDE6" stroke="#DCDCD5" strokeWidth="1" />
            <polygon points="576,160 615,182 615,216 576,194" fill="#EFECE5" stroke="#161B22" strokeWidth="1.35" />
            <polygon points="615,182 654,160 654,194 615,216" fill="#DCD6C8" stroke="#161B22" strokeWidth="1.35" />
            <polygon
              points="615,138 654,160 615,182 576,160"
              fill={selectedId === "finance" ? "#FFCB70" : "#FFF8E6"}
              stroke="#161B22"
              strokeWidth="1.45"
            />
            <rect x="609" y="154" width="12" height="12" rx="2" fill="#3156D8" fillOpacity="0.9" />
          </g>

          {/* 04: LEARNING PAVILION */}
          <g className="cursor-pointer" onClick={() => onSelect("learning")}>
            <polygon points="122,334 165,358 165,392 122,368" fill="#EFECE5" stroke="#161B22" strokeWidth="1.35" />
            <polygon points="165,358 208,334 208,368 165,392" fill="#CDE5D5" stroke="#161B22" strokeWidth="1.35" />
            <polygon
              points="165,310 208,334 165,358 122,334"
              fill={selectedId === "learning" ? "#3156D8" : "#BCE6CB"}
              stroke="#161B22"
              strokeWidth="1.45"
            />
            <line x1="165" y1="322" x2="188" y2="335" stroke="#161B22" strokeWidth="1.2" />
            <line x1="146" y1="333" x2="168" y2="345" stroke="#161B22" strokeWidth="1.2" />
          </g>

          {/* 05: DIGITAL PUBLISHING STUDIO */}
          <g className="cursor-pointer" onClick={() => onSelect("website")}>
            <polygon points="588,342 632,366 632,398 588,374" fill="#EFECE5" stroke="#161B22" strokeWidth="1.35" />
            <polygon points="632,366 676,342 676,374 632,398" fill="#D5DDF0" stroke="#161B22" strokeWidth="1.35" />
            <polygon
              points="632,316 676,342 632,366 588,342"
              fill={selectedId === "website" ? "#3156D8" : "#FFFFFF"}
              stroke="#161B22"
              strokeWidth="1.45"
            />
            <polygon points="632,327 654,340 632,353 610,340" fill="#BCE6CB" stroke="#161B22" strokeWidth="1" />
          </g>

          {/* 06: CONNECTED APP TOWER */}
          <g className="cursor-pointer" onClick={() => onSelect("applications")}>
            <polygon points="454,412 486,430 486,472 454,454" fill="#EFECE5" stroke="#161B22" strokeWidth="1.35" />
            <polygon points="486,430 518,412 518,454 486,472" fill="#C9D7F5" stroke="#161B22" strokeWidth="1.35" />
            <polygon
              points="486,394 518,412 486,430 454,412"
              fill={selectedId === "applications" ? "#3156D8" : "#FFFFFF"}
              stroke="#161B22"
              strokeWidth="1.45"
            />
            <circle cx="486" cy="412" r="5" fill="#BCE6CB" stroke="#161B22" strokeWidth="1.1" />
          </g>

          {/* 07: CENTRAL DISPATCH & CORE */}
          <g className="cursor-pointer" onClick={() => onSelect("infrastructure")}>
            <polygon points="354,264 400,290 400,328 354,302" fill="#2A313D" stroke="#161B22" strokeWidth="1.45" />
            <polygon points="400,290 446,264 446,302 400,328" fill="#161B22" stroke="#161B22" strokeWidth="1.45" />
            <polygon
              points="400,238 446,264 400,290 354,264"
              fill={selectedId === "infrastructure" ? "#3156D8" : "#161B22"}
              stroke="#161B22"
              strokeWidth="1.5"
            />
            <polygon points="400,250 422,262 400,274 378,262" fill="#FFCB70" />
            <circle cx="400" cy="262" r="4" fill="#FFFFFF" />
          </g>

          {/* Drafting compass rose corner ornament */}
          <g transform="translate(58, 72)" opacity="0.65">
            <circle cx="0" cy="0" r="16" stroke="#161B22" strokeWidth="1" />
            <path d="M0 -20V20M-20 0H20" stroke="#161B22" strokeWidth="0.9" />
            <polygon points="0,-14 3.5,0 -3.5,0" fill="#3156D8" />
            <text x="14" y="-12" fill="#565D69" fontSize="9" fontFamily="monospace">N</text>
          </g>
        </svg>

        {/* Synchronized non-focusable blueprint plate labels (compact codes on narrow screens, full names >= sm) */}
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
                "pointer-events-none absolute -translate-x-1/2 translate-y-3 sm:translate-y-6 inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-0.5 text-[9px] sm:px-2 sm:text-[10px] font-medium transition-colors",
                isSelected
                  ? "z-20 border-[#3156D8] bg-[#161B22] text-white shadow-sm"
                  : "z-10 border-[#DCDCD5] bg-white/95 text-[#161B22]",
              )}
            >
              <span
                className={cn(
                  "font-mono text-[9px] sm:text-[10px]",
                  isSelected ? "text-[#FFCB70]" : "text-[#565D69]",
                )}
              >
                {building.code}
              </span>
              <span className="hidden sm:inline whitespace-nowrap">{building.name}</span>
            </span>
          );
        })}
      </div>

      {/* Bottom text-accessible quick-switch bar for keyboard/mobile clarity */}
      <div className="border-t border-[#DCDCD5] bg-[#FFFFFF] px-3 py-3">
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
                  "inline-flex min-h-9 items-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8] hover:bg-[#FFFFFF]",
                )}
              >
                <span className={cn("font-mono text-[10px]", active ? "text-[#FFCB70]" : "text-[#565D69]")}>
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
