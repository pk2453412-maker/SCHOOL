import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const ecosystemModules = [
  {
    tag: "01",
    title: "Operations",
    sub: "ERP · Fees · HR · Transport",
    href: "/products/school-erp",
    accent: "#3156D8",
    bg: "bg-[#F5F3EE]",
  },
  {
    tag: "02",
    title: "Instruction",
    sub: "LMS · Exams · Timetables",
    href: "/products/lms",
    accent: "#161B22",
    bg: "bg-[#FFFFFF]",
  },
  {
    tag: "03",
    title: "Web & Identity",
    sub: "Sites · Custom Domains",
    href: "/products/website-builder",
    accent: "#3156D8",
    bg: "bg-[#FFFFFF]",
  },
  {
    tag: "04",
    title: "Community",
    sub: "Portals · Mobile Suite",
    href: "/products/mobile-apps",
    accent: "#15803D",
    bg: "bg-[#F5F3EE]",
  },
] as const;

export function EcosystemNetworkDiagram() {
  return (
    <div
      role="region"
      aria-label="Arclivo Connected Ecosystem diagram linking Operations, Instruction, Web & Identity, and Community to one tenant-isolated foundation"
      className="marketing-plate relative overflow-hidden p-5 sm:p-8 lg:p-10 marketing-blueprint-grid"
    >
      {/* Top 4 Campus Spokes */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ecosystemModules.map((node) => (
          <Link
            key={node.tag}
            href={node.href}
            className={`group relative flex flex-col justify-between rounded-[3px] border border-[#161B22] p-5 transition-colors hover:border-[#3156D8] ${node.bg}`}
          >
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1.5"
              style={{ backgroundColor: node.accent }}
            />
            <div className="flex items-center justify-between pt-1">
              <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#565D69]">
                MODULE {node.tag}
              </span>
              <ArrowUpRight
                className="size-3.5 text-[#565D69] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#3156D8]"
                aria-hidden="true"
              />
            </div>
            <div className="mt-3">
              <h3 className="marketing-font-display text-lg font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                {node.title}
              </h3>
              <p className="mt-1 text-xs text-[#565D69]">{node.sub}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Architectural SVG Conduit Spine (scales cleanly without text shrinking) */}
      <div className="hidden lg:block" aria-hidden="true">
        <svg viewBox="0 0 880 54" fill="none" className="h-14 w-full">
          <line x1="110" y1="0" x2="440" y2="54" stroke="#161B22" strokeOpacity="0.28" strokeWidth="1.5" />
          <line x1="330" y1="0" x2="440" y2="54" stroke="#3156D8" strokeOpacity="0.65" strokeWidth="1.75" className="marketing-conduit-animated" />
          <line x1="550" y1="0" x2="440" y2="54" stroke="#3156D8" strokeOpacity="0.65" strokeWidth="1.75" className="marketing-conduit-animated" />
          <line x1="770" y1="0" x2="440" y2="54" stroke="#161B22" strokeOpacity="0.28" strokeWidth="1.5" />
        </svg>
      </div>
      <div className="flex justify-center py-3 lg:hidden" aria-hidden="true">
        <div className="h-7 w-0.5 bg-[#3156D8]/60" />
      </div>

      {/* Central Multi-Tenant Core Plinth */}
      <div className="relative mx-auto max-w-3xl overflow-hidden rounded-[3px] border border-[#161B22] bg-[#161B22] px-6 py-6 text-white">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[#FFCB70]" />
        <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#FFCB70] uppercase">
          Unified Multi-Tenant Foundation
        </p>
        <p className="mt-2 marketing-font-display text-base sm:text-lg font-semibold text-white">
          PostgreSQL Row-Level Security · RBAC · Audit Log · Private Storage
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#AEB6C1]">
          One central codebase serving every institution inside strict tenant isolation.
        </p>
      </div>
    </div>
  );
}
