"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Megaphone, Search } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { schoolDateTime } from "@arclivo/portal-core";
import { useParentContext } from "../ParentContextProvider";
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
  const { activeChild, parentContext } = useParentContext();
  const studentId = activeChild?.permissions.notifications ? activeChild.id : null;
  const [pending, setPending] = useState(false);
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
    if (!studentId) return;
    const controller = new AbortController();
    const { signal } = controller;

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      portalApi
        .get<AnnouncementRow[]>(
          "/api/v1/school/communication/announcements?studentId=" + encodeURIComponent(studentId),
          { signal },
        )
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
  }, [reloadTick, studentId]);

  const handleAcknowledge = async (announcementId: string) => {
    if (!studentId || ackingId) return;
    setAckingId(announcementId);
    setAckError(null);
    try {
      await portalApi.patch("/api/v1/school/communication/announcements", {
        announcementId,
        studentId,
      });
      setAckedIds((prev) => new Set(prev).add(announcementId));
    } catch (cause) {
      setAckError(cause instanceof Error ? cause.message : "Could not record acknowledgement.");
    } finally {
      setAckingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (pending && (!r.requiresAcknowledgement || r.acknowledgedByMe || ackedIds.has(r.id)))
        return false;
      const text = `${r.title} ${r.body ?? r.content ?? ""} ${r.category ?? ""}`.toLowerCase();
      return text.includes(q);
    });
  }, [rows, search, pending, ackedIds]);
  if (!studentId)
    return <ParentEmptyState title={t("Announcements unavailable for this profile")} />;

  return (
    <div className="max-w-4xl space-y-5">
      <ParentPageHeader
        title={t("School Announcements")}
        subtitle="Official published notices for the selected child and school."
      />

      <div className="relative max-w-sm">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search announcements…"
          aria-label="Search announcements"
          className="border-border bg-card text-foreground placeholder:text-muted-foreground min-h-9 w-full rounded-md border pr-3 pl-9 text-sm"
        />
      </div>

      {ackError ? (
        <p role="alert" className="text-xs font-medium text-[var(--destructive)]">
          {ackError}
        </p>
      ) : null}

      <div className="parent-academic-tabs">
        <button type="button" aria-pressed={!pending} onClick={() => setPending(false)}>
          {t("All notices")} <span>{rows.length}</span>
        </button>
        <button type="button" aria-pressed={pending} onClick={() => setPending(true)}>
          {t("Needs acknowledgement")}{" "}
          <span>
            {
              rows.filter(
                (n) => n.requiresAcknowledgement && !n.acknowledgedByMe && !ackedIds.has(n.id),
              ).length
            }
          </span>
        </button>
      </div>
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
          <ul className="divide-border divide-y">
            {filtered.map((item) => {
              const dateIso = item.publishedAt ?? item.createdAt;
              const isAcked = Boolean(item.acknowledgedByMe || ackedIds.has(item.id));
              return (
                <li key={item.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Megaphone
                        className="text-primary mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <h3 className="text-foreground text-sm font-semibold">{item.title}</h3>
                        <p className="text-muted-foreground text-xs">
                          {schoolDateTime(
                            dateIso,
                            parentContext?.schoolTimezone ?? "Asia/Kolkata",
                            locale,
                          )}
                          {item.category ? ` · ${item.category.replace(/_/g, " ")}` : ""}
                        </p>
                      </div>
                    </div>
                    {item.priority === "EMERGENCY" ||
                    item.priority === "URGENT" ||
                    item.priority === "HIGH" ? (
                      <ParentStatusIndicator label="Important" tone="warning" />
                    ) : null}
                  </div>
                  {(item.body ?? item.content) ? (
                    <p className="text-muted-foreground pl-6.5 text-sm leading-relaxed whitespace-pre-line">
                      {item.body ?? item.content}
                    </p>
                  ) : null}
                  {item.requiresAcknowledgement ? (
                    <div className="pt-1 pl-6.5">
                      {isAcked ? (
                        <ParentStatusIndicator label={t("Acknowledged")} tone="success" />
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(ackingId)}
                          onClick={() => void handleAcknowledge(item.id)}
                          className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 text-xs font-medium disabled:opacity-50"
                        >
                          <Check className="text-primary size-3.5" aria-hidden="true" />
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
