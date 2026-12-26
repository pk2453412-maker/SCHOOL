"use client";

import { SvgPathDraw } from "../motion/MarketingMotion";

const academicStages = [
  { label: "Session & Enrolment", sub: "Apr Intake", x: 75 },
  { label: "Timetable & Class", sub: "Daily Teaching", x: 225 },
  { label: "Attendance & Tasks", sub: "Term Tracking", x: 375 },
  { label: "Exams & Report Cards", sub: "Moderated Marks", x: 525 },
  { label: "Annual Rollover", sub: "Session Lock", x: 675 },
] as const;

export function AcademicCalendarIllustration() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] shadow-xs">
      <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2.5 text-[11px] font-semibold text-[#081B38]">
        <span>ACADEMIC YEAR PROGRESSION SCHEMATIC</span>
        <span className="font-mono text-[#1746D1]">April – March Session</span>
      </div>
      <div className="bg-[#FFFFFF] p-4">
        <svg
          viewBox="0 0 750 155"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-labelledby="acad-cal-title acad-cal-desc"
          className="h-auto w-full select-none"
        >
          <title id="acad-cal-title">Connected School Academic Year Flow</title>
          <desc id="acad-cal-desc">
            Schematic illustrating five stages from admission intake and daily timetabling to moderated report cards and locked annual session rollover.
          </desc>

          <SvgPathDraw d="M 75 56 L 675 56" stroke="#CBD5E1" strokeWidth={2} duration={0.7} />
          <SvgPathDraw
            d="M 75 56 L 525 56"
            stroke="#1746D1"
            strokeWidth={2.5}
            duration={0.85}
          />

          {academicStages.map((stage, idx) => {
            const isHighlighted = idx < 4;
            return (
              <g key={stage.label}>
                <circle
                  cx={stage.x}
                  cy={56}
                  r={15}
                  fill={isHighlighted ? "#EFF5FF" : "#F8FAFC"}
                  stroke={isHighlighted ? "#1746D1" : "#CBD5E1"}
                  strokeWidth="2"
                />
                <circle
                  cx={stage.x}
                  cy={56}
                  r={5}
                  fill={isHighlighted ? "#1746D1" : "#94A3B8"}
                />
                <text
                  x={stage.x}
                  y={96}
                  textAnchor="middle"
                  fill="#081B38"
                  fontSize="11.5"
                  fontWeight="700"
                  fontFamily="sans-serif"
                >
                  {stage.label}
                </text>
                <text
                  x={stage.x}
                  y={114}
                  textAnchor="middle"
                  fill="#475467"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {stage.sub}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
