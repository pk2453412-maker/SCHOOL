"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { key: "overview", label: "Overview", suffix: "" },
  { key: "branding", label: "Branding", suffix: "/branding" },
  { key: "android", label: "Android", suffix: "/android" },
  { key: "iphone", label: "iPhone PWA", suffix: "/iphone" },
  { key: "features", label: "Features", suffix: "/features" },
  { key: "preview", label: "Preview", suffix: "/preview" },
  { key: "builds", label: "Builds", suffix: "/builds" },
  { key: "distribution", label: "Distribution", suffix: "/distribution" },
  { key: "download-links", label: "Download Links", suffix: "/download-links" },
  { key: "posters", label: "QR & Posters", suffix: "/posters" },
  { key: "updates", label: "Updates", suffix: "/updates" },
  { key: "analytics", label: "Analytics", suffix: "/analytics" },
  { key: "release-history", label: "Release History", suffix: "/release-history" },
  { key: "settings", label: "Settings", suffix: "/settings" },
] as const;

export function SchoolAppSubNav({ schoolAppId }: { schoolAppId: string }) {
  const pathname = usePathname();
  const base = `/admin/mobile-apps/${schoolAppId}`;

  return (
    <nav
      aria-label="School application workspace navigation"
      className="flex flex-wrap gap-1.5 border-b pb-3 text-sm"
    >
      {tabs.map((tab) => {
        const href = `${base}${tab.suffix}`;
        const active = pathname === href;
        return (
          <Link
            key={tab.key}
            href={href}
            className={
              active
                ? "rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground"
                : "rounded-md border bg-background px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            }
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
