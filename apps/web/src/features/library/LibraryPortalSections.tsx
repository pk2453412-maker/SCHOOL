"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { BookOpen, LibraryBig, PackagePlus, RotateCcw } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, Input, InlineAlert } from "@arclivo/ui";

type Library = { id: string; code: string; name: string; branchId: string | null };
type Book = {
  id: string;
  title: string;
  subtitle: string | null;
  authors: Array<{ author: { name: string } }>;
  editions: Array<{
    id: string;
    editionLabel: string | null;
    isbn10: string | null;
    isbn13: string | null;
    category: { name: string } | null;
  }>;
};
type Member = { id: string; membershipNo: string; memberType: string; status: string };
type Reservation = {
  id: string;
  status: string;
  createdAt: string;
  readyUntil: string | null;
  member: { id: string; membershipNo: string; memberType: string };
  edition: { id: string; editionLabel: string | null; title: { title: string } };
  copy: { id: string; accessionNumber: string; barcode: string } | null;
  library: { id: string; name: string };
};
type Overview = {
  libraries: number;
  copies: number;
  availableCopies: number;
  activeLoans: number;
  overdueLoans: number;
  readyReservations: number;
};

type ApiResponse = { data?: Record<string, unknown>; error?: { message?: string } };

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = (await response.json()) as ApiResponse;
  if (!response.ok) throw new Error(result.error?.message ?? "The library request could not be completed.");
  return result.data as T;
}

export type LibraryPortalSectionKey =
  | "overview"
  | "catalog"
  | "copies"
  | "members"
  | "reservations"
  | "policies";

const navigation: Array<[LibraryPortalSectionKey | "issue", string, string]> = [
  ["overview", "/portal/library", "Overview"],
  ["catalog", "/portal/library/catalog", "Catalog"],
  ["copies", "/portal/library/copies", "Copies"],
  ["members", "/portal/library/members", "Members"],
  ["issue", "/portal/library/issue", "Issue & return"],
  ["reservations", "/portal/library/reservations", "Reservations"],
  ["policies", "/portal/library/policies", "Policies"],
];

