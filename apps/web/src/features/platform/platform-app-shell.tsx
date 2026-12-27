"use client";

import { ChevronDown, ChevronRight, Home, Menu, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Plus, Users, WalletCards } from "lucide-react";
import { Search, CalendarClock, Video, Kanban, MapPin, ClipboardCheck, CalendarSync,
  BadgeIndianRupee, ArrowRightLeft, Landmark, Gift, Banknote, CreditCard, FileText,
  Calculator, MessageSquareWarning, Target, Share2, BriefcaseBusiness, GraduationCap,
  IdCard, Bell, Headphones, LogOut, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { brandAssets } from "../marketing/brand/identity";
import { useTheme } from "next-themes";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Button, Sheet, SheetContent, SheetDescription, SheetTitle, ThemeToggle, navigationIconRegistry, type NavigationSection } from "@arclivo/ui";
import { stopPartnerReminders } from "../sales/PartnerReminders";
import { PartnerInstall } from "../sales/partner-install";
import { SalesPartnerNotificationBell } from "../sales/SalesPartnerNotificationsWorkspace";
import { CompanySearch } from "./company-search";
import { CompanyNotificationBell } from "./company-notifications";
import { CommercialNavigation } from "./commercial-navigation";
import { AdminSidebar } from "./admin-sidebar";
import "./platform-shell.css";
import "./admin-shell.css";

const partnerIcons: Partial<Record<string, LucideIcon>> = {
  "sales-dashboard": Home, "sales-leads": Users, "sales-follow-ups": CalendarClock,
  "sales-demos": Video, "sales-pipeline": Kanban, "sales-prospects": MapPin,
  "sales-onboarding": ClipboardCheck, "partner-renewals": CalendarSync,
  "partner-wallet": WalletCards, "partner-commissions": BadgeIndianRupee,
  "partner-transactions": ArrowRightLeft, "partner-school-earnings": Landmark,
  "partner-bonuses": Gift, "partner-withdrawals": Banknote, "partner-payment-methods": CreditCard,
  "partner-statements": FileText, "partner-calculator": Calculator, "partner-disputes": MessageSquareWarning,
  "partner-targets": Target, "partner-referrals": Share2, "partner-toolkit": BriefcaseBusiness,
  "partner-training": GraduationCap, "partner-id-card": IdCard, "partner-notifications": Bell,
  "partner-support": Headphones,
};

function PartnerLeadSearch({ mobile = false }: { mobile?: boolean }) {
  return <form action="/partner/leads" role="search" aria-label="Leads"
    className={mobile ? "partner-drawer-search relative" : "relative hidden lg:block"}>
    <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
    <input name="q" type="search" aria-label="Search leads" placeholder="Search school or phone"
      className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-base lg:w-52 lg:text-sm xl:w-60" />
  </form>;
}

const sidebarKey = "arclivo:company-sidebar-collapsed";
const sidebarEvent = "arclivo:company-sidebar-change";
function sidebarSnapshot() {
  try { return window.localStorage.getItem(sidebarKey) === "true"; }
  catch { return false; }
}
function subscribeSidebar(listener: () => void) {
  window.addEventListener(sidebarEvent, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(sidebarEvent, listener); window.removeEventListener("storage", listener); };
}

