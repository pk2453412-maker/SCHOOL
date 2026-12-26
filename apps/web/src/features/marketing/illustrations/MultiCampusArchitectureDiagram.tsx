import { Building2, Globe, Lock } from "lucide-react";
import { multiSchoolBranches } from "../content/homepage-phase1-data";

export function MultiCampusArchitectureDiagram() {
  return (
    <div className="rounded-[12px] border border-[#E4E7EC] bg-[#FFFFFF] p-6 shadow-[0_20px_44px_-26px_rgba(8,27,56,0.16)]">
      {/* Top Central Trust / Management Core */}
      <div className="rounded-[10px] border border-[#1746D1]/30 bg-[#081B38] p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-[8px] bg-[#1746D1] text-white">
              <Building2 className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-semibold tracking-[0.08em] text-[#93C5FD] uppercase">
                School Trust &amp; Central Core
              </p>
              <p className="marketing-font-display text-base font-bold">
                Vidya Kendra Education Trust (Illustrative)
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0E274E] px-3 py-1 text-[11px] font-medium text-[#93C5FD] border border-[#1C3764]">
            <Lock className="size-3" aria-hidden="true" />
            Branch-Scoped Permissions
          </span>
        </div>
      </div>

      {/* Connecting SVG Tree Branches */}
      <div className="px-4" aria-hidden="true">
        <svg viewBox="0 0 600 44" fill="none" className="h-9 w-full">
          <line x1="300" y1="0" x2="300" y2="20" stroke="#1746D1" strokeWidth="2" />
          <path d="M 100 20 H 500" stroke="#CBD5E1" strokeWidth="2" />
          <line x1="100" y1="20" x2="100" y2="44" stroke="#1746D1" strokeWidth="2" />
          <line x1="300" y1="20" x2="300" y2="44" stroke="#1746D1" strokeWidth="2" />
          <line x1="500" y1="20" x2="500" y2="44" stroke="#1746D1" strokeWidth="2" />
          <circle cx="300" cy="20" r="4" fill="#1746D1" />
          <circle cx="100" cy="20" r="3" fill="#3568E8" />
          <circle cx="500" cy="20" r="3" fill="#3568E8" />
        </svg>
      </div>

      {/* Three Campus Wings */}
      <div className="grid gap-4 md:grid-cols-3">
        {multiSchoolBranches.map((branch, idx) => (
          <div
            key={branch.id}
            className="flex flex-col justify-between rounded-[10px] border border-[#E4E7EC] bg-[#F8FAFC] p-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-[4px] bg-[#EFF5FF] px-2 py-0.5 text-[10px] font-semibold text-[#1746D1]">
                  Campus 0{idx + 1}
                </span>
                <span className="text-[11px] font-medium text-[#475467]">
                  {branch.stageLabel}
                </span>
              </div>
              <h3 className="marketing-font-display text-sm font-bold text-[#081B38]">
                {branch.name}
              </h3>
              <p className="text-xs text-[#475467]">{branch.studentsLabel}</p>
            </div>

            <div className="mt-4 space-y-2 border-t border-[#E4E7EC] pt-3">
              <p className="text-[11px] leading-relaxed text-[#475467]">{branch.statusNote}</p>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#1746D1]">
                <Globe className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{branch.websiteDomain}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
