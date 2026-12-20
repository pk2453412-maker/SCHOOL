"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bus, Clock, MapPin } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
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
  const { activeChild } = useParentContext();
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
        subtitle={activeChild ? `Assigned route and stop details for ${activeChild.name}.` : "School transport details."}
        action={
          <Link
            href="/portal/account/requests"
            className="inline-flex min-h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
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
              <Link href="/portal/account/requests" className="text-xs font-medium text-primary hover:underline">
                Request transport enrollment
              </Link>
            }
          />
        </ParentSection>
      ) : (
        <div className="space-y-5">
          <ParentSection
            title={tr.routeName}
            meta={[tr.routeCode, tr.vehicleNumber].filter(Boolean).join(" · ") || tr.serviceMode}
            action={
              tr.latestTripStatus ? (
                <ParentStatusIndicator label={tr.latestTripStatus.replace(/_/g, " ")} tone="accent" />
              ) : undefined
            }
          >
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-muted-foreground">Pickup Stop</dt>
                  <dd className="font-medium text-foreground">{tr.pickupPoint ?? "Not assigned"}</dd>
                  {tr.pickupTime ? (
                    <dd className="tabular-nums text-xs text-muted-foreground">{tr.pickupTime}</dd>
                  ) : null}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-muted-foreground">Drop-off Stop</dt>
                  <dd className="font-medium text-foreground">{tr.dropoffPoint ?? "Not assigned"}</dd>
                  {tr.dropoffTime ? (
                    <dd className="tabular-nums text-xs text-muted-foreground">{tr.dropoffTime}</dd>
                  ) : null}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Bus className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-muted-foreground">Assigned Vehicle</dt>
                  <dd className="font-medium text-foreground">
                    {[tr.vehicleName, tr.vehicleNumber].filter(Boolean).join(" · ") || "Not assigned"}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-muted-foreground">Live GPS Tracking</dt>
                  <dd className="text-xs text-muted-foreground">
                    {tr.liveTracking.available
                      ? `Last updated ${tr.liveTracking.recordedAt ? formatParentDate(tr.liveTracking.recordedAt, locale) : "recently"}`
                      : tr.liveTracking.reason ?? "Live GPS tracking is not enabled for this vehicle."}
                  </dd>
                </div>
              </div>
            </dl>
          </ParentSection>

          {tr.recentEvents.length > 0 ? (
            <ParentSection title="Recent Trip Events">
              <ul className="divide-y divide-border">
                {tr.recentEvents.map((ev) => (
                  <li key={ev.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs">
                    <span className="font-medium text-foreground">
                      {ev.eventType.replace(/_/g, " ")}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatParentDate(ev.occurredAt, locale)}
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
