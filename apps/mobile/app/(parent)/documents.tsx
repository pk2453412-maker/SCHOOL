import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  DocumentRow,
  EmptyState,
  ListSkeleton,
  TextInputField,
  PermissionDeniedState,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentDocuments, useSwitchParentChild } from "@/features/parent/parent-queries";
import { ParentIdCardPanel } from "@/features/parent/parent-widgets";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentDocumentsScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const canAccessDocs = Boolean(activeChild?.can_access_documents);
  const currency = bootstrap?.school.currency ?? "INR";

  const docsQ = useParentDocuments(activeChild?.id, canAccessDocs);
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const match = (d: { title: string }) => d.title.toLowerCase().includes(q);
  const source = docsQ.data;
  const data = source && {
    ...source,
    reportCards: source.reportCards.filter(match),
    admitCards: source.admitCards.filter(match),
    certificates: source.certificates.filter(match),
    feeReceipts: source.feeReceipts.filter(match),
    documents: source.documents.filter((d) => match(d) || d.category.toLowerCase().includes(q)),
  };

  const openDocument = (title: string, path: string, mimeType = "application/pdf") => {
    router.push({
      pathname: "/(shared)/document-viewer",
      params: { title, path, mimeType, sensitive: "1" },
    });
  };

  return (
    <AppScreen
      refreshing={docsQ.isRefetching}
      onRefresh={canAccessDocs ? () => void docsQ.refetch() : undefined}
      header={<ScreenHeader title={t("Documents")} subtitle={activeChild?.fullName} showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccessDocs ? (
        <PermissionDeniedState
          message={t("Document access is restricted for this guardian relationship.")}
        />
      ) : docsQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : docsQ.isError ? (
        <ApiQueryErrorState error={docsQ.error} onRetry={() => void docsQ.refetch()} />
      ) : data ? (
        <View style={{ gap: spacing.lg }}>
          {data.idCard ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Student ID Card")}
                actionLabel={data.idCard.pdfUrl ? t("Open PDF") : undefined}
                onActionPress={
                  data.idCard.pdfUrl
                    ? () =>
                        openDocument(`${data.idCard!.studentName} ID Card`, data.idCard!.pdfUrl!)
                    : undefined
                }
              />
              <ParentIdCardPanel
                schoolName={data.idCard.schoolName}
                studentName={data.idCard.studentName}
                admissionNumber={data.idCard.admissionNumber}
                className={data.idCard.className}
                sectionName={data.idCard.sectionName}
                rollNumber={data.idCard.rollNumber}
                cardNumber={data.idCard.cardNumber}
                status={data.idCard.status}
                issuedAt={data.idCard.issuedAt}
              />
            </View>
          ) : null}

          <TextInputField label={t("Search documents")} value={search} onChangeText={setSearch} />
          {data.reportCards.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Report Cards")} />
              <SurfaceGroup>
                {data.reportCards.map((rc, idx, arr) => (
                  <DocumentRow
                    key={rc.id}
                    title={rc.title}
                    subtitle={rc.issuedAt}
                    actionLabel={t("Open")}
                    showDivider={idx < arr.length - 1}
                    onPress={() => openDocument(rc.title, rc.pdfUrl, rc.mimeType)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {data.admitCards.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Admit Cards")} />
              <SurfaceGroup>
                {data.admitCards.map((ac, idx, arr) => (
                  <DocumentRow
                    key={ac.id}
                    title={ac.title}
                    subtitle={ac.issuedAt}
                    actionLabel={t("Open")}
                    showDivider={idx < arr.length - 1}
                    onPress={() => openDocument(ac.title, ac.pdfUrl, ac.mimeType)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {data.certificates.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Certificates")} />
              <SurfaceGroup>
                {data.certificates.map((cert, idx, arr) => (
                  <DocumentRow
                    key={cert.id}
                    title={cert.title}
                    subtitle={cert.pdfUrl ? cert.issuedAt : t("PDF not available")}
                    actionLabel={cert.pdfUrl ? t("Open") : undefined}
                    showDivider={idx < arr.length - 1}
                    onPress={
                      cert.pdfUrl
                        ? () => openDocument(cert.title, cert.pdfUrl!, cert.mimeType)
                        : undefined
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {data.feeReceipts.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Fee Receipts")} />
              <SurfaceGroup>
                {data.feeReceipts.map((fr, idx, arr) => (
                  <DocumentRow
                    key={fr.id}
                    title={fr.title}
                    subtitle={`${fr.issuedAt} · ${formatCurrency(Number(fr.amountMinor) / 100, currency)}`}
                    actionLabel={t("Open")}
                    showDivider={idx < arr.length - 1}
                    onPress={() => openDocument(fr.title, fr.pdfUrl, fr.mimeType)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {data.documents.length ||
          !(
            data.reportCards.length +
            data.admitCards.length +
            data.certificates.length +
            data.feeReceipts.length
          ) ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("School-Issued Documents")} />
              {data.documents.length === 0 ? (
                <EmptyState
                  title={
                    q ? t("No matching documents") : t("No verified student documents uploaded")
                  }
                />
              ) : (
                <SurfaceGroup>
                  {data.documents.map((doc, idx, arr) => (
                    <DocumentRow
                      key={doc.id}
                      title={doc.title}
                      subtitle={`${doc.category} · ${doc.createdAt}`}
                      actionLabel={t("Open")}
                      showDivider={idx < arr.length - 1}
                      onPress={() => openDocument(doc.title, doc.downloadUrl, doc.mimeType)}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}
        </View>
      ) : null}
    </AppScreen>
  );
}
