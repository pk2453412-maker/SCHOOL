import { cn } from "@arclivo/ui";
import {
  marketingAvailabilityLabels,
  type MarketingFeatureStatus,
} from "../config/marketing-config";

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

  return (
    <span
      title={detail}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.04em]",
        status === "AVAILABLE" &&
          (dark
            ? "border-[#1C3764] bg-[#0E274E] text-[#93C5FD]"
            : "border-[#D5E2FA] bg-[#EFF5FF] text-[#1746D1]"),
        status === "PREVIEW" &&
          (dark
            ? "border-[#92400E] bg-[#451A03]/60 text-[#FCD34D]"
            : "border-[#FDE68A] bg-[#FEF3C7] text-[#78350F]"),
        status === "PLANNED" &&
          (dark
            ? "border-[#1C3764] bg-[#0E274E] text-[#B6C5DC]"
            : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]"),
        status === "UNAVAILABLE" &&
          "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          status === "AVAILABLE" && "bg-[#1746D1]",
          status === "PREVIEW" && "bg-[#D97706]",
          status === "PLANNED" && "bg-[#64748B]",
          status === "UNAVAILABLE" && "bg-[#DC2626]",
        )}
      />
      <span>{label}</span>
    </span>
  );
}
