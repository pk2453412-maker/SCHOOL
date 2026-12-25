"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, InlineAlert, Input } from "@arclivo/ui";
import { TransportExtendedWebSections } from "./TransportExtendedWebSections";

type Vehicle = { id: string; vehicleNo: string; registrationNo: string; name: string; vehicleType: string; gpsDeviceRef?: string | null; passengerCapacity: number; status: string; branchId: string | null };
type VehicleDocument = { id: string; vehicleId: string; fileAssetId: string | null; documentType: string; documentNumber: string | null; issuedAt: string | null; expiresAt: string | null; verificationStatus: string };
type Stop = { id: string; stopId: string; stopOrder: number; pickupTime: string | null; dropTime: string | null; stop: { id: string; code: string; name: string } | null };
type Route = { id: string; code: string; name: string; version: number; vehicleId: string; serviceDays: number[]; stops: Stop[]; branchId: string | null };
type Trip = { id: string; routeId: string; tripDate: string; direction: string; status: string; driverEmployeeId: string | null; passengerEvents: Array<{ id: string; studentId: string; eventType: string; occurredAt: string }> };
type Allocation = { id: string; studentId: string; academicSessionId: string; routeId: string; serviceMode: string; status: string; effectiveFrom: string; effectiveUntil: string | null };
type TransportSection = "overview" | "vehicles" | "routes" | "allocations" | "trips";
type ApiResult = { data?: Record<string, unknown>; error?: { message?: string } };

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const result = (await response.json()) as ApiResult;
  if (!response.ok) throw new Error(result.error?.message ?? "Transport request failed.");
  return result.data as T;
}

function dateToday() { return new Date().toISOString().slice(0, 10); }

