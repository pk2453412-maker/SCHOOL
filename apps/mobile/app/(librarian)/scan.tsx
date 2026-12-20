import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  AppButton, AppHeader, AppScreen, AppText, ApiQueryErrorState, ConfirmationDialog, EmptyState,
  FilterChip, ListRow, ListSkeleton, SectionHeader, SelectInput, StatusIndicator, SurfaceGroup, TextInputField, useAppTheme,
} from "@/design-system";
import { LibraryScanner } from "@/features/librarian/LibraryScanner";
import { MemberPicker } from "@/features/librarian/MemberPicker";
import { useLibraryLocale } from "@/features/librarian/library-locale";
import {
  copyConditions, invalidateLibrary, libraryDate, libraryPath, lookupCopy, memberDetail, useLibraryAccess,
  type CopyCondition, type CopyLookup,
} from "@/features/librarian/library-api";
import { useLibraryOffline } from "@/features/librarian/use-library-offline";

const labels = {
  copy: "Find copy", isbn: "ISBN", issue: "Issue book", return: "Return book",
  renew: "Renew loan", lost: "Mark lost", damage: "Report damage",
} as const;
type Mode = keyof typeof labels;
type WriteMode = Exclude<Mode, "copy" | "isbn">;
const successLabels: Record<WriteMode, string> = {
  issue: "Book issued", return: "Book returned", renew: "Loan renewed", lost: "Loss recorded", damage: "Damage recorded",
};
const modes: Mode[] = ["copy", "isbn", "issue", "return", "renew", "lost", "damage"];

export default function LibrarianScanScreen() {
  const { mode, barcode } = useLocalSearchParams<{ mode?: Mode; barcode?: string }>();
  const access = useLibraryAccess();
  const { t } = useLibraryLocale();

  function permitted(value: Mode) {
    if (value === "issue" || value === "renew") return access.issue;
    if (value === "return" || value === "lost") return access.returns;
    if (value === "damage") return access.manage;
    return true;
  }
  const options = modes.filter(permitted);
  const initialMode = mode && options.includes(mode) ? mode : "copy";
  return (
    <AppScreen header={<AppHeader title={t("Scan")} />}>
      {access.view ? <ScanDesk key={JSON.stringify([access.scope, initialMode, barcode])}
        initialMode={initialMode} initialBarcode={barcode} modes={options}
      /> : <EmptyState title={t("Library access unavailable")} description={t("Ask your school administrator to verify your library access.")} />}
    </AppScreen>
  );
}

