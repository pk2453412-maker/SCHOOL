import type { ReactNode } from "react";

/**
 * Framed architectural browser / ledger window for clearly labeled marketing demonstrations.
 */
export function ShowcasePreviewFrame({
  routeTag,
  title,
  disclosure = "Illustrative Demonstration · Fictional Records Only",
  accentHex = "#3156D8",
  children,
}: {
  routeTag: string;
  title: string;
  disclosure?: string;
  accentHex?: string;
  children: ReactNode;
}) {
  return (
    <div className="border border-[#161B22] bg-[#FFFFFF]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] bg-[#F9F8F4] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span
            className="size-2.5 shrink-0"
            style={{ backgroundColor: accentHex }}
            aria-hidden="true"
          />
          <span className="font-mono text-xs font-semibold text-[#161B22]">
            {routeTag}
          </span>
          <span className="hidden sm:inline text-xs text-[#565D69]">{title}</span>
        </div>
        <span className="border border-[#DCDCD5] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#565D69]">
          {disclosure}
        </span>
      </div>
      <div>{children}</div>
    </div>
  );
}
