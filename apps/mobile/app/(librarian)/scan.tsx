import React, { useEffect, useRef, useState } from "react";
import {
  copyBlock,
  circulationLabel,
  issueBlock,
  formatDeskFine,
  normalizeLibraryScan,
} from "@arclivo/portal-core";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ApiQueryErrorState,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { LibraryScanner } from "@/features/librarian/LibraryScanner";
import { MemberPicker } from "@/features/librarian/MemberPicker";
import { useLibraryLocale } from "@/features/librarian/library-locale";
import {
  copyConditions,
  invalidateLibrary,
  libraryDate,
  libraryPath,
  lookupCopy,
  memberDetail,
  useLibraryAccess,
  type CopyCondition,
  type CopyLookup,
} from "@/features/librarian/library-api";
import { useLibraryOffline } from "@/features/librarian/use-library-offline";

const labels = {
  copy: "Find copy",
  isbn: "ISBN",
  issue: "Issue book",
  return: "Return book",
  renew: "Renew loan",
  lost: "Mark lost",
  damage: "Report damage",
} as const;
type Mode = keyof typeof labels;
type WriteMode = Exclude<Mode, "copy" | "isbn">;
const successLabels: Record<WriteMode, string> = {
  issue: "Book issued",
  return: "Book returned",
  renew: "Loan renewed",
  lost: "Loss recorded",
  damage: "Damage recorded",
};
const modes: Mode[] = ["copy", "issue", "return", "renew", "isbn", "lost", "damage"];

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
    <AppScreen header={<AppHeader title={t("Scan book")} showBack />}>
      {access.view ? (
        <ScanDesk
          key={JSON.stringify([access.scope, initialMode, barcode, options])}
          initialMode={initialMode}
          initialBarcode={barcode}
          modes={options}
        />
      ) : (
        <EmptyState
          title={t("Library access unavailable")}
          description={t("Ask your school administrator to verify your library access.")}
        />
      )}
    </AppScreen>
  );
}

