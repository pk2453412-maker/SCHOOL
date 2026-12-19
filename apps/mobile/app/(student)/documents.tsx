import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Award, BadgeCheck, BookOpen, FileCheck2, FileText, FolderOpen, Receipt } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  AppScreen,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import {
  useStudentAcademics,
  useStudentDocuments,
  useStudentExaminations,
  useStudentFees,
  useStudentIdCardAndCerts,
  useStudentResults,
} from "@/features/student/student-queries";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

type DocFilter = "ALL" | "OFFICIAL" | "ACADEMIC" | "LEARNING";

export default function StudentDocumentCenterScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();
  const caps = useMobileCapabilities();

  const [filter, setFilter] = useState<DocFilter>("ALL");
  const [search, setSearch] = useState("");

  const docs = useStudentDocuments();
  const idCardCerts = useStudentIdCardAndCerts();
  const exams = useStudentExaminations();
  const results = useStudentResults();
  const academics = useStudentAcademics();
  const fees = useStudentFees(caps.canViewOwnFeesReadOnly);

  const openViewer = (title: string, path: string, sensitive = true, mimeType = "application/pdf") => {
    router.push({
      pathname: "/(shared)/document-viewer",
      params: { title, path, mimeType, sensitive: sensitive ? "1" : "0" },
    });
  };

  const queryTerm = search.trim().toLowerCase();
  const match = (s: string) => !queryTerm || s.toLowerCase().includes(queryTerm);

  const admitCards = useMemo(
    () => (exams.data?.examinations ?? []).filter((e) => e.admitCard !== null && match(e.name)),
    [exams.data, queryTerm],
  );
  const reportCards = useMemo(
    () => (results.data?.reportCards ?? []).filter((r) => r.resultVersion?.isPublished && match(r.examination.name)),
    [results.data, queryTerm],
  );
  const certs = useMemo(
    () => (idCardCerts.data?.certificates ?? []).filter((c) => match(c.certificateType + c.certificateNumber)),
    [idCardCerts.data, queryTerm],
  );
  const learningDocs = useMemo(
    () => (academics.data?.materials ?? []).filter((m) => Boolean(m.fileAssetId) && match(m.title + m.subjectName)),
    [academics.data, queryTerm],
  );
  const issuedDocs = useMemo(
    () => (docs.data ?? []).filter((d) => match(d.title + d.category)),
    [docs.data, queryTerm],
  );

  const isLoading = docs.isLoading || idCardCerts.isLoading;
  const error = docs.error || idCardCerts.error;

  const hasAny =
    Boolean(idCardCerts.data?.idCard) ||
    reportCards.length > 0 ||
    admitCards.length > 0 ||
    certs.length > 0 ||
    issuedDocs.length > 0 ||
    learningDocs.length > 0 ||
    (fees.data?.receipts?.length ?? 0) > 0;

  return (
    <AppScreen
      refreshing={docs.isRefetching || idCardCerts.isRefetching}
      onRefresh={() => {
        void docs.refetch();
        void idCardCerts.refetch();
        void exams.refetch();
        void results.refetch();
      }}
      header={<ScreenHeader title={t("Documents")} showBack />}
    >
      <TextInputField
        value={search}
        onChangeText={setSearch}
        placeholder={t("Search documents, report cards, certificates...")}
        accessibilityLabel={t("Search documents")}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["ALL", "OFFICIAL", "ACADEMIC", "LEARNING"] as const).map((cat) => (
          <FilterChip
            key={cat}
            label={t(cat === "ALL" ? "All" : cat === "OFFICIAL" ? "Official" : cat === "ACADEMIC" ? "Academic" : "Learning")}
            selected={filter === cat}
            onPress={() => setFilter(cat)}
          />
        ))}
      </View>

      {isLoading ? (
        <ListSkeleton rows={5} rowHeight={60} />
      ) : error ? (
        <ErrorState
          title={t("Documents")}
          message={toConciseErrorMessage(error)}
          onRetry={() => void docs.refetch()}
        />
      ) : !hasAny ? (
        <EmptyState
          icon={<FolderOpen size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
          title={t("No documents available")}
          description={t("Official ID cards, report cards, admit cards, and certificates will appear here.")}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {(filter === "ALL" || filter === "OFFICIAL") && idCardCerts.data?.idCard && match("id card") ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Identity Card")} />
              <SurfaceGroup>
                <ListRow
                  title={`${t("Digital ID Card")} · #${idCardCerts.data.idCard.cardNumber}`}
                  subtitle={`${idCardCerts.data.idCard.academicSession ?? ""} · ${idCardCerts.data.idCard.status}`}
                  leading={<BadgeCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={false}
                  onPress={() => router.push("/(student)/id-card")}
                />
              </SurfaceGroup>
            </View>
          ) : null}

          {(filter === "ALL" || filter === "ACADEMIC") && (reportCards.length > 0 || admitCards.length > 0) ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Academic Records")} />
              <SurfaceGroup>
                {reportCards.map((rc, idx) => (
                  <ListRow
                    key={rc.id}
                    title={`${rc.examination.name} · ${t("Report Card")}`}
                    subtitle={formatDate(rc.issuedAt)}
                    leading={<FileText size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < reportCards.length - 1 || admitCards.length > 0}
                    onPress={() =>
                      openViewer(`${rc.examination.name} · ${t("Report Card")}`, rc.pdfUrl, true)
                    }
                  />
                ))}
                {admitCards.map((ex, idx) => (
                  <ListRow
                    key={ex.admitCard!.id}
                    title={`${ex.name} · ${t("Admit card")}`}
                    subtitle={`#${ex.admitCard!.cardNumber}`}
                    leading={<FileCheck2 size={17} color={colors.info} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < admitCards.length - 1}
                    onPress={() =>
                      openViewer(
                        `${ex.name} · ${t("Admit card")}`,
                        MOBILE_ENDPOINTS.studentAdmitCardPdf(ex.admitCard!.id),
                        true,
                      )
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {(filter === "ALL" || filter === "OFFICIAL") && (certs.length > 0 || issuedDocs.length > 0) ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Certificates & School Documents")} />
              <SurfaceGroup>
                {certs.map((cert, idx) => (
                  <ListRow
                    key={cert.id}
                    title={`${cert.certificateType} · #${cert.certificateNumber}`}
                    subtitle={cert.issuedDate ? formatDate(cert.issuedDate) : cert.status}
                    leading={<Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron={cert.hasPdf}
                    showDivider={idx < certs.length - 1 || issuedDocs.length > 0}
                    onPress={
                      cert.hasPdf
                        ? () =>
                            openViewer(
                              `${cert.certificateType} #${cert.certificateNumber}`,
                              MOBILE_ENDPOINTS.studentCertificatePdf(cert.id),
                              true,
                            )
                        : undefined
                    }
                  />
                ))}
                {issuedDocs.map((doc, idx) => (
                  <ListRow
                    key={doc.id}
                    title={doc.title}
                    subtitle={`${doc.category} · ${formatDate(doc.createdAt)}`}
                    leading={<FileText size={16} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={doc.status} tone="info" />}
                    showChevron
                    showDivider={idx < issuedDocs.length - 1}
                    onPress={() =>
                      openViewer(doc.title, MOBILE_ENDPOINTS.studentDocumentFile(doc.fileAssetId), true)
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {(filter === "ALL" || filter === "OFFICIAL") &&
          fees.data?.allowedByPolicy &&
          (fees.data.receipts?.length ?? 0) > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Fee Receipts")} />
              <SurfaceGroup>
                {fees.data.receipts.map((rcpt, idx) => (
                  <ListRow
                    key={rcpt.id}
                    title={`${t("Receipt")} #${rcpt.receiptNumber}`}
                    subtitle={formatDate(rcpt.issuedAt)}
                    leading={<Receipt size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showDivider={idx < fees.data!.receipts.length - 1}
                    onPress={() => router.push("/(student)/fees")}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {(filter === "ALL" || filter === "LEARNING") && learningDocs.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Learning Documents")} />
              <SurfaceGroup>
                {learningDocs.slice(0, 12).map((mat, idx) => (
                  <ListRow
                    key={mat.id}
                    title={mat.title}
                    subtitle={`${mat.subjectName} · ${mat.materialKind}`}
                    leading={<BookOpen size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < Math.min(learningDocs.length, 12) - 1}
                    onPress={() =>
                      openViewer(
                        mat.title,
                        mat.streamUrl ?? `/api/v1/school/lms/materials/${mat.id}/stream`,
                        false,
                        mat.mimeType ?? "application/pdf",
                      )
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
