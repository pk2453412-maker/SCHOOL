import Image from "next/image";
import { cn } from "@arclivo/ui";
import { brandAssets } from "./identity";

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
  const wordmark = variant === "default" ? "light-bg" : variant;
  const symbol =
    variant === "mono" ? "monoSymbol" : variant === "dark-bg" ? "darkSymbol" : "symbol";

  return (
    <Image
      src={brandAssets[compact ? symbol : wordmark]}
      alt="Arclivo School Cloud"
      width={compact ? 40 : 146}
      height={compact ? 40 : 42}
      unoptimized
      className={cn("inline-block h-auto shrink-0 select-none", className)}
    />
  );
}
