"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, InlineAlert, Input } from "@arclivo/ui";

type Hostel = { id: string; code: string; name: string; branchId: string | null; approvedCapacity: number; status: string; genderPolicy: string };
type Bed = { id: string; code: string; status: string };
type Room = { id: string; hostelId: string; buildingName: string; floorName: string | null; roomNumber: string; approvedOccupancy: number; beds: Bed[] };
type Allocation = { id: string; hostelId: string; roomId: string; bedId: string; studentId: string; academicSessionId: string; status: string; effectiveFrom: string; effectiveUntil: string | null };
type LeaveRequest = { id: string; allocationId: string; studentId: string; guardianRelationshipId: string; reason: string; destination: string; departureAt: string; returnBy: string; status: string; guardianAuthorizedAt: string | null };
type GatePass = { id: string; leaveRequestId: string; passNumber: string; pickupPersonName: string; validUntil: string; status: string };
type HostelSection = "overview" | "hostels" | "rooms" | "residents" | "attendance" | "leave" | "gatepasses";
type ApiResult = { data?: Record<string, unknown>; error?: { message?: string } };

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const result = (await response.json()) as ApiResult;
  if (!response.ok) throw new Error(result.error?.message ?? "Hostel request failed.");
  return result.data as T;
}

function today() { return new Date().toISOString().slice(0, 10); }
function generatedKey() { return crypto.randomUUID(); }

