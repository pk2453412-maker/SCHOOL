"use client";

import { useEffect, useState } from "react";
import { createIdempotencyKey } from "@arclivo/api-client";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

interface InventoryExtraRecord {
  id: string;
  kind: string;
  title: string;
  status: string;
  version: number;
}

interface InventoryExtraWorkspace {
  overview: {
    totalItems: number;
    activeCategories: number;
    totalStores: number;
    totalSuppliers: number;
    totalAvailableFormatted: string;
    totalReservedFormatted: string;
  };
  alerts: Array<{ id: string; severity: string; title: string; detail: string }>;
  records: InventoryExtraRecord[];
}

export function InventoryManagerExtras() {
  const [data, setData] = useState<InventoryExtraWorkspace | null>(null);
  const [kind, setKind] = useState<string>("DAMAGED_LOST");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function reloadData() {
    try {
      const res = await fetch("/api/v1/school/inventory/workspace", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: InventoryExtraWorkspace };
      if (json.data) setData(json.data);
    } catch {
      // Ignore offline transient failure
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/v1/school/inventory/workspace", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ data?: InventoryExtraWorkspace }>) : null))
      .then((json) => {
        if (active && json?.data) setData(json.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function createEntry() {
    if (!title.trim()) return;
    setBusy(true);
    setStatusMessage("");
    try {
      const res = await fetch("/api/v1/school/inventory/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation: "CREATE_RECORD",
          record: {
            kind,
            title: title.trim(),
            description: description.trim() || "Recorded in Inventory Manager Portal",
            priority: kind === "DAMAGED_LOST" ? "HIGH" : "NORMAL",
            confidential: false,
            data: {},
            idempotencyKey: createIdempotencyKey("webinv"),
          },
        }),
      });
      if (res.ok) {
        setTitle("");
        setDescription("");
        setStatusMessage("Inventory record saved.");
        await reloadData();
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setStatusMessage(err.error?.message ?? "Unable to save inventory record.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function transition(rec: InventoryExtraRecord, action: "APPROVE" | "RESOLVE" | "REJECT") {
    setBusy(true);
    setStatusMessage("");
    try {
      const res = await fetch("/api/v1/school/inventory/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation: "TRANSITION_RECORD",
          transition: {
            id: rec.id,
            expectedVersion: rec.version,
            action,
            remarks: `${action} completed in Inventory Portal`,
            idempotencyKey: createIdempotencyKey("webinvtr"),
          },
        }),
      });
      if (res.ok) {
        setStatusMessage(`Updated ${rec.title} (${action}).`);
        await reloadData();
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setStatusMessage(err.error?.message ?? `Unable to update ${rec.title}.`);
      }
    } finally {
      setBusy(false);
    }
  }

  const rows = (data?.records ?? []).filter((r) => !kind || r.kind === kind);

  return (
    <Card className="border-border pb-[env(safe-area-inset-bottom)]">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">Store Manager Workspace — Cross-Department, Returns &amp; Exceptions</CardTitle>
          <p className="text-xs text-muted-foreground">
            Synchronized with Android APK &amp; iPhone PWA · Enforces non-restorable damaged quarantine &amp; hostel/transport/exam separation
          </p>
        </div>
        {data ? (
          <Badge variant="outline">
            Avail: {data.overview.totalAvailableFormatted} · Reserved: {data.overview.totalReservedFormatted}
          </Badge>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {data?.alerts.length ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {data.alerts.map((al) => (
              <div key={al.id} className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                <div className="font-semibold text-foreground">{al.title}</div>
                <div className="text-muted-foreground">{al.detail}</div>
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {[
            ["DAMAGED_LOST", "Damaged & Lost"],
            ["ITEM_RETURN", "Item Returns"],
            ["STORAGE_LOCATION", "Racks & Bins"],
            ["CLASSROOM_INVENTORY", "Dept & Hostel/Exam Sync"],
            ["UNIFORM_BOOK_DISTRIBUTION", "Uniforms & Books"],
          ].map(([k, label]) => (
            <Button
              key={k}
              size="sm"
              className="min-h-[44px] px-3"
              variant={kind === k ? "default" : "outline"}
              onClick={() => setKind(k)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <input
            aria-label="Inventory entry title"
            className="min-h-[44px] rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
            placeholder="Title (e.g. Rack B2 / Broken Microscopes)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            aria-label="Inventory entry description"
            className="min-h-[44px] rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
            placeholder="Notes / Condition"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Button className="min-h-[44px]" disabled={busy} onClick={() => void createEntry()}>
            Save Inventory Entry
          </Button>
        </div>

        {statusMessage ? <p className="text-xs text-emerald-600 dark:text-emerald-400">{statusMessage}</p> : null}

        <div className="space-y-2">
          {rows.length === 0 ? (
            <p className="text-xs text-muted-foreground">No records for selected category.</p>
          ) : (
            rows.map((rec) => (
              <div key={rec.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
                <div>
                  <div className="text-sm font-medium text-foreground">{rec.title}</div>
                  <div className="text-xs text-muted-foreground">{rec.kind.replace(/_/g, " ")} · Status: {rec.status}</div>
                </div>
                {["SUBMITTED", "UNDER_REVIEW"].includes(rec.status) ? (
                  <div className="flex gap-2">
                    <Button size="sm" className="min-h-[44px] px-3" variant="outline" onClick={() => void transition(rec, "RESOLVE")}>
                      Resolve
                    </Button>
                    <Button size="sm" className="min-h-[44px] px-3" variant="outline" onClick={() => void transition(rec, "REJECT")}>
                      Reject
                    </Button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
