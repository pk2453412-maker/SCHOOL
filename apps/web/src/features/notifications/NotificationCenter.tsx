"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck } from "lucide-react";
import { Badge, Button, Popover, PopoverContent, PopoverTrigger } from "@arclivo/ui";

interface NotificationSummaryItem {
  id: string;
  category: string;
  severity: string;
  title: string;
  body: string;
  actionHref: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationCenter({
  initialUnreadCount,
  demoItems,
  inboxHref = "/portal/notifications",
  preferencesHref = "/portal/settings/notifications",
  popoverClassName,
}: {
  initialUnreadCount: number;
  demoItems?: NotificationSummaryItem[];
  inboxHref?: string;
  preferencesHref?: string;
  popoverClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [items, setItems] = useState<NotificationSummaryItem[]>(demoItems ?? []);
  const [loading, setLoading] = useState(false);

  const loadNotifications = async () => {
    if (demoItems) return;
    setLoading(true);
    try {
      const res = await fetch("/api/v1/school/notifications?pageSize=8");
      if (!res.ok) return;
      const json = await res.json();
      setItems(json.data?.items ?? []);
      setUnreadCount(json.data?.unreadCount ?? 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(() => setUnreadCount(initialUnreadCount));
  }, [initialUnreadCount]);

  useEffect(() => {
    if (open && !demoItems) {
      void Promise.resolve().then(loadNotifications);
    }
  }, [open, demoItems]);

  const markRead = async (id: string) => {
    if (demoItems) {
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, isRead: true } : i)));
      setUnreadCount((c) => Math.max(0, c - 1));
      return;
    }
    const res = await fetch(`/api/v1/school/notifications/${id}/read`, { method: "POST" });
    if (res.ok) {
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, isRead: true } : i)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  };

  const markAllRead = async () => {
    if (demoItems) {
      setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
      setUnreadCount(0);
      return;
    }
    const res = await fetch("/api/v1/school/notifications/read-all", { method: "POST" });
    if (res.ok) {
      setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
      setUnreadCount(0);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Notifications (${unreadCount} unread)`}
          aria-expanded={open}
          className="border-border bg-background text-foreground hover:bg-muted focus-visible:ring-primary relative inline-flex size-8 items-center justify-center rounded-md border transition focus-visible:ring-2 focus-visible:outline-none"
        >
          <Bell aria-hidden="true" className="size-4" />
          {unreadCount > 0 && (
            <span className="bg-primary text-primary-foreground absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-semibold">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={popoverClassName ? 10 : undefined}
        className={`w-80 p-0 sm:w-96 ${popoverClassName ?? ""}`}
      >
        <div className="border-border flex items-center justify-between border-b px-3 py-2.5">
          <p className="text-foreground text-xs font-semibold">
            Notification center {unreadCount > 0 ? `(${unreadCount})` : ""}
          </p>
          {unreadCount > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={markAllRead}
            >
              <CheckCheck className="mr-1 size-3.5" aria-hidden="true" />
              Mark all read
            </Button>
          )}
        </div>

        <div className="divide-border max-h-80 divide-y overflow-y-auto">
          {loading ? (
            <p className="text-muted-foreground p-4 text-center text-xs">
              Loading notifications...
            </p>
          ) : items.length === 0 ? (
            <p className="text-muted-foreground p-4 text-center text-xs">
              You&apos;re caught up. No authorized notifications in this workspace.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={`flex items-start gap-2.5 px-3 py-2.5 text-xs ${
                  item.isRead ? "bg-card" : "bg-primary/5"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                      {item.category.replace(/_/g, " ")}
                    </Badge>
                    {!item.isRead && (
                      <span className="bg-primary size-1.5 rounded-full" aria-label="Unread" />
                    )}
                  </div>
                  <p className="text-foreground font-medium">{item.title}</p>
                  <p className="text-muted-foreground line-clamp-2 text-[11px]">{item.body}</p>
                  {item.actionHref && (
                    <Link
                      href={item.actionHref}
                      onClick={() => setOpen(false)}
                      className="text-primary inline-block text-[11px] font-medium hover:underline"
                    >
                      Open action →
                    </Link>
                  )}
                </div>
                {!item.isRead && (
                  <button
                    type="button"
                    aria-label="Mark notification as read"
                    onClick={() => markRead(item.id)}
                    className="text-muted-foreground hover:bg-muted hover:text-foreground rounded p-1"
                  >
                    <Check className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="border-border bg-muted/30 flex items-center justify-between border-t px-3 py-2 text-xs">
          <Link
            href={inboxHref}
            onClick={() => setOpen(false)}
            className="text-primary font-medium hover:underline"
          >
            View inbox
          </Link>
          <Link
            href={preferencesHref}
            onClick={() => setOpen(false)}
            className="text-muted-foreground hover:text-foreground"
          >
            Preferences
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
