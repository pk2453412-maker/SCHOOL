"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, PageContainer, PageHeader } from "@arclivo/ui";
import { DashboardCustomizer } from "@/features/dashboard-widgets/DashboardCustomizer";
import { usePrincipalView } from "./PrincipalWebsite";
import { PrincipalDashboard } from "./PrincipalDashboard";
import { DashboardDateFilter } from "@/features/dashboard-widgets/DashboardDateFilter";
import { DashboardGrid } from "@/features/dashboard-widgets/DashboardGrid";
import { QuickActionGrid } from "@/features/dashboard-widgets/QuickActionGrid";
import type { WidgetSize } from "@/features/dashboard-widgets/widget-registry";
import type { ClientSchoolWorkspaceData } from "@/features/workspace/workspace-types";
import type { DashboardPayload } from "@/server/dashboard/dashboard.service";

export function SchoolDashboardWorkspace({
  workspace,
  initialDashboard,
  demoMode = false,
  onDemoDashboardChange,
}: {
  workspace: ClientSchoolWorkspaceData;
  initialDashboard: DashboardPayload;
  demoMode?: boolean;
  onDemoDashboardChange?: (next: DashboardPayload) => void;
}) {
  const [payload, setPayload] = useState<DashboardPayload>(initialDashboard);
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();
  const principal = usePrincipalView();

  const canCustomize =
    workspace.context.permissions.includes("school.dashboard.customize") ||
    demoMode;

  const refreshDashboard = async (params: {
    dateRange: string;
    startDate?: string;
    endDate?: string;
    preset?: string;
  }) => {
    if (demoMode) return;
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      sp.set("dateRange", params.dateRange);
      if (params.startDate) sp.set("startDate", params.startDate);
      if (params.endDate) sp.set("endDate", params.endDate);
      if (params.preset) sp.set("preset", params.preset);
      const res = await fetch(`/api/v1/school/dashboard?${sp.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setPayload(json.data as DashboardPayload);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCustomization = async (input: {
    presetKey: string;
    resetToDefault?: boolean;
    widgets?: Array<{ widgetKey: string; size: WidgetSize; order: number; visible: boolean }>;
  }) => {
    if (demoMode) {
      if (input.resetToDefault) {
        onDemoDashboardChange?.(initialDashboard);
        setPayload(initialDashboard);
        return;
      }
      if (input.widgets) {
        const widgetMap = new Map(payload.widgets.map((w) => [w.widgetKey, w]));
        const nextWidgets = input.widgets
          .map((item) => {
            const existing = widgetMap.get(item.widgetKey);
            if (existing) {
              return { ...existing, size: item.size, order: item.order, visible: item.visible };
            }
            const cat = payload.availableCatalog.find((c) => c.key === item.widgetKey);
            if (!cat) return null;
            return {
              widgetKey: cat.key,
              title: cat.title,
              description: cat.description,
              category: cat.category,
              kind: "metric" as const,
              implementationStatus: cat.implementationStatus,
              supportsDateFilter: false,
              supportedScope: "SCHOOL" as const,
              size: item.size,
              supportedSizes: cat.supportedSizes,
              order: item.order,
              visible: item.visible,
              metric: {
                status: "AVAILABLE" as const,
                value: 1,
                displayValue: "Demo",
                calculatedAt: new Date().toISOString(),
                dateFilterApplied: false,
                definition: cat.description,
              },
            };
          })
          .filter((w): w is NonNullable<typeof w> => Boolean(w));
        const nextPayload = { ...payload, widgets: nextWidgets, isCustomized: true };
        setPayload(nextPayload);
        onDemoDashboardChange?.(nextPayload);
      }
      return;
    }

    const res = await fetch("/api/v1/school/dashboard/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        presetKey: input.presetKey,
        defaultDateRange: payload.dateRange.preset,
        resetToDefault: input.resetToDefault,
        widgets: input.widgets,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setPayload(json.data as DashboardPayload);
      queryClient.invalidateQueries({ queryKey: ["school-dashboard"] });
    }
  };

  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      {demoMode && (
        <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
          Development Demonstration Data
        </Badge>
      )}
      <DashboardDateFilter
        preset={payload.dateRange.preset}
        startIso={payload.dateRange.startIso}
        endIso={payload.dateRange.endIso}
        onApply={(next) => void refreshDashboard(next)}
      />
      <DashboardCustomizer
        payload={payload}
        canCustomize={canCustomize}
        onSave={handleSaveCustomization}
      />
    </div>
  );

  if (principal && payload.presetKey === "PRINCIPAL") {
    return (
      <PrincipalDashboard workspace={workspace} payload={payload} controls={controls} loading={loading} />
    );
  }

  return (
    <PageContainer className="space-y-6 py-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title={`${workspace.branding.shortName} Dashboard`}
          description={`${payload.presetLabel} · ${
            workspace.currentBranch
              ? `Branch: ${workspace.currentBranch.name}`
              : `All authorized branches (${workspace.authorizedBranches.length})`
          }${workspace.currentSession ? ` · Session ${workspace.currentSession.code}` : ""}`}
        />

        {controls}
      </div>

      {loading && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          Refreshing authorized metrics...
        </p>
      )}

      <QuickActionGrid actions={payload.quickActions} />

      <DashboardGrid widgets={payload.widgets} dateLabel={payload.dateRange.label} />
    </PageContainer>
  );
}
