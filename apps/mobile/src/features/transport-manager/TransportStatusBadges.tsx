import React from "react";
import { View } from "react-native";
import { AppText } from "@/design-system";

export type TransportBadgeTone = "green" | "blue" | "orange" | "red" | "grey";

export const TRANSPORT_STATUS_PALETTE: Record<
  TransportBadgeTone,
  { fg: string; bg: string; darkFg: string; darkBg: string; border: string }
> = {
  green: {
    fg: "#166534",
    bg: "#DCFCE7",
    darkFg: "#4ADE80",
    darkBg: "rgba(22, 163, 74, 0.22)",
    border: "#16A34A",
  },
  blue: {
    fg: "#1D4ED8",
    bg: "#DBEAFE",
    darkFg: "#60A5FA",
    darkBg: "rgba(37, 99, 235, 0.22)",
    border: "#2563EB",
  },
  orange: {
    fg: "#C2410C",
    bg: "#FFEDD5",
    darkFg: "#FB923C",
    darkBg: "rgba(234, 88, 12, 0.22)",
    border: "#EA580C",
  },
  red: {
    fg: "#B91C1C",
    bg: "#FEE2E2",
    darkFg: "#F87171",
    darkBg: "rgba(220, 38, 38, 0.22)",
    border: "#DC2626",
  },
  grey: {
    fg: "#334155",
    bg: "#F1F5F9",
    darkFg: "#CBD5E1",
    darkBg: "rgba(100, 116, 139, 0.24)",
    border: "#64748B",
  },
};

export function resolveTransportStatusTone(status: string): TransportBadgeTone {
  switch (status.toUpperCase()) {
    case "AVAILABLE":
    case "ON_TRIP":
    case "IN_PROGRESS":
    case "LIVE":
    case "VERIFIED":
    case "CLEARED":
    case "COMPLETED":
    case "APPROVED":
    case "HANDED_OVER":
    case "ARRIVED_AT_SCHOOL":
    case "ACTIVE":
      return "green";
    case "ASSIGNED":
    case "SCHEDULED":
    case "READY":
    case "SUBMITTED":
    case "UNDER_REVIEW":
    case "RECENTLY_UPDATED":
    case "SCHOOL_BOARDED":
    case "BOARDED":
    case "FIT":
      return "blue";
    case "DELAYED":
    case "UNDER_MAINTENANCE":
    case "TEMPORARILY_UNAVAILABLE":
    case "TEMPORARILY_STOPPED":
    case "AWAITING_READINESS":
    case "DELAYED_UPDATE":
    case "AWAITING_HANDOVER":
    case "EXPIRING_SOON":
    case "PENDING":
    case "ACTION_REQUIRED":
    case "IN_REVIEW":
    case "SUSPENDED":
      return "orange";
    case "BREAKDOWN":
    case "ASSISTANCE_REQUIRED":
    case "CRITICAL":
    case "EXPIRED":
    case "REJECTED":
    case "GUARDIAN_UNAVAILABLE":
    case "GPS_OFFLINE":
    case "URGENT":
    case "HIGH":
    case "ESCALATED":
      return "red";
    default:
      return "grey";
  }
}

export function TransportStatusBadge({
  label,
  status,
  tone,
  isDark = false,
}: {
  label: string;
  status?: string;
  tone?: TransportBadgeTone;
  isDark?: boolean;
}) {
  const resolved = tone ?? resolveTransportStatusTone(status ?? label);
  const spec = TRANSPORT_STATUS_PALETTE[resolved];
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: spec.border,
        backgroundColor: isDark ? spec.darkBg : spec.bg,
        maxWidth: "100%",
      }}
    >
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: 4,
          backgroundColor: spec.border,
        }}
      />
      <AppText
        variant="micro"
        color={isDark ? spec.darkFg : spec.fg}
        numberOfLines={1}
        style={{ fontWeight: "700", flexShrink: 1 }}
      >
        {label}
      </AppText>
    </View>
  );
}
