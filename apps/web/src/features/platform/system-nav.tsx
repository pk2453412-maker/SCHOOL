"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const shortcuts = new Set(["/admin/system", ...["security","sessions","logins","audit","backups","restore","alerts"].map(key=>"/admin/system/"+key)]);

export function SystemNav({links}: {links: {href: string; label: string}[]}) {
  const path = usePathname();
  const main = links.filter(item=>shortcuts.has(item.href) || item.href === path);
  const extra = links.filter(item=>!main.includes(item));
  const itemLink = ({href,label}: typeof links[number]) =>
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
      className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">
      {label}
    </Link>;
  if (!links.length) return null;
  return <nav key={path} aria-label="System tools" className="mx-auto mb-4 flex flex-wrap items-center gap-1 rounded-xl border bg-card p-2">
    {main.map(itemLink)}
    {extra.length > 0 && <details className="open:w-full">
      <summary className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-muted">More tools</summary>
      <div className="mt-2 grid border-t pt-2 sm:grid-cols-2 xl:grid-cols-4">{extra.map(itemLink)}</div>
    </details>}
  </nav>;
}
