import React, { useState } from "react";
import { View } from "react-native";
import { toConciseErrorMessage } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import {
  useBookParentMeeting,
  useCancelParentMeeting,
  useParentMeetingsOverview,
  useRescheduleParentMeeting,
  useSwitchParentChild,
} from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentMeetingsScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const meetingsQ = useParentMeetingsOverview(activeChild?.id);
  const bookMutation = useBookParentMeeting();
  const rescheduleMutation = useRescheduleParentMeeting();
  const cancelMutation = useCancelParentMeeting();

  const [bookSlotId, setBookSlotId] = useState<string | null>(null);
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [rescheduleBookingId, setRescheduleBookingId] = useState<string | null>(null);
  const [newSlotId, setNewSlotId] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const slots = meetingsQ.data?.slots ?? [];
  const bookings = (meetingsQ.data?.bookings ?? []).filter(
    (b) => !activeChild || b.studentId === activeChild.id,
  );

  const formatSlotTime = (startIso: string, endIso: string) =>
    `${startIso.slice(11, 16)}–${endIso.slice(11, 16)}`;

  return (
    <AppScreen
      refreshing={meetingsQ.isRefetching}
      onRefresh={() => void meetingsQ.refetch()}
      header={<ScreenHeader title={t("Parent-Teacher Meetings")} subtitle={activeChild?.fullName} showBack />}
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      {meetingsQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : meetingsQ.isError ? (
        <ApiQueryErrorState error={meetingsQ.error} onRetry={() => void meetingsQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Your Appointments")} />
            {bookings.length === 0 ? (
              <EmptyState title={t("No PTM appointments booked")} />
            ) : (
              <SurfaceGroup>
                {bookings.map((bk, idx, arr) => (
                  <ListRow
                    key={bk.id}
                    title={`${bk.title} · ${bk.teacherName}`}
                    subtitle={[
                      `${bk.meetingDate} (${formatSlotTime(bk.startTime, bk.endTime)})`,
                      bk.location,
                      bk.notes ? `${t("Notes")}: ${bk.notes}` : null,
                    ]
                      .filter(Boolean)
                      .join("\n")}
                    trailing={
                      <View style={{ alignItems: "flex-end", gap: 6 }}>
                        <StatusIndicator
                          label={bk.status.replace(/_/g, " ")}
                          tone={
                            bk.status === "CONFIRMED"
                              ? "success"
                              : bk.status.startsWith("CANCELLED")
                                ? "error"
                                : "info"
                          }
                          showIcon={false}
                        />
                        {bk.canCancel ? (
                          <View style={{ flexDirection: "row", gap: 6 }}>
                            {slots.length > 0 ? (
                              <SecondaryButton
                                label={t("Reschedule")}
                                compact
                                onPress={() => {
                                  setNewSlotId(slots[0].id);
                                  setRescheduleBookingId(bk.id);
                                }}
                              />
                            ) : null}
                            <SecondaryButton
                              label={t("Cancel")}
                              compact
                              onPress={() => setCancelBookingId(bk.id)}
                            />
                          </View>
                        ) : null}
                      </View>
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Available Appointment Slots")} />
            {slots.length === 0 ? (
              <EmptyState
                title={t("No open slots available")}
                description={t("New PTM appointment slots appear here when released by the school.")}
              />
            ) : (
              <SurfaceGroup>
                {slots.map((slot, idx, arr) => (
                  <ListRow
                    key={slot.id}
                    title={`${slot.teacherName} · ${slot.title}`}
                    subtitle={[
                      `${slot.meetingDate} · ${formatSlotTime(slot.startTime, slot.endTime)}`,
                      slot.location,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <PrimaryButton
                        label={t("Book")}
                        compact
                        disabled={!activeChild}
                        onPress={() => setBookSlotId(slot.id)}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(bookSlotId)}
        title={t("Book PTM slot?")}
        message={t("Confirm reservation for the selected parent-teacher meeting time.")}
        confirmLabel={t("Confirm Booking")}
        busy={bookMutation.isPending}
        onCancel={() => setBookSlotId(null)}
        onConfirm={() => {
          if (!activeChild || !bookSlotId) return;
          bookMutation.mutate(
            { studentId: activeChild.id, slotId: bookSlotId },
            {
              onSuccess: () => {
                setBookSlotId(null);
                setToast({ text: t("PTM slot booked."), tone: "success" });
              },
              onError: (err) => {
                setBookSlotId(null);
                setToast({ text: toConciseErrorMessage(err), tone: "error" });
              },
            },
          );
        }}
      />

      <ConfirmationDialog
        visible={Boolean(cancelBookingId)}
        title={t("Cancel meeting?")}
        message={t("This slot will be released for other families.")}
        confirmLabel={t("Cancel Meeting")}
        destructive
        busy={cancelMutation.isPending}
        onCancel={() => setCancelBookingId(null)}
        onConfirm={() => {
          if (!cancelBookingId) return;
          cancelMutation.mutate(
            { bookingId: cancelBookingId },
            {
              onSuccess: () => {
                setCancelBookingId(null);
                setToast({ text: t("Meeting cancelled."), tone: "success" });
              },
              onError: (err) => {
                setCancelBookingId(null);
                setToast({ text: toConciseErrorMessage(err), tone: "error" });
              },
            },
          );
        }}
      />

      <BottomSheet
        visible={Boolean(rescheduleBookingId)}
        title={t("Reschedule PTM")}
        onClose={() => setRescheduleBookingId(null)}
      >
        <SelectInput
          label={t("Select New Slot")}
          value={newSlotId}
          options={slots.map((s) => ({
            label: `${s.meetingDate} ${formatSlotTime(s.startTime, s.endTime)} · ${s.teacherName}`,
            value: s.id,
          }))}
          onSelect={setNewSlotId}
        />
        <PrimaryButton
          label={rescheduleMutation.isPending ? t("Updating...") : t("Confirm New Slot")}
          loading={rescheduleMutation.isPending}
          disabled={!newSlotId || rescheduleMutation.isPending}
          onPress={() => {
            if (!rescheduleBookingId || !newSlotId) return;
            rescheduleMutation.mutate(
              { bookingId: rescheduleBookingId, slotId: newSlotId },
              {
                onSuccess: () => {
                  setRescheduleBookingId(null);
                  setToast({ text: t("Appointment rescheduled."), tone: "success" });
                },
                onError: (err) => {
                  setRescheduleBookingId(null);
                  setToast({ text: toConciseErrorMessage(err), tone: "error" });
                },
              },
            );
          }}
        />
      </BottomSheet>
    </AppScreen>
  );
}
