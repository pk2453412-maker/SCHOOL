import React, { useDeferredValue, useRef, useState } from "react";
import { Pressable } from "react-native";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import {
  membershipKinds,
  membershipStates,
  membershipPayload,
  circulationLabel,
  copyChanges,
  deskConditions,
  type ShelfCopy,
  type CandidatePage,
  type LibraryCandidate,
  type BorrowerProfile,
} from "@arclivo/portal-core";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  EmptyState,
  ListRow,
  ListSkeleton,
  SearchInput,
  SelectInput,
  SurfaceGroup,
  TextInputField,
} from "@/design-system";
import { useLibraryLocale } from "./library-locale";
import { libraryPath, invalidateLibrary, useLibraries, useLibraryAccess } from "./library-api";
import { useLibraryOffline } from "./use-library-offline";
export function DeskButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={{
        borderRadius: 17,
        minHeight: 48,
        padding: 12,
        backgroundColor: "#145a46",
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <AppText variant="bodyMedium" color="white">
        {label}
      </AppText>
    </Pressable>
  );
}
function Save({
  run,
  cancel,
  disabled,
  label,
}: {
  run: () => Promise<void>;
  cancel: () => void;
  disabled?: boolean;
  label: string;
}) {
  const { t } = useLibraryLocale();
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const offline = useLibraryOffline();
  const qc = useQueryClient();
  async function save() {
    if (lock.current || offline || disabled) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await run();
    } catch (e) {
      setError(e);
    } finally {
      invalidateLibrary(qc);
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      {error instanceof Error ? (
        <AppText variant="body" accessibilityRole="alert">
          {t(error.message)}
        </AppText>
      ) : error ? (
        <ApiQueryErrorState error={error} />
      ) : null}
      {offline ? <AppText variant="body">{t("Offline. Reconnect to continue.")}</AppText> : null}
      <DeskButton
        label={t(busy ? "Saving…" : label)}
        onPress={() => void save()}
        disabled={disabled || busy || offline}
      />
      <AppButton disabled={busy} variant="outline" label={t("Cancel")} onPress={cancel} />
    </>
  );
}
export function MemberEditor({
  libraryId,
  profile,
  cancel,
  saved,
}: {
  libraryId: string;
  profile?: BorrowerProfile;
  cancel: () => void;
  saved: (id: string) => void;
}) {
  const { t } = useLibraryLocale();
  const { scope, view, manage } = useLibraryAccess();
  const member = profile?.member;
  const version = useRef(member?.updatedAt);
  const [kind, setKind] = useState("STUDENT"),
    [input, setInput] = useState(""),
    [person, choose] = useState<LibraryCandidate | null>(null);
  const search = useDeferredValue(input.trim().slice(0, 100));
  const [membershipNo, setNumber] = useState(member?.membershipNo ?? "");
  const [validFrom, setFrom] = useState(member?.validFrom ?? ""),
    [validUntil, setUntil] = useState(member?.validUntil ?? "");
  const [status, setStatus] = useState(member?.status ?? "ACTIVE");
  const people = useInfiniteQuery({
    queryKey: ["library-mobile", ...scope, "people", libraryId, kind, search],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) =>
      mobileApi.get<CandidatePage>(
        buildQueryPath(libraryPath + "/members/candidates", {
          libraryId,
          memberType: kind,
          search,
          cursor: pageParam,
        }),
        { signal },
      ),
    enabled: view && manage && !member && !person && search.length >= 2,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    retry: false,
    gcTime: 0,
  });
  const rows = people.data?.pages.flatMap((p) => p.candidates) ?? [];
  if (!manage || !view) return null;
  const save = async () => {
    const body = membershipPayload(
      { membershipNo, validFrom, validUntil, status },
      member
        ? { updatedAt: version.current! }
        : { libraryId, memberType: kind, personId: person?.id ?? "" },
    );
    const result = member
      ? await mobileApi.patch<{ member: { id: string } }>(
          libraryPath + "/members/" + member.id,
          body,
        )
      : await mobileApi.post<{ member: { id: string } }>(libraryPath + "/members", body);
    saved(result.member.id);
  };
  return (
    <SurfaceGroup style={{ padding: 16, borderRadius: 17, gap: 13 }}>
      <AppText variant="sectionTitle">{member?.displayName ?? t("New membership")}</AppText>
      {member ? (
        <SelectInput
          label={t("Status")}
          options={membershipStates.map((value) => ({ value, label: circulationLabel(value, t) }))}
          value={status}
          onSelect={setStatus}
        />
      ) : person ? (
        <>
          <AppText variant="body">
            {person.name} · {person.code}
          </AppText>
          <AppButton
            variant="outline"
            label={t("Change person")}
            onPress={() => {
              choose(null);
              setNumber("");
              setUntil("");
            }}
          />
        </>
      ) : (
        <>
          <SelectInput
            label={t("Member type")}
            value={kind}
            options={membershipKinds.map((value) => ({ value, label: circulationLabel(value, t) }))}
            onSelect={(v) => {
              setInput("");
              setKind(v);
            }}
          />
          <SearchInput
            placeholder={t("Name, admission or employee number")}
            value={input}
            onChangeText={(v) => setInput(v.slice(0, 100))}
          />
          {search.length < 2 ? (
            <AppText variant="body" tone="secondary">
              {t("Type at least two characters")}
            </AppText>
          ) : people.isError ? (
            <ApiQueryErrorState error={people.error} onRetry={() => void people.refetch()} />
          ) : people.isPending || search !== input.trim() ? (
            <ListSkeleton rows={2} />
          ) : rows.length ? (
            rows.map((r) => (
              <ListRow
                key={r.id}
                title={r.name}
                subtitle={r.code}
                onPress={() => {
                  choose(r);
                  setFrom(people.data.pages[0]?.schoolDate ?? "");
                }}
              />
            ))
          ) : (
            <EmptyState title={t("No matching people")} />
          )}
          {people.hasNextPage ? (
            <AppButton
              label={t("Load more")}
              loading={people.isFetchingNextPage}
              onPress={() => void people.fetchNextPage()}
            />
          ) : null}
        </>
      )}
      {member || person ? (
        <>
          <TextInputField
            label={t("Membership number")}
            value={membershipNo}
            maxLength={64}
            onChangeText={setNumber}
          />
          <TextInputField
            label={t("Valid from")}
            placeholder="YYYY-MM-DD"
            maxLength={10}
            value={validFrom}
            onChangeText={setFrom}
          />
          <TextInputField
            label={t("Valid until")}
            placeholder="YYYY-MM-DD"
            maxLength={10}
            value={validUntil}
            onChangeText={setUntil}
          />
        </>
      ) : null}
      <Save run={save} label="Save member" cancel={cancel} disabled={!member && !person} />
    </SurfaceGroup>
  );
}
export function CopyEditor({
  editionId,
  copy,
  close,
}: {
  editionId: string;
  copy?: ShelfCopy;
  close: () => void;
}) {
  const { t } = useLibraryLocale();
  const { view, manage } = useLibraryAccess();
  const libraries = useLibraries();
  const [selected, setSelected] = useState(""),
    [auto, setAuto] = useState(false),
    [qty, setQty] = useState("1"),
    [prefix, setPrefix] = useState("LIB");
  const [barcode, setCode] = useState(""),
    [accessionNumber, setNumber] = useState("");
  const [condition, setCondition] = useState(copy?.condition ?? "GOOD"),
    [rack, setRack] = useState(copy?.rack ?? ""),
    [shelf, setShelf] = useState(copy?.shelf ?? "");
  const options = libraries.data?.libraries ?? [];
  const libraryId = options.find((l) => l.id === selected)?.id ?? options[0]?.id;
  if (!view || !manage) return null;
  async function save() {
    if (copy)
      await mobileApi.patch(
        libraryPath + "/copies/" + copy.id,
        copyChanges(copy, rack, shelf, condition),
      );
    else
      await mobileApi.post(libraryPath + (auto ? "/copies/bulk" : "/copies"), {
        libraryId,
        editionId,
        rack,
        shelf,
        condition,
        ...(auto
          ? { quantity: Number(qty), accessionPrefix: prefix }
          : { barcode, accessionNumber }),
      });
    close();
  }
  const valid =
    copy ||
    (libraryId &&
      (auto
        ? Number.isInteger(Number(qty)) && Number(qty) > 0 && Number(qty) <= 100 && prefix.trim()
        : barcode.trim() && accessionNumber.trim()));
  return (
    <SurfaceGroup style={{ borderRadius: 17, gap: 12, padding: 16 }}>
      <AppText variant="sectionTitle">
        {copy ? copy.accessionNumber + " · " + copy.barcode : t("Add copy")}
      </AppText>
      {!copy ? (
        <>
          {libraries.isError ? (
            <ApiQueryErrorState error={libraries.error} onRetry={() => void libraries.refetch()} />
          ) : libraries.isPending ? (
            <ListSkeleton rows={1} />
          ) : !libraryId ? (
            <EmptyState title={t("No libraries available")} />
          ) : (
            <SelectInput
              label={t("Library")}
              options={options.map((l) => ({ label: l.name, value: l.id }))}
              value={libraryId}
              onSelect={setSelected}
            />
          )}
          <AppButton
            variant="outline"
            label={t(auto ? "or enter manually" : "Generate labels")}
            onPress={() => setAuto(!auto)}
          />
          {auto ? (
            <>
              <TextInputField
                label={t("Quantity")}
                value={qty}
                keyboardType="number-pad"
                maxLength={3}
                onChangeText={setQty}
              />
              <TextInputField
                label={t("Prefix")}
                value={prefix}
                maxLength={20}
                onChangeText={setPrefix}
              />
            </>
          ) : (
            <>
              <TextInputField
                label={t("Accession number")}
                value={accessionNumber}
                maxLength={64}
                onChangeText={setNumber}
              />
              <TextInputField
                label={t("Barcode")}
                value={barcode}
                maxLength={100}
                onChangeText={setCode}
              />
            </>
          )}
        </>
      ) : null}
      <TextInputField label={t("Rack")} maxLength={80} value={rack} onChangeText={setRack} />
      <TextInputField label={t("Shelf")} maxLength={80} value={shelf} onChangeText={setShelf} />
      {!copy || ["DAMAGED", "AVAILABLE"].includes(copy.status) ? (
        <SelectInput
          label={t("Copy condition")}
          options={deskConditions.map((value) => ({ value, label: circulationLabel(value, t) }))}
          value={condition}
          onSelect={setCondition}
        />
      ) : null}
      <Save run={save} cancel={close} disabled={!valid} label={auto ? "Add copies" : "Save copy"} />
    </SurfaceGroup>
  );
}
