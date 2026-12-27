import React, { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Building2, Check, ChevronDown } from "lucide-react-native";
import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";
import {
  useAppTheme,
  AppButton,
  AppText,
  Avatar,
  BottomSheet,
  FilterChip,
  ICON_STROKE_WIDTH,
  TextInputField,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

export function SchoolBranding({
  schoolName,
  schoolCode,
  logoUrl,
  compact = false,
}: {
  schoolName: string;
  schoolCode: string;
  logoUrl?: string | null;
  compact?: boolean;
}) {
  const { colors, radius } = useAppTheme();
  const initials = schoolName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  const boxSize = compact ? 32 : 40;

  return (
    <View style={[styles.brandRow, compact ? { gap: 8 } : { gap: 12 }]}>
      {logoUrl ? (
        <Image
          source={{ uri: logoUrl }}
          alt={schoolName}
          style={{
            width: boxSize,
            height: boxSize,
            borderRadius: radius.md,
            backgroundColor: colors.surfaceMuted,
          }}
        />
      ) : (
        <View
          style={{
            width: boxSize,
            height: boxSize,
            borderRadius: radius.md,
            backgroundColor: colors.accentSoft,
            borderWidth: 1,
            borderColor: colors.accentBorder,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppText
            variant={compact ? "micro" : "bodyMedium"}
            color={colors.accent}
            style={{ fontWeight: "600" }}
          >
            {initials || "AR"}
          </AppText>
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant={compact ? "bodyMedium" : "rowTitle"} numberOfLines={1}>
          {schoolName}
        </AppText>
        <AppText variant="micro" tone="secondary" tabular numberOfLines={1}>
          {schoolCode}
        </AppText>
      </View>
    </View>
  );
}

export function SchoolSelector({
  schoolCode,
  onChangeCode,
  onVerify,
  loading,
  error,
  label,
  placeholder,
  helperText,
  verifyLabel,
  loadingLabel,
  retryLabel,
}: {
  schoolCode: string;
  onChangeCode: (value: string) => void;
  onVerify: () => void;
  loading: boolean;
  error?: string | null;
  label: string;
  placeholder: string;
  helperText?: string;
  verifyLabel: string;
  loadingLabel: string;
  retryLabel: string;
}) {
  return (
    <View style={{ gap: 12 }}>
      <TextInputField
        label={label}
        value={schoolCode}
        onChangeText={(txt) => onChangeCode(txt.toUpperCase())}
        placeholder={placeholder}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={onVerify}
        error={error ?? undefined}
        helperText={helperText}
      />
      <AppButton
        label={loading ? loadingLabel : error ? retryLabel : verifyLabel}
        onPress={onVerify}
        loading={loading}
      />
    </View>
  );
}

export function WorkspaceSwitcher({
  bootstrap,
  activeRole,
  onSelectRole,
  onOpenWorkspaceModal,
}: {
  bootstrap: MobileBootstrapPayload;
  activeRole: MobileWorkspaceRole | null;
  onSelectRole: (role: MobileWorkspaceRole) => void;
  onOpenWorkspaceModal?: () => void;
}) {
  const { colors, radius, touchTargets, spacing } = useAppTheme();
  const roles = bootstrap.workspaces.availableRoles;
  const hasMultipleRoles = roles.length > 1;
  const canSwitchBranchOrSchool =
    bootstrap.workspaces.schools.length > 1 || Boolean(bootstrap.branch.canSwitchBranch);

  if (!hasMultipleRoles && !canSwitchBranchOrSchool && !onOpenWorkspaceModal) {
    return null;
  }

  return (
    <View style={{ gap: spacing.sm }}>
      {hasMultipleRoles ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {roles.map((role) => (
            <FilterChip
              key={role}
              label={role.charAt(0) + role.slice(1).toLowerCase()}
              selected={role === activeRole}
              onPress={() => onSelectRole(role)}
            />
          ))}
          {canSwitchBranchOrSchool && onOpenWorkspaceModal ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch workspace"
              onPress={onOpenWorkspaceModal}
              style={[
                styles.compactSwitch,
                {
                  minHeight: touchTargets.compactControlHeight,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  borderRadius: radius.pill,
                  paddingHorizontal: spacing.md,
                },
              ]}
            >
              <Building2 size={14} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
              <AppText variant="micro" numberOfLines={1}>
                {bootstrap.branch.currentBranch?.name ??
                  bootstrap.school.shortName ??
                  bootstrap.school.code}
              </AppText>
              <ChevronDown size={14} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
            </Pressable>
          ) : null}
        </ScrollView>
      ) : canSwitchBranchOrSchool && onOpenWorkspaceModal ? (
        <Pressable
          accessibilityRole="button"
          onPress={onOpenWorkspaceModal}
          style={[
            styles.branchBanner,
            {
              minHeight: touchTargets.compactControlHeight,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              borderRadius: radius.md,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Building2 size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
          <AppText variant="bodyMedium" numberOfLines={1} style={{ flex: 1 }}>
            {bootstrap.branch.currentBranch?.name ?? bootstrap.school.name}
          </AppText>
          <AppText variant="micro" color={colors.accent}>
            Switch
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ChildSwitcher({
  childrenList,
  selectedChildId,
  onSelectChild,
}: {
  childrenList: MobileBootstrapPayload["workspaces"]["identities"]["children"];
  selectedChildId: string | null;
  onSelectChild: (studentId: string) => void;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { t } = useAppLocale();

  const [pickerVisible, setPickerVisible] = useState(false);
  if (childrenList.length === 0) return null;
  const selectedChild =
    childrenList.find((child) => child.id === selectedChildId) ?? childrenList[0];
  const childLabel =
    [selectedChild.className, selectedChild.sectionName].filter(Boolean).join(" • ") ||
    selectedChild.admissionNumber;

  return (
    <>
      <Pressable
        accessibilityRole={childrenList.length > 1 ? "button" : undefined}
        accessibilityLabel={[
          childrenList.length > 1 ? t("Switch child") : t("Selected child"),
          selectedChild.fullName,
          childLabel,
        ]
          .filter(Boolean)
          .join(" · ")}
        accessibilityState={childrenList.length > 1 ? { expanded: pickerVisible } : undefined}
        disabled={childrenList.length < 2}
        onPress={() => setPickerVisible(true)}
        style={[
          styles.childChip,
          {
            minHeight: touchTargets.controlHeight + 4,
            borderColor: colors.border,
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          },
        ]}
      >
        <Avatar name={selectedChild.fullName} size={30} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="bodyMedium" color={colors.textPrimary} numberOfLines={1}>
            {selectedChild.fullName}
          </AppText>
          <AppText variant="micro" tone="secondary" numberOfLines={1}>
            {childLabel}
          </AppText>
        </View>
        {childrenList.length > 1 ? (
          <ChevronDown size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
        ) : null}
      </Pressable>
      <BottomSheet
        visible={pickerVisible}
        title={t("Select child")}
        onClose={() => setPickerVisible(false)}
      >
        <View style={{ gap: spacing.xs }}>
          {childrenList.map((child) => {
            const selected = child.id === selectedChild.id;
            return (
              <Pressable
                key={child.id}
                accessibilityRole="button"
                accessibilityLabel={[child.fullName, child.className, child.sectionName]
                  .filter(Boolean)
                  .join(" · ")}
                accessibilityState={{ selected }}
                onPress={() => {
                  if (!selected) {
                    onSelectChild(child.id);
                  }
                  setPickerVisible(false);
                }}
                style={[
                  styles.childChip,
                  {
                    minHeight: touchTargets.controlHeight + 4,
                    borderColor: selected ? colors.accent : colors.border,
                    backgroundColor: selected ? colors.accentSoft : colors.surface,
                    borderRadius: radius.lg,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                  },
                ]}
              >
                <Avatar name={child.fullName} size={30} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText variant="bodyMedium" color={colors.textPrimary} numberOfLines={1}>
                    {child.fullName}
                  </AppText>
                  <AppText variant="micro" tone="secondary" numberOfLines={1}>
                    {[child.className, child.sectionName].filter(Boolean).join(" • ") ||
                      child.admissionNumber}
                  </AppText>
                </View>
                {selected ? <Check size={15} color={colors.accent} strokeWidth={2} /> : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </>
  );
}

export function RoleGuard({
  allowed,
  fallbackTitle = "Access restricted",
  fallbackMessage = "You don't have access.",
  children,
}: {
  allowed: boolean;
  fallbackTitle?: string;
  fallbackMessage?: string;
  children: React.ReactNode;
}) {
  const { colors, radius, spacing } = useAppTheme();
  if (allowed) {
    return <>{children}</>;
  }
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: 6,
      }}
    >
      <AppText variant="rowTitle" color={colors.textPrimary}>
        {fallbackTitle}
      </AppText>
      <AppText variant="meta" tone="secondary">
        {fallbackMessage}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: "row", alignItems: "center" },
  compactSwitch: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  branchBanner: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  childChip: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
});
