"use client";

import { schoolDateTime } from "@arclivo/portal-core";
import { useParentContext } from "../ParentContextProvider";
import { useCallback, useEffect, useState } from "react";
import { portalApi } from "@arclivo/api-client";
import type { GuardianHostelOverview } from "@arclivo/operations/hostel";
import { Button, Input } from "@arclivo/ui";
import { ParentSection, useParentT } from "../ParentPrimitives";

const endpoint = "/api/v1/school/self-service/parent/hostel/consent";

export function ParentHostelConsent({
  studentId,
  onChanged,
}: {
  studentId: string;
  onChanged: () => void;
}) {
  const zone = useParentContext().parentContext?.schoolTimezone ?? "Asia/Kolkata";
  const { language } = useParentT();
  const translate = (en: string, hi: string) => (language === "hi" ? hi : en);
  const [overview, setOverview] = useState<GuardianHostelOverview>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setError("");
      try {
        setOverview(
          await portalApi.get<GuardianHostelOverview>(
            endpoint + "?studentId=" + encodeURIComponent(studentId),
            { signal },
          ),
        );
      } catch (cause) {
        if (!signal?.aborted)
          setError(cause instanceof Error ? cause.message : "Unable to load guardian requests");
      }
    },
    [studentId],
  );
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);
  async function decide(
    request: GuardianHostelOverview["requests"][number],
    decision: "APPROVE" | "DECLINE",
  ) {
    setError("");
    setBusy(true);
    try {
      await portalApi.post(endpoint, {
        studentId,
        id: request.id,
        decision,
        remarks: remarks[request.id]?.trim(),
        expectedDepartureAt: request.departureAt,
        expectedReturnBy: request.returnBy,
      });
      setMessage(translate("Your decision was recorded.", "आपका निर्णय दर्ज किया गया।"));
      await load();
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to record decision");
    } finally {
      setBusy(false);
    }
  }
  const requests =
    overview?.requests.filter(
      (request) =>
        request.status === "PENDING" &&
        !request.guardianAuthorizedAt &&
        new Date(request.returnBy) > new Date(),
    ) ?? [];
  const notices = overview?.notices ?? [];
  return (
    <ParentSection title={translate("Hostel decisions and notices", "छात्रावास निर्णय और सूचनाएँ")}>
      {error && (
        <div role="alert" className="space-y-2">
          <p>{error}</p>
          <Button type="button" variant="outline" onClick={() => void load()}>
            {translate("Retry", "फिर कोशिश करें")}
          </Button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {overview && !requests.length && (
        <p>
          {translate(
            "No requests awaiting your consent.",
            "आपकी सहमति के लिए कोई अनुरोध लंबित नहीं है।",
          )}
        </p>
      )}
      {requests.map((request) => (
        <article key={request.id} className="space-y-3 rounded-xl border p-4">
          <h3 className="font-semibold">{request.destination}</h3>
          <p>{request.reason}</p>
          <p>
            {schoolDateTime(request.departureAt, zone, language)} →{" "}
            {schoolDateTime(request.returnBy, zone, language)}
          </p>
          <p>
            {translate(
              "School approval and physical handover follow guardian consent.",
              "अभिभावक सहमति के बाद स्कूल की स्वीकृति और वास्तविक सुपुर्दगी होती है।",
            )}
          </p>
          <Input
            aria-label={translate("Decision remarks", "निर्णय टिप्पणी")}
            maxLength={400}
            value={remarks[request.id] ?? ""}
            onChange={(event) =>
              setRemarks((previous) => ({ ...previous, [request.id]: event.target.value }))
            }
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={busy || (remarks[request.id]?.trim().length ?? 0) < 3}
              onClick={() => void decide(request, "APPROVE")}
            >
              {translate("Give consent", "सहमति दें")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || (remarks[request.id]?.trim().length ?? 0) < 3}
              onClick={() => void decide(request, "DECLINE")}
            >
              {translate("Decline", "अस्वीकार करें")}
            </Button>
          </div>
        </article>
      ))}
      {notices.map((notice) => (
        <article key={notice.id} className="space-y-1 border-b py-3">
          <h3 className="font-medium">{notice.title}</h3>
          <p>{notice.payload.request?.description}</p>
          <p>
            {[
              notice.payload.request?.data?.date,
              notice.payload.request?.data?.servingTime,
              notice.payload.request?.data?.allergens,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </article>
      ))}
    </ParentSection>
  );
}
