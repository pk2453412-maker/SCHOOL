"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { schoolLink, schoolReturn } from "./school-links";

export function SchoolBackLink() {
  const back = schoolReturn(useSearchParams().get("returnTo"));
  return <Link href={back.href} className="inline-flex items-center gap-2 text-primary hover:underline">
    <ArrowLeft size={15} aria-hidden />{back.label}
  </Link>;
}

export function SchoolLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const from = useSearchParams().get("returnTo");
  const internal = href.startsWith("/admin/schools/") || href.startsWith("?page=") || href.startsWith("/admin/create/branch?");
  return <Link prefetch={false} href={internal ? schoolLink(href, from) : href} className={className}>{children}</Link>;
}

export function SchoolControlNavigation({ base, sections }: {
  base: string; sections: { route: string; label: string }[];
}) {
  const path = usePathname();
  const from = useSearchParams().get("returnTo");
  const menu = useRef<HTMLDetailsElement>(null);
  const primary = sections.filter(({ route }) => ["", "profile", "accounts", "branches", "custom-plan", "onboarding"].includes(route));
  const others = sections.filter((item) => !primary.includes(item));
  const url = (route: string) => route ? base + "/" + route : base;
  const current = others.find(({ route }) => url(route) === path);
  const links = (items: typeof sections) => items.map(({ route, label }) =>
    <Link key={route} prefetch={false} href={schoolLink(url(route), from)}
      onClick={() => { if (menu.current) menu.current.open = false; }}
      aria-current={path === url(route) ? "page" : undefined}>{label}</Link>);
  return <nav aria-label="School sections" className="school-tabs">
    {links(primary)}
    <details ref={menu} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }} onKeyDown={(event) => {
      if (event.key === "Escape") {
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }
    }}>
      <summary data-current={!!current}>{current?.label ?? "More"}<ChevronDown aria-hidden size={15} /></summary>
      <div>{links(others)}</div>
    </details>
  </nav>;
}
