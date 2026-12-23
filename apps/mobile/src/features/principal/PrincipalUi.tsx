import React from "react";
import { Platform, Share, View } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import {
  AppText,
  FilterChip,
  MetricTile,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";

export function PrincipalSectionCard({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SurfaceGroup>{children}</SurfaceGroup>;
}

export function PrincipalKpiStrip({
  items,
}: {
  items: Array<{
    label: string;
    value: string | number;
    tone?: "primary" | "accent" | "success" | "warning" | "error";
    onPress?: () => void;
  }>;
}) {
  const { spacing } = useAppTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {items.map((item) => (
        <View key={item.label} style={{ flexGrow: 1, flexBasis: "46%" }}>
          <MetricTile
            label={item.label}
            value={String(item.value)}
            tone={item.tone}
            onPress={item.onPress}
          />
        </View>
      ))}
    </View>
  );
}

export function PrincipalChipRow<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: Array<{ value: T; label: string }>;
  selected: T;
  onSelect: (value: T) => void;
}) {
  const { spacing } = useAppTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
      {options.map((opt) => (
        <FilterChip
          key={opt.value}
          label={opt.label}
          selected={selected === opt.value}
          onPress={() => onSelect(opt.value)}
        />
      ))}
    </View>
  );
}

export function PrincipalKeyValueList({
  rows,
}: {
  rows: Array<{ label: string; value: string | number | null | undefined }>;
}) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radius.md,
        padding: spacing.md,
        gap: spacing.xs,
      }}
    >
      {rows.map((r) => (
        <View
          key={r.label}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
          }}
        >
          <AppText variant="micro" tone="secondary" style={{ flex: 1 }}>
            {r.label}
          </AppText>
          <AppText variant="bodyMedium" tabular style={{ textAlign: "right" }}>
            {r.value === null || r.value === undefined || r.value === "" ? "—" : String(r.value)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export function csvFromObjects(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );
  const escape = (val: unknown) => {
    const s = val === null || val === undefined ? "" : String(val);
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return [
    headers.map(escape).join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ].join("\n");
}

export async function shareExportTextFile(
  fileName: string,
  content: string,
  mimeType = "text/csv",
): Promise<{ shared: boolean; fileUri?: string }> {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  if (Platform.OS !== "web" && FileSystem.documentDirectory) {
    const fileUri = `${FileSystem.documentDirectory}${safeName}`;
    await FileSystem.writeAsStringAsync(fileUri, content, { encoding: FileSystem.EncodingType.UTF8 });
    const canShare = await Sharing.isAvailableAsync().catch(() => false);
    if (canShare) {
      await Sharing.shareAsync(fileUri, { mimeType, dialogTitle: safeName });
      return { shared: true, fileUri };
    }
  }
  await Share.share({ title: safeName, message: content.slice(0, 8000) });
  return { shared: true };
}
