import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DM_Sans, Instrument_Serif, Manrope } from "next/font/google";
import { cn } from "@arclivo/ui";
import { MarketingFooter } from "@/features/marketing/navigation/MarketingFooter";
import { MarketingHeader } from "@/features/marketing/navigation/MarketingHeader";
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

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-marketing-display",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-marketing-serif",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-marketing-sans",
  display: "swap",
});

export default function MarketingLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const jsonLd = JSON.stringify(buildMarketingStructuredData()).replace(/</g, "\\u003c");
  const jsonLdMarkup = `<script type="application/ld+json">${jsonLd}</script>`;

  return (
    <>
      <div className="contents" dangerouslySetInnerHTML={{ __html: jsonLdMarkup }} />
      <div
        className={cn(
          "marketing-theme min-h-screen flex flex-col antialiased",
          manrope.variable,
          instrumentSerif.variable,
          dmSans.variable,
        )}
      >
        <MarketingHeader />
        <div className="flex-1">{children}</div>
        <MarketingFooter />
      </div>
    </>
  );
}
