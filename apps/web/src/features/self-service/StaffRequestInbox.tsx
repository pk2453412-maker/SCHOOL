"use client";

import { useCallback, useEffect, useState } from "react";
import { portalApi } from "@arclivo/api-client";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Textarea } from "@arclivo/ui";
import { usePortalLocale } from "./PortalLocaleProvider";

type ReviewRequest = {
  id: string; category: string; subject: string; description: string; priority: string; status: string;
  requesterName: string; assignedToUserId: string | null; assignedToName: string | null;
  routedDepartment: string | null; resolutionNotes: string | null; createdAt: string;
};
type ReviewData = {
  requests: ReviewRequest[]; currentUserId: string; reviewers: Array<{ userId: string; name: string }>;
  permissions: string[];
};

export function StaffRequestInbox() {
  const { t, locale } = usePortalLocale();
  const [data, setData] = useState<ReviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const load = useCallback(async (signal?: AbortSignal) => setData(await portalApi.get<ReviewData>("/api/v1/school/self-service/requests/review", { signal })), []);
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve()
      .then(() => load(controller.signal))
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Requests could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [load]);
  async function update(requestId: string, change: Record<string, string | null>) {
    setBusyId(requestId); setError(null); setNotice(null);
    try {
      await portalApi.patch("/api/v1/school/self-service/requests/review", { requestId, ...change });
      setNotice("Request updated and an in-app notification was sent.");
      await load();
    } catch (cause: unknown) { setError(cause instanceof Error ? cause.message : "Request could not be updated."); }
    finally { setBusyId(null); }
  }
  if (loading) return <p role="status" className="text-muted-foreground py-8 text-sm">{t("Loading support requests…")}</p>;
  if (!data) return <p role="alert" className="text-destructive text-sm">{error ?? t("You do not have access to the request inbox.")}</p>;
  const canAssign = data.permissions.includes("school.self_service_requests.assign");
  const canRoute = data.permissions.includes("school.self_service_requests.route");
  const canResolve = data.permissions.includes("school.self_service_requests.resolve");
  return <section className="space-y-4" aria-labelledby="staff-requests-title">
    <header><h1 id="staff-requests-title" className="text-2xl font-semibold">{t("Support request inbox")}</h1><p className="text-muted-foreground text-sm">{t("Review, assign and resolve requests for this school.")}</p></header>
    {error ? <p role="alert" className="text-destructive text-sm">{error}</p> : null}
    {notice ? <p role="status" className="text-primary text-sm">{notice}</p> : null}
    {data.requests.length === 0 ? <Card><CardContent className="text-muted-foreground py-8">{t("No support requests are waiting for review.")}</CardContent></Card> : data.requests.map((request) => <RequestCard key={request.id} request={request} reviewers={data.reviewers} busy={busyId === request.id} canAssign={canAssign} canRoute={canRoute} canResolve={canResolve} onUpdate={update} />)}
  </section>;
}

function RequestCard({ request, reviewers, busy, canAssign, canRoute, canResolve, onUpdate }: {
  request: ReviewRequest; reviewers: ReviewData["reviewers"]; busy: boolean; canAssign: boolean; canRoute: boolean; canResolve: boolean;
  onUpdate: (id: string, change: Record<string, string | null>) => Promise<void>;
}) {
  const { t, locale } = usePortalLocale();
  const [department, setDepartment] = useState(request.routedDepartment ?? "");
  const [notes, setNotes] = useState(request.resolutionNotes ?? "");
  const terminal = ["COMPLETED", "REJECTED", "CANCELLED"].includes(request.status);
  return <Card><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="text-base">{request.subject}</CardTitle><p className="text-muted-foreground mt-1 text-sm">{t(request.category.replaceAll("_", " "))} · {t(request.priority)} · {t(request.status.replaceAll("_", " "))}</p></div><p className="text-muted-foreground text-xs">{t("From")} {request.requesterName} · {new Date(request.createdAt).toLocaleString(locale)}</p></div></CardHeader>
    <CardContent className="space-y-4"><p className="whitespace-pre-wrap text-sm">{request.description}</p><div className="grid gap-3 md:grid-cols-2">
      {canAssign ? <label className="grid gap-1 text-sm">{t("Assigned reviewer")}<select aria-label={`${t("Assign")} ${request.subject}`} className="border-input bg-background min-h-10 rounded-md border px-3" value={request.assignedToUserId ?? "unassigned"} disabled={busy} onChange={(event) => void onUpdate(request.id, { assignedToUserId: event.currentTarget.value === "unassigned" ? null : event.currentTarget.value })}><option value="unassigned">{t("Unassigned")}</option>{reviewers.map((reviewer) => <option key={reviewer.userId} value={reviewer.userId}>{reviewer.name}</option>)}</select><span className="text-muted-foreground text-xs">{t("Current:")} {request.assignedToName ?? t("Unassigned")}</span></label> : null}
      {canRoute ? <div className="flex items-end gap-2"><label className="grid flex-1 gap-1 text-sm">{t("Route to department")}<Input maxLength={80} value={department} disabled={busy} onChange={(event) => setDepartment(event.currentTarget.value)} placeholder={t("e.g. Accounts")} /></label><Button type="button" variant="outline" disabled={busy} onClick={() => void onUpdate(request.id, { routedDepartment: department.trim() || null })}>{t("Route")}</Button></div> : null}
      {canResolve && !terminal ? <div className="space-y-2 md:col-span-2"><label className="grid gap-1 text-sm">{t("Staff notes")}<Textarea maxLength={1000} rows={2} value={notes} disabled={busy} onChange={(event) => setNotes(event.currentTarget.value)} /></label><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => void onUpdate(request.id, { status: "UNDER_REVIEW" })}>{t("Start review")}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => void onUpdate(request.id, { status: "ADDITIONAL_INFORMATION_REQUIRED" })}>{t("Request information")}</Button><Button type="button" disabled={busy || !notes.trim()} onClick={() => void onUpdate(request.id, { status: "COMPLETED", resolutionNotes: notes.trim() })}>{t("Resolve")}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => void onUpdate(request.id, { status: "REJECTED", resolutionNotes: notes.trim() || null })}>{t("Reject")}</Button></div></div> : null}
    </div></CardContent></Card>;
}
