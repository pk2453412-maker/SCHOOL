import type { MarketingFeatureStatus } from "../config/marketing-config";
import { marketingAvailabilityLabels } from "../config/marketing-config";

export function AvailabilityPill({
  status,
  detail,
  dark = false,
}: {
  status: MarketingFeatureStatus;
  detail?: string;
  dark?: boolean;
}) {
  const label = marketingAvailabilityLabels[status];

  const toneClasses =
    status === "PREVIEW"
      ? dark
        ? "border-[#FFCB70]/60 bg-[#FFCB70]/15 text-[#FFCB70]"
        : "border-[#E3B252] bg-[#FFCB70]/35 text-[#3D2800]"
      : status === "PLANNED"
        ? dark
          ? "border-[#AEB6C1]/40 bg-white/10 text-[#AEB6C1]"
          : "border-[#DCDCD5] bg-[#EFECE5] text-[#565D69]"
        : dark
          ? "border-[#BCE6CB]/50 bg-[#BCE6CB]/15 text-[#BCE6CB]"
          : "border-[#82C9A0] bg-[#BCE6CB]/45 text-[#0F3B24]";

  return (
    <span
      title={detail}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] ${toneClasses}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
