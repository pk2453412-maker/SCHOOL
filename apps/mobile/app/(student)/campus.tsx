import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { BookOpen, Building2, Bus, Calendar, RefreshCw } from "lucide-react-native";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import {
  useRenewLibraryLoan,
  useReserveLibraryBook,
  useStudentCampus,
  useStudentNotices,
} from "@/features/student/student-queries";

type CampusTab = "LIBRARY" | "TRANSPORT" | "HOSTEL" | "EVENTS";

export default function StudentCampusServicesScreen() {
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();

  const campus = useStudentCampus();
  const noticesQuery = useStudentNotices();
  const reserveMutation = useReserveLibraryBook();
  const renewMutation = useRenewLibraryLoan();

  const [tab, setTab] = useState<CampusTab>("LIBRARY");
  const [libraryFilter, setLibraryFilter] = useState<"BORROWED" | "CATALOG" | "RESERVATIONS">("BORROWED");
  const [bookSearch, setBookSearch] = useState("");
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const data = campus.data;
  const availableTabs: CampusTab[] = useMemo(() => {
    const tabs: CampusTab[] = ["LIBRARY", "TRANSPORT", "EVENTS"];
    if (data?.hostel) tabs.splice(2, 0, "HOSTEL");
    return tabs;
  }, [data?.hostel]);

  const filteredCatalog = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return (data?.library.catalog ?? []).filter(
      (b) => !q || b.title.toLowerCase().includes(q) || (b.authors ?? "").toLowerCase().includes(q) || (b.categoryName ?? "").toLowerCase().includes(q),
    );
  }, [data?.library.catalog, bookSearch]);

  return (
    <AppScreen
      refreshing={campus.isRefetching}
      onRefresh={() => {
        void campus.refetch();
        void noticesQuery.refetch();
      }}
      header={<ScreenHeader title={t("Campus Services")} showBack />}
    >
      <Toast message={toast?.msg ?? null} tone={toast?.tone ?? "info"} onDismiss={() => setToast(null)} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {availableTabs.map((item) => (
          <FilterChip
            key={item}
            label={t(
              item === "LIBRARY"
                ? "Library"
                : item === "TRANSPORT"
                  ? "Transport"
                  : item === "HOSTEL"
                    ? "Hostel"
                    : "Events",
            )}
            selected={tab === item}
            onPress={() => setTab(item)}
          />
        ))}
      </View>

      {campus.isLoading ? (
        <ListSkeleton rows={5} rowHeight={60} />
      ) : campus.isError || !data ? (
        <ErrorState
          title={t("Campus Services")}
          message={toConciseErrorMessage(campus.error)}
          onRetry={() => void campus.refetch()}
        />
      ) : tab === "LIBRARY" ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <FilterChip
              label={`${t("Borrowed")} (${data.library.loans.length})`}
              selected={libraryFilter === "BORROWED"}
              onPress={() => setLibraryFilter("BORROWED")}
            />
            <FilterChip
              label={`${t("Catalog")} (${data.library.catalog.length})`}
              selected={libraryFilter === "CATALOG"}
              onPress={() => setLibraryFilter("CATALOG")}
            />
            <FilterChip
              label={`${t("Reservations")} (${data.library.reservations.length})`}
              selected={libraryFilter === "RESERVATIONS"}
              onPress={() => setLibraryFilter("RESERVATIONS")}
            />
          </View>

          {libraryFilter === "BORROWED" ? (
            data.library.loans.length === 0 ? (
              <EmptyState
                icon={<BookOpen size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                title={t("No borrowed books")}
                description={t("Browse the school catalog to reserve books.")}
              />
            ) : (
              <SurfaceGroup>
                {data.library.loans.map((loan, idx) => (
                  <View key={loan.id}>
                    <ListRow
                      title={loan.title}
                      subtitle={`#${loan.barcode} · ${t("Due")}: ${formatDate(loan.dueAt)} (${loan.renewalCount}/${loan.maxRenewals} renewals)`}
                      trailing={
                        <StatusIndicator
                          label={loan.isOverdue ? t("Overdue") : loan.status}
                          tone={loan.isOverdue ? "error" : "success"}
                        />
                      }
                      showDivider={!loan.canRenew && idx < data.library.loans.length - 1}
                    />
                    {loan.canRenew ? (
                      <View
                        style={{
                          paddingHorizontal: spacing.lg,
                          paddingBottom: spacing.md,
                          borderBottomWidth: idx < data.library.loans.length - 1 ? 1 : 0,
                          borderBottomColor: colors.divider,
                        }}
                      >
                        <SecondaryButton
                          compact
                          label={t("Request Renewal")}
                          icon={<RefreshCw size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                          loading={renewMutation.isPending}
                          onPress={() =>
                            renewMutation.mutate(loan.id, {
                              onSuccess: () => setToast({ msg: t("Book loan renewed."), tone: "success" }),
                              onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                            })
                          }
                        />
                      </View>
                    ) : null}
                  </View>
                ))}
              </SurfaceGroup>
            )
          ) : null}

          {libraryFilter === "CATALOG" ? (
            <View style={{ gap: spacing.sm }}>
              <TextInputField
                value={bookSearch}
                onChangeText={setBookSearch}
                placeholder={t("Search books, authors, or categories...")}
                accessibilityLabel={t("Search library catalog")}
              />
              {filteredCatalog.length === 0 ? (
                <EmptyState title={t("No matching books")} />
              ) : (
                <SurfaceGroup>
                  {filteredCatalog.map((book, idx) => (
                    <View key={book.id}>
                      <ListRow
                        title={book.title}
                        subtitle={`${book.authors ?? t("Library book")}${book.categoryName ? ` · ${book.categoryName}` : ""} · ${book.availableCopies}/${book.totalCopies} available`}
                        trailing={
                          <StatusIndicator
                            label={book.availableCopies > 0 ? t("Available") : t("Checked out")}
                            tone={book.availableCopies > 0 ? "success" : "warning"}
                          />
                        }
                        showDivider={!book.canReserve && idx < filteredCatalog.length - 1}
                      />
                      {book.canReserve && book.editionId && book.libraryId ? (
                        <View
                          style={{
                            paddingHorizontal: spacing.lg,
                            paddingBottom: spacing.md,
                            borderBottomWidth: idx < filteredCatalog.length - 1 ? 1 : 0,
                            borderBottomColor: colors.divider,
                          }}
                        >
                          <PrimaryButton
                            compact
                            label={t("Reserve Book")}
                            loading={reserveMutation.isPending}
                            onPress={() =>
                              reserveMutation.mutate(
                                { editionId: book.editionId!, libraryId: book.libraryId! },
                                {
                                  onSuccess: () => setToast({ msg: t("Book reservation placed."), tone: "success" }),
                                  onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                                },
                              )
                            }
                          />
                        </View>
                      ) : null}
                    </View>
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {libraryFilter === "RESERVATIONS" ? (
            data.library.reservations.length === 0 ? (
              <EmptyState title={t("No active reservations")} />
            ) : (
              <SurfaceGroup>
                {data.library.reservations.map((res, idx) => (
                  <ListRow
                    key={res.id}
                    title={res.title}
                    subtitle={`Queue #${res.queuePosition} · ${formatDate(res.createdAt)}`}
                    trailing={<StatusIndicator label={res.status} tone="info" />}
                    showDivider={idx < data.library.reservations.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )
          ) : null}
        </View>
      ) : tab === "TRANSPORT" ? (
        !data.transport ? (
          <EmptyState
            icon={<Bus size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            title={t("No transport assigned")}
            description={t("Assigned school bus routes and pickup schedules will appear here when enrolled.")}
          />
        ) : (
          <View style={{ gap: spacing.lg }}>
            <SurfaceGroup>
              <ListRow title={t("Route")} subtitle={`${data.transport.routeName} (${data.transport.routeCode})`} />
              <ListRow
                title={t("Vehicle")}
                subtitle={[data.transport.vehicleName, data.transport.vehicleNo].filter(Boolean).join(" · ") || t("Assigned")}
              />
              <ListRow
                title={t("Pickup")}
                subtitle={`${data.transport.pickupStopName ?? "-"} ${data.transport.pickupTime ? `· ${data.transport.pickupTime}` : ""}`}
              />
              <ListRow
                title={t("Drop-off")}
                subtitle={`${data.transport.dropStopName ?? "-"} ${data.transport.dropTime ? `· ${data.transport.dropTime}` : ""}`}
                showDivider={Boolean(data.transport.lastTrackingUpdate)}
              />
              {data.transport.lastTrackingUpdate ? (
                <ListRow
                  title={t("Last location update")}
                  subtitle={new Date(data.transport.lastTrackingUpdate).toLocaleTimeString()}
                  showDivider={false}
                />
              ) : null}
            </SurfaceGroup>

            {data.transport.recentTrips.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t("Recent trips")} />
                <SurfaceGroup>
                  {data.transport.recentTrips.map((tr, idx) => (
                    <ListRow
                      key={tr.id}
                      title={`${formatDate(tr.tripDate)} · ${tr.direction}`}
                      trailing={<StatusIndicator label={tr.status} tone="info" />}
                      showDivider={idx < data.transport!.recentTrips.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            ) : null}
          </View>
        )
      ) : tab === "HOSTEL" && data.hostel ? (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup>
            <ListRow
              title={t("Hostel")}
              subtitle={data.hostel.hostelName}
              leading={<Building2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            />
            <ListRow title={t("Room & Bed")} subtitle={`Room ${data.hostel.roomNumber} · Bed ${data.hostel.bedCode}`} showDivider={false} />
          </SurfaceGroup>
          {data.hostel.leaveRequests.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Hostel leave requests")} />
              <SurfaceGroup>
                {data.hostel.leaveRequests.map((hr, idx) => (
                  <ListRow
                    key={hr.id}
                    title={hr.reason}
                    subtitle={`${formatDate(hr.departureAt)} – ${formatDate(hr.returnBy)}`}
                    trailing={<StatusIndicator label={hr.status} tone={hr.status === "APPROVED" ? "success" : "warning"} />}
                    showDivider={idx < data.hostel!.leaveRequests.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
          {data.hostel.attendanceSummary && data.hostel.attendanceSummary.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Recent Hostel Attendance")} />
              <SurfaceGroup>
                {data.hostel.attendanceSummary.slice(0, 7).map((obs, idx, arr) => (
                  <ListRow
                    key={`${obs.date}-${obs.session}-${idx}`}
                    title={`${formatDate(obs.date)} · ${obs.session}`}
                    trailing={
                      <StatusIndicator
                        label={obs.status}
                        tone={obs.status === "PRESENT" ? "success" : obs.status === "ABSENT" ? "error" : "info"}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
          {data.hostel.messMenu && data.hostel.messMenu.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Mess Menu")} />
              <SurfaceGroup>
                {data.hostel.messMenu.map((m, idx, arr) => (
                  <ListRow
                    key={m.id}
                    title={`${m.meal ?? m.title}${m.date ? ` · ${formatDate(m.date)}` : ""}`}
                    subtitle={m.items ?? undefined}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
          {data.hostel.hostelNotices && data.hostel.hostelNotices.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Hostel Notices")} />
              <SurfaceGroup>
                {data.hostel.hostelNotices.map((nt, idx, arr) => (
                  <ListRow
                    key={nt.id}
                    title={nt.title}
                    subtitle={formatDate(nt.createdAt)}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("School events")} />
          {(noticesQuery.data?.events ?? []).length === 0 ? (
            <EmptyState
              icon={<Calendar size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              title={t("No upcoming events")}
            />
          ) : (
            <SurfaceGroup>
              {(noticesQuery.data?.events ?? []).map((ev, idx) => (
                <ListRow
                  key={ev.id}
                  title={ev.title}
                  subtitle={`${formatDate(ev.startAt)}${ev.venue ? ` · ${ev.venue}` : ""}${ev.summary ? ` — ${ev.summary}` : ""}`}
                  trailing={<StatusIndicator label={ev.category} tone="accent" />}
                  showDivider={idx < (noticesQuery.data?.events ?? []).length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      )}
    </AppScreen>
  );
}
