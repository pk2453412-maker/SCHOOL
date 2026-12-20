"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Megaphone, Search } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { formatParentDate } from "../parent-portal-config";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type AnnouncementRow = {
  id: string;
  title: string;
  body?: string | null;
  content?: string | null;
  category?: string | null;
  priority?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  requiresAcknowledgement?: boolean;
  acknowledgedByMe?: boolean;
};

export function ParentAnnouncementsView() {
  const { t, locale } = useParentT();
  const [rows, setRows] = useState<AnnouncementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");
  const [ackingId, setAckingId] = useState<string | null>(null);
  const [ackedIds, setAckedIds] = useState<Set<string>>(() => new Set());
  const [ackError, setAckError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      portalApi
        .get<AnnouncementRow[]>("/api/v1/school/communication/announcements", { signal })
        .then((payload) => {
          if (!signal.aborted) {
            setRows(Array.isArray(payload) ? payload : []);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setRows([]);
            setError(true);
            setLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [reloadTick]);

  const handleAcknowledge = async (announcementId: string) => {
    if (ackingId) return;
    setAckingId(announcementId);
    setAckError(null);
    try {
      await portalApi.patch("/api/v1/school/communication/announcements", { announcementId });
      setAckedIds((prev) => new Set(prev).add(announcementId));
    } catch (cause) {
      setAckError(
        cause instanceof Error ? cause.message : "Could not record acknowledgement.",
      );
    } finally {
      setAckingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const text = `${r.title} ${r.body ?? r.content ?? ""} ${r.category ?? ""}`.toLowerCase();
      return text.includes(q);
    });
  }, [rows, search]);

  return (
    <div className="max-w-4xl space-y-5">
      <ParentPageHeader
        title={t("School Announcements")}
        subtitle="Official published notices scoped to your school, campus, and linked children."
      />

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search announcements…"
          aria-label="Search announcements"
          className="min-h-9 w-full rounded-md border border-border bg-card pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {ackError ? (
        <p role="alert" className="text-xs font-medium text-[var(--destructive)]">
          {ackError}
        </p>
      ) : null}

      <ParentSection title="Published Notices" meta={`${filtered.length} notices`}>
        {loading ? (
          <ParentSkeleton rows={4} />
        ) : error ? (
          <ParentErrorState message="Could not load school announcements." onRetry={retry} />
        ) : filtered.length === 0 ? (
          <ParentEmptyState
            title="No announcements found"
            description="Published school notices for parents and students will appear here."
          />
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((item) => {
              const dateIso = item.publishedAt ?? item.createdAt;
              const isAcked = Boolean(item.acknowledgedByMe || ackedIds.has(item.id));
              return (
                <li key={item.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Megaphone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <div className="min-w-0 space-y-0.5">
                        <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                        <p className="text-xs text-muted-foreground">
                          {formatParentDate(dateIso, locale)}
                          {item.category ? ` · ${item.category.replace(/_/g, " ")}` : ""}
                        </p>
                      </div>
                    </div>
                    {item.priority === "URGENT" || item.priority === "HIGH" ? (
                      <ParentStatusIndicator label="Important" tone="warning" />
                    ) : null}
                  </div>
                  {(item.body ?? item.content) ? (
                    <p className="pl-6.5 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                      {item.body ?? item.content}
                    </p>
                  ) : null}
                  {item.requiresAcknowledgement ? (
                    <div className="pl-6.5 pt-1">
                      {isAcked ? (
                        <ParentStatusIndicator label={t("Acknowledged")} tone="success" />
                      ) : (
                        <button
                          type="button"
                          disabled={ackingId === item.id}
                          onClick={() => void handleAcknowledge(item.id)}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                        >
                          <Check className="size-3.5 text-primary" aria-hidden="true" />
                          {ackingId === item.id ? "Saving…" : t("Acknowledge")}
                        </button>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </ParentSection>
    </div>
  );
}
