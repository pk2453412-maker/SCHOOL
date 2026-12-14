export function InfrastructureBlueprint() {
  return (
    <svg
      viewBox="0 0 540 420"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Arclivo architectural security blueprint showing server authorization, PostgreSQL Row-Level Security, and separated private file storage"
      className="h-auto w-full border border-[#DCDCD5] bg-[#FFFFFF]"
    >
      <defs>
        <pattern id="infra-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" stroke="#161B22" strokeOpacity="0.06" strokeWidth="0.75" />
        </pattern>
      </defs>
      <rect width="540" height="420" fill="#F9F8F4" />
      <rect width="540" height="420" fill="url(#infra-grid)" />

      {/* Outer Frame */}
      <rect x="24" y="24" width="492" height="372" stroke="#161B22" strokeWidth="1.2" />
      <text x="38" y="48" fill="#565D69" fontSize="10" fontFamily="monospace" letterSpacing="0.12em">
        BLUEPRINT · MULTI-TENANT BOUNDARY SPEC
      </text>

      {/* Layer 1: Edge & Authorization */}
      <rect x="44" y="68" width="452" height="68" fill="#FFFFFF" stroke="#161B22" strokeWidth="1.25" />
      <rect x="44" y="68" width="8" height="68" fill="#3156D8" />
      <text x="68" y="94" fill="#161B22" fontSize="14" fontWeight="600">
        01 · Authenticated Gateway &amp; RBAC Policy Engine
      </text>
      <text x="68" y="116" fill="#565D69" fontSize="11.5">
        Verifies school membership, branch scope, and server-side action permissions per request.
      </text>

      {/* Conduit */}
      <line x1="270" y1="136" x2="270" y2="164" stroke="#3156D8" strokeWidth="1.75" />

      {/* Layer 2: Split Tenant Vaults */}
      <rect x="44" y="164" width="214" height="106" fill="#161B22" />
      <rect x="44" y="164" width="214" height="5" fill="#BCE6CB" />
      <text x="60" y="192" fill="#BCE6CB" fontSize="10" fontFamily="monospace">
        TENANT CONTEXT A
      </text>
      <text x="60" y="216" fill="#FFFFFF" fontSize="14" fontWeight="600">
        School A Records
      </text>
      <text x="60" y="236" fill="#AEB6C1" fontSize="11">
        PostgreSQL RLS scoped strictly to
      </text>
      <text x="60" y="252" fill="#FFCB70" fontSize="11" fontFamily="monospace">
        app.current_school_id = School A
      </text>

      <rect x="282" y="164" width="214" height="106" fill="#161B22" />
      <rect x="282" y="164" width="214" height="5" fill="#FFCB70" />
      <text x="298" y="192" fill="#FFCB70" fontSize="10" fontFamily="monospace">
        TENANT CONTEXT B
      </text>
      <text x="298" y="216" fill="#FFFFFF" fontSize="14" fontWeight="600">
        School B Records
      </text>
      <text x="298" y="236" fill="#AEB6C1" fontSize="11">
        Isolated partition key &amp; non-owner
      </text>
      <text x="298" y="252" fill="#BCE6CB" fontSize="11" fontFamily="monospace">
        app.current_school_id = School B
      </text>

      {/* Conduit */}
      <line x1="151" y1="270" x2="151" y2="298" stroke="#161B22" strokeWidth="1.4" />
      <line x1="389" y1="270" x2="389" y2="298" stroke="#161B22" strokeWidth="1.4" />

      {/* Layer 3: Storage & Audit */}
      <rect x="44" y="298" width="452" height="74" fill="#FFFFFF" stroke="#161B22" strokeWidth="1.25" />
      <text x="64" y="326" fill="#161B22" fontSize="14" fontWeight="600">
        03 · Separated Private Storage &amp; Immutable Audit Trail
      </text>
      <text x="64" y="348" fill="#565D69" fontSize="11.5">
        Public school site media stays separate from student PDFs, receipts, and keystore guards.
      </text>
    </svg>
  );
}