function ScanDesk({ initialMode, initialBarcode, modes: options }: { initialMode: Mode; initialBarcode?: string; modes: Mode[] }) {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t, language } = useLibraryLocale();
  const { scope } = useLibraryAccess();
  const offline = useLibraryOffline();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [result, setResult] = useState<CopyLookup | null>(null);
  const [memberId, setMemberId] = useState("");
  const [condition, setCondition] = useState<CopyCondition | "">("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const issueKey = useRef("");
  const memberLibrary = useRef("");
  const [error, setError] = useState<unknown>(null);
  const [confirm, setConfirm] = useState(false);
  const [receipt, setReceipt] = useState<{ title: string; dueAt?: string; quote?: string; currency?: string } | null>(null);
  const [scannerKey, setScannerKey] = useState(0);
  const member = useQuery({
    queryKey: ["library-mobile", ...scope, "member", memberId],
    queryFn: ({ signal }) => memberDetail(memberId, signal),
    enabled: Boolean(memberId),
  });
  const selectedMember = member.data?.member;
  const eligibility = member.data?.eligibility;
  const copy = result?.copy;
  const loan = result?.activeLoan;
  const history = useQuery({
    queryKey: ["library-mobile", ...scope, "copy-history", copy?.id],
    queryFn: ({ signal }) => mobileApi.get<{ copy: { loans: {
      id: string; memberName: string; status: string; dueAt: string; returnedAt?: string | null;
    }[] } }>(libraryPath + "/copies/" + encodeURIComponent(copy?.id ?? ""), { signal }),
    enabled: mode === "copy" && Boolean(copy),
  });

  function resetCopy() {
    setResult(null);
    setCondition("");
    setNotes("");
    setError(null);
    setReceipt(null);
    setScannerKey((key) => key + 1);
    issueKey.current = "";
  }

  async function lookup(code: string) {
    if (lock.current) return;
    if (mode === "isbn") {
      router.push({ pathname: "/(librarian)/catalog", params: { q: code } } as unknown as Href);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const found = await lookupCopy(code);
      if (memberLibrary.current !== found.copy.libraryId) setMemberId("");
      setResult(found);
    } catch (caught) {
      setError(caught);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    if (initialBarcode) void lookup(initialBarcode);
    // A new route barcode remounts the desk. Switching modes must not repeat the lookup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const needsLoan = mode === "return" || mode === "renew" || mode === "lost";
  const unavailable = (mode === "issue" && copy?.status !== "AVAILABLE") ||
    (mode === "damage" && copy && !["AVAILABLE", "RESERVED", "DAMAGED", "UNDER_REPAIR"].includes(copy.status));
  const today = new Date().toISOString().slice(0, 10);
  const memberBlocked = Boolean(selectedMember && (
    selectedMember.status !== "ACTIVE" || selectedMember.validFrom > today ||
    (selectedMember.validUntil && selectedMember.validUntil < today) || eligibility?.remainingCapacity === 0
  ));
  const canConfirm = Boolean(!offline && copy && !unavailable && (!needsLoan || loan) &&
    (mode !== "return" || condition) && (mode !== "issue" || (selectedMember && !memberBlocked)));

  async function commit() {
    if (!copy || !canConfirm || lock.current || mode === "copy" || mode === "isbn") return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const loanPath = libraryPath + "/loans/" + loan?.id;
    try {
      let info: NonNullable<typeof receipt> = { title: successLabels[mode] };
      if (mode === "issue" && selectedMember) {
        issueKey.current ||= createIdempotencyKey("library-mobile-issue");
        const response = await mobileApi.post<{ loan: { dueAt: string } }>(libraryPath + "/loans/issue", {
          memberId: selectedMember.id, copyId: copy.id, idempotencyKey: issueKey.current,
        });
        info = { ...info, dueAt: response.loan.dueAt };
      } else if (mode === "return") {
        const response = await mobileApi.post<{ fineQuote: { amountMinor: string }; currencyCode: string }>(loanPath + "/return", { condition });
        info = { ...info, quote: response.fineQuote.amountMinor, currency: response.currencyCode };
      } else if (mode === "renew") {
        const response = await mobileApi.post<{ loan: { dueAt: string } }>(loanPath + "/renew", { expectedDueAt: loan?.dueAt });
        info = { ...info, dueAt: response.loan.dueAt };
      } else if (mode === "lost") {
        await mobileApi.post(loanPath + "/mark-lost", { notes: notes.trim() || undefined });
      } else if (mode === "damage") {
        await mobileApi.patch(libraryPath + "/copies/" + copy.id, { status: "DAMAGED", condition: "DAMAGED", reason: notes.trim() || undefined });
      }
      setReceipt(info);
    } catch (caught) {
      setError(caught);
    } finally {
      // A timeout can follow an already committed write. Refresh everything that may have changed.
      invalidateLibrary(queryClient);
      setBusy(false);
      setConfirm(false);
      lock.current = false;
    }
  }

  return (
    <>
      {offline ? <StatusIndicator label={t("Offline. Reconnect to verify or save circulation.")} tone="warning" /> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {options.map((option) => <FilterChip key={option} label={t(labels[option])} selected={mode === option} onPress={() => {
          if (lock.current || option === mode) return;
          setMode(option);
          setMemberId("");
          resetCopy();
        }} />)}
      </View>

      {!copy ? <LibraryScanner key={scannerKey} busy={busy || offline} kind={mode === "isbn" ? "isbn" : "copy"} onCode={lookup} /> : null}
      {error ? <ApiQueryErrorState error={error} /> : null}

      {copy ? <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
        <AppText variant="sectionTitle">{copy.title}</AppText>
        <AppText variant="body" tone="secondary">{[copy.accessionNumber, copy.barcode, copy.libraryName, copy.rack, copy.shelf].filter(Boolean).join(" · ")}</AppText>
        <StatusIndicator label={t(copy.status)} tone={copy.status === "AVAILABLE" ? "success" : "warning"} />
        <AppText variant="body">{t("Copy condition")} · {t(copy.condition)}</AppText>
        {loan ? <AppText variant="body">{loan.memberName} · {loan.membershipNo} · {t("Due date")} {libraryDate(loan.dueAt, language)}</AppText> : null}
      </SurfaceGroup> : null}

      {receipt ? <>
        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
          <StatusIndicator label={t(receipt.title)} tone="success" />
          {receipt.dueAt ? <AppText variant="body">{t("Due date")} · {libraryDate(receipt.dueAt, language)}</AppText> : null}
          {receipt.quote !== undefined ? <AppText variant="body">{t("Fine quote")} · {receipt.currency} {formatMinor(receipt.quote)}</AppText> : null}
        </SurfaceGroup>
        <AppButton label={t("Scan another")} onPress={resetCopy} />
      </> : null}

      {copy && !receipt ? <>
        {mode === "copy" ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {options.filter((next) => next === "issue" ? copy.status === "AVAILABLE" : next === "return" || next === "renew" ? Boolean(loan) : false)
            .map((next) => <AppButton key={next} label={t(labels[next])} variant="outline" onPress={() => setMode(next)} />)}
        </View> : null}
        {mode === "copy" ? <>
          <SectionHeader title={t("Circulation history")} />
          {history.isPending ? <ListSkeleton rows={2} /> : null}
          {history.isError ? <ApiQueryErrorState error={history.error} onRetry={() => void history.refetch()} /> : null}
          {history.data?.copy.loans.length ? <SurfaceGroup>
            {history.data.copy.loans.map((row, index, rows) => <ListRow key={row.id} title={row.memberName}
              subtitle={[t(row.status), libraryDate(row.returnedAt ?? row.dueAt, language)].join(" · ")}
              showDivider={index < rows.length - 1} />)}
          </SurfaceGroup> : null}
        </> : null}
        {needsLoan && !loan ? <EmptyState title={t("No active loan for this copy")} /> : null}
        {unavailable ? <EmptyState title={t("Copy is not available")} /> : null}

        {mode === "issue" && !unavailable ? <>
          <SectionHeader title={t("Member")} />
          {!memberId ? <MemberPicker libraryId={copy.libraryId} allowScan onSelect={(id) => {
            issueKey.current = "";
            memberLibrary.current = copy.libraryId;
            setMemberId(id);
          }} /> : <>
            {member.isPending ? <ListSkeleton rows={2} /> : null}
            {member.isError ? <ApiQueryErrorState error={member.error} onRetry={() => void member.refetch()} /> : null}
            {selectedMember && eligibility ? <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
              <AppText variant="sectionTitle">{selectedMember.displayName}</AppText>
              <AppText variant="body">{selectedMember.membershipNo} · {t(selectedMember.status)}</AppText>
              <AppText variant="body">{t("Active borrowing")} {eligibility.activeLoanCount} · {t("Overdue loans")} {eligibility.overdueCount}</AppText>
              {eligibility.remainingCapacity !== null ? <AppText variant="body">{t("Remaining capacity")} {eligibility.remainingCapacity}</AppText> : null}
              {memberBlocked ? <StatusIndicator label={t("Member cannot borrow")} tone="warning" /> : null}
            </SurfaceGroup> : null}
            <AppButton label={t("Change member")} variant="outline" onPress={() => setMemberId("")} disabled={busy} />
          </>}
        </> : null}
        {mode === "return" && loan ? <SelectInput label={t("Copy condition")} value={condition}
          options={copyConditions.map((value) => ({ label: t(value), value }))}
          onSelect={(value) => setCondition(value as CopyCondition)}
        /> : null}
        {((mode === "lost" && loan) || (mode === "damage" && !unavailable)) ? (
          <TextInputField label={t("Notes")} value={notes} onChangeText={setNotes} maxLength={400} />
        ) : null}
        {mode !== "copy" && mode !== "isbn" && !unavailable && (!needsLoan || loan) ? (
          <AppButton label={t(labels[mode])} disabled={!canConfirm || busy} onPress={() => setConfirm(true)} />
        ) : null}
        <AppButton label={t("Use another code")} variant="secondary" disabled={busy} onPress={() => {
          if (mode !== "issue") setMemberId("");
          resetCopy();
        }} />
      </> : null}
      <ConfirmationDialog visible={confirm} title={t(labels[mode])}
        message={[copy?.title, copy?.accessionNumber, selectedMember?.displayName ?? loan?.memberName, condition && t(condition)].filter(Boolean).join(" · ")}
        confirmLabel={t("Confirm")} cancelLabel={t("Cancel")} destructive={mode === "lost" || mode === "damage"}
        busy={busy} onConfirm={() => void commit()} onCancel={() => { if (!lock.current) setConfirm(false); }}
      />
    </>
  );
}

function formatMinor(value: string) {
  const minor = BigInt(value);
  return (minor / 100n).toString() + "." + (minor % 100n).toString().padStart(2, "0");
}
