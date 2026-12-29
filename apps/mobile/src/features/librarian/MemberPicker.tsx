import React, { useDeferredValue, useState, useRef, useEffect } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  EmptyState,
  ListRow,
  ListSkeleton,
  SearchInput,
  SurfaceGroup,
} from "@/design-system";
import { LibraryScanner } from "./LibraryScanner";
import {
  libraryPageSize,
  libraryPath,
  memberName,
  useLibraryAccess,
  type MemberRow,
} from "./library-api";
import { useLibraryLocale } from "./library-locale";

export function MemberPicker({
  libraryId,
  onSelect,
  allowScan = false,
  initialSearch = "",
}: {
  libraryId: string;
  onSelect: (id: string) => void;
  allowScan?: boolean;
  initialSearch?: string;
}) {
  const { t } = useLibraryLocale();
  const { scope } = useLibraryAccess();
  const [input, setInput] = useState(initialSearch);
  const [showScanner, setShowScanner] = useState(false);
  const [scanError, setScanError] = useState<unknown>(null);
  const ticket = useRef(0);
  useEffect(
    () => () => {
      ticket.current++;
    },
    [libraryId],
  );
  const search = useDeferredValue(input.trim());
  const members = useInfiniteQuery({
    queryKey: ["library-mobile", ...scope, "members", libraryId, search],
    enabled: !showScanner,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) =>
      mobileApi.get<{ members: MemberRow[] }>(
        buildQueryPath(libraryPath + "/members", {
          libraryId,
          search: search || undefined,
          limit: libraryPageSize,
          cursor: pageParam,
        }),
        { signal },
      ),
    getNextPageParam: ({ members: rows }) =>
      rows.length === libraryPageSize ? rows.at(-1)?.id : undefined,
  });
  const rows = members.data?.pages.flatMap((page) => page.members) ?? [];

  async function resolveStudentCard(code: string) {
    const current = ++ticket.current;
    setScanError(null);
    try {
      const result = await mobileApi.post<{ memberId: string }>(libraryPath + "/members/scan", {
        libraryId,
        code,
      });
      if (current !== ticket.current) return;
      onSelect(result.memberId);
      setShowScanner(false);
    } catch (error) {
      if (current === ticket.current) setScanError(error);
    }
  }

  return (
    <>
      {allowScan ? (
        <AppButton
          variant="outline"
          label={t(showScanner ? "Search members" : "Scan student card")}
          onPress={() => {
            ticket.current++;
            setShowScanner(!showScanner);
            setScanError(null);
          }}
        />
      ) : null}
      {showScanner ? <LibraryScanner kind="card" onCode={resolveStudentCard} /> : null}
      {scanError ? <ApiQueryErrorState error={scanError} /> : null}
      {!showScanner ? (
        <>
          <SearchInput
            value={input}
            onChangeText={(v) => setInput(v.slice(0, 100))}
            placeholder={t("Name, membership or admission number")}
          />
          {members.isPending ? <ListSkeleton rows={4} /> : null}
          {members.isError ? (
            <ApiQueryErrorState error={members.error} onRetry={() => void members.refetch()} />
          ) : null}
          {members.isSuccess && !rows.length ? <EmptyState title={t("No members found")} /> : null}
          {input.trim() === search && rows.length ? (
            <SurfaceGroup>
              {rows.map((member, index) => (
                <ListRow
                  key={member.id}
                  title={memberName(member)}
                  subtitle={[member.membershipNo, t(member.status)].join(" · ")}
                  showDivider={index < rows.length - 1}
                  showChevron
                  onPress={() => onSelect(member.id)}
                />
              ))}
            </SurfaceGroup>
          ) : null}
          {members.hasNextPage ? (
            <AppButton
              variant="secondary"
              label={t("Load more")}
              loading={members.isFetchingNextPage}
              onPress={() => void members.fetchNextPage()}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}
