import type { ReactNode } from "react";

/**
 * Framed architectural browser / ledger window for clearly labeled marketing demonstrations.
 */
export function ShowcasePreviewFrame({
  routeTag,
  title,
  disclosure = "Illustrative Demonstration · Fictional Records Only",
  accentHex = "#1746D1",
  children,
}: {
  routeTag: string;
  title: string;
  disclosure?: string;
  accentHex?: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] shadow-[0_20px_44px_-26px_rgba(8,27,56,0.16)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] bg-[#F8FAFC] px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: accentHex }} />
            <span className="size-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="size-2.5 rounded-full bg-[#CBD5E1]" />
          </div>
          <span className="font-mono text-xs font-semibold text-[#081B38] truncate">
            {routeTag}
          </span>
          <span className="hidden sm:inline text-xs text-[#475467] truncate">{title}</span>
        </div>
        <span className="rounded-md border border-[#E4E7EC] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#475467]">
          {disclosure}
        </span>
      </div>
      <div>{children}</div>
    </div>
  );
}
