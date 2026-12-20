"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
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
type Copy = {
  id: string;
  accessionNumber: string;
  barcode: string;
  status: string;
  condition: string;
  shelf: string | null;
  rack: string | null;
  edition: { id: string; editionLabel: string | null; title: { title: string } };
};
type Member = { id: string; membershipNo: string; memberType: string; status: string };
type Loan = {
  id: string;
  status: string;
  issuedAt: string;
  dueAt: string;
  returnedAt: string | null;
  member: { id: string; membershipNo: string; memberType: string };
  copy: { id: string; accessionNumber: string; barcode: string; edition: { title: { title: string } } };
};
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

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatFineQuote(amountMinor: string, currencyCode: string): string {
  try {
    const currencyFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: currencyCode });
    const fractionDigits = currencyFormat.resolvedOptions().maximumFractionDigits ?? 2;
    const base = 10 ** fractionDigits;
    return currencyFormat.format(Number(BigInt(amountMinor)) / base);
  } catch {
    return `${amountMinor} minor units ${currencyCode}`;
  }
}

export type LibraryPortalSectionKey =
  | "overview"
  | "catalog"
  | "copies"
  | "members"
  | "issue"
  | "returns"
  | "reservations"
  | "policies";

const navigation: Array<[LibraryPortalSectionKey, string, string]> = [
  ["overview", "/portal/library", "Overview"],
  ["catalog", "/portal/library/catalog", "Catalog"],
  ["copies", "/portal/library/copies", "Copies"],
  ["members", "/portal/library/members", "Members"],
  ["issue", "/portal/library/issue", "Issue & return"],
  ["reservations", "/portal/library/reservations", "Reservations"],
  ["policies", "/portal/library/policies", "Policies"],
];

export function BarcodeScannerInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [cameraMessage, setCameraMessage] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraRun = useRef<AbortController | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const releaseCamera = useCallback(() => {
    cameraRun.current?.abort();
    cameraRun.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);
  const closeCamera = useCallback(() => {
    releaseCamera();
    setScanning(false);
    setCameraMessage(null);
  }, [releaseCamera]);
  useEffect(() => {
    const onHidden = () => { if (document.hidden && cameraRun.current) closeCamera(); };
    window.addEventListener("pagehide", closeCamera);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("pagehide", closeCamera);
      document.removeEventListener("visibilitychange", onHidden);
      releaseCamera();
    };
  }, [closeCamera, releaseCamera]);

  const startCamera = useCallback(async () => {
    type BarcodeDetectorLike = {
      detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
    };
    type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;
    const detectorConstructor = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
    if (!window.isSecureContext || !detectorConstructor || !navigator.mediaDevices?.getUserMedia) {
      setCameraMessage("Camera scanning is unavailable in this browser. A USB scanner or manual barcode entry still works.");
      return;
    }
    const video = videoRef.current;
    if (cameraRun.current || !video) return;
    const run = new AbortController();
    cameraRun.current = run;
    setScanning(true);
    setCameraMessage("Waiting for camera permission…");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (run.signal.aborted) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();
      if (run.signal.aborted) return;
      const detector = new detectorConstructor();
      setCameraMessage("Camera active. Hold one code in view; scanning stops after the first match.");
      const deadline = Date.now() + 20_000;
      while (!run.signal.aborted && Date.now() < deadline) {
        const found = await detector.detect(video);
        if (run.signal.aborted) return;
        const code = found.find(({ rawValue }) => /^[a-zA-Z0-9._/-]{1,100}$/.test(rawValue.trim()))?.rawValue.trim();
        if (code) {
          onChange(code);
          setCameraMessage("Code scanned. Check the value before continuing.");
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 250));
      }
      if (!run.signal.aborted) setCameraMessage("No code was detected. Enter the barcode or try again.");
    } catch {
      if (!run.signal.aborted) setCameraMessage("The camera could not scan this code. Check permissions or enter the barcode.");
    } finally {
      if (cameraRun.current === run) {
        releaseCamera();
        setScanning(false);
      }
    }
  }, [onChange, releaseCamera]);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium" htmlFor="library-barcode">Book barcode</label>
      <div className="flex flex-wrap gap-2">
        <Input id="library-barcode" value={value} onChange={(event) => onChange(event.target.value)} autoComplete="off" placeholder="Scan with USB scanner or type barcode" />
        <Button type="button" variant="outline" onClick={scanning ? closeCamera : () => void startCamera()}>
          {scanning ? "Close camera" : "Use camera"}
        </Button>
      </div>
      <video ref={videoRef} muted playsInline hidden={!scanning} className="w-full max-w-sm rounded-md bg-black" aria-label="Book barcode camera preview" />
      {cameraMessage && <p className="text-xs text-muted-foreground" role="status">{cameraMessage}</p>}
    </div>
  );
}