export function HostelPortalView({ section }: { section: HostelSection }) {
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [passes, setPasses] = useState<GatePass[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const [hostelData, roomData, allocationData] = await Promise.all([
        api<{ hostels: Hostel[] }>("/api/v1/school/hostel/hostels?limit=100"),
        api<{ rooms: Room[] }>("/api/v1/school/hostel/rooms?limit=100"),
        api<{ allocations: Allocation[] }>("/api/v1/school/hostel/allocations?limit=100"),
      ]);
      setHostels(hostelData.hostels);
      setRooms(roomData.rooms);
      setAllocations(allocationData.allocations);

      const [leaveRes, passRes] = await Promise.allSettled([
        api<{ requests: LeaveRequest[] }>("/api/v1/school/hostel/leave-requests?limit=100"),
        api<{ passes: GatePass[] }>("/api/v1/school/hostel/gate-passes?limit=100"),
      ]);
      if (leaveRes.status === "fulfilled") setLeaveRequests(leaveRes.value.requests);
      else if (section === "leave") throw leaveRes.reason;
      if (passRes.status === "fulfilled") setPasses(passRes.value.passes);
      else if (section === "gatepasses") throw passRes.reason;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load authorized hostel records.");
    }
  }, [section]);

  useEffect(() => { void Promise.resolve().then(refresh); }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>, path: string, method: string, payload: (data: FormData) => unknown, success: string) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true); setError(null); setNotice(null);
    try {
      await api(path, method, payload(new FormData(form)));
      form.reset(); setNotice(success); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Hostel update failed."); }
    finally { setBusy(false); }
  }

  const roomColumns = useMemo(() => [
    { accessorKey: "buildingName", header: "Building" },
    { accessorKey: "floorName", header: "Floor" },
    { accessorKey: "roomNumber", header: "Room" },
    { accessorKey: "approvedOccupancy", header: "Approved beds" },
    { id: "beds", header: "Bed status", accessorFn: (room: Room) => `${room.beds.filter((bed) => bed.status === "AVAILABLE").length} available / ${room.beds.length}` },
  ], []);
  const allocationColumns = useMemo(() => [
    { accessorKey: "studentId", header: "Student record" },
    { id: "bed", header: "Bed", accessorFn: (allocation: Allocation) => rooms.flatMap((room) => room.beds.map((bed) => ({ ...bed, room }))).find((entry) => entry.id === allocation.bedId)?.room.roomNumber ?? allocation.bedId },
    { accessorKey: "academicSessionId", header: "Academic session" },
    { accessorKey: "effectiveFrom", header: "From", accessorFn: (allocation: Allocation) => new Date(allocation.effectiveFrom).toLocaleDateString() },
    { accessorKey: "status", header: "Status" },
  ], [rooms]);
  const leaveColumns = useMemo(() => [
    { accessorKey: "studentId", header: "Student record" },
    { accessorKey: "destination", header: "Destination" },
    { accessorKey: "reason", header: "Reason" },
    { accessorKey: "departureAt", header: "Departure", accessorFn: (request: LeaveRequest) => new Date(request.departureAt).toLocaleString() },
    { id: "guardian", header: "Guardian authorization", accessorFn: (request: LeaveRequest) => request.guardianAuthorizedAt ? "Authorized" : "Waiting" },
  ], []);
  const passColumns = useMemo(() => [
    { accessorKey: "passNumber", header: "Pass number" },
    { accessorKey: "pickupPersonName", header: "Authorized pickup person" },
    { accessorKey: "validUntil", header: "Valid until", accessorFn: (pass: GatePass) => new Date(pass.validUntil).toLocaleString() },
    { accessorKey: "status", header: "Status" },
  ], []);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header>
        <p className="text-sm text-muted-foreground">School operations</p>
        <h1 className="text-2xl font-semibold tracking-tight">Hostel</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage residential capacity, room assignments, attendance, guardian-authorized leave, and gate-pass checks.</p>
      </header>
      <nav aria-label="Hostel sections" className="flex gap-2 overflow-x-auto border-b pb-3 text-sm">
        {[["overview", "/portal/hostel", "Overview"], ["hostels", "/portal/hostel/hostels", "Hostels"], ["rooms", "/portal/hostel/rooms", "Rooms & beds"], ["residents", "/portal/hostel/residents", "Residents"], ["attendance", "/portal/hostel/attendance", "Attendance"], ["leave", "/portal/hostel/leave", "Leave"], ["gatepasses", "/portal/hostel/gate-passes", "Gate passes"]].map(([key, href, label]) => <Link key={key} href={href} aria-current={section === key ? "page" : undefined} className={`whitespace-nowrap rounded-md px-3 py-2 ${section === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{label}</Link>)}
      </nav>
      {error && <InlineAlert variant="destructive" title="Hostel request failed">{error}</InlineAlert>}
      {notice && <InlineAlert variant="success" title="Hostel updated">{notice}</InlineAlert>}

      {section === "overview" && <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader><CardTitle>Hostels loaded</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{hostels.length}</p><p className="mt-1 text-sm text-muted-foreground">Authorized result window, capped at 100.</p></CardContent></Card>
        <Card><CardHeader><CardTitle>Residents loaded</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{allocations.filter((allocation) => allocation.status === "ACTIVE").length}</p><p className="mt-1 text-sm text-muted-foreground">Active allocations in the fetched result window.</p></CardContent></Card>
        <Card><CardHeader><CardTitle>Pending leave</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{leaveRequests.filter((request) => request.status === "PENDING").length}</p><p className="mt-1 text-sm text-muted-foreground">Pending requests in the fetched 100 record window.</p></CardContent></Card>
        <Card className="md:col-span-3"><CardContent className="p-4 text-sm text-muted-foreground">Mess plans, hostel fees, complaints, scheduled inspections, and checkout clearance are not implemented in this slice.</CardContent></Card>
      </div>}

      {section === "hostels" && <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Hostel register</CardTitle></CardHeader><CardContent><DataTable columns={[
          { accessorKey: "code", header: "Code" }, { accessorKey: "name", header: "Hostel" }, { accessorKey: "genderPolicy", header: "Accommodation" }, { accessorKey: "approvedCapacity", header: "Approved capacity" }, { accessorKey: "status", header: "Status" },
        ]} data={hostels} emptyTitle="No hostels configured" emptyDescription="Create the approved residential spaces for this school." /></CardContent></Card>
        <Card><CardHeader><CardTitle>Add hostel</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/hostel/hostels", "POST", (data) => ({ code: data.get("code"), name: data.get("name"), accommodationCategory: data.get("accommodationCategory"), genderPolicy: data.get("genderPolicy"), approvedCapacity: Number(data.get("approvedCapacity")) }), "Hostel added.")}>
          <Input name="code" required placeholder="Hostel code" aria-label="Hostel code" /><Input name="name" required placeholder="Hostel name" aria-label="Hostel name" /><Input name="accommodationCategory" defaultValue="GENERAL" placeholder="Accommodation category" aria-label="Accommodation category" /><label className="grid gap-1 text-sm">Resident group<select name="genderPolicy" className="h-10 rounded-md border bg-background px-3"><option value="BOYS">Boys</option><option value="GIRLS">Girls</option><option value="MIXED">Mixed</option></select></label><Input name="approvedCapacity" type="number" min="1" max="5000" required placeholder="Approved total beds" aria-label="Approved total beds" /><Button type="submit" disabled={busy}>Create hostel</Button>
        </form></CardContent></Card>
      </div>}

      {section === "rooms" && <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Rooms and beds</CardTitle></CardHeader><CardContent><DataTable columns={roomColumns} data={rooms} emptyTitle="No rooms in scope" emptyDescription="Add rooms with individual bed codes to track bed availability." /></CardContent></Card>
        <Card><CardHeader><CardTitle>Add room and beds</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/hostel/rooms", "POST", (data) => ({ hostelId: data.get("hostelId"), buildingName: data.get("buildingName"), floor: data.get("floor") || undefined, code: data.get("code"), capacity: Number(data.get("capacity")), bedCodes: String(data.get("bedCodes")).split(/[\n,]+/).map((value) => value.trim()).filter(Boolean) }), "Room and bed register added.")}>
          <label className="grid gap-1 text-sm">Hostel<select name="hostelId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select hostel</option>{hostels.map((hostel) => <option key={hostel.id} value={hostel.id}>{hostel.name}</option>)}</select></label><Input name="buildingName" defaultValue="Main Building" required placeholder="Building" aria-label="Building" /><Input name="floor" placeholder="Floor" aria-label="Floor" /><Input name="code" required placeholder="Room number" aria-label="Room number" /><Input name="capacity" type="number" min="1" max="100" required placeholder="Approved beds" aria-label="Approved beds" /><label className="grid gap-1 text-sm">Bed codes<textarea name="bedCodes" required rows={3} className="rounded-md border bg-background p-2" placeholder="B01, B02, B03" /></label><p className="text-xs text-muted-foreground">Bed count must exactly match approved occupancy.</p><Button type="submit" disabled={busy || hostels.length === 0}>Create room</Button>
        </form></CardContent></Card>
      </div>}

      {(section === "residents" || section === "attendance") && <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Resident allocations</CardTitle></CardHeader><CardContent><DataTable columns={allocationColumns} data={allocations} emptyTitle="No residents allocated" emptyDescription="Assign enrolled students to beds with effective dates." renderRowActions={(allocation) => <div className="flex flex-wrap gap-2">{section === "attendance" && allocation.status === "ACTIVE" && <><Button size="sm" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await api("/api/v1/school/hostel/attendance", "POST", { allocationId: allocation.id, attendanceAt: today(), status: "PRESENT" }); setNotice("Resident marked present."); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Attendance update failed."); } finally { setBusy(false); } }}>Present</Button><Button size="sm" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await api("/api/v1/school/hostel/attendance", "POST", { allocationId: allocation.id, attendanceAt: today(), status: "ABSENT" }); setNotice("Resident marked absent."); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Attendance update failed."); } finally { setBusy(false); } }}>Absent</Button></>}</div>} /></CardContent></Card>
        {section === "residents" && <Card><CardHeader><CardTitle>Allocate a resident</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/hostel/allocations", "POST", (data) => ({ studentId: data.get("studentId"), academicSessionId: data.get("academicSessionId"), bedId: data.get("bedId"), effectiveFrom: data.get("effectiveFrom"), effectiveUntil: data.get("effectiveUntil") || undefined, idempotencyKey: generatedKey() }), "Resident allocated.")}>
          <Input name="studentId" required placeholder="Student record ID" aria-label="Student record ID" /><Input name="academicSessionId" required placeholder="Academic session ID" aria-label="Academic session ID" /><label className="grid gap-1 text-sm">Available bed<select name="bedId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select bed</option>{rooms.flatMap((room) => room.beds.filter((bed) => ["AVAILABLE", "RESERVED"].includes(bed.status)).map((bed) => <option key={bed.id} value={bed.id}>{room.buildingName} · {room.roomNumber} · {bed.code}</option>))}</select></label><Input name="effectiveFrom" type="date" defaultValue={today()} required aria-label="Allocation start date" /><Input name="effectiveUntil" type="date" aria-label="Allocation end date" /><Button type="submit" disabled={busy}>Allocate bed</Button>
        </form></CardContent></Card>}
      </div>}

      {section === "leave" && <Card><CardHeader><CardTitle>Guardian-authorized leave requests</CardTitle></CardHeader><CardContent><DataTable columns={leaveColumns} data={leaveRequests} emptyTitle="No leave requests" emptyDescription="Parent or guardian leave requests appear here after authorization." renderRowActions={(request) => request.status === "PENDING" ? <div className="flex gap-2"><Button size="sm" disabled={busy || !request.guardianAuthorizedAt} onClick={async () => { setBusy(true); try { await api(`/api/v1/school/hostel/leave-requests/${request.id}/decision`, "PATCH", { decision: "APPROVED" }); setNotice("Leave approved."); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Leave decision failed."); } finally { setBusy(false); } }}>Approve</Button><Button size="sm" variant="outline" disabled={busy} onClick={async () => { const reason = window.prompt("Reason for rejecting this request"); if (!reason?.trim()) return; setBusy(true); try { await api(`/api/v1/school/hostel/leave-requests/${request.id}/decision`, "PATCH", { decision: "REJECTED", reason }); setNotice("Leave rejected."); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Leave decision failed."); } finally { setBusy(false); } }}>Reject</Button></div> : <Badge variant="outline">{request.status}</Badge>} /></CardContent></Card>}

      {section === "gatepasses" && <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Resident gate passes</CardTitle></CardHeader><CardContent><DataTable columns={passColumns} data={passes} emptyTitle="No gate passes" emptyDescription="Create a gate pass from an approved guardian-authorized leave request." renderRowActions={(pass) => <div className="flex gap-2">{pass.status === "APPROVED" && <Button size="sm" disabled={busy} onClick={async () => { const name = window.prompt("Enter the pickup person's name after checking their identity"); if (!name?.trim()) return; setBusy(true); try { await api(`/api/v1/school/hostel/gate-passes/${pass.id}/release`, "POST", { verifiedPickupPersonName: name, pickupIdentityConfirmed: true }); setNotice("Gate pass released after the pickup identity check."); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Gate pass release failed."); } finally { setBusy(false); } }}>Verify & release</Button>}{pass.status === "RELEASED" && <Button size="sm" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await api(`/api/v1/school/hostel/gate-passes/${pass.id}/return`, "POST"); setNotice("Resident return recorded."); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Resident return failed."); } finally { setBusy(false); } }}>Record return</Button>}</div>} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Create approved pass</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/hostel/gate-passes", "POST", (data) => { const request = leaveRequests.find((item) => item.id === data.get("leaveRequestId")); if (!request) throw new Error("Select a pending leave request."); return { leaveRequestId: request.id, studentId: request.studentId, guardianAuthorizationId: request.guardianRelationshipId, pickupGuardianRelationshipId: data.get("pickupGuardianRelationshipId") || undefined, pickupPersonName: data.get("pickupPersonName"), purpose: data.get("purpose"), expectedReturnAt: new Date(String(data.get("expectedReturnAt"))).toISOString(), idempotencyKey: generatedKey() }; }, "Gate pass created.")}>
          <label className="grid gap-1 text-sm">Approved request<select name="leaveRequestId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select approved leave</option>{leaveRequests.filter((request) => request.status === "APPROVED").map((request) => <option key={request.id} value={request.id}>{request.studentId} · {new Date(request.departureAt).toLocaleString()}</option>)}</select></label><Input name="pickupPersonName" required placeholder="Pickup person's full name" aria-label="Pickup person's full name" /><Input name="pickupGuardianRelationshipId" placeholder="Pickup guardian relationship ID (optional)" aria-label="Pickup guardian relationship ID" /><Input name="purpose" required placeholder="Gate pass purpose" aria-label="Gate pass purpose" /><label className="grid gap-1 text-sm">Expected return time<input name="expectedReturnAt" type="datetime-local" required className="h-10 rounded-md border bg-background px-3" /></label><p className="text-xs text-muted-foreground">The pickup name must match a verified guardian authorized for the student.</p><Button type="submit" disabled={busy || leaveRequests.filter((request) => request.status === "APPROVED").length === 0}>Create gate pass</Button>
        </form></CardContent></Card>
      </div>}
    </div>
  );
}
