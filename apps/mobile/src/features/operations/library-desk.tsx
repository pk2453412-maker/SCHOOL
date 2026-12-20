import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, RotateCcw } from "lucide-react-native";
import { buildQueryPath, createIdempotencyKey, MOBILE_ENDPOINTS, type MobileQrVerificationResult } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { BarcodeScanner } from "@/components/forms/media-security-widgets";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  SearchInput,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { useAppLocale } from "@/localization/i18n";
import { invalidateLibrary } from "@/features/librarian/library-api";

interface LibraryOverview {
  libraries: number;
  copies: number;
  availableCopies: number;
  activeLoans: number;
  overdueLoans: number;
  readyReservations: number;
}
interface LibraryOption { id: string; code: string; name: string; }
interface MemberRow { id: string; membershipNo: string; memberType: string; status: string; }
interface CopyRow { id: string; barcode: string; accessionNumber: string; edition?: { title?: { title?: string } | null; editionLabel?: string | null } | null; }
interface LoanRow { id: string; status: string; dueAt: string; member?: { membershipNo?: string } | null; copy?: { barcode?: string; edition?: { title?: { title?: string } | null } | null } | null; }
interface ReservationRow { id: string; status: string; createdAt?: string; member?: { membershipNo?: string } | null; edition?: { title?: { title?: string } | null } | null; }
interface BookRow { id: string; title: string; authors?: Array<{ author?: { name?: string } }>; editions?: Array<{ id: string; editionLabel?: string | null; publisherName?: string | null }>; }

type LibraryTab = "OVERVIEW" | "ISSUE" | "RETURN" | "LOANS" | "RESERVATIONS" | "CATALOG";
const COPY_CONDITIONS = [
  { label: "New", value: "NEW" },
  { label: "Good", value: "GOOD" },
  { label: "Fair", value: "FAIR" },
  { label: "Damaged", value: "DAMAGED" },
];

