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
    <div className="overflow-hidden rounded-[4px] border border-[#161B22]/85 bg-[#FFFFFF] shadow-[0_18px_40px_-28px_rgba(22,27,34,0.22)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] bg-[#F7F5F0] px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2 rounded-full" style={{ backgroundColor: accentHex }} />
            <span className="size-2 rounded-full bg-[#DCDCD5]" />
            <span className="size-2 rounded-full bg-[#DCDCD5]" />
          </div>
          <span className="font-mono text-xs font-semibold text-[#161B22] truncate">
            {routeTag}
          </span>
          <span className="hidden sm:inline text-xs text-[#565D69] truncate">{title}</span>
        </div>
        <span className="rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#565D69]">
          {disclosure}
        </span>
      </div>
      <div>{children}</div>
    </div>
  );
}