export function PlatformAppShell({
  children, navigation, profile, quickActions = [], showSearch, showNotifications, partner, brand, themePreference,
}: {
  children: ReactNode;
  navigation: NavigationSection[];
  profile: { name: string; role: string; photoUrl?: string };
  brand?: { name: string; logoUrl: string };
  themePreference?: "system" | "light" | "dark";
  quickActions?: { label: string; href: string }[];
  showSearch?: boolean;
  showNotifications?: boolean;
  partner?: boolean;
}) {
  const pathname = usePathname();
  const { setTheme } = useTheme();
  useEffect(() => {
    if (!themePreference) return;
    try {
      if (!window.localStorage.getItem("theme")) setTheme(themePreference);
    } catch {
      setTheme(themePreference);
    }
  }, [setTheme, themePreference]);
  const search = useSearchParams();
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    function dismiss(event: PointerEvent | KeyboardEvent | FocusEvent) {
      const escape = event instanceof KeyboardEvent;
      if (escape && event.key !== "Escape") return;
      header.current?.querySelectorAll<HTMLDetailsElement>("details[data-menu][open]").forEach((menu) => {
        if (!escape && event.target instanceof Node && menu.contains(event.target)) return;
        menu.open = false;
        if (escape) menu.querySelector("summary")?.focus();
      });
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", dismiss);
    };
  }, [partner]);
  const [drawer, setDrawer] = useState(false);
  const drawerTrigger = useRef<HTMLButtonElement | null>(null);
  const [logoutError, setLogoutError] = useState(false);
  const sidebarStored = useSyncExternalStore(subscribeSidebar, sidebarSnapshot, () => false);
  const [collapsedOverride, setCollapsedOverride] = useState<boolean>();
  const collapsed = collapsedOverride ?? sidebarStored;
  const root = partner ? "/partner/dashboard" : "/admin";
  const entries = navigation.flatMap((section) => section.items);
  const exact = (href?: string) => {
    if (!href) return false;
    const [path, query] = href.split("?");
    if (path.includes("#")) return false;
    return path === pathname && (!query || [...new URLSearchParams(query)].every(([key, value]) => search.get(key) === value));
  };
  const filteredPage = partner ? undefined : entries.find((entry) => entry.href?.includes("?") && exact(entry.href));
  const current = filteredPage ?? entries.find((entry) => exact(entry.href)) ?? entries
    .filter((entry) => entry.href && entry.href !== root && !entry.href.includes("?") && pathname.startsWith(entry.href + "/"))
    .slice().sort((left, right) => (right.href?.length ?? 0) - (left.href?.length ?? 0))[0];
  const currentGroup = navigation.find((section) => section.items.some((item) => item.id === current?.id));
  const exactPage = exact(current?.href);
  const pageLabel = partner && pathname === "/partner/profile" ? "My profile"
    : partner && pathname === "/partner/leads/new" ? "Add lead" : current?.label ?? "Workspace";

  async function logOut() {
    try {
      if (partner) {
        try {
          const unsent = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
            .some(key => key?.startsWith("arclivo:partner:") && key.includes(":lead:"));
          if (unsent && !window.confirm("Signing out will delete unsent leads on this device. Sign out anyway?")) return;
        } catch { /* A restricted browser may block local storage. */ }
        await stopPartnerReminders().catch(()=>undefined);
      }
      const result = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!result.ok) throw new Error();
      if (partner) {
        try {
          for (let i = window.localStorage.length - 1; i >= 0; i--) {
            const key = window.localStorage.key(i);
            if (key?.startsWith("arclivo:partner:")) window.localStorage.removeItem(key);
          }
        } catch { /* Storage may be unavailable in a restricted browser context. */ }
      }
      window.location.assign(partner ? "/partner/sign-in" : "/admin-login");
    } catch {
      setLogoutError(true);
    }
  }

  function toggleSidebar() {
    try {
      window.localStorage.setItem(sidebarKey, String(!collapsed));
      window.dispatchEvent(new Event(sidebarEvent));
    } catch {
      setCollapsedOverride(!collapsed);
    }
  }

  function sidebar(compact: boolean, mobile: boolean) {
    if (!partner) return <AdminSidebar key={currentGroup?.id} navigation={navigation} brand={brand}
      compact={compact} currentId={current?.id} currentGroup={currentGroup?.id} exactPage={exactPage}
      expand={toggleSidebar} close={() => setDrawer(false)} logOut={() => void logOut()} />;
    const itemClass = (active: boolean) => "flex min-h-9 w-full items-center gap-2.5 rounded-md text-left text-[13px] focus-visible:outline-2 "
      + (compact ? "justify-center px-0" : "px-2.5") + (active ? " bg-primary/10 font-semibold text-primary" : " text-muted-foreground hover:bg-muted hover:text-foreground");
    return <div className="partner-rail flex h-full flex-col" data-compact={compact}>
      <Link className="partner-brand flex shrink-0 items-center gap-3" href={root} onClick={() => setDrawer(false)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={brand?.logoUrl || brandAssets.darkSymbol} referrerPolicy="no-referrer" alt={compact ? brand?.name || "Arclivo" : ""} width={40} height={40} className="size-10 shrink-0 object-contain" />
        {!compact && <span className="min-w-0 leading-tight"><strong className="block truncate">{brand?.name ?? "Arclivo"}</strong><span className="partner-brand-role">Sales Partner</span></span>}
      </Link>
      <nav className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3" aria-label="Sales Partner">
        {mobile && <PartnerLeadSearch mobile />}
        {navigation.map((section) => {
          const links = section.items.map((entry) => {
            const Icon = partnerIcons[entry.id] ?? navigationIconRegistry[entry.icon ?? "documents"];
            const active = entry.id === current?.id;
            return <li key={entry.id} data-active={active}>
              {entry.href
                ? <Link href={entry.href} onClick={() => setDrawer(false)} className={itemClass(active)} aria-current={active ? (exactPage ? "page" : "location") : undefined} title={compact ? entry.label : undefined}>
                  <Icon size={16} className="shrink-0" aria-hidden="true" /><span className={compact ? "sr-only" : "min-w-0 truncate"}>{entry.label}</span>
                </Link>
                : <button type="button" onClick={() => { if (mobile) setDrawer(false); void logOut(); }} className={itemClass(false)} title={compact ? entry.label : undefined}>
                  <Icon size={16} className="shrink-0" aria-hidden="true" /><span className={compact ? "sr-only" : ""}>{entry.label}</span>
                </button>}
            </li>;
          });
          return compact ? <ul key={section.id} className="space-y-1 border-b border-border pb-2 last:border-0">{links}</ul> :
            <details key={section.id} open={section.id === currentGroup?.id || section.id === "overview"} className="group">
              <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 rounded-md px-2.5 text-xs font-semibold text-muted-foreground hover:bg-muted">
                {section.label}<ChevronDown size={14} className="shrink-0 group-open:rotate-180" aria-hidden="true" />
              </summary><ul className="space-y-0.5 pb-1">{links}</ul>
            </details>;
        })}
      </nav>
      <div className="partner-rail-account">
        <Link href="/partner/profile" onClick={() => setDrawer(false)} aria-label="My profile"
          title={compact ? "My profile" : undefined} aria-current={pathname === "/partner/profile" ? "page" : undefined}>
          <UserRound size={18} aria-hidden />
          {!compact && <span className="min-w-0"><strong className="block truncate">{profile.name}</strong><span>My profile</span></span>}
        </Link>
        <button type="button" aria-label="Sign out" title="Sign out" onClick={() => { if (mobile) setDrawer(false); void logOut(); }}>
          <LogOut size={17} aria-hidden />
        </button>
      </div>
    </div>;
  }

  return <div className={"company-shell min-h-dvh bg-background text-foreground" + (partner ? " partner-shell" : " admin-shell")} style={{ "--company-sidebar": collapsed ? "72px" : "256px" } as CSSProperties}>
    <a href="#company-content" className="sr-only z-50 rounded bg-card px-3 py-2 focus:not-sr-only focus:absolute focus:left-2 focus:top-2">Skip to content</a>
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[var(--company-sidebar)] border-r border-border bg-card lg:block">{sidebar(collapsed, false)}</aside>
    <div className="min-w-0 lg:pl-[var(--company-sidebar)]">
      <header ref={header} className={"sticky top-0 z-20 flex min-h-16 min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 sm:px-5" + (partner ? " partner-topbar" : "")}>
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={event => { drawerTrigger.current = event.currentTarget; setDrawer(true); }} aria-label="Open navigation"><Menu size={19} /></Button>
          <Button variant="ghost" size="icon" className="hidden lg:inline-flex" onClick={toggleSidebar} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</Button>
          <nav className="flex min-w-0 items-center gap-1 text-sm" aria-label="Breadcrumb">
            <Link href={root} className="hidden shrink-0 text-muted-foreground hover:text-primary sm:inline">{partner ? "Partner" : "Admin"}</Link>
            <ChevronRight className="hidden shrink-0 text-muted-foreground sm:inline" size={14} aria-hidden />
            <span className="max-w-[9rem] truncate font-medium md:max-w-xs" aria-current="page" title={partner ? pageLabel : undefined}>{pageLabel}</span>
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {partner && <>
            <PartnerLeadSearch />
            <Button asChild size="sm" className="hidden min-h-10 lg:inline-flex">
              <Link href="/partner/leads/new"><Plus size={16} aria-hidden />Add lead</Link>
            </Button>
            <PartnerInstall />
            <SalesPartnerNotificationBell />
          </>}
          {showSearch && <CompanySearch />}
          {!!quickActions.length && <details data-menu="create" className="relative">
            <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-md bg-primary px-2 text-sm font-medium text-primary-foreground sm:px-3" aria-label="Quick Create"><Plus size={17} /><span className="hidden sm:inline">Quick Create</span></summary>
            <div className="absolute right-0 top-full mt-2 grid w-60 rounded-lg border border-border bg-card p-1 shadow-md">
              {quickActions.map((action) => <Link key={action.href} href={action.href} onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")} className="rounded px-3 py-2 text-sm hover:bg-muted">{action.label}</Link>)}
            </div>
          </details>}
          {showNotifications && <CompanyNotificationBell />}
          <ThemeToggle />
          <details data-menu className="relative">
            <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-md px-1 hover:bg-muted" aria-label="Account menu">
              {profile.photoUrl ?
                // eslint-disable-next-line @next/next/no-img-element
                <img className="size-8 rounded-full object-cover" width={32} height={32} src={profile.photoUrl} alt="" referrerPolicy="no-referrer" /> :
                <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{profile.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>}
              <span className="hidden max-w-28 text-sm font-medium xl:block"><span className="block truncate">{profile.name}</span>{!partner && <span className="block truncate text-left text-xs text-muted-foreground">{profile.role}</span>}</span>
              <ChevronDown size={14} aria-hidden className="hidden text-muted-foreground xl:block" />
            </summary>
            <div className="absolute right-0 top-full mt-2 grid w-48 rounded-lg border border-border bg-card p-1 text-sm shadow-md">
              <div className="border-b border-border px-3 py-2"><p className="break-words font-semibold">{profile.name}</p><p className="text-xs text-muted-foreground">{profile.role}</p></div>
              {partner && <Link className="rounded px-3 py-2 hover:bg-muted" href="/partner/profile" onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>My profile</Link>}
              {!partner && <>{[["/admin/profile", "My profile"], ["/admin/settings", "Account settings"]].map(([href, label]) =>
                <Link key={href} href={href} className="rounded px-3 py-2 hover:bg-muted"
                  onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>{label}</Link>)}</>}
              <button type="button" className="rounded px-3 py-2 text-left hover:bg-muted" onClick={() => void logOut()}>Sign out</button>
            </div>
          </details>
        </div>
      </header>
      {logoutError && <p role="alert" className="mx-4 mt-3 rounded border border-destructive/30 px-3 py-2 text-sm text-destructive">Sign-out failed. Please try again.</p>}
      <main id="company-content" tabIndex={-1} className={partner ? "min-w-0 pb-16 lg:pb-0" : "min-w-0"}>
        {!partner && <CommercialNavigation group={currentGroup} pathname={pathname} />}
        {children}
      </main>
    </div>
    <Sheet open={drawer} onOpenChange={setDrawer}>
      <SheetContent side="left" className={"company-shell w-[min(19rem,88vw)] bg-card p-0" + (partner ? " partner-drawer" : " admin-drawer")}
        onOpenAutoFocus={partner ? event => {
          // Keep the phone keyboard closed until the user chooses Search.
          const close = (event.target as HTMLElement).querySelector<HTMLButtonElement>('[aria-label="Close panel"]');
          if (close) { event.preventDefault(); close.focus(); }
        } : undefined}
        onCloseAutoFocus={partner ? event => {
          if (drawerTrigger.current?.isConnected) {
            event.preventDefault();
            drawerTrigger.current.focus({ preventScroll: true });
          }
        } : undefined}>
        <SheetTitle className="sr-only">Main navigation</SheetTitle><SheetDescription className="sr-only">Browse workspace modules.</SheetDescription>
        {sidebar(false, true)}
      </SheetContent>
    </Sheet>
    {partner && <nav aria-label="Sales Partner mobile navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <Link href="/partner/dashboard" aria-current={pathname === "/partner/dashboard" ? "page" : undefined} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] text-muted-foreground aria-[current=page]:font-semibold aria-[current=page]:text-primary">
        <Home size={18} aria-hidden />Home
      </Link>
      <Link href="/partner/leads" aria-current={pathname.startsWith("/partner/leads") && pathname !== "/partner/leads/new" ? "page" : undefined} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] text-muted-foreground aria-[current=page]:font-semibold aria-[current=page]:text-primary">
        <Users size={18} aria-hidden />Leads
      </Link>
      <Link href="/partner/leads/new" aria-label="Add lead" aria-current={pathname === "/partner/leads/new" ? "page" : undefined} className="partner-add grid place-items-center text-[10px] font-semibold text-primary">
        <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm"><Plus size={21} aria-hidden /></span>Add lead
      </Link>
      <Link href="/partner/wallet" aria-current={pathname.startsWith("/partner/wallet") || pathname.startsWith("/partner/earnings") ? "page" : undefined} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] text-muted-foreground aria-[current=page]:font-semibold aria-[current=page]:text-primary">
        <WalletCards size={18} aria-hidden />Wallet
      </Link>
      <button type="button" onClick={event => { drawerTrigger.current = event.currentTarget; setDrawer(true); }} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] text-muted-foreground">
        <MoreHorizontal size={18} aria-hidden />More
      </button>
    </nav>}
  </div>;
}
