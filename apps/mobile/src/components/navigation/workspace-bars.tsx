import React from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Building2, Check, ChevronDown, ShieldCheck, Users } from "lucide-react-native";
import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";
import { useAppTheme } from "@/theme/ThemeProvider";
import { AppButton, AppInput } from "@/components/ui/primitives";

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

  return (
    <View style={[styles.brandRow, compact ? { gap: 8 } : { gap: 12 }]}>
      {logoUrl ? (
        <Image
          source={{ uri: logoUrl }}
          style={{
            width: compact ? 34 : 44,
            height: compact ? 34 : 44,
            borderRadius: radius.md,
            backgroundColor: colors.surfaceMuted,
          }}
        />
      ) : (
        <View
          style={{
            width: compact ? 34 : 44,
            height: compact ? 34 : 44,
            borderRadius: radius.md,
            backgroundColor: colors.accentSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontWeight: "700", color: colors.accent, fontSize: compact ? 13 : 16 }}>
            {initials || "AR"}
          </Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: colors.text, fontWeight: "700", fontSize: compact ? 14 : 16 }}>
          {schoolName}
        </Text>
        <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 12 }}>
          Code: {schoolCode}
        </Text>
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
}: {
  schoolCode: string;
  onChangeCode: (value: string) => void;
  onVerify: () => void;
  loading: boolean;
  error?: string | null;
}) {
  return (
    <View style={{ gap: 12 }}>
      <AppInput
        label="School Code"
        value={schoolCode}
        onChangeText={(txt) => onChangeCode(txt.toUpperCase())}
        placeholder="e.g. SUNRISE"
        autoCapitalize="characters"
        autoCorrect={false}
        error={error ?? undefined}
        helperText="School codes identify your institution before sign-in."
      />
      <AppButton
        label={loading ? "Verifying school..." : "Continue with School Code"}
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
  const { colors, radius } = useAppTheme();
  const roles = bootstrap.workspaces.availableRoles;

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.switchHeader}>
        <SchoolBranding
          compact
          schoolName={bootstrap.school.name}
          schoolCode={bootstrap.school.code}
          logoUrl={bootstrap.school.logoUrl}
        />
        {onOpenWorkspaceModal ? (
          <Pressable
            onPress={onOpenWorkspaceModal}
            style={[
              styles.switchTrigger,
              { borderColor: colors.border, backgroundColor: colors.surfaceMuted, borderRadius: radius.pill },
            ]}
          >
            <Building2 size={14} color={colors.text} />
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>Switch</Text>
            <ChevronDown size={14} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {roles.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {roles.map((role) => {
            const active = role === activeRole;
            return (
              <Pressable
                key={role}
                onPress={() => onSelectRole(role)}
                style={[
                  styles.chip,
                  {
                    borderColor: active ? colors.accent : colors.border,
                    backgroundColor: active ? colors.accent : colors.card,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <ShieldCheck size={14} color={active ? colors.accentForeground : colors.textSecondary} />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: active ? colors.accentForeground : colors.text,
                  }}
                >
                  {role}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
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
  const { colors, radius } = useAppTheme();
  if (childrenList.length === 0) return null;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {childrenList.map((child) => {
        const selected = child.id === selectedChildId;
        return (
          <Pressable
            key={child.id}
            onPress={() => onSelectChild(child.id)}
            style={[
              styles.childChip,
              {
                borderColor: selected ? colors.accent : colors.border,
                backgroundColor: selected ? colors.accentSoft : colors.card,
                borderRadius: radius.md,
              },
            ]}
          >
            <Users size={14} color={selected ? colors.accent : colors.textSecondary} />
            <View>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>
                {child.fullName}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                {[child.className, child.sectionName].filter(Boolean).join(" • ") || child.admissionNumber}
              </Text>
            </View>
            {selected ? <Check size={14} color={colors.accent} /> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function RoleGuard({
  allowed,
  fallbackTitle = "Access restricted",
  fallbackMessage = "Your current school role does not authorize access to this view.",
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
        backgroundColor: colors.card,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: 6,
      }}
    >
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}>{fallbackTitle}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{fallbackMessage}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: "row", alignItems: "center", flex: 1 },
  switchHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  switchTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  childChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
