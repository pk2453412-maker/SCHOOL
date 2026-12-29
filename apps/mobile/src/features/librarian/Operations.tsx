import React, { useState, useRef } from "react";
import { Alert } from "react-native";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, createIdempotencyKey } from "@arclivo/api-client";
import {
  receiptMethods,
  receiptItem,
  holdStates,
  holdExpired,
  editionOptions,
  deskConditions,
  circulationLabel,
  formatDeskFine,
  type LibraryHold,
  type LibraryReceipt,
  type ShelfBook,
} from "@arclivo/portal-core";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  EmptyState,
  ListRow,
  ListSkeleton,
  SectionHeader,
  SelectInput,
  SurfaceGroup,
  TextInputField,
} from "@/design-system";
import {
  libraryPath,
  useLibraryAccess,
  useLibraries,
  invalidateLibrary,
  memberDetail,
  libraryToday,
  type Library,
} from "./library-api";
import { useLibraryLocale } from "./library-locale";
import { useLibraryOffline } from "./use-library-offline";
import { MemberPicker } from "./MemberPicker";
import { DeskButton } from "./CollectionEditors";

export function useOperation() {
  const offline = useLibraryOffline(),
    { t } = useLibraryLocale(),
    client = useQueryClient(),
    lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function run(fn: () => Promise<string>, refresh = true) {
    if (lock.current || offline) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      setMessage(await fn());
      if (refresh) invalidateLibrary(client);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Unable to complete the request");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return {
    run,
    disabled: busy || offline,
    feedback: offline ? (
      <AppText>{t("Offline. Reconnect to continue.")}</AppText>
    ) : message ? (
      <AppText>{t(message)}</AppText>
    ) : null,
  };
}
function usePages<T extends { id: string }>(key: string, params: Record<string, string>) {
  const { scope } = useLibraryAccess();
  return useInfiniteQuery({
    queryKey: ["library-mobile", ...scope, key, params],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ signal, pageParam }) =>
      (
        await mobileApi.get<Record<string, T[]>>(
          buildQueryPath(libraryPath + "/" + key, { ...params, cursor: pageParam, limit: 25 }),
          { signal },
        )
      )[key],
    getNextPageParam: (page) => (page.length === 25 ? page.at(-1)?.id : undefined),
  });
}
function Editions({ value, onSelect }: { value: string; onSelect: (id: string) => void }) {
  const { t } = useLibraryLocale(),
    [input, set] = useState(""),
    [search, find] = useState("");
  React.useEffect(() => {
    const timer = setTimeout(() => find(input.trim()), 300);
    return () => clearTimeout(timer);
  }, [input]);
  const query = usePages<ShelfBook>("books", search ? { search } : {});
  const options = editionOptions(query.data?.pages.flat() ?? []);
  return (
    <>
      <TextInputField
        label={t("Search books")}
        value={input}
        maxLength={100}
        onChangeText={(v) => {
          set(v);
          onSelect("");
        }}
      />
      {query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending || input.trim() !== search ? (
        <ListSkeleton rows={1} />
      ) : options.length ? (
        <SelectInput
          label={t("Choose an edition")}
          options={options}
          value={value}
          onSelect={onSelect}
        />
      ) : (
        <AppText>{t("No records found")}</AppText>
      )}
      {query.hasNextPage ? (
        <AppButton
          label={t("Load more")}
          loading={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
        />
      ) : null}
    </>
  );
}
export function Reservations() {
  const { t } = useLibraryLocale(),
    [selected, set] = useState(""),
    query = useLibraries();
  const libraries = query.data?.libraries ?? [],
    library = libraries.find((l) => l.id === selected) ?? libraries[0];
  if (query.isError)
    return <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <ListSkeleton rows={3} />;
  if (!library) return <EmptyState title={t("Library access unavailable")} />;
  return (
    <>
      <SelectInput
        label={t("Select library")}
        value={library.id}
        options={libraries.map((l) => ({ label: l.name, value: l.id }))}
        onSelect={set}
      />
      <Holds key={library.id} library={library} />
    </>
  );
}
function Holds({ library }: { library: Library }) {
  const { t, language } = useLibraryLocale(),
    { issue, scope } = useLibraryAccess(),
    action = useOperation();
  const [status, set] = useState("ALL"),
    [adding, open] = useState(false),
    [editionId, edition] = useState(""),
    [memberId, member] = useState("");
  const libraryId = library.id,
    query = usePages<LibraryHold>("reservations", {
      libraryId,
      ...(status === "ALL" ? {} : { status }),
    }),
    rows = query.data?.pages.flat() ?? [];
  const profile = useQuery({
    queryKey: ["library-mobile", ...scope, "hold-member", libraryId, memberId],
    queryFn: ({ signal }) => memberDetail(memberId, signal),
    enabled: !!memberId,
  });
  return (
    <>
      <SelectInput
        label={t("Status")}
        value={status}
        options={["ALL", ...holdStates].map((value) => ({
          label: circulationLabel(value, t),
          value,
        }))}
        onSelect={set}
      />
      {issue ? (
        <DeskButton
          label={t(adding ? "Cancel" : "New reservation")}
          disabled={action.disabled}
          onPress={() => {
            open(!adding);
            member("");
            edition("");
          }}
        />
      ) : null}
      {issue && adding ? (
        <>
          <Editions value={editionId} onSelect={edition} />
          {memberId ? (
            <AppButton
              variant="outline"
              label={(profile.data?.member.membershipNo ?? t("Member")) + " · " + t("Change")}
              onPress={() => member("")}
            />
          ) : (
            <MemberPicker libraryId={libraryId} allowScan onSelect={member} />
          )}
          {profile.isError ? (
            <ApiQueryErrorState error={profile.error} onRetry={() => void profile.refetch()} />
          ) : null}
          <DeskButton
            label={t("Reserve book")}
            disabled={action.disabled || !editionId || !memberId || !profile.isSuccess}
            onPress={() =>
              void action.run(async () => {
                const { reservation } = await mobileApi.post<{ reservation: LibraryHold }>(
                  libraryPath + "/reservations",
                  {
                    libraryId,
                    memberId,
                    editionId,
                    idempotencyKey: createIdempotencyKey("library-reservation"),
                  },
                );
                open(false);
                set(reservation.status);
                return t("Reservation saved") + " · " + circulationLabel(reservation.status, t);
              })
            }
          />
        </>
      ) : null}
      {action.feedback}
      {query.isPending ? (
        <ListSkeleton rows={3} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !rows.length ? (
        <EmptyState title={t("No records found")} />
      ) : null}
      {rows.map((row) => {
        const expired = holdExpired(row),
          label = t(expired ? "Release hold" : "Cancel reservation");
        return (
          <SurfaceGroup key={row.id}>
            <ListRow
              title={row.edition.title.title}
              subtitle={[
                row.member.membershipNo,
                row.copy?.accessionNumber,
                circulationLabel(expired ? "EXPIRED" : row.status, t),
                row.readyUntil
                  ? new Date(row.readyUntil).toLocaleString(language, {
                      timeZone: library.timezone,
                    })
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
            {issue && ["WAITING", "READY"].includes(row.status) ? (
              <AppButton
                variant="outline"
                label={label}
                disabled={action.disabled}
                onPress={() =>
                  Alert.alert(label, row.member.membershipNo + " · " + row.edition.title.title, [
                    { text: t("Cancel"), style: "cancel" },
                    {
                      text: label,
                      style: "destructive",
                      onPress: () =>
                        void action.run(async () => {
                          await mobileApi.post(
                            libraryPath + "/reservations/" + row.id + "/cancel",
                            {},
                          );
                          return "Reservation closed";
                        }),
                    },
                  ])
                }
              />
            ) : null}
          </SurfaceGroup>
        );
      })}
      {query.hasNextPage ? (
        <AppButton
          label={t("Load more")}
          loading={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
        />
      ) : null}
    </>
  );
}
export function Acquisition({ library }: { library: Library }) {
  const { manage, scope } = useLibraryAccess(),
    { t, language } = useLibraryLocale(),
    action = useOperation();
  const libraryId = library.id,
    currency = library.currencyCode;
  const [editionId, edition] = useState(""),
    [condition, change] = useState("NEW"),
    [method, setMethod] = useState("PURCHASE");
  const defaults = {
    referenceNo: "",
    receivedDate: library.schoolDate ?? libraryToday(library.timezone),
    supplierOrDonor: "",
    quantity: "1",
    cost: "",
    accessionPrefix: "LIB",
    rack: "",
    shelf: "",
    notes: "",
  };
  const [form, set] = useState(defaults);
  const history = useQuery({
    queryKey: ["library-mobile", ...scope, "acquisitions", libraryId],
    queryFn: ({ signal }) =>
      mobileApi.get<{ acquisitions: LibraryReceipt[] }>(
        buildQueryPath(libraryPath + "/acquisitions", { libraryId }),
        { signal },
      ),
  });
  const labels = {
    referenceNo: "Reference number",
    receivedDate: "Received date",
    supplierOrDonor: "Supplier or donor",
    quantity: "Quantity",
    cost: "Unit cost",
    accessionPrefix: "Accession prefix",
    rack: "Rack",
    shelf: "Shelf",
    notes: "Notes",
  };
  const options = (values: readonly string[]) =>
    values.map((value) => ({ label: circulationLabel(value, t), value }));
  return (
    <>
      {manage && currency ? (
        <>
          <SectionHeader title={t("Receive copies")} />
          <Editions value={editionId} onSelect={edition} />
          <SelectInput
            label={t("Method")}
            value={method}
            onSelect={setMethod}
            options={options(receiptMethods)}
          />
          <SelectInput
            label={t("Condition")}
            value={condition}
            onSelect={change}
            options={options(deskConditions)}
          />
          {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
            <TextInputField
              key={key}
              label={
                t(labels[key]) +
                (key === "cost"
                  ? " (" + currency + ")"
                  : key === "receivedDate"
                    ? " (YYYY-MM-DD)"
                    : "")
              }
              value={form[key]}
              onChangeText={(v) => set((prev) => ({ ...prev, [key]: v }))}
            />
          ))}
          <DeskButton
            label={t("Receive copies")}
            disabled={action.disabled || !editionId || !form.referenceNo.trim()}
            onPress={() =>
              void action.run(async () => {
                const { quantity, cost, accessionPrefix, rack, shelf, ...header } = form;
                const item = receiptItem(
                  { quantity, cost, accessionPrefix, rack, shelf, editionId, condition },
                  currency,
                );
                const result = await mobileApi.post<{
                  createdCopies: { accessionNumber: string }[];
                }>(libraryPath + "/acquisitions", { libraryId, ...header, method, items: [item] });
                set(defaults);
                edition("");
                return (
                  t("Receipt saved") +
                  " · " +
                  result.createdCopies.map((c) => c.accessionNumber).join(", ")
                );
              })
            }
          />
        </>
      ) : null}
      {action.feedback}
      <SectionHeader title={t("Recent acquisitions")} />
      {history.isError ? (
        <ApiQueryErrorState error={history.error} onRetry={() => void history.refetch()} />
      ) : history.isPending ? (
        <ListSkeleton rows={3} />
      ) : history.data.acquisitions.length ? (
        <SurfaceGroup>
          {history.data.acquisitions.map((r) => (
            <ListRow
              key={r.id}
              title={r.referenceNo}
              subtitle={[
                r.receivedDate,
                r.totalCopies + " " + t("Copies"),
                formatDeskFine(r.totalCostMinor, r.currencyCode, language),
              ].join(" · ")}
            />
          ))}
        </SurfaceGroup>
      ) : (
        <EmptyState title={t("No records found")} />
      )}
    </>
  );
}
