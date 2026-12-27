import Link from "next/link";
import { CalendarDays, CircleDollarSign, ClipboardCheck, CreditCard, Inbox, LayoutDashboard,
  Link2, Package, ReceiptText, RotateCcw, School, Users, UserRoundCheck, ChartColumn } from "lucide-react";
import type { NavigationSection } from "@arclivo/ui";

const sales = [
  ["sales-dashboard", "Overview", LayoutDashboard],
  ["sales-leads", "Leads", Inbox],
  ["sales-prospects", "Prospects", UserRoundCheck],
  ["sales-follow-ups", "Follow-ups", ClipboardCheck],
  ["sales-demos", "Demos", CalendarDays],
  ["sales-onboarding", "Onboarding", School],
  ["sales-partners", "Partners", Users],
  ["sales-analytics", "Analytics", ChartColumn],
] as const;

const billing = [
  ["finance-dashboard", "Overview", LayoutDashboard],
  ["plans", "Plans", Package],
  ["subscriptions", "Subscriptions", CalendarDays],
  ["invoices", "Invoices", ReceiptText],
  ["payments", "Payments", CreditCard],
  ["payment-links", "Payment links", Link2],
  ["refunds", "Refunds", RotateCcw],
  ["credit-notes", "Credit notes", CircleDollarSign],
] as const;

export function CommercialNavigation({ group, pathname }: { group?: NavigationSection; pathname: string }) {
  if (!group || !["sales", "billing"].includes(group.id)) return null;
  const items = group.id === "sales" ? sales : billing;
  const links = items.flatMap(([id, label, Icon]) => {
    const href = group.items.find((item) => item.id === id)?.href;
    return href ? [{ href, label, Icon }] : [];
  });
  const active = links.find(({ href }) => href === pathname ||
    (!["/admin/sales", "/admin/billing"].includes(href) && pathname.startsWith(href + "/")));
  if (links.length < 2) return null;
  return <div className="border-b border-border bg-card">
    <nav aria-label={group.label} className="commercial-nav mx-auto flex max-w-[var(--content-max-width)] flex-wrap gap-x-1 px-4 pt-1 sm:px-6 lg:px-8">
      {links.map(({ href, label, Icon }) => <Link key={href} href={href} prefetch={false}
        aria-current={active?.href === href ? "page" : undefined}
        className="flex items-center gap-1.5 px-2 py-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:text-primary sm:px-3 sm:text-sm">
        <Icon size={15} aria-hidden="true" />{label}
      </Link>)}
    </nav>
  </div>;
}
