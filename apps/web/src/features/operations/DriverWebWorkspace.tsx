"use client";

import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { DriverWebExtendedPanels } from "./DriverWebExtendedPanels";

type Trip = {
  id: string;
  routeId: string;
  vehicleId: string;
  direction: "PICKUP" | "DROP";
  status: string;
  actualDepartAt?: string | null;
  scheduledDepartAt: string;
};
type Stop = {
  id: string;
  routeId: string;
  name: string;
  stopOrder: number;
  latitude: number | null;
  longitude: number | null;
};
type Workspace = {
  locationSharingEnabled: boolean;
  trips: Trip[];
  stops: Stop[];
  routes: { id: string; name: string }[];
  vehicles: { id: string; vehicleNo: string; registrationNo: string }[];
  students: { id: string; preferredDisplayName: string }[];
  events: { tripId: string; studentId: string; eventType: string }[];
};
type Operations = {
  departureCleared: boolean;
  records: { recordKey: string; kind: string }[];
  passengers: { id: string; preferredDisplayName: string }[];
  reconciled: {
    reconciled: boolean;
    stopsPending: string[];
    passengers: {
      studentId: string;
      stopId: string;
      boarded: boolean;
      absent: boolean;
      received: boolean;
      onboard: boolean;
    }[];
  } | null;
  verifiedRecipients: { studentId: string; name: string }[];
};

const base = "/api/v1/school/transport/driver";
const tabs = [
  ["Home", "होम"],
  ["Route", "मार्ग"],
  ["Trip", "यात्रा"],
  ["Students", "विद्यार्थी"],
  ["More", "अधिक"],
] as const;
const buttonStyle =
  "min-h-12 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold disabled:opacity-50";

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    cache: "no-store",
    ...(body
      ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : {}),
  });
  const result = (await response.json()) as { data?: T; error?: { message?: string } };
  if (!response.ok || !result.data)
    throw new Error(result.error?.message ?? "Transport request failed.");
  return result.data;
}

