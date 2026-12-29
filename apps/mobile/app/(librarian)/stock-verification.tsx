import React, { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState, AppButton, AppHeader, AppScreen, AppText, ConfirmationDialog, EmptyState, ListRow, ListSkeleton,
  SectionHeader, SelectInput, StatusIndicator, SurfaceGroup, TextInputField,
} from "@/design-system";
import { LibraryScanner } from "@/features/librarian/LibraryScanner";
import { invalidateLibrary, libraryDate, libraryPath, useLibraries, useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryOffline } from "@/features/librarian/use-library-offline";
import { useLibraryLocale } from "@/features/librarian/library-locale";

interface Item {
  accessionNumber: string;
  title: string;
  actualRack?: string;
  actualShelf?: string;
}
interface Review {
  summary: Record<string, number>;
  knownLost?:Item[];
  verified: Item[];
  unverifiedOnLoan: Item[];
  missingPending: Item[];
  locationMismatches: Item[];
  damagedInScope: Item[];
  unknownCodes: string[];
  duplicateScans: string[];
}
interface Session {
  id: string;
  createdAt: string;
  sessionTitle: string;
  expectedCount: number;
  verifiedCount: number;
  pendingCount: number;
  mismatchCount: number;
  unknownCount: number;
}
const countLabels: Record<string, string> = {
  knownLostCount:"Already lost",expectedCount: "Expected copies", verifiedCount: "Verified copies", onLoanCount: "On loan",
  pendingCount: "Pending", mismatchCount: "Location mismatches", unknownCount: "Unknown codes",
  duplicateScanCount: "Repeated scans", damagedCount: "Damage in scope",
};

