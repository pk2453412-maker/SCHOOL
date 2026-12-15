import { cn } from "@arclivo/ui";

interface BrandMarkProps {
  variant?: "default" | "light-bg" | "dark-bg" | "mono";
  compact?: boolean;
  className?: string;
}

export function ArclivoBrandMark({
  variant = "default",
  compact = false,
  className,
}: BrandMarkProps) {
  const isDark = variant === "dark-bg";
  const isMono = variant === "mono";

  const leftPillar = isDark ? "#F5F3EE" : "#161B22";
  const rightWing = isMono ? "#161B22" : isDark ? "#728EF5" : "#3156D8";
  const crossbar = isMono ? "#161B22" : "#FFCB70";
  const node = isMono ? "#161B22" : "#BCE6CB";

  return (
    <span className={cn("inline-flex items-center gap-3 select-none", className)}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M6 34V15.5L19 6.5V17.5L13.5 21.2V34H6Z"
          fill={leftPillar}
        />
        <path
          d="M21 6.5L34 15.5V34H26.5V21.2L21 17.5V6.5Z"
          fill={rightWing}
          fillOpacity={isMono ? 0.72 : 1}
        />
        <rect x="15.5" y="23.5" width="9" height="4.5" rx="1" fill={crossbar} />
        <circle cx="20" cy="32" r="2.25" fill={node} fillOpacity={isMono ? 0.5 : 1} />
      </svg>

      {!compact && (
        <span className="flex flex-col leading-none whitespace-nowrap">
          <span
            className={cn(
              "marketing-font-display text-[1.0625rem] font-semibold tracking-[-0.025em]",
              isDark ? "text-white" : "text-[#161B22]",
            )}
          >
            Arclivo
          </span>
          <span
            className={cn(
              "mt-0.5 text-[10px] font-semibold tracking-[0.16em] uppercase whitespace-nowrap",
              isDark ? "text-[#AEB6C1]" : "text-[#565D69]",
            )}
          >
            School Cloud
          </span>
        </span>
      )}
    </span>
  );
}