export function LibraryDesk({ reservationsOnly = false }: { reservationsOnly?: boolean } = {}) {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const permissions = new Set(bootstrap?.capabilities.permissions ?? []);
  const canIssue = permissions.has("library.issue") || (!reservationsOnly && permissions.has("library.manage_books"));
  const canReturn = permissions.has("library.return") || canIssue;
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<LibraryTab>(reservationsOnly ? "RESERVATIONS" : "OVERVIEW");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [libraryId, setLibraryId] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [memberId, setMemberId] = useState("");
  const [copyId, setCopyId] = useState("");
  const [returnBarcode, setReturnBarcode] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [condition, setCondition] = useState("");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogFilter, setCatalogFilter] = useState("");
  const [resMemberId, setResMemberId] = useState("");
  const [resEditionId, setResEditionId] = useState("");

  const overviewQ = useQuery({
    queryKey: ["ops-library-overview", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ overview: LibraryOverview }>("/api/v1/school/library/overview", { signal }),
    enabled: tab === "OVERVIEW",
  });
  const librariesQ = useQuery({
    queryKey: ["ops-library-libraries", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ libraries: LibraryOption[] }>("/api/v1/school/library/libraries", { signal }),
    enabled: (tab === "ISSUE" || tab === "RESERVATIONS") && canIssue,
  });
  const libraries = librariesQ.data?.libraries ?? [];
  const effectiveLibraryId = libraryId || libraries[0]?.id || "";

  const membersQ = useQuery({
    queryKey: ["ops-library-members", bootstrap?.school.id, effectiveLibraryId, memberSearch, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ members: MemberRow[] }>(
        buildQueryPath("/api/v1/school/library/members", {
          libraryId: effectiveLibraryId,
          membershipNo: memberSearch.trim() || undefined,
          limit: 20,
        }),
        { signal },
      ),
    enabled: (tab === "ISSUE" || tab === "RESERVATIONS") && canIssue && Boolean(effectiveLibraryId),
  });
  const copiesQ = useQuery({
    queryKey: ["ops-library-copies", bootstrap?.school.id, effectiveLibraryId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ copies: CopyRow[] }>(
        buildQueryPath("/api/v1/school/library/copies", {
          libraryId: effectiveLibraryId,
          status: "AVAILABLE",
          limit: 50,
        }),
        { signal },
      ),
    enabled: tab === "ISSUE" && canIssue && Boolean(effectiveLibraryId),
  });
  const loansQ = useQuery({
    queryKey: ["ops-library-loans", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ loans: LoanRow[] }>("/api/v1/school/library/loans?status=ACTIVE&limit=25", { signal }),
    enabled: tab === "LOANS",
  });
  const reservationsQ = useQuery({
    queryKey: ["ops-library-reservations", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ reservations: ReservationRow[] }>("/api/v1/school/library/reservations?limit=25", { signal }),
    enabled: tab === "RESERVATIONS",
  });
  const booksQ = useQuery({
    queryKey: ["ops-library-books", bootstrap?.school.id, epoch, catalogFilter],
    queryFn: ({ signal }) =>
      mobileApi.get<{ books: BookRow[] }>(
        buildQueryPath("/api/v1/school/library/books", { search: catalogFilter || undefined, limit: 50 }),
        { signal },
      ),
    enabled: tab === "CATALOG" || (tab === "RESERVATIONS" && canIssue),
  });

  const issueM = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/library/loans/issue", {
        memberId,
        copyId,
        idempotencyKey: createIdempotencyKey("lib-issue"),
      }),
    onSuccess: () => {
      setToast({ text: "Book issued.", tone: "success" });
      setCopyId("");
      void queryClient.invalidateQueries({ queryKey: ["ops-library-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["ops-library-loans"] });
      void queryClient.invalidateQueries({ queryKey: ["ops-library-copies"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const returnM = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/library/loans/return-by-barcode", {
        barcode: returnBarcode.trim(),
        condition,
      }),
    onSuccess: () => {
      setToast({ text: "Book returned.", tone: "success" });
      setReturnBarcode("");
      setCondition("");
      void queryClient.invalidateQueries({ queryKey: ["ops-library-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["ops-library-loans"] });
      void queryClient.invalidateQueries({ queryKey: ["ops-library-copies"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const lookupCopy = useMutation({
    mutationFn: (rawContent: string) => mobileApi.post<MobileQrVerificationResult>(
      MOBILE_ENDPOINTS.verifyQr, { rawContent, expectedKind: "LIBRARY_COPY" },
    ),
    onSuccess: (result) => {
      const barcode = result.record?.barcode;
      if (result.kind === "LIBRARY_COPY" && result.verified && typeof barcode === "string") {
        setReturnBarcode(barcode);
        setScannerOpen(false);
        return;
      }
      setToast({ text: t("No matching library copy"), tone: "error" });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const renewM = useMutation({
    mutationFn: (loanId: string) =>
      mobileApi.post(`/api/v1/school/library/loans/${encodeURIComponent(loanId)}/renew`, {
        idempotencyKey: createIdempotencyKey("lib-renew"),
      }),
    onSuccess: () => {
      setToast({ text: "Loan renewed.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["ops-library-loans"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const reserveM = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/library/reservations", {
        libraryId: effectiveLibraryId,
        memberId: resMemberId,
        editionId: resEditionId,
        idempotencyKey: createIdempotencyKey("lib-reserve"),
      }),
    onSuccess: () => {
      setToast({ text: "Reservation created.", tone: "success" });
      setResMemberId("");
      setResEditionId("");
      void queryClient.invalidateQueries({ queryKey: ["ops-library-reservations"] });
      void queryClient.invalidateQueries({ queryKey: ["ops-library-overview"] });
      if (reservationsOnly) invalidateLibrary(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const cancelReservationM = useMutation({
    mutationFn: (reservationId: string) =>
      mobileApi.post(`/api/v1/school/library/reservations/${encodeURIComponent(reservationId)}/cancel`, {}),
    onSuccess: () => {
      setToast({ text: "Reservation cancelled.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["ops-library-reservations"] });
      if (reservationsOnly) invalidateLibrary(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const tabs = useMemo(() => {
    if (reservationsOnly) return [];
    const base: Array<{ key: LibraryTab; label: string }> = [{ key: "OVERVIEW", label: "Overview" }, { key: "CATALOG", label: "Catalog" }, { key: "RESERVATIONS", label: "Reservations" }];
    if (canIssue) base.splice(1, 0, { key: "ISSUE", label: "Issue" }, { key: "LOANS", label: "Loans" });
    if (canReturn) base.splice(1, 0, { key: "RETURN", label: "Return" });
    return base;
  }, [canIssue, canReturn, reservationsOnly]);

  const selectedMember = (membersQ.data?.members ?? []).find((m) => m.id === memberId);
  const selectedCopy = (copiesQ.data?.copies ?? []).find((c) => c.id === copyId);
  const overview = overviewQ.data?.overview;
  const editionOptions = (booksQ.data?.books ?? []).flatMap((book) =>
    (book.editions ?? []).map((edition) => ({
      label: `${book.title}${edition.editionLabel ? ` · ${edition.editionLabel}` : ""}`,
      value: edition.id,
    })),
  );

  return (
    <View style={{ gap: spacing.md }}>
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {tabs.map((item) => (
            <FilterChip key={item.key} label={item.label} selected={tab === item.key} onPress={() => {
              setScannerOpen(false);
              setTab(item.key);
            }} />
        ))}
      </ScrollView>

      {tab === "OVERVIEW" ? (
        overviewQ.isLoading ? <ListSkeleton rows={3} /> : overviewQ.isError ? (
          <ApiQueryErrorState error={overviewQ.error} onRetry={() => void overviewQ.refetch()} />
        ) : !overview ? <EmptyState title="No library summary available" /> : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile label="Available copies" value={overview.availableCopies} hint={`${overview.copies} total copies`} tone="success" />
            <MetricTile label="Active loans" value={overview.activeLoans} hint={`${overview.overdueLoans} overdue`} tone={overview.overdueLoans > 0 ? "warning" : "primary"} />
            <MetricTile label="Ready reservations" value={overview.readyReservations} hint={`${overview.libraries} libraries`} tone="accent" />
          </View>
        )
      ) : null}

      {tab === "ISSUE" && canIssue ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Issue a book" />
          <SelectInput
            label="Library"
            value={effectiveLibraryId}
            options={libraries.map((l) => ({ label: `${l.name} (${l.code})`, value: l.id }))}
            onSelect={(value) => { setLibraryId(value); setMemberId(""); setCopyId(""); }}
          />
          <SearchInput value={memberSearch} onChangeText={setMemberSearch} placeholder="Search member number" />
          {membersQ.isLoading ? <ListSkeleton rows={2} /> : membersQ.isError ? (
            <ApiQueryErrorState error={membersQ.error} onRetry={() => void membersQ.refetch()} />
          ) : (membersQ.data?.members ?? []).length === 0 ? (
            <EmptyState title="No library members found" />
          ) : (
            <SurfaceGroup>
              {(membersQ.data?.members ?? []).slice(0, 8).map((member, idx, arr) => (
                <ListRow
                  key={member.id}
                  title={member.membershipNo}
                  subtitle={`${member.memberType} • ${member.status}`}
                  trailing={memberId === member.id ? <StatusIndicator label="Selected" tone="success" showIcon={false} /> : undefined}
                  showChevron={memberId !== member.id}
                  showDivider={idx < arr.length - 1}
                  onPress={() => setMemberId(member.id)}
                />
              ))}
            </SurfaceGroup>
          )}
          <SectionHeader title="Available copies" />
          {copiesQ.isLoading ? <ListSkeleton rows={2} /> : copiesQ.isError ? (
            <ApiQueryErrorState error={copiesQ.error} onRetry={() => void copiesQ.refetch()} />
          ) : (copiesQ.data?.copies ?? []).length === 0 ? (
            <EmptyState title="No copies available" />
          ) : (
            <SurfaceGroup>
              {(copiesQ.data?.copies ?? []).slice(0, 12).map((copy, idx, arr) => (
                <ListRow
                  key={copy.id}
                  title={copy.edition?.title?.title ?? copy.accessionNumber}
                  subtitle={`${copy.barcode}${copy.edition?.editionLabel ? ` • ${copy.edition.editionLabel}` : ""}`}
                  leading={<BookOpen size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={copyId === copy.id ? <StatusIndicator label="Selected" tone="success" showIcon={false} /> : undefined}
                  showChevron={copyId !== copy.id}
                  showDivider={idx < arr.length - 1}
                  onPress={() => setCopyId(copy.id)}
                />
              ))}
            </SurfaceGroup>
          )}
          <AppText variant="micro" tone="secondary">
            {selectedMember ? `Member: ${selectedMember.membershipNo}` : "Select a member"} · {selectedCopy ? `Copy: ${selectedCopy.barcode}` : "Select a copy"}
          </AppText>
          <AppButton
            label="Confirm issue"
            loading={issueM.isPending}
            disabled={!effectiveLibraryId || !memberId || !copyId || issueM.isPending}
            onPress={() => { setToast(null); issueM.mutate(); }}
          />
        </View>
      ) : null}

      {tab === "RETURN" && canReturn ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Return by barcode" />
          <TextInputField label="Copy barcode" value={returnBarcode} onChangeText={setReturnBarcode} maxLength={100} />
          <AppButton
            label={t(scannerOpen ? "Close scanner" : "Scan copy barcode")}
            variant="outline"
            disabled={lookupCopy.isPending || returnM.isPending}
            onPress={() => { setToast(null); setScannerOpen(!scannerOpen); }}
          />
          {scannerOpen ? (
            <BarcodeScanner onCodeScanned={(code) => lookupCopy.mutate(code)} busy={lookupCopy.isPending} />
          ) : null}
          <SelectInput label="Copy condition" value={condition} options={COPY_CONDITIONS} onSelect={setCondition} />
          <AppButton
            label="Return copy"
            loading={returnM.isPending}
            disabled={!returnBarcode.trim() || !condition || returnM.isPending}
            onPress={() => { setToast(null); returnM.mutate(); }}
          />
        </View>
      ) : null}

      {tab === "LOANS" && canIssue ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Active loans" />
          {loansQ.isLoading ? <ListSkeleton rows={3} /> : loansQ.isError ? (
            <ApiQueryErrorState error={loansQ.error} onRetry={() => void loansQ.refetch()} />
          ) : (loansQ.data?.loans ?? []).length === 0 ? <EmptyState title="No active loans" /> : (
            <SurfaceGroup>
              {(loansQ.data?.loans ?? []).map((loan, idx, arr) => (
                <ListRow
                  key={loan.id}
                  title={loan.copy?.edition?.title?.title ?? loan.copy?.barcode ?? "Library copy"}
                  subtitle={`${loan.member?.membershipNo ?? "Member"} • due ${loan.dueAt.slice(0, 10)}`}
                  trailing={
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <StatusIndicator label={loan.status} tone={new Date(loan.dueAt) < new Date() ? "warning" : "info"} showIcon={false} />
                      <AppButton label="Renew" compact variant="outline" loading={renewM.isPending} disabled={renewM.isPending} onPress={() => renewM.mutate(loan.id)} />
                    </View>
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "RESERVATIONS" ? (
        <View style={{ gap: spacing.sm }}>
          {canIssue ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="New reservation" />
              <SelectInput
                label="Library"
                value={effectiveLibraryId}
                options={libraries.map((l) => ({ label: `${l.name} (${l.code})`, value: l.id }))}
                onSelect={(value) => { setLibraryId(value); setResMemberId(""); }}
              />
              <SearchInput value={memberSearch} onChangeText={setMemberSearch} placeholder="Search member number" />
              {(membersQ.data?.members ?? []).length > 0 ? (
                <SurfaceGroup>
                  {(membersQ.data?.members ?? []).slice(0, 6).map((member, idx, arr) => (
                    <ListRow
                      key={member.id}
                      title={member.membershipNo}
                      subtitle={`${member.memberType} • ${member.status}`}
                      trailing={resMemberId === member.id ? <StatusIndicator label="Selected" tone="success" showIcon={false} /> : undefined}
                      showChevron={resMemberId !== member.id}
                      showDivider={idx < arr.length - 1}
                      onPress={() => setResMemberId(member.id)}
                    />
                  ))}
                </SurfaceGroup>
              ) : null}
              <SelectInput label="Book edition" value={resEditionId} options={editionOptions} onSelect={setResEditionId} />
              <AppButton
                label="Reserve book"
                loading={reserveM.isPending}
                disabled={!effectiveLibraryId || !resMemberId || !resEditionId || reserveM.isPending}
                onPress={() => { setToast(null); reserveM.mutate(); }}
              />
            </View>
          ) : null}
          <SectionHeader title="Reservations" />
          {reservationsQ.isLoading ? <ListSkeleton rows={3} /> : reservationsQ.isError ? (
            <ApiQueryErrorState error={reservationsQ.error} onRetry={() => void reservationsQ.refetch()} />
          ) : (reservationsQ.data?.reservations ?? []).length === 0 ? <EmptyState title="No reservations" /> : (
            <SurfaceGroup>
              {(reservationsQ.data?.reservations ?? []).map((res, idx, arr) => (
                <ListRow
                  key={res.id}
                  title={res.edition?.title?.title ?? "Reserved title"}
                  subtitle={res.member?.membershipNo ?? "Member"}
                  trailing={canIssue && (res.status === "PENDING" || res.status === "READY") ? (
                    <AppButton label="Cancel" compact variant="outline" loading={cancelReservationM.isPending} disabled={cancelReservationM.isPending} onPress={() => cancelReservationM.mutate(res.id)} />
                  ) : <StatusIndicator label={res.status} tone={res.status === "READY" ? "success" : "neutral"} showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "CATALOG" ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Catalog" />
          <SearchInput value={catalogSearch} onChangeText={setCatalogSearch} placeholder="Search title, author or ISBN" />
          <AppButton label="Search" variant="secondary" onPress={() => setCatalogFilter(catalogSearch.trim())} />
          {booksQ.isLoading ? <ListSkeleton rows={4} /> : booksQ.isError ? (
            <ApiQueryErrorState error={booksQ.error} onRetry={() => void booksQ.refetch()} />
          ) : (booksQ.data?.books ?? []).length === 0 ? <EmptyState title="No library books found" /> : (
            <SurfaceGroup>
              {(booksQ.data?.books ?? []).map((book, idx, arr) => (
                <ListRow
                  key={book.id}
                  title={book.title}
                  subtitle={[book.authors?.map((a) => a.author?.name).filter(Boolean).join(", "), book.editions?.[0]?.publisherName].filter(Boolean).join(" • ") || undefined}
                  leading={<BookOpen size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab !== "RETURN" && canReturn ? (
        <AppButton
          label="Open scanner for return"
          variant="outline"
          icon={<RotateCcw size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          onPress={() => setTab("RETURN")}
        />
      ) : null}
    </View>
  );
}