export function LibraryPortalView({ section }: { section: LibraryPortalSectionKey }) {
  const [libraries, setLibraries] = useState<Library[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [copies, setCopies] = useState<Copy[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [selectedLibraryId, setSelectedLibraryId] = useState("");
  const [barcode, setBarcode] = useState("");
  const [condition, setCondition] = useState("GOOD");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const [libraryResult, bookResult, loanResult, overviewResult] = await Promise.all([
        api<{ libraries: Library[] }>("/api/v1/school/library/libraries"),
        api<{ books: Book[] }>("/api/v1/school/library/books?limit=100"),
        api<{ loans: Loan[] }>("/api/v1/school/library/loans?limit=100"),
        api<{ overview: Overview }>("/api/v1/school/library/overview"),
      ]);
      const nextLibraryId = selectedLibraryId || libraryResult.libraries[0]?.id || "";
      setLibraries(libraryResult.libraries);
      setBooks(bookResult.books);
      setLoans(loanResult.loans);
      setOverview(overviewResult.overview);
      setSelectedLibraryId(nextLibraryId);
      if (nextLibraryId) {
        const query = `?libraryId=${encodeURIComponent(nextLibraryId)}&limit=100`;
        const [copyResult, memberResult, reservationResult] = await Promise.all([
          api<{ copies: Copy[] }>(`/api/v1/school/library/copies${query}`),
          api<{ members: Member[] }>(`/api/v1/school/library/members${query}`),
          api<{ reservations: Reservation[] }>(`/api/v1/school/library/reservations${query}`),
        ]);
        setCopies(copyResult.copies);
        setMembers(memberResult.members);
        setReservations(reservationResult.reservations);
      } else {
        setCopies([]);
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
      const result = await api<Record<string, unknown>>(path, "POST", payload);
      const fineQuote = result?.fineQuote as { amountMinor?: string } | undefined;
      const currencyCode = typeof result?.currencyCode === "string" ? result.currencyCode : "";
      setNotice(
        fineQuote?.amountMinor !== undefined && currencyCode
          ? `${success} Overdue fine quote: ${formatFineQuote(fineQuote.amountMinor, currencyCode)}. This quote has not been posted as a financial charge.`
          : success,
      );
      if (path.endsWith("return-by-barcode")) setBarcode("");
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

  const bookColumns = useMemo(() => [
    {
      accessorKey: "title",
      header: "Title",
      cell: ({ row }: { row: { original: Book } }) => (
        <Link href={"/portal/library/catalog/" + encodeURIComponent(row.original.id)}
          className="font-medium text-primary underline-offset-4 hover:underline focus-visible:underline">
          {row.original.title}
        </Link>
      ),
    },
    { id: "authors", header: "Authors", accessorFn: (book: Book) => book.authors.map(({ author }) => author.name).join(", ") || "—" },
    { id: "editionCount", header: "Editions", accessorFn: (book: Book) => book.editions.length },
    { id: "isbn", header: "ISBN", accessorFn: (book: Book) => book.editions.map((edition) => edition.isbn13 ?? edition.isbn10).filter(Boolean).join(", ") || "—" },
  ], []);
  const copyColumns = useMemo(() => [
    { accessorKey: "accessionNumber", header: "Accession" },
    { id: "book", header: "Book", accessorFn: (copy: Copy) => `${copy.edition.title.title} ${copy.edition.editionLabel ?? ""}`.trim() },
    { accessorKey: "barcode", header: "Barcode" },
    { accessorKey: "shelf", header: "Shelf" },
    { accessorKey: "rack", header: "Rack" },
    { accessorKey: "status", header: "Status" },
  ], []);
  const loanColumns = useMemo(() => [
    { id: "member", header: "Member", accessorFn: (loan: Loan) => `${loan.member.membershipNo} · ${loan.member.memberType}` },
    { id: "book", header: "Book", accessorFn: (loan: Loan) => loan.copy.edition.title.title },
    { id: "accession", header: "Accession", accessorFn: (loan: Loan) => loan.copy.accessionNumber },
    { accessorKey: "issuedAt", header: "Issued", accessorFn: (loan: Loan) => new Date(loan.issuedAt).toLocaleDateString() },
    { accessorKey: "dueAt", header: "Due", accessorFn: (loan: Loan) => new Date(loan.dueAt).toLocaleDateString() },
    { accessorKey: "status", header: "Status" },
  ], []);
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

      {section === "catalog" && <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Book catalog</CardTitle></CardHeader><CardContent><DataTable columns={bookColumns} data={books} emptyTitle="No catalog titles" emptyDescription="Add a title and edition to start the library catalog." csvExport={{ filename: "library-catalog.csv", columns: [{ id: "title", header: "Title", value: (book) => book.title }, { id: "authors", header: "Authors", value: (book) => book.authors.map(({ author }) => author.name).join(", ") }, { id: "edition_count", header: "Editions", value: (book) => book.editions.length }] }} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Add title / edition</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submitForm(event, "/api/v1/school/library/books", (data) => ({ title: data.get("title"), authorNames: String(data.get("authors") ?? "").split(",").map((name) => name.trim()).filter(Boolean), publisherName: data.get("publisherName") || undefined, editionLabel: data.get("editionLabel") || undefined, isbn: data.get("isbn") || undefined, language: data.get("language") || undefined, recommendedGrade: data.get("recommendedGrade") || undefined }), "Catalog title created.")}>
          <Input name="title" required placeholder="Title" aria-label="Title" /><Input name="authors" placeholder="Authors, separated by commas" aria-label="Authors" /><Input name="publisherName" placeholder="Publisher" aria-label="Publisher" /><Input name="editionLabel" placeholder="Edition" aria-label="Edition" /><Input name="isbn" placeholder="ISBN-10 or ISBN-13" aria-label="ISBN" /><Input name="language" placeholder="Language" aria-label="Language" /><Input name="recommendedGrade" placeholder="Recommended grade" aria-label="Recommended grade" /><Button type="submit" disabled={busy}>Add to catalog</Button>
        </form></CardContent></Card>
      </div>}

      {section === "copies" && <div className="space-y-4">
        <Card><CardHeader><CardTitle>Register physical copy</CardTitle></CardHeader><CardContent><form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" onSubmit={(event) => void submitForm(event, "/api/v1/school/library/copies", (data) => ({ libraryId: selectedLibraryId, editionId: data.get("editionId"), accessionNumber: data.get("accessionNumber"), barcode: data.get("barcode"), shelf: data.get("shelf") || undefined, rack: data.get("rack") || undefined, purchasedAt: data.get("purchasedAt") || undefined }), "Physical copy registered.")}>
          <select name="editionId" required className="h-10 rounded-md border bg-background px-3" defaultValue=""><option value="" disabled>Select edition</option>{books.flatMap((book) => book.editions.map((edition) => <option key={edition.id} value={edition.id}>{book.title} · {edition.editionLabel ?? "Edition"}</option>))}</select><Input name="accessionNumber" required placeholder="Accession number" aria-label="Accession number" /><Input name="barcode" required placeholder="Unique barcode" aria-label="Barcode" /><Input name="shelf" placeholder="Shelf" aria-label="Shelf" /><Input name="rack" placeholder="Rack" aria-label="Rack" /><Input name="purchasedAt" type="date" aria-label="Purchase date" /><Button type="submit" disabled={busy || !selectedLibraryId}>Register copy</Button>
        </form></CardContent></Card>
        <Card><CardHeader><CardTitle>Physical copy register</CardTitle></CardHeader><CardContent><DataTable columns={copyColumns} data={copies} emptyTitle="No copies in this library" emptyDescription="Register copies with unique accession numbers and barcodes." csvExport={{ filename: "library-copies.csv", columns: [{ id: "accession", header: "Accession", value: (copy) => copy.accessionNumber }, { id: "title", header: "Title", value: (copy) => copy.edition.title.title }, { id: "barcode", header: "Barcode", value: (copy) => copy.barcode }, { id: "status", header: "Status", value: (copy) => copy.status }] }} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Print copy labels</CardTitle></CardHeader><CardContent><p className="mb-3 text-sm text-muted-foreground">Print accession and barcode text labels for the selected library. Connect a supported printer or save as PDF from the browser print dialog.</p><Button type="button" variant="outline" onClick={() => window.print()} disabled={!copies.length}>Print visible copy register</Button><div className="sr-only print:not-sr-only">{copies.map((copy) => <p key={copy.id}>{copy.edition.title.title} · {copy.accessionNumber} · {copy.barcode}</p>)}</div></CardContent></Card>
      </div>}

      {section === "members" && <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Library members</CardTitle></CardHeader><CardContent><DataTable columns={[{ accessorKey: "membershipNo", header: "Membership" }, { accessorKey: "memberType", header: "Type" }, { accessorKey: "status", header: "Status" }]} data={members} emptyTitle="No members" emptyDescription="Register an existing student or employee identity as a library member." /></CardContent></Card>
        <Card><CardHeader><CardTitle>Register member</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submitForm(event, "/api/v1/school/library/members", (data) => { const studentId = String(data.get("studentId") ?? "").trim(); const employeeId = String(data.get("employeeId") ?? "").trim(); return { libraryId: selectedLibraryId, ...(studentId ? { studentId, memberType: "STUDENT" } : { employeeId, memberType: String(data.get("memberType")) }), membershipNo: data.get("membershipNo"), validFrom: data.get("validFrom"), validUntil: data.get("validUntil") || undefined }; }, "Library membership registered.")}>
          <Input name="membershipNo" required placeholder="Membership number" aria-label="Membership number" /><Input name="studentId" placeholder="Existing student ID" aria-label="Existing student ID" /><Input name="employeeId" placeholder="Existing employee ID" aria-label="Existing employee ID" /><select name="memberType" className="h-10 w-full rounded-md border bg-background px-3" defaultValue="TEACHER"><option value="TEACHER">Teacher</option><option value="STAFF">Staff</option></select><Input name="validFrom" type="date" defaultValue={today()} required aria-label="Valid from" /><Input name="validUntil" type="date" aria-label="Valid until" /><Button type="submit" disabled={busy || !selectedLibraryId}>Register member</Button>
        </form><p className="mt-3 text-xs text-muted-foreground">Use exactly one existing student or employee ID. This does not create a new login.</p></CardContent></Card>
      </div>}

      {section === "issue" && <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card><CardHeader><CardTitle>Issue a book</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submitForm(event, "/api/v1/school/library/loans/issue", (data) => ({ memberId: data.get("memberId"), copyId: data.get("copyId"), idempotencyKey: crypto.randomUUID() }), "Book issued; due date and active loan are shown in circulation.")}>
          <label className="grid gap-1 text-sm">Member<select name="memberId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select member</option>{members.filter((member) => member.status === "ACTIVE").map((member) => <option key={member.id} value={member.id}>{member.membershipNo} · {member.memberType}</option>)}</select></label><label className="grid gap-1 text-sm">Available or reserved copy<select name="copyId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select copy</option>{copies.filter((copy) => ["AVAILABLE", "RESERVED"].includes(copy.status)).map((copy) => <option key={copy.id} value={copy.id}>{copy.accessionNumber} · {copy.edition.title.title} · {copy.status}</option>)}</select></label><Button type="submit" disabled={busy}>Confirm issue</Button>
        </form><p className="mt-3 text-xs text-muted-foreground">The server rechecks membership status, active-loan count, policy, branch access, and copy availability in a transaction.</p></CardContent></Card>
        <Card><CardHeader><CardTitle>Return a book</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submitForm(event, "/api/v1/school/library/loans/return-by-barcode", (data) => ({ barcode: data.get("barcode"), condition: data.get("condition") }), "Book return recorded; any overdue charge is shown as a quote for review.")}>
          <BarcodeScannerInput value={barcode} onChange={setBarcode} /><input type="hidden" name="barcode" value={barcode} /><label className="grid gap-1 text-sm">Returned condition<select name="condition" value={condition} onChange={(event) => setCondition(event.target.value)} className="h-10 rounded-md border bg-background px-3"><option value="NEW">New</option><option value="GOOD">Good</option><option value="FAIR">Fair</option><option value="DAMAGED">Damaged</option></select></label><Button type="submit" disabled={busy || !barcode}>Record return</Button>
        </form><p className="mt-3 text-xs text-muted-foreground">A damaged copy stays unavailable. Return does not automatically post or collect a fine.</p></CardContent></Card>
        <Card className="xl:col-span-2"><CardHeader><CardTitle>Recent loans</CardTitle></CardHeader><CardContent><DataTable columns={loanColumns} data={loans} emptyTitle="No loans recorded" emptyDescription="Issued and returned books will appear here." csvExport={{ filename: "library-loans.csv", columns: [{ id: "member", header: "Member", value: (loan) => loan.member.membershipNo }, { id: "book", header: "Book", value: (loan) => loan.copy.edition.title.title }, { id: "accession", header: "Accession", value: (loan) => loan.copy.accessionNumber }, { id: "due", header: "Due", value: (loan) => loan.dueAt }, { id: "status", header: "Status", value: (loan) => loan.status }] }} /></CardContent></Card>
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
