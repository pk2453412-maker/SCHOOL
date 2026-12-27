"use client";

import Link from "next/link";
import { brandAssets } from "../marketing/brand/identity";
import { useEffect, useRef, useState } from "react";
import {
  Activity, Bell, ChartNoAxesCombined, ChevronDown, CircleDollarSign, Globe2,
  Handshake, Headphones, Landmark, LayoutDashboard, LogOut, School, Search,
  ServerCog, Settings2, Smartphone, WalletCards, type LucideIcon,
} from "lucide-react";
import type { NavigationSection } from "@arclivo/ui";

const icons: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard, analytics: ChartNoAxesCombined, revenue: CircleDollarSign,
  notifications: Bell, activity: Activity, schools: School, sales: Handshake,
  billing: WalletCards, finance: Landmark, websites: Globe2, apps: Smartphone,
  operations: Headphones, "system-settings": ServerCog, settings: Settings2,
};

export function AdminSidebar({
  navigation, brand, compact, currentId, currentGroup, exactPage, expand, close, logOut,
}: {
  navigation: NavigationSection[];
  brand?: { name: string; logoUrl: string };
  compact: boolean;
  currentId?: string;
  currentGroup?: string;
  exactPage: boolean;
  expand: () => void;
  close: () => void;
  logOut: () => void;
}) {
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState<string | undefined>(currentGroup);
  const term = compact ? "" : filter.trim().toLowerCase();
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = nav.current;
    if (!element) return;
    if (term) {
      element.scrollTop = 0;
      return;
    }
    const target = element.querySelector(compact ? "[data-active=true]" :
      "button[aria-expanded=true] + ul [aria-current], .admin-overview [aria-current]");
    const group = element.querySelector("button[aria-expanded=true]");
    const selected = group && !group.nextElementSibling?.contains(target) ? group : target;
    selected?.scrollIntoView({ block: "nearest" });
  }, [term, expanded, compact, currentId]);
  const sections = term ? navigation.map((section) => ({
    ...section,
    items: section.items.filter((entry) =>
      (section.label + " " + entry.label).toLowerCase().includes(term)),
  })).filter((section) => section.items.length) : navigation;
  const name = brand?.name || "Arclivo";
  function navigate() {
    setFilter("");
    close();
  }

  return <div className="admin-rail" data-compact={compact}>
    <Link href="/admin" onClick={navigate} className="admin-brand" title={name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={brand?.logoUrl || brandAssets.darkSymbol} width={40} height={40}
        alt={compact ? name : ""} referrerPolicy="no-referrer" className="size-10 shrink-0 object-contain" />
      {!compact && <div className="min-w-0"><strong className="block truncate">{name}</strong><span>Company Admin</span></div>}
    </Link>
    {!compact && <label className="admin-find">
      <Search size={16} aria-hidden />
      <input type="search" placeholder="Find a page" aria-label="Filter navigation pages"
        value={filter} onChange={(event) => setFilter(event.target.value)} />
    </label>}
    <nav ref={nav} aria-label="Company administration">
      {sections.length === 0 && <p role="status" className="px-3 py-5 text-sm">No pages found</p>}
      {sections.map((section) => {
        const top = section.id === "overview";
        const Icon = icons[section.id] ?? Settings2;
        const open = !compact && (expanded === section.id || !!term);
        return <div key={section.id} className={top ? "admin-overview" : undefined}>
          {!top && <button type="button" className="admin-nav-item" title={compact ? section.label : undefined}
            aria-expanded={open} data-active={currentGroup === section.id}
            onClick={() => {
              setExpanded(open && !term ? undefined : section.id);
              setFilter("");
              if (compact) expand();
            }}>
            <Icon size={18} aria-hidden />
            <span className={compact ? "sr-only" : "flex-1"}>{section.label}</span>
            {!compact && <ChevronDown size={14} className={open ? "rotate-180" : ""} aria-hidden />}
          </button>}
          {(top || open) && <ul className={top ? undefined : "admin-subnav"}>
            {section.items.map((entry) => {
              const EntryIcon = icons[entry.id] ?? LayoutDashboard;
              const active = entry.id === currentId;
              return <li key={entry.id}>
                {entry.href ? <Link href={entry.href} onClick={navigate} prefetch={false}
                  className="admin-nav-item" data-active={active} title={compact ? entry.label : undefined}
                  aria-current={active ? exactPage ? "page" : "location" : undefined}>
                  {top && <EntryIcon size={18} aria-hidden />}
                  <span className={compact ? "sr-only" : undefined}>{entry.label}</span>
                </Link> : <button type="button" className="admin-nav-item" onClick={() => { navigate(); logOut(); }}>
                  <LogOut size={15} aria-hidden />{entry.label}
                </button>}
              </li>;
            })}
          </ul>}
        </div>;
      })}
    </nav>
  </div>;
}
