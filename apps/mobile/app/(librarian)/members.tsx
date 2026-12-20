import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiQueryErrorState, AppButton, AppHeader, AppScreen, AppText, EmptyState, ListRow, ListSkeleton, SectionHeader, SelectInput, SurfaceGroup, useAppTheme } from "@/design-system";
import { MemberPicker } from "@/features/librarian/MemberPicker";
import { libraryDate, memberDetail, useLibraries, useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";

export default function LibrarianMembers() {
  const { t, language } = useLibraryLocale();
  const { spacing } = useAppTheme();
  const { view, scope } = useLibraryAccess();
  const [selected, setSelected] = useState("");
  const [memberId, setMemberId] = useState("");
  const libraries = useLibraries();
  const options = libraries.data?.libraries ?? [];
  const libraryId = options.find((item) => item.id === selected)?.id ?? options[0]?.id;
  const detail = useQuery({
    queryKey: ["library-mobile", ...scope, "member", memberId],
    queryFn: ({ signal }) => memberDetail(memberId, signal),
    enabled: view && Boolean(memberId),
  });
  const data = detail.data;
  return <AppScreen header={<AppHeader title={t("Library members")} showBack />}>
    {!view ? <EmptyState title={t("Library access unavailable")} /> : <>
      {libraries.isPending ? <ListSkeleton rows={3} /> : null}
      {libraries.isError ? <ApiQueryErrorState error={libraries.error} onRetry={() => void libraries.refetch()} /> : null}
      {libraries.isSuccess && !libraryId ? <EmptyState title={t("Library access unavailable")} /> : null}
      {libraryId ? <SelectInput label={t("Select library")} options={options.map((library) => ({ label: library.name, value: library.id }))}
        value={libraryId} onSelect={(value) => { setSelected(value); setMemberId(""); }} /> : null}
      {libraryId && !memberId ? <MemberPicker key={libraryId} libraryId={libraryId} onSelect={setMemberId} allowScan /> : null}
      {memberId ? <AppButton label={t("Search members")} variant="outline" onPress={() => setMemberId("")} /> : null}
      {memberId && detail.isPending ? <ListSkeleton rows={3} /> : null}
      {detail.isError ? <ApiQueryErrorState error={detail.error} onRetry={() => void detail.refetch()} /> : null}
      {data ? <>
        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
          <AppText variant="sectionTitle">{data.member.displayName}</AppText>
          <AppText variant="body">{data.member.membershipNo} · {t(data.member.status)}</AppText>
          <AppText variant="body">{t("Active borrowing")} {data.eligibility.activeLoanCount} · {t("Overdue loans")} {data.eligibility.overdueCount}</AppText>
          {data.eligibility.remainingCapacity !== null ? <AppText variant="body">{t("Remaining capacity")} {data.eligibility.remainingCapacity}</AppText> : null}
        </SurfaceGroup>
        <SectionHeader title={t("Circulation history")} />
        {data.loans.length ? <SurfaceGroup>{data.loans.map((row, index) => <ListRow key={row.id} title={row.title}
          subtitle={[t(row.status), libraryDate(row.dueAt, language)].join(" · ")} showDivider={index < data.loans.length - 1} />)}</SurfaceGroup> : <EmptyState title={t("No matching library records")} />}
        <SectionHeader title={t("Reservations")} />
        {data.reservations.length ? <SurfaceGroup>{data.reservations.map((row, index) => <ListRow key={row.id} title={row.title}
          subtitle={t(row.status)} showDivider={index < data.reservations.length - 1} />)}</SurfaceGroup> : <EmptyState title={t("No matching library records")} />}
      </> : null}
    </>}
  </AppScreen>;
}
