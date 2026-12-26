import type { ReactNode } from "react";
import { marketingFonts } from "@/features/marketing/styles/fonts";
import { marketingColorVariables } from "@/features/marketing/brand/identity";
import { cn } from "@arclivo/ui";
import { MarketingLocaleProvider } from "@/features/marketing/localization";
import { MarketingFooter } from "@/features/marketing/navigation/MarketingFooter";
import { MarketingHeader } from "@/features/marketing/navigation/MarketingHeader";
import { MarketingMotionProvider } from "@/features/marketing/motion/MarketingMotion";
import "@/features/marketing/styles/marketing.css";

export function PublicStatusMarketingShell({ children }: { children: ReactNode }) {
  return (
    <MarketingLocaleProvider>
      <MarketingMotionProvider>
        <div
          style={marketingColorVariables}
          className={cn(
            "marketing-theme min-h-screen flex flex-col antialiased",
            marketingFonts,
          )}
        >
          <MarketingHeader />
          <div className="flex-1">{children}</div>
          <MarketingFooter />
        </div>
      </MarketingMotionProvider>
    </MarketingLocaleProvider>
  );
}