function ScanDesk({
  initialMode,
  initialBarcode,
  modes: options,
}: {
  initialMode: Mode;
  initialBarcode?: string;
  modes: Mode[];
}) {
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
  const [more, setMore] = useState(["isbn", "lost", "damage"].includes(mode));
  const [error, setError] = useState<unknown>(null);
  const [confirm, setConfirm] = useState(false);
  const [receipt, setReceipt] = useState<{
    title: string;
    dueAt?: string;
    quote?: string;
    currency?: string;
    outcome?: string;
  } | null>(null);
  const [scannerKey, setScannerKey] = useState(0);
  const member = useQuery({
    queryKey: ["library-mobile", ...scope, "member", memberId],
    queryFn: ({ signal }) => memberDetail(memberId, signal),
    enabled: mode === "issue" && !!memberId && !offline && !receipt,
    refetchOnMount: "always",
  });
  const selectedMember = member.data?.member;
  const eligibility = member.data?.eligibility;
  const copy = result?.copy;
  const loan = result?.activeLoan;
  const history = useQuery({
    queryKey: ["library-mobile", ...scope, "copy-history", copy?.id],
    queryFn: ({ signal }) =>
      mobileApi.get<{
        copy: {
          loans: {
            id: string;
            memberName: string;
            status: string;
            dueAt: string;
            returnedAt?: string | null;
          }[];
        };
      }>(libraryPath + "/copies/" + encodeURIComponent(copy?.id ?? ""), { signal }),
    enabled: !offline && mode === "copy" && Boolean(copy),
  });

  function resetCopy() {
    setResult(null);
    setMemberId("");
    setConfirm(false);
    setCondition("");
    setNotes("");
    setError(null);
    setReceipt(null);
    setScannerKey((key) => key + 1);
    issueKey.current = "";
  }

  async function lookup(code: string) {
    if (lock.current || offline) return;
    if (mode === "isbn") {
      router.push({ pathname: "/(librarian)/catalog", params: { q: code } } as unknown as Href);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const normalized = normalizeLibraryScan(code, "copy");
      if (!normalized) throw new Error(t("Check the code and try again."));
      const found = await lookupCopy(normalized);
      setResult(found);
    } catch (caught) {
      setError(caught);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!initialBarcode) return;
    // Wait until mount is committed. A discarded mount must not start a second lookup.
    const timer = setTimeout(() => void lookup(initialBarcode), 0);
    return () => clearTimeout(timer);
    // A new route barcode remounts the desk. Switching modes must not repeat the lookup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const needsLoan = mode === "return" || mode === "renew" || mode === "lost";
  const primary = { copy: "Find copy", issue: "Issue", return: "Return", renew: "Renew" };
  const deskMode = mode === "issue" || mode === "return" || mode === "renew" ? mode : null;
  const unavailable =
    result && deskMode
      ? copyBlock(deskMode, result)
      : mode === "damage" &&
          copy &&
          !["AVAILABLE", "DAMAGED", "UNDER_REPAIR"].includes(copy.status)
        ? "Copy is not available"
        : null;
  const memberBlocked =
    mode === "issue" && copy && member.data ? issueBlock(copy, member.data) : null;
  const canConfirm = Boolean(
    !offline &&
    !receipt &&
    copy &&
    !unavailable &&
    (!needsLoan || loan) &&
    (mode !== "return" || condition) &&
    (mode !== "issue" ||
      (selectedMember && member.isSuccess && !member.isFetching && !memberBlocked)),
  );
  const reviewSteps = mode === "issue" ? ["Book", "Member", "Review"] : ["Book", "Review"];
  const step = !copy ? 0 : mode === "issue" && !memberId ? 1 : reviewSteps.length - 1;
  const due =
    mode === "issue" ? member.data?.issueDueAt : mode === "renew" ? loan?.renewalDueAt : null;
  const quote = mode === "return" ? loan?.fineQuote : null;
  const fine = quote ? formatDeskFine(quote.amountMinor, quote.currencyCode, language) : null;
  const transition = (option: Mode) => {
    if (lock.current || option === mode) return;
    setMode(option);
    if (!receipt && copy && mode === "copy" && option in primary) return;
    resetCopy();
  };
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
        const response = await mobileApi.post<{
          loan: { dueAt: string; status: string };
          replayed?: boolean;
        }>(libraryPath + "/loans/issue", {
          memberId: selectedMember.id,
          copyId: copy.id,
          idempotencyKey: issueKey.current,
        });
        info = {
          ...info,
          title:
            response.replayed && response.loan.status !== "ACTIVE"
              ? "This issue was already recorded"
              : info.title,
          dueAt: response.loan.dueAt,
        };
      } else if (mode === "return") {
        const response = await mobileApi.post<{
          fineQuote: { amountMinor: string };
          reservationOffered: boolean;
          currencyCode: string;
        }>(loanPath + "/return", { condition });
        info = {
          ...info,
          outcome: response.reservationOffered
            ? "Reserved for the next member"
            : condition === "DAMAGED"
              ? "Removed from circulation"
              : "Available for issue",
          quote: response.fineQuote.amountMinor,
          currency: response.currencyCode,
        };
      } else if (mode === "renew") {
        const response = await mobileApi.post<{ loan: { dueAt: string } }>(loanPath + "/renew", {
          expectedDueAt: loan?.dueAt,
        });
        info = { ...info, dueAt: response.loan.dueAt };
      } else if (mode === "lost") {
        await mobileApi.post(loanPath + "/mark-lost", { notes: notes.trim() || undefined });
      } else if (mode === "damage") {
        await mobileApi.patch(libraryPath + "/copies/" + copy.id, {
          status: "DAMAGED",
          condition: "DAMAGED",
          reason: notes.trim() || undefined,
        });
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
      {offline ? (
        <StatusIndicator
          label={t("Offline. Reconnect to verify or save circulation.")}
          tone="warning"
        />
      ) : null}
      <View
        style={{ flexDirection: "row", backgroundColor: "#e5eee9", borderRadius: 17, padding: 4 }}
      >
        {options.map((option) =>
          option in primary ? (
            <Pressable
              key={option}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === option }}
              disabled={busy}
              onPress={() => transition(option)}
              style={{
                flex: option === "copy" ? 1.4 : 1,
                minHeight: 42,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: mode === option ? "#145a46" : "transparent",
                borderRadius: 14,
              }}
            >
              <AppText variant="body" color={mode === option ? "#ffffff" : "#234c40"}>
                {t(primary[option as keyof typeof primary])}
              </AppText>
            </Pressable>
          ) : null,
        )}
      </View>
      {more ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          {options
            .filter((option) => !(option in primary))
            .map((option) => (
              <FilterChip
                key={option}
                label={t(labels[option])}
                selected={mode === option}
                onPress={() => transition(option)}
              />
            ))}
        </View>
      ) : null}
      {deskMode && !receipt ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
          }}
        >
          {reviewSteps.map((label, i) => (
            <React.Fragment key={label}>
              {i > 0 ? <View style={{ height: 1, flex: 1, backgroundColor: "#c8d9ce" }} /> : null}
              <View
                style={{
                  width: 24,
                  height: 24,
                  backgroundColor: i <= step ? "#145a46" : "#e5eee9",
                  borderRadius: 12,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppText variant="body" color={i <= step ? "#ffffff" : "#234c40"}>
                  {i < step ? "✓" : i + 1}
                </AppText>
              </View>
              <AppText variant="body" tone={i <= step ? undefined : "secondary"}>
                {t(label)}
              </AppText>
            </React.Fragment>
          ))}
        </View>
      ) : null}
      {!copy ? (
        <LibraryScanner
          key={scannerKey + ":" + offline}
          busy={busy || offline}
          kind={mode === "isbn" ? "isbn" : "copy"}
          onCode={lookup}
        />
      ) : null}
      {error ? <ApiQueryErrorState error={error} /> : null}

      {copy && !receipt ? (
        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs, borderRadius: 17 }}>
          <AppText variant="sectionTitle">{copy.title}</AppText>
          <AppText variant="body" tone="secondary">
            {[copy.accessionNumber, copy.barcode, copy.libraryName, copy.rack, copy.shelf]
              .filter(Boolean)
              .join(" · ")}
          </AppText>
          <StatusIndicator
            label={circulationLabel(copy.status, t)}
            tone={copy.status === "AVAILABLE" ? "success" : "warning"}
          />
          <AppText variant="body">
            {t("Copy condition")} · {circulationLabel(copy.condition, t)}
          </AppText>
          {loan ? (
            <AppText variant="body">
              {loan.memberName} · {loan.membershipNo} · {t("Due date")}{" "}
              {libraryDate(loan.dueAt, language)}
            </AppText>
          ) : null}
        </SurfaceGroup>
      ) : null}

      {receipt ? (
        <>
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
            <StatusIndicator label={t(receipt.title)} tone="success" />
            <AppText variant="sectionTitle">
              {copy?.title} · {copy?.accessionNumber}
            </AppText>
            <AppText variant="body">{selectedMember?.displayName ?? loan?.memberName}</AppText>
            {receipt.outcome ? <AppText variant="body">{t(receipt.outcome)}</AppText> : null}
            {receipt.dueAt ? (
              <AppText variant="body">
                {t("Due date")} · {libraryDate(receipt.dueAt, language)}
              </AppText>
            ) : null}
            {receipt.quote !== undefined ? (
              <AppText variant="body">
                {t("Fine quote")} · {formatDeskFine(receipt.quote, receipt.currency!, language)}
              </AppText>
            ) : null}
          </SurfaceGroup>
          <AppButton label={t("Scan another")} onPress={resetCopy} />
        </>
      ) : null}

      {copy && !receipt ? (
        <>
          {mode === "copy" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {options
                .filter((next) =>
                  next === "issue"
                    ? ["AVAILABLE", "RESERVED"].includes(copy.status) && !loan
                    : next === "return" || next === "renew"
                      ? Boolean(loan)
                      : false,
                )
                .map((next) => (
                  <AppButton
                    key={next}
                    label={t(labels[next])}
                    variant="outline"
                    onPress={() => setMode(next)}
                  />
                ))}
            </View>
          ) : null}
          {mode === "copy" ? (
            <>
              <SectionHeader title={t("Circulation history")} />
              {history.isPending ? <ListSkeleton rows={2} /> : null}
              {history.isError ? (
                <ApiQueryErrorState error={history.error} onRetry={() => void history.refetch()} />
              ) : null}
              {history.data?.copy.loans.length ? (
                <SurfaceGroup>
                  {history.data.copy.loans.map((row, index, rows) => (
                    <ListRow
                      key={row.id}
                      title={row.memberName}
                      subtitle={[
                        circulationLabel(row.status, t),
                        libraryDate(row.returnedAt ?? row.dueAt, language),
                      ].join(" · ")}
                      showDivider={index < rows.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              ) : null}
            </>
          ) : null}
          {mode === "lost" && !loan ? (
            <EmptyState title={t("No active loan for this copy")} />
          ) : null}
          {unavailable ? <EmptyState title={t(unavailable)} /> : null}

          {mode === "issue" && !unavailable ? (
            <>
              {!memberId ? <SectionHeader title={t("Choose member")} /> : null}
              {offline ? null : !memberId ? (
                <MemberPicker
                  libraryId={copy.libraryId}
                  allowScan
                  onSelect={(id) => {
                    issueKey.current = "";

                    setMemberId(id);
                  }}
                />
              ) : (
                <>
                  {member.isPending ? <ListSkeleton rows={2} /> : null}
                  {member.isError ? (
                    <ApiQueryErrorState
                      error={member.error}
                      onRetry={() => void member.refetch()}
                    />
                  ) : null}
                  {selectedMember && eligibility ? (
                    <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
                      <AppText variant="sectionTitle">{selectedMember.displayName}</AppText>
                      <AppText variant="body">
                        {selectedMember.membershipNo} · {circulationLabel(selectedMember.status, t)}
                      </AppText>
                      <AppText variant="body">
                        {t("Active borrowing")} {eligibility.activeLoanCount} · {t("Overdue loans")}{" "}
                        {eligibility.overdueCount}
                      </AppText>
                      {eligibility.remainingCapacity !== null ? (
                        <AppText variant="body">
                          {t("Remaining capacity")} {eligibility.remainingCapacity}
                        </AppText>
                      ) : null}
                      {memberBlocked ? (
                        <StatusIndicator label={t(memberBlocked)} tone="warning" />
                      ) : null}
                    </SurfaceGroup>
                  ) : null}
                  <AppButton
                    label={t("Change member")}
                    variant="outline"
                    onPress={() => setMemberId("")}
                    disabled={busy}
                  />
                </>
              )}
            </>
          ) : null}
          {mode === "issue" && member.data && !memberBlocked ? (
            <AppText variant="body">
              {t("Issue date")} · {libraryDate(member.data.schoolDate, language)}
            </AppText>
          ) : null}
          {due && !memberBlocked && !unavailable ? (
            <AppText variant="sectionTitle">
              {t(mode === "renew" ? "New due date" : "Due date")} · {libraryDate(due, language)}
            </AppText>
          ) : null}
          {fine ? (
            <>
              <AppText variant="body">
                {t("Fine quote")} · {fine}
              </AppText>
              <AppText variant="body" tone="secondary">
                {t(
                  condition === "DAMAGED"
                    ? "Damaged copies stay unavailable."
                    : "No payment is collected on return.",
                )}
              </AppText>
            </>
          ) : null}
          {mode === "return" && loan && !unavailable ? (
            <SelectInput
              label={t("Copy condition")}
              value={condition}
              options={copyConditions.map((value) => ({
                label: circulationLabel(value, t),
                value,
              }))}
              onSelect={(value) => setCondition(value as CopyCondition)}
            />
          ) : null}
          {(mode === "lost" && loan) || (mode === "damage" && !unavailable) ? (
            <TextInputField
              label={t("Notes")}
              value={notes}
              onChangeText={setNotes}
              maxLength={400}
            />
          ) : null}
          {mode !== "copy" && mode !== "isbn" && !unavailable && (!needsLoan || loan) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canConfirm || busy }}
              disabled={!canConfirm || busy}
              onPress={() => setConfirm(true)}
              style={{
                backgroundColor: "#145a46",
                opacity: canConfirm && !busy ? 1 : 0.55,
                borderRadius: 17,
                alignItems: "center",
                padding: 15,
              }}
            >
              <AppText variant="body" color="#ffffff">
                {t(labels[mode])}
              </AppText>
            </Pressable>
          ) : null}
          <AppButton
            label={t("Use another code")}
            variant="secondary"
            disabled={busy}
            onPress={() => {
              resetCopy();
            }}
          />
        </>
      ) : null}
      {!copy ? (
        <AppButton
          variant="secondary"
          label={t(more ? "Fewer options" : "More options")}
          onPress={() => setMore(!more)}
        />
      ) : null}
      <ConfirmationDialog
        visible={confirm && (canConfirm || busy)}
        title={t(labels[mode])}
        message={[
          copy?.title,
          copy?.accessionNumber,
          selectedMember?.displayName ?? loan?.memberName,
          condition && circulationLabel(condition, t),
          due && libraryDate(due, language),
          fine,
        ]
          .filter(Boolean)
          .join(" · ")}
        confirmLabel={t("Confirm")}
        cancelLabel={t("Cancel")}
        destructive={mode === "lost" || mode === "damage"}
        busy={busy}
        onConfirm={() => void commit()}
        onCancel={() => {
          if (!lock.current) setConfirm(false);
        }}
      />
    </>
  );
}
