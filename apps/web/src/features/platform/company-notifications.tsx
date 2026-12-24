"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Dialog, DialogContent, DialogDescription, DialogTitle } from "@arclivo/ui";
import { notificationCategories, type CompanyNoticeFeed } from "./company-notification-types";

const endpoint = "/api/v1/platform/company/notifications";

export function CompanyNoticeList({ initial, compact = false, onNavigate }: { initial: CompanyNoticeFeed; compact?: boolean; onNavigate?: () => void }) {
  const [feed, setFeed] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function mark(id?: string) {
    setPending(true);
    setError("");
    try {
      const r = await fetch(endpoint, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { mode: "one", id } : { mode: "all" }),
      });
      if (!r.ok) throw new Error();
      setFeed((current) => ({
        ...current, unread: id ? Math.max(current.unread - 1, 0) : 0,
        items: current.items.map((item) => !id || item.id === id ? { ...item, read: true } : item),
      }));
      window.dispatchEvent(new Event("arclivo:company-notifications-changed"));
    } catch {
      setError("Could not update notifications. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground" role="status">{feed.unread} unread</p>
      <Button size="sm" type="button" variant="outline" disabled={pending || feed.unread === 0} onClick={() => void mark()}>Mark all as read</Button>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {feed.items.length ? <ul className="divide-y divide-border">{feed.items.map((item) => <li key={item.id} className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 space-y-1">
        <Link href={item.href} onClick={onNavigate} className="block break-words text-sm font-medium text-primary hover:underline">{item.title}</Link>
        <p className="break-words text-xs text-muted-foreground">{item.subject}</p>
        <p className="text-xs text-muted-foreground">{notificationCategories[item.category]} · {new Date(item.occurredAt).toISOString().slice(0, 10)} UTC</p>
        {item.priority !== "normal" && <Badge variant={item.priority === "urgent" ? "destructive" : "outline"}>{item.priority}</Badge>}
      </div>
      {!item.read && <Button size="sm" variant="ghost" disabled={pending} onClick={() => void mark(item.id)} aria-label={"Mark " + item.title + " as read"}>Mark read</Button>}
    </li>)}</ul> : <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No notifications match this view.</p>}
    {compact && <Link className="inline-flex text-sm font-medium text-primary hover:underline" href="/admin/notifications" onClick={onNavigate}>Open notification center</Link>}
  </div>;
}

export function CompanyNotificationBell() {
  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState<CompanyNoticeFeed>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    const interval = window.setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 60_000);
    window.addEventListener("arclivo:company-notifications-changed", refresh);
    return () => { window.clearInterval(interval); window.removeEventListener("arclivo:company-notifications-changed", refresh); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(endpoint + "?pageSize=6", { signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error();
        if (!controller.signal.aborted) {
          setFeed(body.data);
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    })();
    return () => controller.abort();
  }, [revision, open]);

  return <>
    <Button variant="ghost" size="icon" className="relative" onClick={() => setOpen(true)}
      aria-label={feed?.unread ? "Notifications, " + feed.unread + " unread" : "Notifications"}>
      <Bell size={18} />
      {!!feed?.unread && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground">{feed.unread > 99 ? "99+" : feed.unread}</span>}
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="company-shell max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogTitle>Notifications</DialogTitle>
        <DialogDescription>Recent company alerts and events.</DialogDescription>
        {error && <p role="alert" className="text-sm text-destructive">Notifications are unavailable. <Button variant="link" onClick={() => setRevision((value) => value + 1)}>Retry</Button></p>}
        {feed ? <CompanyNoticeList key={feed.items.map((item) => item.id + item.read).join("|")} initial={feed} compact onNavigate={() => setOpen(false)} /> : !error && <p role="status" className="text-sm text-muted-foreground">Loading notifications…</p>}
      </DialogContent>
    </Dialog>
  </>;
}
