import React, { useState } from "react";
import { Modal, View } from "react-native";
import { useRouter } from "expo-router";
import { FileText, Maximize2, RotateCcw, Shield, X } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentIdCardAndCerts } from "@/features/student/student-queries";
import { StudentDigitalIdCard } from "@/features/student/student-widgets";

export default function StudentIdCardScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();
  const [showBack, setShowBack] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const query = useStudentIdCardAndCerts();
  const card = query.data?.idCard ?? null;

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Digital ID Card")} showBack />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={3} rowHeight={76} />
      ) : query.isError ? (
        <ErrorState
          title={t("Digital ID Card")}
          message={toConciseErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : !card ? (
        <EmptyState
          title={t("ID card not issued yet")}
          description={t("Official student ID cards are issued by the school administration.")}
          actionLabel={t("Contact support")}
          onAction={() => router.push("/(shared)/requests")}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <StudentDigitalIdCard
            card={card}
            showBack={showBack}
            onToggleSide={() => setShowBack((prev) => !prev)}
          />

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <SecondaryButton
              compact
              label={showBack ? t("Show front") : t("Show verification side")}
              icon={<RotateCcw size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={() => setShowBack((prev) => !prev)}
            />
            <SecondaryButton
              compact
              label={t("Full-screen view")}
              icon={<Maximize2 size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={() => setFullscreen(true)}
            />
            {card.hasPdf ? (
              <PrimaryButton
                compact
                label={t("Official PDF")}
                icon={<FileText size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() =>
                  router.push({
                    pathname: "/(shared)/document-viewer",
                    params: {
                      title: `${card.studentName} · ${t("Digital ID Card")}`,
                      path: MOBILE_ENDPOINTS.studentIdCardPdf,
                      mimeType: "application/pdf",
                      sensitive: "1",
                    },
                  })
                }
              />
            ) : null}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Card Details")} />
            <SurfaceGroup>
              <ListRow title={t("Card Number")} subtitle={card.cardNumber} />
              <ListRow title={t("Status")} subtitle={card.status} />
              <ListRow title={t("Issued On")} subtitle={formatDate(card.issuedAt)} />
              <ListRow
                title={t("Privacy notice")}
                subtitle={t("Issued school identity card. Only official verification reference codes are encoded.")}
                leading={<Shield size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showDivider={false}
              />
            </SurfaceGroup>
          </View>
        </View>
      )}

      <Modal visible={fullscreen} animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: "#0F172A",
            justifyContent: "center",
            padding: 20,
            gap: 20,
          }}
        >
          {card ? (
            <StudentDigitalIdCard
              card={card}
              showBack={showBack}
              onToggleSide={() => setShowBack((prev) => !prev)}
            />
          ) : null}
          <SecondaryButton
            label={t("Close")}
            icon={<X size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
            onPress={() => setFullscreen(false)}
          />
        </View>
      </Modal>
    </AppScreen>
  );
}
