"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, PageSkeleton } from "@arclivo/ui";
import { formatSalesDateTime, SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

interface NotificationItem { id: string; title: string; body: string; priority: string; publishedAt: string | null; isRead: boolean }
interface NotificationResponse { items: NotificationItem[]; unreadCount: number }

export function SalesPartnerNotificationsWorkspace() {
  const [data, setData] = useState<NotificationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    setError(null);
    try { setData(await salesApiFetch<NotificationResponse>("/api/v1/partner/notifications")); }
    catch (caught) { setError(caught); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);

  async function markRead(announcementId?: string) {
    setSaving(true); setError(null); setMessage("");
    try {
      await salesApiFetch("/api/v1/partner/notifications", {
        method: "PATCH",
        body: JSON.stringify(announcementId ? { mode: "one", announcementId } : { mode: "all" }),
      });
      window.dispatchEvent(new Event("arclivo:partner-notifications-changed"));
      await load();
      setMessage(announcementId ? "Announcement marked as read." : "All announcements marked as read.");
    } catch (caught) { setError(caught); }
    finally { setSaving(false); }
  }

  if (loading && !data) return <PageSkeleton />;
  return <div className="space-y-4">
    <SalesErrorBanner error={error} onRetry={() => void load()} />
    {message && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">{data?.unreadCount ?? 0} unread company announcement(s).</p>
      <Button variant="outline" size="sm" disabled={saving || !data?.unreadCount} onClick={() => void markRead()}>Mark all as read</Button>
    </div>
    {!data?.items.length ? <Card><CardContent className="pt-6"><EmptyState title="No announcements yet" description="Company updates for Sales Partners will appear here." /></CardContent></Card> : <div className="space-y-3">
      {data.items.map((item) => <Card key={item.id} className={item.isRead ? "" : "border-primary/40 bg-primary/[0.025]"}>
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div className="space-y-1"><CardTitle className="text-base">{item.title}</CardTitle><p className="text-xs text-muted-foreground">{item.publishedAt ? formatSalesDateTime(item.publishedAt) : "Recently published"}</p></div>
          <div className="flex shrink-0 items-center gap-2"><Badge variant={item.priority === "URGENT" ? "destructive" : item.priority === "HIGH" ? "warning" : "outline"}>{item.priority}</Badge>{!item.isRead && <Badge>Unread</Badge>}</div>
        </CardHeader>
        <CardContent className="space-y-3"><p className="whitespace-pre-wrap text-sm leading-6">{item.body}</p>
          <div className="flex flex-wrap gap-2">{!item.isRead && <Button size="sm" variant="outline" disabled={saving} onClick={() => void markRead(item.id)}>Mark as read</Button>}<Button size="sm" variant="ghost" asChild><Link href="/partner/dashboard">Open partner dashboard</Link></Button></div>
        </CardContent>
      </Card>)}
    </div>}
  </div>;
}

export function SalesPartnerNotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await salesApiFetch<NotificationResponse>("/api/v1/partner/notifications");
        if (active) setUnreadCount(response.unreadCount);
      } catch { /* Notification navigation remains available while offline. */ }
    };
    void refresh();
    const interval = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 60_000);
    window.addEventListener("arclivo:partner-notifications-changed", refresh);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener("arclivo:partner-notifications-changed", refresh); };
  }, []);
  return <Button asChild variant="ghost" size="icon" className="relative" aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}>
    <Link href="/partner/notifications"><Bell size={18} aria-hidden />{unreadCount > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground">{unreadCount > 99 ? "99+" : unreadCount}</span>}</Link>
  </Button>;
}
