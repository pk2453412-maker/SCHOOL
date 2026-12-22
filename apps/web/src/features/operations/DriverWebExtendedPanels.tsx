"use client";

import { useState } from "react";
import { createIdempotencyKey } from "@arclivo/api-client";
import {
  calculateDriverFuelTotal,
  driverAbsenceReasons,
  driverCommunicationTemplates,
  driverDelayPresetMinutes,
  driverDelayReasons,
  driverHandoverExceptionCategories,
} from "@arclivo/operations/transport";

interface ExtendedWorkspaceShape {
  trips?: Array<{ id: string; vehicleId: string; routeId: string; direction: string; status: string }>;
  vehicles?: Array<{ id: string; vehicleNo: string; odometerKm?: number; passengerCapacity?: number }>;
  driverProfile?: {
    displayName: string;
    employeeCode: string;
    verification?: {
      licenceNumber: string | null;
      licenceExpiresAt: string | null;
      schoolVerificationStatus: string;
    } | null;
  } | null;
  todayAttendance?: { status: string; firstCheckInAt: string | null; lastCheckOutAt: string | null } | null;
  attendanceSummary?: { presentDays: number; lateDays: number; absentDays: number; totalRecorded: number };
  earlyDepartures?: Array<{ studentId: string; releasedAt: string | null }>;
  importantAlerts?: Array<{ code: string; severity: string; title: string; message: string }>;
  schoolContacts?: Array<{ roleLabel: string; displayName: string; phone: string | null }>;
  historyDetailed?: Array<{ id: string; tripNumber: string | null; tripDate: string; direction: string; status: string }>;
  notifications?: Array<{ id: string; title: string; body: string; severity: string }>;
}