export function TransportPortalView({ section }: { section: TransportSection }) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehicleDocuments, setVehicleDocuments] = useState<VehicleDocument[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const [vehicleResult, routeResult, allocationResult, tripResult] = await Promise.all([
        api<{ vehicles: Vehicle[] }>("/api/v1/school/transport/vehicles?limit=100"),
        api<{ routes: Route[] }>("/api/v1/school/transport/routes?limit=100"),
        api<{ allocations: Allocation[] }>("/api/v1/school/transport/allocations?limit=100"),
        api<{ trips: Trip[] }>("/api/v1/school/transport/trips?limit=100"),
      ]);
      setVehicles(vehicleResult.vehicles);
      setRoutes(routeResult.routes);
      setAllocations(allocationResult.allocations);
      setTrips(tripResult.trips);
      if (section === "vehicles") {
        const documentResult = await api<{ documents: VehicleDocument[] }>("/api/v1/school/transport/vehicle-documents?limit=100");
        setVehicleDocuments(documentResult.documents);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load authorized transport records.");
    }
  }, [section]);

  useEffect(() => { void Promise.resolve().then(refresh); }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>, path: string, method: string, payload: (data: FormData) => unknown, success: string) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api(path, method, payload(new FormData(form)));
      form.reset();
      setNotice(success);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Transport update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function decideVehicleDocument(document: VehicleDocument, status: "VERIFIED" | "REJECTED") {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/v1/school/transport/vehicle-documents/${document.id}`, "PATCH", { status, reason: status === "VERIFIED" ? "Document details reviewed by transport management." : "Document details require correction." });
      setNotice(`Vehicle document marked ${status.toLowerCase()}.`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Vehicle document review failed.");
    } finally {
      setBusy(false);
    }
  }

  const vehicleColumns = useMemo(() => [
    { accessorKey: "vehicleNo", header: "Vehicle number" },
    { accessorKey: "registrationNo", header: "Registration" },
    { accessorKey: "name", header: "Name" },
    { accessorKey: "vehicleType", header: "Type" },
    { accessorKey: "gpsDeviceRef", header: "GPS device ref" },
    { accessorKey: "passengerCapacity", header: "Approved seats" },
    { accessorKey: "status", header: "Status" },
  ], []);
  const routeColumns = useMemo(() => [
    { accessorKey: "code", header: "Route code" },
    { accessorKey: "name", header: "Route" },
    { accessorKey: "version", header: "Version" },
    { id: "vehicle", header: "Vehicle", accessorFn: (route: Route) => vehicles.find((vehicle) => vehicle.id === route.vehicleId)?.vehicleNo ?? "—" },
    { id: "stops", header: "Stops", accessorFn: (route: Route) => route.stops.map((stop) => stop.stop?.name ?? stop.stopId).join(" → ") },
  ], [vehicles]);
  const allocationColumns = useMemo(() => [
    { accessorKey: "studentId", header: "Student" },
    { accessorKey: "academicSessionId", header: "Academic session" },
    { id: "route", header: "Route", accessorFn: (allocation: Allocation) => routes.find((route) => route.id === allocation.routeId)?.name ?? "—" },
    { accessorKey: "serviceMode", header: "Service" },
    { accessorKey: "effectiveFrom", header: "From", accessorFn: (allocation: Allocation) => new Date(allocation.effectiveFrom).toLocaleDateString() },
    { accessorKey: "status", header: "Status" },
  ], [routes]);
  const tripColumns = useMemo(() => [
    { accessorKey: "tripDate", header: "Date", accessorFn: (trip: Trip) => new Date(trip.tripDate).toLocaleDateString() },
    { id: "route", header: "Route", accessorFn: (trip: Trip) => routes.find((route) => route.id === trip.routeId)?.name ?? "—" },
    { accessorKey: "direction", header: "Direction" },
    { accessorKey: "status", header: "Status" },
    { id: "events", header: "Passenger events", accessorFn: (trip: Trip) => trip.passengerEvents.length },
  ], [routes]);
  const selectedTrip = trips.find((trip) => trip.id === selectedTripId) ?? trips.find((trip) => trip.status === "IN_PROGRESS");

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header>
        <p className="text-sm text-muted-foreground">School operations</p>
        <h1 className="text-2xl font-semibold tracking-tight">Transport</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage vehicles, versioned routes, student allocations, and actual trip events.</p>
      </header>
      <nav aria-label="Transport sections" className="flex gap-2 overflow-x-auto border-b pb-3 text-sm">
        {[["overview", "/portal/transport", "Overview"], ["vehicles", "/portal/transport/vehicles", "Vehicles"], ["routes", "/portal/transport/routes", "Routes"], ["allocations", "/portal/transport/allocations", "Allocations"], ["trips", "/portal/transport/trips", "Daily trips"]].map(([key, href, label]) => <Link key={key} href={href} aria-current={section === key ? "page" : undefined} className={`whitespace-nowrap rounded-md px-3 py-2 ${section === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{label}</Link>)}
      </nav>
      {error && <InlineAlert variant="destructive" title="Transport request failed">{error}</InlineAlert>}
      {notice && <InlineAlert variant="success" title="Transport updated">{notice}</InlineAlert>}

      {section === "overview" && <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader><CardTitle>Vehicles loaded</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{vehicles.length}</p><p className="mt-1 text-sm text-muted-foreground">First 100 records from the current authorized scope.</p></CardContent></Card>
        <Card><CardHeader><CardTitle>Routes loaded</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{routes.length}</p><p className="mt-1 text-sm text-muted-foreground">Routes preserve version history and ordered stop assignments.</p></CardContent></Card>
        <Card><CardHeader><CardTitle>Active allocations loaded</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{allocations.filter((allocation) => allocation.status === "ACTIVE").length}</p><p className="mt-1 text-sm text-muted-foreground">Bounded list; counts are limited to fetched rows.</p></CardContent></Card>
        <Card className="md:col-span-3"><CardContent className="p-4 text-sm text-muted-foreground"><Badge variant="outline">GPS status: unavailable</Badge><span className="ml-2">No live tracking provider is configured. The server contains a signature verification foundation only.</span></CardContent></Card>
      </div>}

      {section === "vehicles" && <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Vehicle register</CardTitle></CardHeader><CardContent><DataTable columns={vehicleColumns} data={vehicles} emptyTitle="No vehicles in scope" emptyDescription="Register vehicles assigned to this branch." csvExport={{ filename: "transport-vehicles.csv", columns: [{ id: "vehicle_no", header: "Vehicle number", value: (vehicle) => vehicle.vehicleNo }, { id: "registration", header: "Registration", value: (vehicle) => vehicle.registrationNo }, { id: "type", header: "Type", value: (vehicle) => vehicle.vehicleType }, { id: "capacity", header: "Capacity", value: (vehicle) => vehicle.passengerCapacity }, { id: "status", header: "Status", value: (vehicle) => vehicle.status }] }} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Register vehicle</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/transport/vehicles", "POST", (data) => ({ vehicleNo: data.get("vehicleNo"), registrationNo: data.get("registrationNo"), name: data.get("name"), vehicleType: data.get("vehicleType"), passengerCapacity: Number(data.get("passengerCapacity")), fuelType: data.get("fuelType"), odometerKm: Number(data.get("odometerKm") || 0), gpsDeviceRef: String(data.get("gpsDeviceRef") ?? "").trim() || undefined }), "Vehicle registered.")}>
          <Input name="vehicleNo" required placeholder="Internal number" aria-label="Vehicle number" /><Input name="registrationNo" required placeholder="Registration number" aria-label="Registration number" /><Input name="name" required placeholder="Vehicle name" aria-label="Vehicle name" /><select name="vehicleType" className="h-10 w-full rounded-md border bg-background px-3"><option value="BUS">Bus</option><option value="VAN">Van</option><option value="CAR">Car</option><option value="OTHER">Other</option></select><Input name="passengerCapacity" type="number" min="1" max="200" defaultValue="40" required aria-label="Passenger capacity" /><select name="fuelType" className="h-10 w-full rounded-md border bg-background px-3"><option value="DIESEL">Diesel</option><option value="PETROL">Petrol</option><option value="CNG">CNG</option><option value="ELECTRIC">Electric</option><option value="OTHER">Other</option></select><Input name="odometerKm" type="number" min="0" defaultValue="0" aria-label="Odometer kilometres" /><Input name="gpsDeviceRef" placeholder="Optional GPS device reference" aria-label="GPS device reference" /><Button type="submit" disabled={busy}>Register vehicle</Button>
        </form></CardContent></Card>
        <Card className="xl:col-span-2"><CardHeader><CardTitle>Vehicle documents and expiry</CardTitle></CardHeader><CardContent><DataTable columns={[{ id: "vehicle", header: "Vehicle", accessorFn: (document: VehicleDocument) => vehicles.find((vehicle) => vehicle.id === document.vehicleId)?.vehicleNo ?? document.vehicleId }, { accessorKey: "documentType", header: "Type" }, { accessorKey: "documentNumber", header: "Document number" }, { id: "expiry", header: "Expires", accessorFn: (document: VehicleDocument) => document.expiresAt ? new Date(document.expiresAt).toLocaleDateString() : "No expiry recorded" }, { accessorKey: "verificationStatus", header: "Review status" }]} data={vehicleDocuments} emptyTitle="No vehicle documents" emptyDescription="Add registration, insurance, permit, fitness, pollution, or inspection records." renderRowActions={(document) => document.verificationStatus !== "VERIFIED" ? <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => void decideVehicleDocument(document, "VERIFIED")}>Verify details</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void decideVehicleDocument(document, "REJECTED")}>Reject</Button></div> : null} /><form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={(event) => void submit(event, "/api/v1/school/transport/vehicle-documents", "POST", (data) => ({ vehicleId: data.get("vehicleId"), documentType: data.get("documentType"), documentNumber: data.get("documentNumber") || undefined, issuedAt: data.get("issuedAt") || undefined, expiresAt: data.get("expiresAt") || undefined, fileAssetId: data.get("fileAssetId") || undefined }), "Vehicle document recorded for review.")}><label className="grid gap-1 text-sm">Vehicle<select name="vehicleId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select vehicle</option>{vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.vehicleNo} · {vehicle.name}</option>)}</select></label><select name="documentType" className="h-10 rounded-md border bg-background px-3"><option value="REGISTRATION">Registration certificate</option><option value="INSURANCE">Insurance</option><option value="FITNESS">Fitness</option><option value="PERMIT">Permit</option><option value="POLLUTION">Pollution record</option><option value="INSPECTION">Inspection</option><option value="OTHER">Other</option></select><Input name="documentNumber" placeholder="Document number" aria-label="Document number" /><Input name="fileAssetId" placeholder="Private active file asset ID (optional)" aria-label="Private file asset ID" /><Input name="issuedAt" type="date" aria-label="Issued date" /><Input name="expiresAt" type="date" aria-label="Expiry date" />        <div className="md:col-span-2"><Button type="submit" disabled={busy || vehicles.length === 0}>Add document record</Button><p className="mt-2 text-xs text-muted-foreground">Verification records a staff review only. Uploaded documents do not establish legal compliance; confirm applicable requirements for the school&apos;s jurisdiction.</p></div></form></CardContent></Card>
      </div>}

      {section === "routes" && <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Route versions</CardTitle></CardHeader><CardContent><DataTable columns={routeColumns} data={routes} emptyTitle="No routes in scope" emptyDescription="Create a route after registering an available vehicle." /></CardContent></Card>
        <Card><CardHeader><CardTitle>Create route version</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/transport/routes", "POST", (data) => ({ vehicleId: data.get("vehicleId"), code: data.get("code"), name: data.get("name"), serviceDays: data.getAll("serviceDays").map(Number), effectiveFrom: data.get("effectiveFrom"), stops: [{ code: data.get("stopOneCode"), name: data.get("stopOneName"), stopOrder: 1, pickupTime: data.get("stopOneTime") || undefined }, { code: data.get("stopTwoCode"), name: data.get("stopTwoName"), stopOrder: 2, dropTime: data.get("stopTwoTime") || undefined }] }), "Route version created.")}>
          <label className="grid gap-1 text-sm">Vehicle<select name="vehicleId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select vehicle</option>{vehicles.filter((vehicle) => ["AVAILABLE", "ASSIGNED"].includes(vehicle.status)).map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.vehicleNo} · {vehicle.name}</option>)}</select></label><Input name="code" required placeholder="Route code" aria-label="Route code" /><Input name="name" required placeholder="Route name" aria-label="Route name" /><div className="flex flex-wrap gap-3 text-sm">{[[1,"Mon"],[2,"Tue"],[3,"Wed"],[4,"Thu"],[5,"Fri"],[6,"Sat"],[7,"Sun"]].map(([day,label]) => <label key={day} className="flex items-center gap-1"><input type="checkbox" name="serviceDays" value={day} defaultChecked={Number(day) <= 5} />{label}</label>)}</div><Input name="effectiveFrom" type="date" defaultValue={dateToday()} required aria-label="Effective from" /><p className="text-xs font-medium text-muted-foreground">Stop 1</p><Input name="stopOneCode" required placeholder="Stop code" aria-label="Stop 1 code" /><Input name="stopOneName" required placeholder="Stop name" aria-label="Stop 1 name" /><Input name="stopOneTime" type="time" aria-label="Stop 1 pickup time" /><p className="text-xs font-medium text-muted-foreground">Stop 2</p><Input name="stopTwoCode" required placeholder="Stop code" aria-label="Stop 2 code" /><Input name="stopTwoName" required placeholder="Stop name" aria-label="Stop 2 name" /><Input name="stopTwoTime" type="time" aria-label="Stop 2 drop time" /><Button type="submit" disabled={busy || vehicles.length === 0}>Create route</Button>
        </form></CardContent></Card>
      </div>}

      {section === "allocations" && <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Student allocations</CardTitle></CardHeader><CardContent><DataTable columns={allocationColumns} data={allocations} emptyTitle="No student allocations" emptyDescription="Allocate an eligible student to an active route and session." renderRowActions={(allocation) => <Button size="sm" variant="outline" disabled={busy || allocation.status !== "ACTIVE"} onClick={async () => { const reason = window.prompt("Reason for cancelling this allocation"); if (!reason?.trim()) return; setBusy(true); try { await api(`/api/v1/school/transport/allocations/${allocation.id}/cancel`, "POST", { reason }); setNotice("Transport allocation cancelled."); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Cancellation failed."); } finally { setBusy(false); } }}>Cancel</Button>} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Allocate student</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/transport/allocations", "POST", (data) => ({ studentId: data.get("studentId"), academicSessionId: data.get("academicSessionId"), routeId: data.get("routeId"), serviceMode: data.get("serviceMode"), pickupStopId: data.get("pickupStopId") || undefined, dropStopId: data.get("dropStopId") || undefined, effectiveFrom: data.get("effectiveFrom"), effectiveUntil: data.get("effectiveUntil") || undefined, idempotencyKey: crypto.randomUUID() }), "Student allocated to transport service.")}>
          <Input name="studentId" required placeholder="Existing student ID" aria-label="Student ID" /><Input name="academicSessionId" required placeholder="Academic session ID" aria-label="Academic session ID" /><select name="routeId" required defaultValue="" className="h-10 w-full rounded-md border bg-background px-3"><option value="" disabled>Select route</option>{routes.map((route) => <option key={route.id} value={route.id}>{route.code} · {route.name}</option>)}</select><select name="serviceMode" className="h-10 w-full rounded-md border bg-background px-3"><option value="BOTH">Pickup and drop</option><option value="PICKUP">Pickup only</option><option value="DROP">Drop only</option></select><select name="pickupStopId" defaultValue="" className="h-10 w-full rounded-md border bg-background px-3"><option value="">Select pickup stop</option>{routes.flatMap((route) => route.stops.map((stop) => <option key={stop.id} value={stop.id}>{route.code} · {stop.stop?.name ?? stop.stopId}</option>))}</select><select name="dropStopId" defaultValue="" className="h-10 w-full rounded-md border bg-background px-3"><option value="">Select drop stop</option>{routes.flatMap((route) => route.stops.map((stop) => <option key={`${stop.id}-drop`} value={stop.id}>{route.code} · {stop.stop?.name ?? stop.stopId}</option>))}</select><Input name="effectiveFrom" type="date" defaultValue={dateToday()} required aria-label="Service start" /><Input name="effectiveUntil" type="date" aria-label="Service end" /><Button type="submit" disabled={busy || routes.length === 0}>Create allocation</Button>
        </form><p className="mt-3 text-xs text-muted-foreground">The server verifies the student&apos;s active enrollment, stop membership, branch access, and capacity while the vehicle row is locked.</p></CardContent></Card>
      </div>}

      {section === "trips" && <div className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-2">
          <Card><CardHeader><CardTitle>Create daily trip</CardTitle></CardHeader><CardContent><form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void submit(event, "/api/v1/school/transport/trips", "POST", (data) => { const tripDate = String(data.get("tripDate")); return { routeId: data.get("routeId"), tripDate, direction: data.get("direction"), scheduledDepartAt: `${tripDate}T${data.get("scheduledTime")}:00.000Z`, driverEmployeeId: data.get("driverEmployeeId") || undefined, idempotencyKey: crypto.randomUUID() }; }, "Scheduled trip created.")}>
            <select name="routeId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select route</option>{routes.map((route) => <option key={route.id} value={route.id}>{route.code} · {route.name}</option>)}</select><Input name="tripDate" type="date" defaultValue={dateToday()} required aria-label="Trip date" /><select name="direction" className="h-10 rounded-md border bg-background px-3"><option value="PICKUP">Pickup</option><option value="DROP">Drop</option></select><Input name="scheduledTime" type="time" required aria-label="Scheduled departure time" /><Input name="driverEmployeeId" placeholder="Driver employee ID" aria-label="Driver employee ID" /><Button type="submit" disabled={busy || routes.length === 0}>Create trip</Button>
          </form></CardContent></Card>
          <Card><CardHeader><CardTitle>Trip passenger event</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, `/api/v1/school/transport/trips/${selectedTripId}/passengers`, "POST", (data) => ({ studentId: data.get("studentId"), stopId: data.get("stopId"), eventType: data.get("eventType"), reason: data.get("reason") || undefined, idempotencyKey: crypto.randomUUID() }), "Passenger event recorded for this trip.")}>
            <select value={selectedTripId || selectedTrip?.id || ""} onChange={(event) => setSelectedTripId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3"><option value="">Select trip</option>{trips.filter((trip) => trip.status === "IN_PROGRESS").map((trip) => <option key={trip.id} value={trip.id}>{trip.tripDate} · {routes.find((route) => route.id === trip.routeId)?.code} · {trip.direction}</option>)}</select><Input name="studentId" required placeholder="Allocated student ID" aria-label="Student ID" /><select name="stopId" required defaultValue="" className="h-10 w-full rounded-md border bg-background px-3"><option value="" disabled>Select route stop</option>{(routes.find((route) => route.id === selectedTrip?.routeId)?.stops ?? []).map((stop) => <option key={stop.id} value={stop.id}>{stop.stop?.name ?? stop.stopId}</option>)}</select><select name="eventType" className="h-10 w-full rounded-md border bg-background px-3"><option value="BOARDED">Boarded</option><option value="SCHOOL_BOARDED">Boarded at School (Drop)</option><option value="ARRIVED_AT_SCHOOL">Arrived at School</option><option value="HANDED_OVER">Verified Guardian Handover</option><option value="PICKUP_ABSENT">Absent from pickup</option><option value="GUARDIAN_UNAVAILABLE">Guardian Unavailable</option><option value="RETURNED_TO_SCHOOL">Returned to School</option><option value="DROPPED">Dropped off</option><option value="EXCEPTION">Exception requiring review</option></select><Input name="reason" placeholder="Reason (required for exception)" aria-label="Event reason" /><Button type="submit" disabled={busy || !selectedTripId}>Record event</Button>
          </form><p className="mt-3 text-xs text-muted-foreground">Bus attendance is a trip event; it does not represent classroom attendance or authorize child handover without guardian verification.</p></CardContent></Card>
        </div>
        <Card><CardHeader><CardTitle>Recent trips</CardTitle></CardHeader><CardContent><DataTable columns={tripColumns} data={trips} emptyTitle="No trip records" emptyDescription="Create a trip from an active route schedule." renderRowActions={(trip) => <div className="flex gap-2">{trip.status === "SCHEDULED" && <Button size="sm" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await api(`/api/v1/school/transport/trips/${trip.id}/status`, "PATCH", { status: "READY" }); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Trip update failed."); } finally { setBusy(false); } }}>Ready</Button>}{trip.status === "READY" && <Button size="sm" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await api(`/api/v1/school/transport/trips/${trip.id}/status`, "PATCH", { status: "IN_PROGRESS" }); setSelectedTripId(trip.id); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Trip update failed."); } finally { setBusy(false); } }}>Start</Button>}{trip.status === "IN_PROGRESS" && <Button size="sm" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await api(`/api/v1/school/transport/trips/${trip.id}/status`, "PATCH", { status: "COMPLETED" }); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Trip update failed."); } finally { setBusy(false); } }}>Complete</Button>}</div>} /></CardContent></Card>
      </div>}
      <TransportExtendedWebSections />
    </div>
  );
}
