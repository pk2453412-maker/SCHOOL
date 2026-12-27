"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bus, Clock, MapPin } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import { schoolDateTime } from "@arclivo/portal-core";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type TransportPayload = {
  studentId: string;
  transport: {
    available: boolean;
    routeName: string;
    routeCode: string;
    vehicleNumber: string | null;
    vehicleName: string | null;
    pickupPoint: string | null;
    pickupTime: string | null;
    dropoffPoint: string | null;
    dropoffTime: string | null;
    serviceMode: string;
    latestTripStatus: string | null;
    recentEvents: Array<{ id: string; eventType: string; occurredAt: string }>;
    liveTracking: { available: boolean; recordedAt?: string; reason?: string };
  } | null;
};

export function ParentTransportView() {
  const { t, locale } = useParentT();
  const { activeChild, parentContext } = useParentContext();
  const zone = parentContext?.schoolTimezone ?? "Asia/Kolkata";
  const [data, setData] = useState<TransportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild) {
      void Promise.resolve().then(() => {
        if (signal.aborted) return;
        setData(null);
        setLoading(false);
        setError(false);
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      portalApi
        .get<TransportPayload>(
          `/api/v1/school/self-service/parent/transport-hostel?studentId=${encodeURIComponent(activeChild.id)}`,
          { signal },
        )
        .then((payload) => {
          if (!signal.aborted) {
            setData(payload);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setData(null);
            setError(true);
            setLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, reloadTick]);

  const tr = data?.transport ?? null;

  return (
    <div className="max-w-4xl space-y-5">
      <ParentPageHeader
        title={t("Transport")}
        subtitle={
          activeChild
            ? `Assigned route and stop details for ${activeChild.name}.`
            : "School transport details."
        }
        action={
          <Link
            href="/portal/account/requests"
            className="border-border bg-card text-foreground hover:bg-muted inline-flex min-h-9 items-center rounded-md border px-3 text-xs font-medium"
          >
            Request route / stop change
          </Link>
        }
      />

      {loading ? (
        <ParentSection title="Transport Assignment">
          <ParentSkeleton rows={4} />
        </ParentSection>
      ) : error ? (
        <ParentSection title="Transport Assignment">
          <ParentErrorState message="Could not load transport details." onRetry={retry} />
        </ParentSection>
      ) : !tr ? (
        <ParentSection title="Transport Assignment">
          <ParentEmptyState
            title="No transport assigned"
            description="This child does not currently have an active school bus or route assignment."
            action={
              <Link
                href="/portal/account/requests"
                className="text-primary text-xs font-medium hover:underline"
              >
                Request transport enrollment
              </Link>
            }
          />
        </ParentSection>
      ) : (
        <div className="space-y-5">
          <ParentSection
            title={tr.routeName}
            meta={[tr.routeCode, tr.serviceMode.replaceAll("_", " "), zone]
              .filter(Boolean)
              .join(" · ")}
            action={
              tr.latestTripStatus ? (
                <ParentStatusIndicator
                  label={tr.latestTripStatus.replace(/_/g, " ")}
                  tone="accent"
                />
              ) : undefined
            }
          >
            <dl className="bg-accent/40 grid grid-cols-1 gap-4 rounded-xl p-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-[var(--success)]"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-muted-foreground text-xs">Pickup Stop</dt>
                  <dd className="text-foreground font-medium">
                    {tr.pickupPoint ?? "Not assigned"}
                  </dd>
                  {tr.pickupTime ? (
                    <dd className="text-muted-foreground text-xs tabular-nums">{tr.pickupTime}</dd>
                  ) : null}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="text-muted-foreground text-xs">Drop-off Stop</dt>
                  <dd className="text-foreground font-medium">
                    {tr.dropoffPoint ?? "Not assigned"}
                  </dd>
                  {tr.dropoffTime ? (
                    <dd className="text-muted-foreground text-xs tabular-nums">{tr.dropoffTime}</dd>
                  ) : null}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Bus className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="text-muted-foreground text-xs">Assigned Vehicle</dt>
                  <dd className="text-foreground font-medium">
                    {[tr.vehicleName, tr.vehicleNumber].filter(Boolean).join(" · ") ||
                      "Not assigned"}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock
                  className="text-muted-foreground mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-muted-foreground text-xs">Live GPS Tracking</dt>
                  <dd className="text-muted-foreground text-xs">
                    {tr.liveTracking.available
                      ? `Last updated ${tr.liveTracking.recordedAt ? schoolDateTime(tr.liveTracking.recordedAt, zone, locale) : "recently"}`
                      : (tr.liveTracking.reason ??
                        "Live GPS tracking is not enabled for this vehicle.")}
                  </dd>
                </div>
              </div>
            </dl>
          </ParentSection>

          {tr.recentEvents.length > 0 ? (
            <ParentSection title="Recent Trip Events">
              <ul className="divide-border divide-y">
                {tr.recentEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
                  >
                    <span className="text-foreground font-medium">
                      {ev.eventType.replace(/_/g, " ")}
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      {schoolDateTime(ev.occurredAt, zone, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            </ParentSection>
          ) : null}
        </div>
      )}
    </div>
  );
}
