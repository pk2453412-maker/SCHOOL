import type { SchoolDayChapter } from "../content/school-day-data";

export function SchoolDaySceneIllustration({ chapterId }: { chapterId: SchoolDayChapter["id"] }) {
  return (
    <svg
      viewBox="0 0 420 230"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Architectural illustration for ${chapterId} campus chapter`}
      className="h-auto w-full border border-[#1C3764] bg-[#081B38]"
    >
      {/* Fine coordinate grid */}
      <path
        d="M0 46H420M0 92H420M0 138H420M0 184H420M70 0V230M140 0V230M210 0V230M280 0V230M350 0V230"
        stroke="#B6C5DC"
        strokeOpacity="0.1"
        strokeWidth="1"
      />

      {chapterId === "morning" && (
        <g>
          {/* Sunrise horizon & morning gate pavilion */}
          <circle cx="88" cy="64" r="22" fill="#FFCB70" fillOpacity="0.88" />
          <path d="M36 168H384" stroke="#475467" strokeWidth="1.5" />
          <polygon points="145,168 145,98 275,98 275,168" fill="#0E274E" stroke="#B6C5DC" strokeWidth="1.5" />
          <polygon points="130,98 210,60 290,98" fill="#1746D1" stroke="#F8FAFC" strokeWidth="1.4" />
          <rect x="192" y="124" width="36" height="44" fill="#BCE6CB" fillOpacity="0.9" />
          <circle cx="326" cy="144" r="14" fill="#BCE6CB" fillOpacity="0.35" stroke="#BCE6CB" strokeWidth="1.2" />
          <text x="40" y="206" fill="#B6C5DC" fontSize="11" fontFamily="monospace">
            07:30 · GATES, ROUTES &amp; HOMEROOM REGISTERS OPEN
          </text>
        </g>
      )}

      {chapterId === "classroom" && (
        <g>
          {/* Isometric classroom desks + board conduit */}
          <rect x="74" y="42" width="272" height="72" fill="#0E274E" stroke="#728EF5" strokeWidth="1.5" />
          <path d="M96 66H246M96 84H204" stroke="#BCE6CB" strokeWidth="2.2" />
          <circle cx="312" cy="78" r="16" fill="#1746D1" stroke="#FFFFFF" strokeWidth="1.2" />
          <rect x="88" y="140" width="64" height="28" fill="#2A3240" stroke="#B6C5DC" strokeWidth="1.2" />
          <rect x="178" y="140" width="64" height="28" fill="#2A3240" stroke="#B6C5DC" strokeWidth="1.2" />
          <rect x="268" y="140" width="64" height="28" fill="#2A3240" stroke="#FFCB70" strokeWidth="1.2" />
          <text x="40" y="206" fill="#B6C5DC" fontSize="11" fontFamily="monospace">
            09:15 · LESSON UNITS &amp; SCHEDULED TIMETABLES ACTIVE
          </text>
        </g>
      )}

      {chapterId === "fees" && (
        <g>
          {/* Ledger sheet & balanced columns */}
          <rect x="64" y="38" width="136" height="132" fill="#0E274E" stroke="#B6C5DC" strokeWidth="1.4" />
          <rect x="220" y="54" width="136" height="116" fill="#1B2434" stroke="#FFCB70" strokeWidth="1.4" />
          <path d="M84 68H180M84 92H164M84 116H172" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.85" />
          <path d="M242 84H336M242 108H318" stroke="#BCE6CB" strokeWidth="2" />
          <path d="M200 104H220" stroke="#FFCB70" strokeWidth="2" />
          <circle cx="332" cy="142" r="10" fill="#BCE6CB" />
          <text x="40" y="206" fill="#B6C5DC" fontSize="11" fontFamily="monospace">
            13:30 · DOUBLE-ENTRY RECEIPT &amp; GUARDIAN NOTICE
          </text>
        </g>
      )}

      {chapterId === "evening-work" && (
        <g>
          {/* Rubric sheets & exam envelope seal */}
          <polygon points="74,158 184,158 184,54 74,54" fill="#0E274E" stroke="#B6C5DC" strokeWidth="1.4" />
          <polygon points="210,64 346,64 346,158 210,158" fill="#20293B" stroke="#1746D1" strokeWidth="1.5" />
          <path d="M96 84H162M96 108H146M96 132H158" stroke="#FFCB70" strokeWidth="2" />
          <circle cx="278" cy="111" r="24" fill="#1746D1" fillOpacity="0.3" stroke="#BCE6CB" strokeWidth="1.5" />
          <path d="M268 111L275 118L290 103" stroke="#BCE6CB" strokeWidth="2.4" />
          <text x="40" y="206" fill="#B6C5DC" fontSize="11" fontFamily="monospace">
            16:00 · SUBMISSIONS REVISIONED &amp; MARKS LOCKED
          </text>
        </g>
      )}

      {chapterId === "leadership" && (
        <g>
          {/* Calm architectural three-column balance bar */}
          <rect x="64" y="46" width="292" height="122" fill="#0E274E" stroke="#B6C5DC" strokeWidth="1.4" />
          <rect x="88" y="106" width="44" height="42" fill="#1746D1" />
          <rect x="152" y="84" width="44" height="64" fill="#BCE6CB" />
          <rect x="216" y="72" width="44" height="76" fill="#FFCB70" />
          <rect x="280" y="96" width="52" height="52" fill="#2A3240" stroke="#B6C5DC" strokeWidth="1.2" />
          <text x="40" y="206" fill="#B6C5DC" fontSize="11" fontFamily="monospace">
            18:00 · DAILY BRANCH RECONCILIATION COMPLETE
          </text>
        </g>
      )}
    </svg>
  );
}