export function DriverWebExtendedPanels({
  hindi,
  tripId,
  workspace,
  onReload,
}: {
  hindi: boolean;
  tripId: string;
  workspace?: ExtendedWorkspaceShape;
  onReload: () => Promise<void> | void;
}) {
  const tr = (en: string, hi: string) => (hindi ? hi : en);
  const [statusNote, setStatusNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [delayMinutes, setDelayMinutes] = useState(10);
  const [delayReason, setDelayReason] = useState<string>(driverDelayReasons[0]);
  const [fuelStation, setFuelStation] = useState("");
  const [fuelLitres, setFuelLitres] = useState("");
  const [fuelPrice, setFuelPrice] = useState("");
  const [odoKm, setOdoKm] = useState("");
  const [templateCode, setTemplateCode] = useState<string>(driverCommunicationTemplates[0]);
  const [recipientGroup, setRecipientGroup] = useState("TRANSPORT_MANAGER");
  const [dutyReason, setDutyReason] = useState("");
  const [absenceReason, setAbsenceReason] = useState<string>(driverAbsenceReasons[0]);
  const [holdCategory, setHoldCategory] = useState<string>(driverHandoverExceptionCategories[0]);

  const activeVehicle = workspace?.vehicles?.[0];

  const postJson = async (url: string, body: unknown, okMessage: string) => {
    setBusy(true);
    setStatusNote("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) throw new Error(json?.error?.message ?? "Request failed.");
      setStatusNote(okMessage);
      await onReload();
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  };

  let fuelPreview: ReturnType<typeof calculateDriverFuelTotal> | null = null;
  const qL = Number.parseFloat(fuelLitres);
  const pU = Number.parseFloat(fuelPrice);
  if (Number.isFinite(qL) && qL > 0 && Number.isFinite(pU) && pU > 0) {
    fuelPreview = calculateDriverFuelTotal({
      quantityLitres: qL,
      pricePerUnit: pU,
      previousOdometerKm: activeVehicle?.odometerKm ?? null,
      currentOdometerKm: odoKm ? Number.parseInt(odoKm, 10) : null,
      isFullTank: true,
    });
  }

  return (
    <div
      className="mt-6 space-y-4 border-t pt-4"
      style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
    >
      {/* iPhone Safari PWA Geolocation Notice */}
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        {tr(
          "PWA / iPhone Location Notice: Browser location sharing runs in the foreground while this screen stays open. Dedicated vehicle GPS handles background coverage.",
          "PWA / iPhone लोकेशन सूचना: ब्राउज़र लोकेशन केवल स्क्रीन खुले रहने पर चलती है। पृष्ठभूमि के लिए वाहन GPS सक्रिय रहता है।",
        )}
      </div>

      {statusNote ? (
        <div className="rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-sm text-sky-900">
          {statusNote}
        </div>
      ) : null}

      {/* Important Alerts & Early Departure */}
      {(workspace?.importantAlerts?.length ?? 0) > 0 || (workspace?.earlyDepartures?.length ?? 0) > 0 ? (
        <div className="rounded-xl border p-3">
          <h3 className="text-sm font-semibold">{tr("Important Alerts", "महत्वपूर्ण चेतावनियाँ")}</h3>
          <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {workspace?.importantAlerts?.map((a, i) => (
              <li key={i}>
                [{a.severity}] {a.title}: {a.message}
              </li>
            ))}
            {(workspace?.earlyDepartures?.length ?? 0) > 0 ? (
              <li>
                {tr(
                  `Early Departure released for ${workspace?.earlyDepartures?.length} student(s) today.`,
                  `आज ${workspace?.earlyDepartures?.length} छात्र को जल्दी छुट्टी दी गई है।`,
                )}
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {/* Driver Duty Attendance */}
      <div className="rounded-xl border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">{tr("Driver Attendance", "ड्राइवर उपस्थिति")}</h3>
            <p className="text-xs text-slate-500">
              {workspace?.todayAttendance?.status ?? "NOT_MARKED"} • {tr("Present", "उपस्थित")}:{" "}
              {workspace?.attendanceSummary?.presentDays ?? 0}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              className="min-h-11 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
              onClick={() =>
                void postJson(
                  "/api/v1/school/transport/driver/attendance",
                  { action: "CHECK_IN", sourceEventId: createIdempotencyKey("pwa_in") },
                  tr("Checked in successfully.", "उपस्थिति दर्ज हो गई।"),
                )
              }
            >
              {tr("Check In", "चेक-इन")}
            </button>
            <button
              type="button"
              disabled={busy}
              className="min-h-11 rounded-lg bg-slate-700 px-4 text-sm font-semibold text-white disabled:opacity-50"
              onClick={() =>
                void postJson(
                  "/api/v1/school/transport/driver/attendance",
                  { action: "CHECK_OUT", sourceEventId: createIdempotencyKey("pwa_out") },
                  tr("Checked out successfully.", "चेक-आउट दर्ज हो गया।"),
                )
              }
            >
              {tr("Check Out", "चेक-आउट")}
            </button>
          </div>
        </div>
      </div>

      {/* Quick Delay Presets */}
      {tripId ? (
        <div className="rounded-xl border p-3 space-y-2">
          <h3 className="text-sm font-semibold">{tr("Quick Delay Report", "त्वरित देरी सूचना")}</h3>
          <div className="flex flex-wrap gap-2">
            {driverDelayPresetMinutes.map((mins) => (
              <button
                key={mins}
                type="button"
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  delayMinutes === mins ? "bg-amber-600 text-white" : "border bg-white text-slate-700"
                }`}
                onClick={() => setDelayMinutes(mins)}
              >
                +{mins}m
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <select
              aria-label="Delay reason"
              className="rounded-lg border px-2 py-2 text-xs"
              value={delayReason}
              onChange={(e) => setDelayReason(e.target.value)}
            >
              {driverDelayReasons.map((r) => (
                <option key={r} value={r}>
                  {r.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy}
              className="min-h-11 rounded-lg bg-amber-600 px-4 text-xs font-semibold text-white"
              onClick={() =>
                void postJson(
                  `/api/v1/school/transport/driver/trips/${encodeURIComponent(tripId)}/delay`,
                  {
                    delayMinutes,
                    reason: delayReason,
                    notifyTransportManager: true,
                    notifyParents: true,
                    idempotencyKey: createIdempotencyKey("pwa_dly"),
                  },
                  tr("Delay reported and dispatch notified.", "देरी की सूचना भेज दी गई।"),
                )
              }
            >
              {tr("Notify Delay", "देरी सूचित करें")}
            </button>
          </div>
        </div>
      ) : null}

      {/* Fuel & Odometer Calculator */}
      {activeVehicle ? (
        <div className="rounded-xl border p-3 space-y-2">
          <h3 className="text-sm font-semibold">{tr("Odometer & Fuel Calculator", "ओडोमीटर और ईंधन")}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <input
              placeholder={tr("Fuel Station", "पेट्रोल पंप")}
              className="rounded-lg border px-2 py-2 text-xs"
              value={fuelStation}
              onChange={(e) => setFuelStation(e.target.value)}
            />
            <input
              placeholder={tr("Litres", "लीटर")}
              type="number"
              className="rounded-lg border px-2 py-2 text-xs"
              value={fuelLitres}
              onChange={(e) => setFuelLitres(e.target.value)}
            />
            <input
              placeholder={tr("Rate (INR)", "दर")}
              type="number"
              className="rounded-lg border px-2 py-2 text-xs"
              value={fuelPrice}
              onChange={(e) => setFuelPrice(e.target.value)}
            />
            <input
              placeholder={`Odo (${activeVehicle.odometerKm} km)`}
              type="number"
              className="rounded-lg border px-2 py-2 text-xs"
              value={odoKm}
              onChange={(e) => setOdoKm(e.target.value)}
            />
          </div>
          {fuelPreview ? (
            <p className="text-xs font-medium text-emerald-700">
              Total: INR {(fuelPreview.totalAmountMinor / 100).toFixed(2)}{" "}
              {fuelPreview.efficiencyKmPerLitre ? `(${fuelPreview.efficiencyKmPerLitre} km/L)` : ""}
            </p>
          ) : null}
          <button
            type="button"
            disabled={busy || !odoKm}
            className="min-h-11 rounded-lg bg-slate-800 px-4 text-xs font-semibold text-white disabled:opacity-50"
            onClick={() =>
              void postJson(
                "/api/v1/school/transport/driver/odometer",
                {
                  vehicleId: activeVehicle.id,
                  tripId: tripId || undefined,
                  readingKm: Number.parseInt(odoKm, 10),
                  readingKind: "DAILY_CHECK",
                  idempotencyKey: createIdempotencyKey("pwa_odo"),
                },
                tr("Odometer reading saved.", "ओडोमीटर दर्ज किया गया।"),
              )
            }
          >
            {tr("Log Odometer Reading", "ओडोमीटर दर्ज करें")}
          </button>
        </div>
      ) : null}

      {/* Templated Communication & Duty Requests */}
      <div className="rounded-xl border p-3 space-y-2">
        <h3 className="text-sm font-semibold">{tr("Quick Templates & Duty Request", "त्वरित संदेश और ड्यूटी अनुरोध")}</h3>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Recipient group"
            className="rounded-lg border px-2 py-2 text-xs"
            value={recipientGroup}
            onChange={(e) => setRecipientGroup(e.target.value)}
          >
            <option value="TRANSPORT_MANAGER">Transport Manager</option>
            <option value="CONDUCTOR">Conductor</option>
            <option value="ASSIGNED_PARENTS">Assigned Parents</option>
          </select>
          <select
            aria-label="Template code"
            className="rounded-lg border px-2 py-2 text-xs"
            value={templateCode}
            onChange={(e) => setTemplateCode(e.target.value)}
          >
            {driverCommunicationTemplates.map((tpl) => (
              <option key={tpl} value={tpl}>
                {tpl.replaceAll("_", " ")}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy}
            className="min-h-11 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white"
            onClick={() =>
              void postJson(
                "/api/v1/school/transport/driver/communication",
                {
                  recipientGroup,
                  templateCode,
                  tripId: tripId || undefined,
                  channel: "IN_APP",
                  idempotencyKey: createIdempotencyKey("pwa_msg"),
                },
                tr("Template notification sent.", "संदेश भेज दिया गया।"),
              )
            }
          >
            {tr("Send Template", "संदेश भेजें")}
          </button>
        </div>
        {tripId ? (
          <div className="flex flex-wrap gap-2 pt-2">
            <input
              className="flex-1 rounded-lg border px-2 py-2 text-xs"
              placeholder={tr("Duty change / leave reason...", "ड्यूटी बदलाव / अवकाश का कारण...")}
              value={dutyReason}
              onChange={(e) => setDutyReason(e.target.value)}
            />
            <button
              type="button"
              disabled={busy || dutyReason.trim().length < 4}
              className="min-h-11 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50"
              onClick={() =>
                void postJson(
                  `/api/v1/school/transport/driver/duties/${encodeURIComponent(tripId)}/leave-or-change`,
                  {
                    requestKind: "DUTY_CHANGE",
                    reason: dutyReason.trim(),
                    idempotencyKey: createIdempotencyKey("pwa_duty"),
                  },
                  tr("Duty change request sent to manager.", "ड्यूटी अनुरोध प्रबंधक को भेजा गया।"),
                )
              }
            >
              {tr("Request Duty Change", "ड्यूटी अनुरोध")}
            </button>
          </div>
        ) : null}
        <p className="text-[11px] text-slate-500">
          {tr("Supported absence options", "अनुपस्थिति कारण")}: {absenceReason} •{" "}
          {tr("Handover exceptions", "हैंडओवर अपवाद")}: {holdCategory} •{" "}
          {tr("Licence", "लाइसेंस")}: {workspace?.driverProfile?.verification?.licenceNumber ?? "—"} (
          {workspace?.driverProfile?.verification?.schoolVerificationStatus ?? "PENDING"})
        </p>
        <div className="sr-only">
          <button type="button" onClick={() => setAbsenceReason(driverAbsenceReasons[1])}>next-absence</button>
          <button type="button" onClick={() => setHoldCategory(driverHandoverExceptionCategories[1])}>next-hold</button>
        </div>
      </div>
    </div>
  );
}