export default function LibrarianStockVerificationScreen() {
  const { t, language } = useLibraryLocale();
  const { view, manage, scope } = useLibraryAccess();
  const offline = useLibraryOffline();
  const queryClient = useQueryClient();
  const libraries = useLibraries();
  const options = libraries.data?.libraries ?? [];
  const [selected, setSelected] = useState("");
  const libraryId = options.find((item) => item.id === selected)?.id ?? options[0]?.id;
  const [name, setName] = useState("");
  const [rack, setRack] = useState("");
  const [shelf, setShelf] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const history = useQuery({
    queryKey: ["library-mobile", ...scope, "stock-history", libraryId],
    queryFn: ({ signal }) => mobileApi.get<{ sessions: Session[] }>(buildQueryPath(libraryPath + "/stock-verification", { libraryId }), { signal }),
    enabled: view && Boolean(libraryId),
  });

  async function reconcile(commitAudit: boolean) {
    if (offline || !libraryId || lock.current || saved || name.trim().length < 2 || !codes.length || (commitAudit && !review)) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const report = await mobileApi.post<Review>(libraryPath + "/stock-verification", {
        libraryId, sessionTitle: name.trim(), rackScope: rack.trim() || undefined,
        shelfScope: shelf.trim() || undefined, scannedCodes: codes, commitAudit,
      });
      setReview(report);
      if (commitAudit) {
        setSaved(true);
        invalidateLibrary(queryClient);
      }
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
      lock.current = false;
      setConfirmation(false);
    }
  }

  return <AppScreen header={<AppHeader title={t("Stock verification")} showBack />}
    refreshing={history.isRefetching} onRefresh={libraryId ? () => void history.refetch() : undefined}>
    {offline ? <StatusIndicator label={t("Offline. Reconnect to review and save stock observations.")} tone="warning" /> : null}
    {!view ? <EmptyState title={t("Library access unavailable")} /> : <>
      {libraries.isLoading ? <ListSkeleton rows={3} /> : null}
      {libraries.isError ? <ApiQueryErrorState error={libraries.error} onRetry={() => void libraries.refetch()} /> : null}
      {libraries.isSuccess && !libraryId ? <EmptyState title={t("Library access unavailable")} /> : null}
      {libraryId ? <SelectInput label={t("Select library")} value={libraryId} options={options.map((library) => ({ label: library.name, value: library.id }))}
        onSelect={(id) => {
          if (lock.current || id === libraryId) return;
          setSelected(id); setCodes([]); setReview(null); setSaved(false); setError(null);
        }} /> : null}
      {manage && libraryId ? <>
        {!review ? <>
          <TextInputField label={t("Session name")} value={name} onChangeText={setName} maxLength={160} />
          <TextInputField label={t("Rack")} value={rack} onChangeText={setRack} maxLength={80} />
          <TextInputField label={t("Shelf")} value={shelf} onChangeText={setShelf} maxLength={80} />
          <LibraryScanner kind="copy" busy={busy} continuous onCode={(code) => {
            if (!lock.current) setCodes((previous) => previous.length < 2000 ? [...previous, code] : previous);
          }} />
          <AppText variant="body" accessibilityLiveRegion="polite">{t("Scanned observations")} · {codes.length}{codes.length ? " · " + codes.at(-1) : ""}</AppText>
          {codes.length ? <AppButton variant="outline" label={t("Remove last scan")} disabled={busy} onPress={() => setCodes((previous) => previous.slice(0, -1))} /> : null}
          <AppButton label={t("Review discrepancies")} loading={busy} disabled={offline || name.trim().length < 2 || !codes.length}
            onPress={() => void reconcile(false)} />
        </> : <>
          <SectionHeader title={name} />
          <SurfaceGroup>{Object.entries(review.summary).map(([key, value]) => <ListRow key={key} title={t(countLabels[key] ?? key)}
            trailing={<AppText variant="bodyMedium" tabular>{value}</AppText>} />)}</SurfaceGroup>
          {([["Location mismatches", review.locationMismatches], ["Pending", review.missingPending],
            ["Already lost",review.knownLost??[]],["On loan", review.unverifiedOnLoan], ["Damage in scope", review.damagedInScope]] as const).map(([label, items]) =>
            items.length ? <React.Fragment key={label}><SectionHeader title={t(label)} />
              <SurfaceGroup>{items.map((item) => <ListRow key={item.accessionNumber} title={item.title}
                subtitle={[item.accessionNumber, item.actualRack, item.actualShelf].filter(Boolean).join(" · ")} />)}</SurfaceGroup>
            </React.Fragment> : null)}
          {([["Unknown codes", review.unknownCodes], ["Repeated scans", review.duplicateScans]] as const).map(([label, values]) =>
            values.length ? <React.Fragment key={label}><SectionHeader title={t(label)} />
              <SurfaceGroup>{values.map((value) => <ListRow key={value} title={value} />)}</SurfaceGroup>
            </React.Fragment> : null)}
          {saved ? <StatusIndicator label={t("Verification saved")} tone="success" /> :
            <AppButton label={t("Save verification")} onPress={() => setConfirmation(true)} loading={busy} disabled={offline} />}
          <AppButton variant="outline" label={t(saved ? "New verification" : "Record another observation")} disabled={busy} onPress={() => {
            setReview(null); setError(null);
            if (saved) { setSaved(false); setCodes([]); setName(""); }
          }} />
        </>}
      </> : null}
      {error ? <ApiQueryErrorState error={error} /> : null}
      <SectionHeader title={t("Verification history")} />
      {history.isLoading ? <ListSkeleton rows={3} /> : null}
      {history.isError ? <ApiQueryErrorState error={history.error} onRetry={() => void history.refetch()} /> : null}
      {history.isSuccess && !history.data.sessions.length ? <EmptyState title={t("No matching library records")} /> : null}
      {history.data?.sessions.length ? <SurfaceGroup>
        {history.data.sessions.map((session, i, rows) => <ListRow key={session.id} title={session.sessionTitle}
          subtitle={[libraryDate(session.createdAt, language), t("Verified copies") + " " + session.verifiedCount + "/" + session.expectedCount,
            t("Pending") + " " + session.pendingCount, t("Location mismatches") + " " + session.mismatchCount].join(" · ")}
          showDivider={i < rows.length - 1} />)}
      </SurfaceGroup> : null}
    </>}
    <ConfirmationDialog visible={confirmation} title={t("Save verification")} message={name}
      confirmLabel={t("Confirm")} cancelLabel={t("Cancel")} busy={busy}
      onConfirm={() => void reconcile(true)} onCancel={() => { if (!lock.current) setConfirmation(false); }} />
  </AppScreen>;
}
