export function InfrastructureBlueprint() {
  return (
    <div
      role="img"
      aria-label="Arclivo architectural security blueprint showing server authorization, PostgreSQL Row-Level Security, and separated private file storage"
      className="rounded-[4px] border border-[#161B22] bg-[#F9F8F4] marketing-blueprint-grid p-4 sm:p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3 mb-5">
        <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#565D69] uppercase">
          BLUEPRINT · MULTI-TENANT BOUNDARY SPEC
        </span>
        <span className="rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10px] font-medium text-[#161B22]">
          PostgreSQL RLS Enforced
        </span>
      </div>

      {/* Layer 1: Edge & Authorization */}
      <div className="rounded-[3px] border border-[#161B22] bg-[#FFFFFF] border-l-[6px] border-l-[#3156D8] p-4 shadow-2xs">
        <p className="marketing-font-display text-sm font-semibold text-[#161B22]">
          01 · Authenticated Gateway &amp; RBAC Policy Engine
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#565D69]">
          Verifies school membership, branch scope, and server-side action permissions per request.
        </p>
      </div>

      {/* Fork Conduit */}
      <div className="flex justify-center" aria-hidden="true">
        <svg viewBox="0 0 320 26" className="h-6 w-full max-w-[320px] hidden sm:block" fill="none">
          <path d="M160 0V12M160 12H75V26M160 12H245V26" stroke="#3156D8" strokeWidth="1.5" />
        </svg>
        <div className="h-4 w-0.5 bg-[#3156D8] sm:hidden" />
      </div>

      {/* Layer 2: Split Tenant Vaults */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-[3px] border-t-[4px] border-t-[#BCE6CB] bg-[#161B22] p-4 text-white">
          <p className="font-mono text-[10px] font-semibold text-[#BCE6CB]">TENANT CONTEXT A</p>
          <p className="mt-1.5 marketing-font-display text-sm font-semibold text-white">
            School A Records
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#AEB6C1]">
            PostgreSQL RLS scoped strictly to
          </p>
          <p className="mt-2 rounded-[2px] bg-[#212833] px-2 py-1 font-mono text-[11px] text-[#FFCB70] [overflow-wrap:anywhere]">
            app.current_school_id = School A
          </p>
        </div>

        <div className="rounded-[3px] border-t-[4px] border-t-[#FFCB70] bg-[#161B22] p-4 text-white">
          <p className="font-mono text-[10px] font-semibold text-[#FFCB70]">TENANT CONTEXT B</p>
          <p className="mt-1.5 marketing-font-display text-sm font-semibold text-white">
            School B Records
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#AEB6C1]">
            Isolated partition key &amp; non-owner
          </p>
          <p className="mt-2 rounded-[2px] bg-[#212833] px-2 py-1 font-mono text-[11px] text-[#BCE6CB] [overflow-wrap:anywhere]">
            app.current_school_id = School B
          </p>
        </div>
      </div>

      {/* Convergence Conduit */}
      <div className="flex justify-center" aria-hidden="true">
        <svg viewBox="0 0 320 26" className="h-6 w-full max-w-[320px] hidden sm:block" fill="none">
          <path d="M75 0V14H245V0M160 14V26" stroke="#161B22" strokeWidth="1.4" />
        </svg>
        <div className="h-4 w-0.5 bg-[#161B22] sm:hidden" />
      </div>

      {/* Layer 3: Storage & Audit */}
      <div className="rounded-[3px] border border-[#161B22] bg-[#FFFFFF] p-4">
        <p className="marketing-font-display text-sm font-semibold text-[#161B22]">
          03 · Separated Private Storage &amp; Immutable Audit Trail
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#565D69]">
          Public school site media stays separate from student PDFs, receipts, and keystore guards.
        </p>
      </div>
    </div>
  );
}