export function DriverWebWorkspace() {
  const [workspace, setWorkspace] = useState<Workspace>();
  const [ops, setOps] = useState<{ tripId: string; data: Operations }>();
  const [selected, setSelected] = useState("");
  const [tab, setTab] = useState(0);
  const [hindi, setHindi] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [odo, setOdo] = useState("");
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState<string[]>([]);
  const [watchTripId, setWatchTripId] = useState("");
  const [locationStatus, setLocationStatus] = useState("");
  const sending = useRef(false);

  const tr = (en: string, hi: string) => (hindi ? hi : en);
  const trip =
    workspace?.trips.find((item) => item.id === selected) ??
    workspace?.trips.find(
      (item) => item.status === "IN_PROGRESS" || (item.status === "DELAYED" && item.actualDepartAt),
    ) ??
    workspace?.trips[0];
  const tripId = trip?.id;
  const operations = ops?.tripId === tripId ? ops?.data : undefined;
  const watchActive = !!tripId && watchTripId === tripId;
  const tripPath = base + "/trips/" + tripId;
  const refresh = useCallback(async () => {
    try {
      setWorkspace(await api<Workspace>(base));
    } catch (error) {
      setWorkspace(undefined);
      setMessage(error instanceof Error ? error.message : "Could not load duties.");
    }
  }, []);
  const refreshOperations = useCallback(async () => {
    if (!tripId) return;
    const data = await api<Operations>(tripPath + "/operations");
    setOps({ tripId, data });
  }, [tripId, tripPath]);
  useEffect(() => {
    startTransition(() => {
      void refresh();
    });
    const timer = setInterval(
      () =>
        startTransition(() => {
          void refresh();
        }),
      30_000,
    );
    return () => clearInterval(timer);
  }, [refresh]);
  useEffect(() => {
    startTransition(() => setOps(undefined));
    const load = () =>
      void refreshOperations().catch((cause) => {
        setOps(undefined);
        setMessage(String(cause instanceof Error ? cause.message : cause));
      });
    void Promise.resolve().then(load);
    const timer = setInterval(load, 25_000);
    return () => clearInterval(timer);
  }, [refreshOperations]);
  useEffect(() => {
    if (
      !watchActive ||
      !tripId ||
      !(trip?.status === "IN_PROGRESS" || (trip?.status === "DELAYED" && trip.actualDepartAt)) ||
      !workspace?.locationSharingEnabled ||
      !navigator.geolocation
    )
      return;
    let lastUpdate = 0;
    let closed = false;
    let lastFix = 0;
    let id: number | undefined;
    const stop = () => {
      if (id !== undefined) navigator.geolocation.clearWatch(id);
      id = undefined;
    };
    const start = () => {
      if (document.visibilityState !== "visible" || id !== undefined) return;
      id = navigator.geolocation.watchPosition(
        async ({ coords, timestamp }) => {
          if (
            closed ||
            document.visibilityState !== "visible" ||
            sending.current ||
            timestamp < lastUpdate + 15_000
          )
            return;
          if (coords.accuracy > 150) {
            setLocationStatus(hindi ? "GPS सटीकता कम है" : "GPS accuracy is too weak.");
            return;
          }
          sending.current = true;
          lastUpdate = timestamp;
          try {
            const loc = await api<{ recordedAt: string }>(tripPath + "/location", "POST", {
              timestamp,
              latitude: coords.latitude,
              longitude: coords.longitude,
              accuracy: coords.accuracy,
            });
            lastFix = Date.parse(loc.recordedAt);
            if (!closed)
              setLocationStatus(
                new Date(loc.recordedAt).toLocaleTimeString(hindi ? "hi-IN" : "en-IN"),
              );
          } catch {
            if (!closed) setLocationStatus(hindi ? "लोकेशन अपडेट असफल" : "Location update failed.");
          } finally {
            sending.current = false;
          }
        },
        () =>
          setLocationStatus(
            hindi ? "लोकेशन उपलब्ध नहीं" : "Location unavailable or permission denied.",
          ),
        { maximumAge: 0, timeout: 20_000 },
      );
    };
    const visibility = () => {
      if (document.visibilityState === "visible") start();
      else stop();
    };
    const heartbeat = setInterval(() => {
      if (lastFix && Date.now() - lastFix > 90_000)
        setLocationStatus(hindi ? "लोकेशन अपडेट में देरी" : "Location update delayed.");
    }, 5_000);
    start();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      closed = true;
      stop();
      clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [watchActive, tripId, trip?.status, workspace?.locationSharingEnabled, tripPath, hindi]);

  const has = (key: string) => Boolean(operations?.records.some((row) => row.recordKey === key));
  const stops = workspace?.stops.filter((row) => row.routeId === trip?.routeId) ?? [];
  const nextStop = operations?.reconciled?.stopsPending[0];
  const passengers = operations?.reconciled?.passengers ?? [];
  const stopped = tr("Confirm you are safely stopped.", "पुष्टि करें कि वाहन सुरक्षित रूप से रुका है।");
  const operation = async (
    input: object,
    confirm = true,
    target = "operations",
    method = "POST",
  ) => {
    if (busy || !tripId || (confirm && !window.confirm(stopped))) return;
    setBusy(true);
    setMessage("");
    try {
      await api(tripPath + "/" + target, method, input);
      await Promise.all([refresh(), refreshOperations()]);
      setMessage(tr("Saved to trip record.", "यात्रा रिकॉर्ड में दर्ज हुआ।"));
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : tr("Request failed.", "अनुरोध असफल।"));
    } finally {
      setBusy(false);
    }
  };
  const action = (label: string, input: object, disabled = false) => (
    <button
      className={buttonStyle}
      type="button"
      disabled={busy || disabled}
      onClick={() => void operation(input)}
    >
      {label}
    </button>
  );
  const active = Boolean(
    trip && (trip.status === "IN_PROGRESS" || (trip.status === "DELAYED" && trip.actualDepartAt)),
  );
  const vehicle = workspace?.vehicles.find((row) => row.id === trip?.vehicleId);
  const route = workspace?.routes.find((row) => row.id === trip?.routeId);
  const numbered = /^\d{1,8}$/.test(odo);

  return (
    <section className="mx-auto grid w-full max-w-xl gap-4 px-3 pb-8" lang={hindi ? "hi" : "en"}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{tr("Driver workspace", "चालक कार्यस्थल")}</h1>
        <button className={buttonStyle} type="button" onClick={() => setHindi(!hindi)}>
          {hindi ? "English" : "हिन्दी"}
        </button>
      </header>
      <nav
        aria-label={tr("Driver navigation", "चालक नेविगेशन")}
        className="bg-background sticky top-0 z-10 grid grid-cols-5 gap-1"
      >
        {tabs.map(([en, hi], index) => (
          <button
            key={en}
            aria-current={tab === index ? "page" : undefined}
            className={buttonStyle + " !px-1 break-words"}
            type="button"
            onClick={() => {
              setReason("");
              setTab(index);
            }}
          >
            {tr(en, hi)}
          </button>
        ))}
      </nav>
      <div role="status" className="text-sm" aria-live="polite">
        {message}
      </div>
      {workspace && !trip ? <p>{tr("No assigned duty.", "कोई ड्यूटी निर्धारित नहीं है।")}</p> : null}
      {trip ? (
        <>
          <label className="grid gap-1 text-sm">
            {tr("Assigned duty", "निर्धारित ड्यूटी")}
            <select
              className={buttonStyle + " w-full"}
              value={trip.id}
              onChange={(event) => {
                setWatchTripId("");
                setChecked([]);
                setOdo("");
                setReason("");
                setSelected(event.target.value);
              }}
            >
              {workspace?.trips.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.direction} ·{" "}
                  {new Date(item.scheduledDepartAt).toLocaleString(hindi ? "hi-IN" : "en-IN")}
                </option>
              ))}
            </select>
          </label>

          {tab === 0 ? (
            <>
              <h2 className="text-2xl font-semibold">{vehicle?.vehicleNo ?? "—"}</h2>
              <p>
                {route?.name} · {trip.status}
              </p>
              {!has("DUTY_ACK") && !active
                ? action(tr("Acknowledge duty", "ड्यूटी स्वीकार करें"), { kind: "DUTY_ACK" })
                : null}
              {active && workspace?.locationSharingEnabled ? (
                <>
                  <button
                    className={buttonStyle}
                    type="button"
                    onClick={() => {
                      setLocationStatus("");
                      setWatchTripId(watchActive ? "" : trip.id);
                    }}
                  >
                    {watchActive
                      ? tr("Stop location sharing", "लोकेशन शेयरिंग बंद करें")
                      : tr("Share location while open", "खुला होने पर लोकेशन साझा करें")}
                  </button>
                  {watchActive ? (
                    <p>{locationStatus || tr("Waiting for location.", "लोकेशन की प्रतीक्षा।")}</p>
                  ) : null}
                </>
              ) : null}
            </>
          ) : null}

          {tab === 1
            ? stops.map((stop) => (
                <div className="border-border grid gap-2 rounded-lg border p-3" key={stop.id}>
                  <h2 className="font-semibold">
                    {stop.stopOrder}. {stop.name}
                  </h2>
                  {stop.latitude !== null && stop.longitude !== null ? (
                    <a
                      className={buttonStyle}
                      href={
                        "https://www.google.com/maps/dir/?api=1&travelmode=driving&dir_action=navigate&destination=" +
                        encodeURIComponent(stop.latitude + "," + stop.longitude)
                      }
                    >
                      {tr("Open driving directions", "ड्राइविंग दिशा खोलें")}
                    </a>
                  ) : null}
                  {active &&
                    stop.id === nextStop &&
                    (has("STOP_ARRIVED:" + stop.id)
                      ? action(tr("Complete stop", "स्टॉप पूरा करें"), {
                          kind: "STOP_COMPLETED",
                          stopped: true,
                          stopId: stop.id,
                        })
                      : action(tr("Confirm safe arrival", "सुरक्षित आगमन की पुष्टि करें"), {
                          kind: "STOP_ARRIVED",
                          stopped: true,
                          stopId: stop.id,
                        }))}
                </div>
              ))
            : null}

          {tab === 2 ? (
            <>
              <h2 className="font-semibold">
                {tr("Trip readiness and clearance", "यात्रा जाँच और मंज़ूरी")}
              </h2>
              <label className="grid gap-1">
                {tr("Odometer (km)", "ओडोमीटर (किमी)")}
                <input
                  className={buttonStyle}
                  inputMode="numeric"
                  value={odo}
                  onChange={(event) => setOdo(event.target.value)}
                />
              </label>
              {!operations?.reconciled &&
              ["SCHEDULED", "READY", "DELAYED"].includes(trip.status) ? (
                <>
                  {(
                    [
                      ["vehicle", "Vehicle", "वाहन"],
                      ["documents", "Documents", "दस्तावेज़"],
                      ["equipment", "Equipment", "उपकरण"],
                      ["fuel", "Fuel", "ईंधन"],
                    ] as const
                  ).map(([key, en, hi]) => (
                    <label key={key} className="flex min-h-12 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked.includes(key)}
                        onChange={(event) =>
                          setChecked(
                            event.target.checked
                              ? [...checked, key]
                              : checked.filter((item) => item !== key),
                          )
                        }
                      />
                      {tr(en, hi)}
                    </label>
                  ))}
                  <button
                    className={buttonStyle}
                    type="button"
                    disabled={busy || !numbered}
                    onClick={() =>
                      void operation({
                        kind: "PRECHECK",
                        stopped: true,
                        vehicleId: trip.vehicleId,
                        odometer: Number(odo),
                        operationId: crypto.randomUUID(),
                        ...Object.fromEntries(
                          ["vehicle", "documents", "equipment", "fuel"].map((key) => [
                            key,
                            checked.includes(key) ? "PASS" : "PENDING",
                          ]),
                        ),
                      })
                    }
                  >
                    {tr("Submit inspection", "जाँच जमा करें")}
                  </button>
                </>
              ) : null}
              {["READY", "DELAYED"].includes(trip.status) && !active ? (
                <button
                  className={buttonStyle}
                  type="button"
                  disabled={busy || !(operations?.departureCleared || operations?.reconciled)}
                  onClick={() => void operation({ status: "IN_PROGRESS" }, true, "status", "PATCH")}
                >
                  {tr("Start or resume trip", "यात्रा शुरू करें या जारी रखें")}
                </button>
              ) : null}
              {active && trip.direction === "PICKUP" && !nextStop && !has("SCHOOL_ARRIVAL")
                ? action(tr("Confirm school arrival", "स्कूल आगमन की पुष्टि करें"), {
                    kind: "SCHOOL_ARRIVAL",
                    stopped: true,
                  })
                : null}
              {active && operations?.reconciled?.reconciled && !has("FINAL_CHECK")
                ? action(
                    tr("Confirm empty vehicle inspection", "खाली वाहन की जाँच की पुष्टि करें"),
                    {
                      kind: "FINAL_CHECK",
                      stopped: true,
                      emptyVehicleChecked: true,
                      odometer: Number(odo),
                    },
                    !numbered,
                  )
                : null}
              {active && has("FINAL_APPROVED") ? (
                <button
                  className={buttonStyle}
                  type="button"
                  disabled={busy}
                  onClick={() => void operation({ status: "COMPLETED" }, true, "status", "PATCH")}
                >
                  {tr("End trip", "यात्रा समाप्त करें")}
                </button>
              ) : null}
            </>
          ) : null}

          {tab === 3
            ? passengers.map((row) => {
                const student = operations?.passengers.find(
                  (person) => person.id === row.studentId,
                );
                const open = nextStop === row.stopId && has("STOP_ARRIVED:" + row.stopId);
                const recipient = operations?.verifiedRecipients.find(
                  (item) => item.studentId === row.studentId,
                );
                const pickup = trip.direction === "PICKUP";
                const markPickup = async (eventType: string) => {
                  if (!window.confirm(stopped)) return;
                  setBusy(true);
                  try {
                    await api("/api/v1/school/transport/trips/" + trip.id + "/passengers", "POST", {
                      studentId: row.studentId,
                      stopId: row.stopId,
                      eventType,
                      idempotencyKey: crypto.randomUUID(),
                    });
                    await refreshOperations();
                  } catch (error) {
                    setMessage(error instanceof Error ? error.message : String(error));
                  } finally {
                    setBusy(false);
                  }
                };
                return (
                  <div
                    key={row.studentId}
                    className="border-border grid gap-2 rounded-lg border p-3"
                  >
                    <h2 className="font-semibold">
                      {student?.preferredDisplayName ?? tr("Student", "विद्यार्थी")}
                    </h2>
                    <p>
                      {row.received
                        ? tr("Received", "सुपुर्द")
                        : row.onboard
                          ? tr("Onboard", "सवार")
                          : row.absent
                            ? tr("Absent", "अनुपस्थित")
                            : tr("Pending", "लंबित")}
                    </p>
                    {active && pickup && open && !row.boarded && !row.absent ? (
                      <>
                        <button
                          type="button"
                          className={buttonStyle}
                          disabled={busy}
                          onClick={() => void markPickup("BOARDED")}
                        >
                          {tr("Boarded", "सवार")}
                        </button>
                        <button
                          type="button"
                          className={buttonStyle}
                          disabled={busy}
                          onClick={() => void markPickup("PICKUP_ABSENT")}
                        >
                          {tr("Absent", "अनुपस्थित")}
                        </button>
                      </>
                    ) : null}
                    {active && pickup && row.onboard && has("SCHOOL_ARRIVAL")
                      ? action(tr("Received by school staff", "स्कूल कर्मचारी ने लिया"), {
                          kind: "SCHOOL_RECEIVED",
                          stopped: true,
                          studentId: row.studentId,
                        })
                      : null}
                    {active &&
                    !pickup &&
                    !row.boarded &&
                    !row.absent &&
                    !operations?.records.some((record) => record.kind === "STOP_ARRIVED") ? (
                      <>
                        {action(tr("Boarded at school", "स्कूल से सवार"), {
                          kind: "CAMPUS_BOARDED",
                          stopped: true,
                          studentId: row.studentId,
                        })}
                        {action(tr("Absent at school", "स्कूल में अनुपस्थित"), {
                          kind: "CAMPUS_ABSENT",
                          stopped: true,
                          studentId: row.studentId,
                        })}
                      </>
                    ) : null}
                    {active && !pickup && open && row.onboard ? (
                      <>
                        <p>
                          {recipient?.name ??
                            tr("Waiting for verified recipient.", "सत्यापित अभिभावक की प्रतीक्षा।")}
                        </p>
                        {recipient
                          ? action(tr("Confirm physical handover", "सुपुर्दगी की पुष्टि करें"), {
                              kind: "HANDOVER",
                              stopped: true,
                              identityMatched: true,
                              studentId: row.studentId,
                            })
                          : null}
                      </>
                    ) : null}
                  </div>
                );
              })
            : null}

          {tab === 4 ? (
            <>
              <label className="grid gap-1">
                {tr("Delay reason", "देरी का कारण")}
                <textarea
                  className={buttonStyle}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={300}
                />
              </label>
              <button
                className={buttonStyle}
                type="button"
                disabled={
                  busy ||
                  reason.trim().length < 3 ||
                  !["READY", "IN_PROGRESS"].includes(trip.status)
                }
                onClick={() =>
                  void operation(
                    { status: "DELAYED", reason: reason.trim() },
                    true,
                    "status",
                    "PATCH",
                  )
                }
              >
                {tr("Report delay", "देरी की सूचना दें")}
              </button>
              <button
                className={buttonStyle}
                type="button"
                disabled={busy || !active}
                onClick={() => {
                  if (
                    window.confirm(
                      tr(
                        "Record an urgent incident for dispatch?",
                        "डिस्पैच के लिए आपात सूचना दर्ज करें?",
                      ),
                    )
                  ) {
                    void operation({ kind: "SOS", operationId: crypto.randomUUID() }, false);
                  }
                }}
              >
                {tr("Record SOS for dispatch", "डिस्पैच के लिए SOS दर्ज करें")}
              </button>
            </>
          ) : null}
        </>
      ) : null}
      <DriverWebExtendedPanels
        hindi={hindi}
        tripId={selected || workspace?.trips[0]?.id || ""}
        workspace={workspace}
        onReload={refresh}
      />
    </section>
  );
}
