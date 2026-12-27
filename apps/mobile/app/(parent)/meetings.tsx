import { childMeetings, meetingTimes } from "@arclivo/portal-core";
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
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const canAccess = Boolean(activeChild?.can_access_academics);
  const meetingsQ = useParentMeetingsOverview(canAccess ? activeChild?.id : null);
  const bookMutation = useBookParentMeeting();
  const rescheduleMutation = useRescheduleParentMeeting();
  const cancelMutation = useCancelParentMeeting();

  const [bookSlotId, setBookSlotId] = useState<string | null>(null);
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [rescheduleBookingId, setRescheduleBookingId] = useState<string | null>(null);
  const [newSlotId, setNewSlotId] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const { slots, bookings, alternatives } = childMeetings(
    meetingsQ.data?.slots ?? [],
    meetingsQ.data?.bookings ?? [],
    activeChild?.id,
  );
  const changing = bookings.find((b) => b.id === rescheduleBookingId);
  const choices = changing ? alternatives(changing) : [];
  const validSlot = choices.some((s) => s.id === newSlotId);
  const formatSlotTime = (from: string, to: string) =>
    meetingTimes(from, to, bootstrap?.school.timezone ?? "Asia/Kolkata");

  const selectedSlot = slots.find((slot) => slot.id === bookSlotId);
  const selectedBooking = bookings.find(
    (booking) => booking.id === cancelBookingId && booking.canCancel,
  );
  return (
    <AppScreen
      refreshing={meetingsQ.isRefetching}
      onRefresh={canAccess ? () => void meetingsQ.refetch() : undefined}
      header={
        <ScreenHeader
          title={t("Parent-Teacher Meetings")}
          subtitle={activeChild?.fullName}
          showBack
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      {!canAccess ||
      (meetingsQ.data && !meetingsQ.data.children.some((c) => c.id === activeChild?.id)) ? (
        <EmptyState title={t("Meetings require academic access")} />
      ) : meetingsQ.isLoading ? (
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
                      `${formatSlotTime(bk.startTime, bk.endTime)}`,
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
                          <View style={{ gap: 6 }}>
                            {alternatives(bk).length > 0 ? (
                              <SecondaryButton
                                label={t("Reschedule")}
                                compact
                                onPress={() => {
                                  setNewSlotId(alternatives(bk)[0].id);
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
                description={t(
                  "New PTM appointment slots appear here when released by the school.",
                )}
              />
            ) : (
              <SurfaceGroup>
                {slots.map((slot, idx, arr) => (
                  <ListRow
                    key={slot.id}
                    title={`${slot.teacherName} · ${slot.title}`}
                    subtitle={[`${formatSlotTime(slot.startTime, slot.endTime)}`, slot.location]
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
        visible={Boolean(selectedSlot)}
        title={t("Book PTM slot?")}
        message={
          selectedSlot
            ? [
                activeChild?.fullName,
                selectedSlot.teacherName,
                formatSlotTime(selectedSlot.startTime, selectedSlot.endTime),
              ].join(" · ")
            : t("Slot unavailable")
        }
        confirmLabel={t("Confirm Booking")}
        busy={bookMutation.isPending}
        onCancel={() => setBookSlotId(null)}
        onConfirm={() => {
          if (!activeChild || !canAccess || !selectedSlot || !bookSlotId || bookMutation.isPending)
            return;
          bookMutation.mutate(
            { studentId: activeChild.id, slotId: bookSlotId },
            {
              onSuccess: () => {
                setBookSlotId(null);
                setToast({ text: t("Meeting request sent for confirmation."), tone: "success" });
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
        visible={Boolean(selectedBooking)}
        title={t("Cancel meeting?")}
        message={t("This slot will be released for other families.")}
        confirmLabel={t("Cancel Meeting")}
        destructive
        busy={cancelMutation.isPending}
        onCancel={() => setCancelBookingId(null)}
        onConfirm={() => {
          if (!selectedBooking || !cancelBookingId || cancelMutation.isPending) return;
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
          options={choices.map((s) => ({
            label: `${formatSlotTime(s.startTime, s.endTime)} · ${s.teacherName}`,
            value: s.id,
          }))}
          onSelect={setNewSlotId}
        />
        <PrimaryButton
          label={rescheduleMutation.isPending ? t("Updating...") : t("Confirm New Slot")}
          loading={rescheduleMutation.isPending}
          disabled={!validSlot || rescheduleMutation.isPending}
          onPress={() => {
            if (rescheduleMutation.isPending || !rescheduleBookingId || !validSlot) return;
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
