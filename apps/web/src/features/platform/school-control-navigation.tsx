"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const sections = [
  ["", "Overview"], ["profile", "School profile"], ["accounts", "Owner & administrators"], ["branches", "Branches"],
  ["subscription", "Subscription"], ["modules", "Module control"], ["usage", "Users & usage"], ["billing", "Billing & payments"],
  ["website", "Website"], ["applications", "School applications"], ["domains", "Domains"], ["support", "Support"], ["communications", "Communications"],
  ["sales", "Sales Partner"], ["documents", "Documents"], ["activity", "Activity"], ["settings", "School settings"],
  ["lifecycle", "Lifecycle"], ["onboarding", "Onboarding"], ["imports", "Data imports"],
] as const;

export function SchoolControlNavigation({ base }: { base: string }) {
  const path = usePathname();
  return <nav aria-label="School sections" className="flex max-w-full gap-1 overflow-x-auto border-b border-border pb-1">
    {sections.map(([route, label]) => {
      const href = route ? base + "/" + route : base;
      const active = path === href;
      return <Link key={href} href={href} aria-current={active ? "page" : undefined}
        className={"shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-sm " + (active ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted")}>{label}</Link>;
    })}
  </nav>;
}
