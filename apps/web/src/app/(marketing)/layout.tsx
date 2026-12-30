import { visitorControls } from "@/server/marketing/visitor-controls";
import { portalOrigin } from "@/server/marketing/verified-portal";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { marketingFonts } from "@/features/marketing/styles/fonts";
import { marketingColorVariables } from "@/features/marketing/brand/identity";
import { cn } from "@arclivo/ui";
import { MarketingLocaleProvider } from "@/features/marketing/localization";
import { MarketingFooter } from "@/features/marketing/navigation/MarketingFooter";
import { MarketingHeader } from "@/features/marketing/navigation/MarketingHeader";
import { MarketingMotionProvider } from "@/features/marketing/motion/MarketingMotion";
import { SupportAppearance } from "@/features/marketing/product-assistant/character/Character";
import { ProductAssistantWidget } from "@/features/marketing/product-assistant";
import { buildMarketingStructuredData } from "@/features/marketing/content/seo-data";
import "@/features/marketing/styles/marketing.css";

const configuredSiteUrl = process.env.APP_URL;
const metadataBase = (() => {
  try {
    const candidate = configuredSiteUrl ? new URL(configuredSiteUrl) : null;
    return candidate && (candidate.protocol === "https:" || candidate.protocol === "http:")
      ? candidate
      : new URL("http://localhost:3000");
  } catch {
    return new URL("http://localhost:3000");
  }
})();

export const metadata: Metadata = {
  metadataBase,
  openGraph: {
    type: "website",
    siteName: "Arclivo School Cloud",
    images: [{ url: "/marketing/og/arclivo-connected-campus.png", width: 1200, height: 630, alt: "The Connected Campus, Arclivo School Cloud" }],
  },
  twitter: { card: "summary_large_image", images: ["/marketing/og/arclivo-connected-campus.png"] },
};

export default function MarketingLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const jsonLd = JSON.stringify(buildMarketingStructuredData()).replace(/</g, "\\u003c");
  const jsonLdMarkup = `<script type="application/ld+json">${jsonLd}</script>`;

  return (
    <>
      <div className="contents" dangerouslySetInnerHTML={{ __html: jsonLdMarkup }} />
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
            <SupportAppearance audience="visitor"><ProductAssistantWidget supportMode={visitorControls().mode} portalOrigin={portalOrigin} /></SupportAppearance>
          </div>
        </MarketingMotionProvider>
      </MarketingLocaleProvider>
    </>
  );
}