export function LibraryPortalView({ section }: { section: LibraryPortalSectionKey }) {
  const [libraries, setLibraries] = useState<Library[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [selectedLibraryId, setSelectedLibraryId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const [libraryResult, bookResult, overviewResult] = await Promise.all([
        api<{ libraries: Library[] }>("/api/v1/school/library/libraries"),
        api<{ books: Book[] }>("/api/v1/school/library/books?limit=100"),
        api<{ overview: Overview }>("/api/v1/school/library/overview"),
      ]);
      const nextLibraryId = selectedLibraryId || libraryResult.libraries[0]?.id || "";
      setLibraries(libraryResult.libraries);
      setBooks(bookResult.books);
      setOverview(overviewResult.overview);
      setSelectedLibraryId(nextLibraryId);
      if (nextLibraryId) {
        const query = `?libraryId=${encodeURIComponent(nextLibraryId)}&limit=100`;
        const [memberResult, reservationResult] = await Promise.all([
          api<{ members: Member[] }>(`/api/v1/school/library/members${query}`),
          api<{ reservations: Reservation[] }>(`/api/v1/school/library/reservations${query}`),
        ]);
        setMembers(memberResult.members);
        setReservations(reservationResult.reservations);
      } else {
        setMembers([]);
        setReservations([]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load library records.");
    }
  }, [selectedLibraryId]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  async function submit(path: string, payload: unknown, success: string, form?: HTMLFormElement) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api(path, "POST", payload);
      setNotice(success);
      form?.reset();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The action could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitForm(event: FormEvent<HTMLFormElement>, path: string, buildPayload: (data: FormData) => unknown, success: string) {
    event.preventDefault();
    const form = event.currentTarget;
    await submit(path, buildPayload(new FormData(form)), success, form);
  }

  const reservationColumns = useMemo(() => [
    { id: "position", header: "Queued", accessorFn: (reservation: Reservation) => new Date(reservation.createdAt).toLocaleDateString() },
    { id: "book", header: "Book", accessorFn: (reservation: Reservation) => `${reservation.edition.title.title} ${reservation.edition.editionLabel ?? ""}`.trim() },
    { id: "member", header: "Member", accessorFn: (reservation: Reservation) => `${reservation.member.membershipNo} · ${reservation.member.memberType}` },
    { accessorKey: "status", header: "Status" },
  ], []);

  return (
    <div className="min-w-0 space-y-6 p-4 md:p-6 [&_select]:min-w-0 [&_select]:max-w-full">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">School operations</p>
          <h1 className="text-2xl font-semibold tracking-tight">Library</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Catalog, physical copies, memberships, circulation, and reservations for the selected library.</p>
        </div>
        <Button variant="outline" onClick={() => void refresh()} disabled={busy}><RotateCcw className="mr-2 size-4" />Refresh</Button>
      </header>

      <nav aria-label="Library sections" className="flex gap-2 overflow-x-auto border-b pb-3 text-sm">
        {navigation.map(([key, href, label]) => (
          <Link key={key} href={href} aria-current={section === key ? "page" : undefined} className={`whitespace-nowrap rounded-md px-3 py-2 ${section === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
            {label}
          </Link>
        ))}
      </nav>

      {error && <InlineAlert variant="destructive" title="Library request failed">{error}</InlineAlert>}
      {notice && <InlineAlert variant="success" title="Library updated">{notice}</InlineAlert>}

      <div className="flex flex-wrap items-end gap-3">
        <label className="grid w-full min-w-0 gap-1 text-sm font-medium sm:w-64" htmlFor="library-select">Current library
          <select id="library-select" className="h-10 rounded-md border bg-background px-3" value={selectedLibraryId} onChange={(event) => setSelectedLibraryId(event.target.value)}>
            <option value="">Select a library</option>
            {libraries.map((library) => <option key={library.id} value={library.id}>{library.name} · {library.code}</option>)}
          </select>
        </label>
        {section === "overview" && overview && <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {[["Libraries", overview.libraries], ["Physical copies", overview.copies], ["Available", overview.availableCopies], ["Active loans", overview.activeLoans], ["Overdue", overview.overdueLoans], ["Ready reservations", overview.readyReservations]].map(([label, value]) => <Card key={label}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></CardContent></Card>)}
        </div>}
      </div>

      {section === "overview" && <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><LibraryBig className="size-4" />Catalog and copies</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground">Add bibliographic titles once, then register each physical copy with its own accession number and barcode.</CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><BookOpen className="size-4" />Circulation desk</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground">Issue and return books against an active membership. Loan and copy updates are committed together in the database.</CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><PackagePlus className="size-4" />Reservation queue</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground">Offer a returned available copy to the oldest eligible waiting reservation.</CardContent></Card>
        <Card className="md:col-span-3"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"><span><Badge variant="outline">Library slice</Badge> Fine amounts are returned as policy-based quotes; financial posting and digital lending are not enabled here.</span><Link className="font-medium text-primary underline-offset-4 hover:underline" href="/portal">School portal</Link></CardContent></Card>
      </div>}

      {section === "reservations" && <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Reservation queue</CardTitle></CardHeader><CardContent><DataTable columns={reservationColumns} data={reservations} emptyTitle="No reservations" emptyDescription="Queue reservations for a member when a book is unavailable." renderRowActions={(reservation) => <Button size="sm" variant="outline" disabled={busy || !["WAITING", "READY"].includes(reservation.status)} onClick={() => void submit(`/api/v1/school/library/reservations/${reservation.id}/cancel`, {}, "Reservation cancelled; the next eligible member is offered the copy when applicable.")}>Cancel</Button>} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Reserve edition</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submitForm(event, "/api/v1/school/library/reservations", (data) => ({ memberId: data.get("memberId"), libraryId: selectedLibraryId, editionId: data.get("editionId"), idempotencyKey: crypto.randomUUID() }), "Reservation added to the queue.")}>
          <label className="grid gap-1 text-sm">Member<select name="memberId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select member</option>{members.map((member) => <option key={member.id} value={member.id}>{member.membershipNo} · {member.memberType}</option>)}</select></label><label className="grid gap-1 text-sm">Book edition<select name="editionId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select edition</option>{books.flatMap((book) => book.editions.map((edition) => <option key={edition.id} value={edition.id}>{book.title} · {edition.editionLabel ?? "Edition"}</option>))}</select></label><Button type="submit" disabled={busy || !selectedLibraryId}>Place reservation</Button>
        </form></CardContent></Card>
      </div>}

      {section === "policies" && <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Configure borrowing policy</CardTitle></CardHeader><CardContent><form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void submitForm(event, "/api/v1/school/library/policies", (data) => ({ libraryId: selectedLibraryId, memberType: data.get("memberType"), maxLoans: Number(data.get("maxLoans")), loanDays: Number(data.get("loanDays")), maxRenewals: Number(data.get("maxRenewals")), graceDays: Number(data.get("graceDays")), reservationHoldHours: Number(data.get("reservationHoldHours")), fineMinorPerDay: String(data.get("fineMinorPerDay")) }), "Circulation policy saved.")}>
          <select name="memberType" className="h-10 rounded-md border bg-background px-3"><option value="STUDENT">Student</option><option value="TEACHER">Teacher</option><option value="STAFF">Other employee</option></select><Input name="maxLoans" type="number" min="1" max="100" defaultValue="2" aria-label="Maximum loans" /><Input name="loanDays" type="number" min="1" max="365" defaultValue="14" aria-label="Loan duration in days" /><Input name="maxRenewals" type="number" min="0" max="20" defaultValue="2" aria-label="Maximum renewals" /><Input name="graceDays" type="number" min="0" max="365" defaultValue="0" aria-label="Grace days" /><Input name="reservationHoldHours" type="number" min="1" max="720" defaultValue="48" aria-label="Reservation hold hours" /><Input name="fineMinorPerDay" inputMode="numeric" defaultValue="0" aria-label="Fine per day in minor currency units" /><Button type="submit" disabled={busy || !selectedLibraryId}>Save policy</Button>
        </form></CardContent></Card>
        <Card><CardHeader><CardTitle>Policy and charge note</CardTitle></CardHeader><CardContent className="space-y-3 text-sm text-muted-foreground"><p>Circulation limits are checked at issue time and renewal limits are enforced server-side. Fine values use integer minor currency units from the school currency.</p><p>Returned-book charges remain an informational quote in this slice. They do not create a fee invoice, accounting journal, or a paid/outstanding balance.</p></CardContent></Card>
      </div>}
    </div>
  );
}
