import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/providers/app-providers";
import { brandIcons } from "@/features/marketing/brand/identity";
import { PwaServiceWorkerRegistration } from "@/features/self-service/PwaServiceWorkerRegistration";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Arclivo School Cloud",
  description: "A shared, multi-tenant foundation for modern school operations.",
  icons: {
    icon: { url: brandIcons.browser, type: "image/svg+xml", sizes: "any" },
    apple: { url: brandIcons.apple, sizes: "180x180" },
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="erp-theme font-sans">
        <PwaServiceWorkerRegistration />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
