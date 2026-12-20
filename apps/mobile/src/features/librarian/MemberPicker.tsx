import React, { useDeferredValue, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { ApiQueryErrorState, AppButton, EmptyState, ListRow, ListSkeleton, SearchInput, SurfaceGroup } from "@/design-system";
import { LibraryScanner } from "./LibraryScanner";
import { libraryPageSize, libraryPath, memberName, useLibraryAccess, type MemberRow } from "./library-api";
import { useLibraryLocale } from "./library-locale";

export function MemberPicker({ libraryId, onSelect, allowScan = false }: {
  libraryId: string;
  onSelect: (id: string) => void;
  allowScan?: boolean;
}) {
  const { t } = useLibraryLocale();
  const { scope } = useLibraryAccess();
  const [input, setInput] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [scanError, setScanError] = useState<unknown>(null);
  const search = useDeferredValue(input.trim());
  const members = useInfiniteQuery({
    queryKey: ["library-mobile", ...scope, "members", libraryId, search],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) => mobileApi.get<{ members: MemberRow[] }>(buildQueryPath(libraryPath + "/members", {
      libraryId, search: search || undefined, limit: libraryPageSize, cursor: pageParam,
    }), { signal }),
    getNextPageParam: ({ members: rows }) => rows.length === libraryPageSize ? rows.at(-1)?.id : undefined,
  });
  const rows = members.data?.pages.flatMap((page) => page.members) ?? [];

  async function resolveStudentCard(code: string) {
    setScanError(null);
    try {
      const result = await mobileApi.post<{ memberId: string }>(libraryPath + "/members/scan", { libraryId, code });
      onSelect(result.memberId);
      setShowScanner(false);
    } catch (error) {
      setScanError(error);
    }
  }

  return (
    <>
      {allowScan ? <AppButton variant="outline" label={t(showScanner ? "Search members" : "Scan student card")} onPress={() => {
        setShowScanner(!showScanner);
        setScanError(null);
      }} /> : null}
      {showScanner ? <LibraryScanner kind="card" onCode={resolveStudentCard} /> : null}
      {scanError ? <ApiQueryErrorState error={scanError} /> : null}
      <SearchInput value={input} onChangeText={setInput} placeholder={t("Name, membership or admission number")} />
      {members.isPending ? <ListSkeleton rows={4} /> : null}
      {members.isError ? <ApiQueryErrorState error={members.error} onRetry={() => void members.refetch()} /> : null}
      {members.isSuccess && !rows.length ? <EmptyState title={t("No members found")} /> : null}
      {rows.length ? <SurfaceGroup>
        {rows.map((member, index) => <ListRow
          key={member.id}
          title={memberName(member)}
          subtitle={[member.membershipNo, t(member.status)].join(" · ")}
          showDivider={index < rows.length - 1}
          showChevron
          onPress={() => onSelect(member.id)}
        />)}
      </SurfaceGroup> : null}
      {members.hasNextPage ? <AppButton variant="secondary" label={t("Load more")} loading={members.isFetchingNextPage} onPress={() => void members.fetchNextPage()} /> : null}
    </>
  );
}
