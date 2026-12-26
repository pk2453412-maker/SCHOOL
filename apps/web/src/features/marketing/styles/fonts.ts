import { Inter, Newsreader, Noto_Sans_Devanagari } from "next/font/google";

const editorial = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-marketing-serif",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-marketing-sans",
  display: "swap",
});

const hindi = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-marketing-devanagari",
  display: "swap",
});

export const marketingFonts = [editorial.variable, sans.variable, hindi.variable].join(" ");
