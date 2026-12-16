"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck } from "lucide-react";
import { Badge, Button, Card, CardContent, EmptyState, NativeSelect } from "@arclivo/ui";

export interface NotificationInboxItem {
  id: string;
  category: string;
  severity: string;
  title: string;
  body: string;
  actionHref: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export function NotificationInbox({
  initialItems,
  initialUnreadCount,
  preferencesHref = "/portal/settings/notifications",
}: {
  initialItems: NotificationInboxItem[];
  initialUnreadCount: number;
  preferencesHref?: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [pushStatus, setPushStatus] = useState<string>("");

  async function reload(cat: string, unread: boolean) {
    const params = new URLSearchParams();
    if (cat) params.set("category", cat);
    if (unread) params.set("unreadOnly", "true");
    params.set("pageSize", "50");
    const res = await fetch(`/api/v1/school/notifications?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.data?.items ?? []);
      setUnreadCount(json.data?.unreadCount ?? 0);
    }
  }

  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    const source = new EventSource("/api/v1/school/notifications/stream");
    source.addEventListener("communication", () => {
      void reload(categoryFilter, unreadOnly);
    });
    return () => {
      source.close();
    };
  }, [categoryFilter, unreadOnly]);

  const handleEnableWebPush = async () => {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    ) {
      setPushStatus("Browser Web Push API unavailable in this environment.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      setPushStatus("Notification permission denied by browser user.");
      return;
    }
    const reg = await navigator.serviceWorker.register("/sw.js", {
      scope: "/app/",
      updateViaCache: "none",
    });
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      const raw = sub.toJSON();
      if (raw.endpoint && raw.keys?.p256dh && raw.keys?.auth) {
        await fetch("/api/v1/school/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: raw.endpoint,
            keys: { p256dh: raw.keys.p256dh, auth: raw.keys.auth },
          }),
        });
        setPushStatus("Web Push notifications enabled on this browser.");
        return;
      }
    }
    setPushStatus(
      "Service worker registered. Configure VAPID_PUBLIC_KEY to activate browser push delivery.",
    );
  };

  const handleMarkRead = async (id: string) => {
    const res = await fetch(`/api/v1/school/notifications/${id}/read`, { method: "POST" });
    if (res.ok) {
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, isRead: true } : i)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  };

  const handleMarkAllRead = async () => {
    const res = await fetch("/api/v1/school/notifications/read-all", { method: "POST" });
    if (res.ok) {
      setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
      setUnreadCount(0);
    }
  };

  return (
    <div className="space-y-4">
      <div className="border-border bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            aria-label="Filter notifications by category"
            value={categoryFilter}
            onChange={(e) => {
              const next = e.currentTarget.value;
              setCategoryFilter(next);
              void reload(next, unreadOnly);
            }}
            className="h-8 w-48 text-xs"
          >
            <option value="">All categories</option>
            <option value="account_security">Account & Security</option>
            <option value="school_admin">School Admin</option>
            <option value="admissions">Admissions</option>
            <option value="attendance">Attendance & Leave</option>
            <option value="fees">Fees & Payments</option>
            <option value="examinations">Examinations & Results</option>
            <option value="homework">Homework & LMS</option>
            <option value="transport">Transport & Hostel</option>
            <option value="library">Library</option>
            <option value="communication">Communication</option>
            <option value="announcements">Announcements</option>
            <option value="cms_approvals">CMS Approvals</option>
            <option value="website_publication">Website Publication</option>
            <option value="billing">Subscription & Billing</option>
            <option value="support">Support Tickets</option>
            <option value="platform_announcements">Platform Announcements</option>
          </NativeSelect>
          <Button
            type="button"
            size="sm"
            variant={unreadOnly ? "primary" : "outline"}
            onClick={() => {
              const next = !unreadOnly;
              setUnreadOnly(next);
              void reload(categoryFilter, next);
            }}
          >
            Unread only ({unreadCount})
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={handleEnableWebPush}>
            <Bell className="mr-1.5 size-3.5" aria-hidden="true" />
            Enable Browser Push
          </Button>
          {unreadCount > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={handleMarkAllRead}>
              <CheckCheck className="mr-1.5 size-3.5" aria-hidden="true" />
              Mark all authorized read
            </Button>
          )}
          <Link href={preferencesHref}>
            <Button type="button" size="sm" variant="ghost">
              Preferences
            </Button>
          </Link>
        </div>
      </div>
      {pushStatus && (
        <p className="text-muted-foreground text-xs" role="status">
          {pushStatus}
        </p>
      )}

      {items.length === 0 ? (
        <EmptyState
          title="No matching notifications"
          description="Unread alerts from admissions, approvals, support, billing, and platform notices will appear here."
        />
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <Card key={item.id} className={item.isRead ? "" : "border-primary/40 bg-primary/5"}>
              <CardContent className="flex items-start justify-between gap-4 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        item.severity === "WARNING" || item.severity === "URGENT"
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      {item.category.replace(/_/g, " ")}
                    </Badge>
                    {!item.isRead && <Badge variant="default">Unread</Badge>}
                    <span className="text-muted-foreground text-xs">
                      {item.createdAt.slice(0, 16).replace("T", " ")} UTC
                    </span>
                  </div>
                  <p className="text-foreground font-medium">{item.title}</p>
                  <p className="text-muted-foreground text-sm">{item.body}</p>
                  {item.actionHref && (
                    <div className="pt-1">
                      <Link
                        href={item.actionHref}
                        className="text-primary text-xs font-medium hover:underline"
                      >
                        Open workflow →
                      </Link>
                    </div>
                  )}
                </div>
                {!item.isRead && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleMarkRead(item.id)}
                  >
                    <Check className="mr-1 size-3.5" aria-hidden="true" />
                    Mark read
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
