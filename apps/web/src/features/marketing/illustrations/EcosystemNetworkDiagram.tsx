export function EcosystemNetworkDiagram() {
  return (
    <svg
      viewBox="0 0 880 340"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Arclivo Connected Ecosystem diagram linking Administration, Learning, Communication, and Websites to one tenant-isolated foundation"
      className="h-auto w-full border border-[#DCDCD5] bg-[#FFFFFF]"
    >
      <defs>
        <pattern id="ecosystem-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#161B22" fillOpacity="0.08" />
        </pattern>
      </defs>
      <rect width="880" height="340" fill="url(#ecosystem-dots)" />

      {/* Horizontal connecting spine */}
      <line x1="150" y1="92" x2="730" y2="92" stroke="#DCDCD5" strokeWidth="1.5" />
      <line x1="440" y1="92" x2="440" y2="236" stroke="#3156D8" strokeWidth="2" className="marketing-conduit-animated" />
      <line x1="150" y1="92" x2="440" y2="236" stroke="#161B22" strokeOpacity="0.28" strokeWidth="1.25" />
      <line x1="730" y1="92" x2="440" y2="236" stroke="#161B22" strokeOpacity="0.28" strokeWidth="1.25" />
      <line x1="340" y1="92" x2="440" y2="236" stroke="#3156D8" strokeOpacity="0.55" strokeWidth="1.5" />
      <line x1="540" y1="92" x2="440" y2="236" stroke="#3156D8" strokeOpacity="0.55" strokeWidth="1.5" />

      {/* Top 4 Campus Spokes */}
      {[
        { x: 64, tag: "01", title: "Operations", sub: "ERP · Fees · HR", bg: "#F5F3EE", accent: "#3156D8" },
        { x: 254, tag: "02", title: "Instruction", sub: "LMS · Exams · Timetables", bg: "#FFFFFF", accent: "#161B22" },
        { x: 468, tag: "03", title: "Web & Identity", sub: "Sites · Custom Domains", bg: "#FFFFFF", accent: "#3156D8" },
        { x: 658, tag: "04", title: "Community", sub: "Portals · Mobile Suite", bg: "#F5F3EE", accent: "#BCE6CB" },
      ].map((node) => (
        <g key={node.tag}>
          <rect
            x={node.x}
            y="42"
            width="158"
            height="92"
            fill={node.bg}
            stroke="#161B22"
            strokeWidth="1.3"
          />
          <rect x={node.x} y="42" width="158" height="6" fill={node.accent} />
          <text x={node.x + 14} y="70" fill="#565D69" fontSize="10" fontFamily="monospace">
            MODULE {node.tag}
          </text>
          <text x={node.x + 14} y="92" fill="#161B22" fontSize="15" fontWeight="600">
            {node.title}
          </text>
          <text x={node.x + 14} y="114" fill="#565D69" fontSize="11.5">
            {node.sub}
          </text>
        </g>
      ))}

      {/* Central Multi-Tenant Core Plinth */}
      <rect x="230" y="214" width="420" height="88" fill="#161B22" />
      <rect x="230" y="214" width="420" height="5" fill="#FFCB70" />
      <text x="254" y="244" fill="#FFCB70" fontSize="10.5" fontFamily="monospace" letterSpacing="0.12em">
        UNIFIED MULTI-TENANT FOUNDATION
      </text>
      <text x="254" y="270" fill="#FFFFFF" fontSize="16" fontWeight="600">
        PostgreSQL Row-Level Security · RBAC · Audit Log · Private Storage
      </text>
      <text x="254" y="290" fill="#AEB6C1" fontSize="11">
        One central codebase serving every institution inside strict tenant isolation.
      </text>
    </svg>
  );
}
