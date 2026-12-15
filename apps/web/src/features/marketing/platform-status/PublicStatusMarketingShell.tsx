import type { ReactNode } from "react";
import { DM_Sans, Instrument_Serif, Manrope, Noto_Sans_Devanagari } from "next/font/google";
import { cn } from "@arclivo/ui";
import { MarketingLocaleProvider } from "@/features/marketing/localization";
import { MarketingFooter } from "@/features/marketing/navigation/MarketingFooter";
import { MarketingHeader } from "@/features/marketing/navigation/MarketingHeader";
import { MarketingMotionProvider } from "@/features/marketing/motion/MarketingMotion";
import "@/features/marketing/styles/marketing.css";

const manrope = Manrope({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-marketing-display" });
const instrumentSerif = Instrument_Serif({ subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], variable: "--font-marketing-serif" });
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-marketing-sans" });
const notoDevanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "500", "600", "700"], variable: "--font-marketing-devanagari" });

export function PublicStatusMarketingShell({ children }: { children: ReactNode }) {
  return (
    <MarketingLocaleProvider>
      <MarketingMotionProvider>
        <div
          className={cn(
            "marketing-theme min-h-screen flex flex-col antialiased",
            manrope.variable,
            instrumentSerif.variable,
            dmSans.variable,
            notoDevanagari.variable,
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
