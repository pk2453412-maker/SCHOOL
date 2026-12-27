import {
  studentSchoolDate,
  orderState,
  paymentInput,
  paymentMinor,
  payableInvoice,
} from "@arclivo/portal-core";
import React, { useRef, useState } from "react";
import { View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  DocumentRow,
  EmptyState,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useAppLocale } from "@/localization/i18n";
import {
  useParentFeeLedger,
  useParentFeeStructure,
  useSwitchParentChild,
} from "@/features/parent/parent-queries";
import type { ParentFeeLedgerPayload } from "@/features/parent/parent-types";
import { formatMinorCurrency } from "@/features/parent/parent-widgets";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentFeesScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const canAccessFees = Boolean(activeChild?.can_access_fees);

  const [tab, setTab] = useState<"OVERVIEW" | "STRUCTURE" | "PAYMENTS">("OVERVIEW");
  const ledgerQ = useParentFeeLedger(activeChild?.id, canAccessFees);
  const structureQ = useParentFeeStructure(
    activeChild?.id,
    null,
    canAccessFees && tab === "STRUCTURE",
  );

  const data = ledgerQ.data;
  const currency = data?.currency ?? bootstrap?.school.currency ?? "INR";
  const providers = data?.onlinePaymentProviders ?? [];

  const [checkoutInv, setCheckoutInv] = useState<ParentFeeLedgerPayload["invoices"][number] | null>(
    null,
  );
  const [selectedProvider, setSelectedProvider] = useState<"RAZORPAY" | "CASHFREE">("RAZORPAY");
  const [customAmountInput, setCustomAmountInput] = useState("");
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const lock = useRef(false);
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [notice, setNotice] = useState<{
    text: string;
    tone: "success" | "warning" | "error";
  } | null>(null);

  const openCheckoutSheet = (inv: ParentFeeLedgerPayload["invoices"][number]) => {
    if (!payableInvoice(inv)) return;
    setSelectedProvider(providers[0] ?? "RAZORPAY");
    setCustomAmountInput(paymentInput(inv.outstandingMinor));
    attempt.current = null;
    setNotice(null);
    setCheckoutInv(inv);
  };

  const handleConfirmCheckout = async () => {
    if (!activeChild || !canAccessFees || !checkoutInv || lock.current) return;
    if (providers.length === 0) {
      setNotice({ text: t("Online payment is not enabled by this school."), tone: "warning" });
      return;
    }
    const invoice = data?.invoices.find((row) => row.id === checkoutInv.id);
    const requestedMinor =
      invoice && payableInvoice(invoice)
        ? paymentMinor(customAmountInput, invoice.outstandingMinor)
        : null;
    if (!requestedMinor || !invoice) {
      setNotice({
        text: t("Enter a positive amount within the balance, with up to two decimal places."),
        tone: "error",
      });
      return;
    }
    lock.current = true;
    setSubmittingCheckout(true);
    setNotice(null);
    try {
      const providerToUse = providers.includes(selectedProvider) ? selectedProvider : providers[0];
      const fingerprint = [activeChild.id, checkoutInv.id, providerToUse, requestedMinor].join("/");
      if (attempt.current?.fingerprint !== fingerprint)
        attempt.current = { fingerprint, key: createIdempotencyKey("fee") };
      const res = await mobileApi.post<{
        order: {
          id: string;
          providerOrderId?: string | null;
          checkout?: {
            provider: "RAZORPAY" | "CASHFREE";
            mode: "sandbox" | "production";
            localSandboxSimulation?: boolean;
            providerOrderId?: string | null;
            checkoutSessionId?: string | null;
          };
        };
      }>(MOBILE_ENDPOINTS.parentFeeCheckout, {
        studentId: activeChild.id,
        invoiceId: checkoutInv.id,
        provider: providerToUse,
        amountMinor: requestedMinor,
        idempotencyKey: attempt.current.key,
      });

      if (
        useAuthStore.getState().selectedChildId &&
        useAuthStore.getState().selectedChildId !== activeChild.id
      )
        return;
      const orderId = res.order.id;
      const isLocalSandbox = Boolean(res.order.checkout?.localSandboxSimulation);
      const mode = res.order.checkout?.mode ?? "sandbox";
      setCheckoutInv(null);
      void qc.invalidateQueries({ queryKey: ["parent-fee-ledger"] });

      if (isLocalSandbox) {
        router.push({
          pathname: "/(parent)/payment-return",
          params: {
            orderId,
            studentId: activeChild.id,
            provider: providerToUse,
            sandbox: "1",
            mode,
            amountMinor: String(requestedMinor),
          },
        });
        return;
      }

      const { portalBaseUrl } = getMobilePublicEnvironment();
      const targetUrl = `${portalBaseUrl.replace(/\/$/, "")}/portal/parent/payments?orderId=${encodeURIComponent(orderId)}&provider=${providerToUse}`;
      try {
        await WebBrowser.openBrowserAsync(targetUrl);
      } finally {
        if (
          !useAuthStore.getState().selectedChildId ||
          useAuthStore.getState().selectedChildId === activeChild.id
        )
          router.push({
            pathname: "/(parent)/payment-return",
            params: { orderId, provider: providerToUse, studentId: activeChild.id },
          });
      }
    } catch (err) {
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    } finally {
      lock.current = false;
      setSubmittingCheckout(false);
    }
  };

  const pendingOrders =
    data?.onlinePaymentOrders?.filter((order) => orderState(order) === "CREATED") ?? [];
  const invoices =
    data?.invoices.filter(
      (inv) => !["CANCELLED", "DRAFT"].includes(inv.derivedStatus ?? inv.status),
    ) ?? [];
  const timezone = bootstrap?.school.timezone;
  return (
    <AppScreen
      refreshing={ledgerQ.isRefetching || structureQ.isRefetching}
      onRefresh={() => {
        if (!canAccessFees) return;
        void ledgerQ.refetch();
        if (tab === "STRUCTURE") void structureQ.refetch();
      }}
      header={<ScreenHeader title={t("Fees")} subtitle={activeChild?.fullName} />}
    >
      {notice && !checkoutInv ? <Toast message={notice.text} tone={notice.tone} /> : null}

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => {
          setNotice(null);
          void switchChild(id);
        }}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccessFees ? (
        <PermissionDeniedState
          message={t("Guardian financial access is disabled for this child.")}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SegmentedControl
            value={tab}
            onChange={(val) => setTab(val as "OVERVIEW" | "STRUCTURE" | "PAYMENTS")}
            options={[
              { label: t("Overview"), value: "OVERVIEW" },
              { label: t("Structure"), value: "STRUCTURE" },
              { label: t("Receipts"), value: "PAYMENTS" },
            ]}
          />

          {ledgerQ.isLoading ? (
            <ListSkeleton rows={5} />
          ) : ledgerQ.isError ? (
            <ApiQueryErrorState error={ledgerQ.error} onRetry={() => void ledgerQ.refetch()} />
          ) : !data ? null : tab === "OVERVIEW" ? (
            <View style={{ gap: spacing.lg }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <View style={{ width: "48.5%", flexGrow: 1 }}>
                  <MetricTile
                    label={t("Outstanding")}
                    value={formatMinorCurrency(
                      data.totals.totalOutstandingMinor,
                      currency,
                      formatCurrency,
                    )}
                    tone={Number(data.totals.totalOutstandingMinor) > 0 ? "warning" : "success"}
                  />
                </View>
                <View style={{ width: "48.5%", flexGrow: 1 }}>
                  <MetricTile
                    label={t("Overdue")}
                    value={formatMinorCurrency(
                      data.totals.totalOverdueMinor,
                      currency,
                      formatCurrency,
                    )}
                    tone={Number(data.totals.totalOverdueMinor) > 0 ? "error" : "primary"}
                  />
                </View>
                <View style={{ width: "48.5%", flexGrow: 1 }}>
                  <MetricTile
                    label={t("Total Payable")}
                    value={formatMinorCurrency(
                      data.totals.totalInvoicedMinor,
                      currency,
                      formatCurrency,
                    )}
                    tone="primary"
                  />
                </View>
                <View style={{ width: "48.5%", flexGrow: 1 }}>
                  <MetricTile
                    label={t("Paid")}
                    value={formatMinorCurrency(
                      data.totals.totalCollectedMinor,
                      currency,
                      formatCurrency,
                    )}
                    tone="success"
                  />
                </View>
              </View>

              {pendingOrders.length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={t("Pending Checkout Attempts")} />
                  <SurfaceGroup>
                    {pendingOrders.map((ord, idx, arr) => (
                      <ListRow
                        key={ord.id}
                        title={`${ord.provider} · ${formatMinorCurrency(ord.amountMinor, ord.currency, formatCurrency)}`}
                        subtitle={`${t("Created")}: ${studentSchoolDate(ord.createdAt, timezone)}`}
                        trailing={
                          <SecondaryButton
                            label={t("Check status")}
                            compact
                            onPress={() =>
                              router.push({
                                pathname: "/(parent)/payment-return",
                                params: {
                                  orderId: ord.id,
                                  studentId: activeChild.id,
                                  provider: ord.provider,
                                  sandbox: (ord.providerOrderId ?? "").startsWith("sbx_")
                                    ? "1"
                                    : "0",
                                  amountMinor: String(ord.amountMinor),
                                },
                              })
                            }
                          />
                        }
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                </View>
              ) : null}

              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t("Invoices")} />
                {invoices.length === 0 ? (
                  <EmptyState title={t("No fee invoices issued")} />
                ) : (
                  <SurfaceGroup>
                    {invoices.map((inv, idx, arr) => {
                      const status = inv.derivedStatus ?? inv.status;
                      const isPayable = payableInvoice(inv);
                      return (
                        <ListRow
                          key={inv.id}
                          title={inv.billingPeriodKey || inv.invoiceNumber}
                          subtitle={`${inv.invoiceNumber} · ${t("Due")} ${inv.dueDate.slice(0, 10)}\n${t("Outstanding")}: ${formatMinorCurrency(inv.outstandingMinor, currency, formatCurrency)}`}
                          trailing={
                            <View style={{ alignItems: "flex-end", gap: 6 }}>
                              <StatusIndicator
                                label={status}
                                tone={
                                  status === "PAID"
                                    ? "success"
                                    : status === "OVERDUE"
                                      ? "error"
                                      : "warning"
                                }
                                showIcon={false}
                              />
                              {isPayable && providers.length > 0 ? (
                                <PrimaryButton
                                  label={t("Pay")}
                                  compact
                                  onPress={() => openCheckoutSheet(inv)}
                                />
                              ) : null}
                            </View>
                          }
                          showDivider={idx < arr.length - 1}
                        />
                      );
                    })}
                  </SurfaceGroup>
                )}
              </View>
            </View>
          ) : tab === "STRUCTURE" ? (
            structureQ.isLoading ? (
              <ListSkeleton rows={5} />
            ) : structureQ.isError ? (
              <ApiQueryErrorState
                error={structureQ.error}
                onRetry={() => void structureQ.refetch()}
              />
            ) : !structureQ.data?.assignments?.length ? (
              <EmptyState title={t("No fee structure assigned")} />
            ) : (
              <View style={{ gap: spacing.lg }}>
                {structureQ.data.assignments.map((assign) => (
                  <View key={assign.id} style={{ gap: spacing.md }}>
                    <View style={{ gap: spacing.sm }}>
                      <SectionHeader title={`${assign.structureName} · ${t("Fee Heads")}`} />
                      <SurfaceGroup>
                        {assign.items.map((item, idx, arr) => (
                          <ListRow
                            key={item.id}
                            title={item.categoryName}
                            subtitle={item.optional ? t("Optional charge") : item.refundPolicy}
                            trailing={
                              <AppText variant="bodyMedium" tabular>
                                {formatMinorCurrency(
                                  item.amountMinor,
                                  assign.currency,
                                  formatCurrency,
                                )}
                              </AppText>
                            }
                            showDivider={idx < arr.length - 1}
                          />
                        ))}
                      </SurfaceGroup>
                    </View>

                    {assign.installments.length > 0 ? (
                      <View style={{ gap: spacing.sm }}>
                        <SectionHeader title={t("Installment Schedule")} />
                        <SurfaceGroup>
                          {assign.installments.map((inst, idx, arr) => (
                            <ListRow
                              key={inst.id}
                              title={inst.label}
                              subtitle={`${t("Due")}: ${inst.dueDate}`}
                              trailing={
                                <AppText variant="bodyMedium" tabular>
                                  {formatMinorCurrency(
                                    inst.amountMinor,
                                    assign.currency,
                                    formatCurrency,
                                  )}
                                </AppText>
                              }
                              showDivider={idx < arr.length - 1}
                            />
                          ))}
                        </SurfaceGroup>
                      </View>
                    ) : null}

                    {assign.lateFeeRule ? (
                      <SurfaceGroup>
                        <ListRow
                          title={`${t("Late Fee Policy")}: ${assign.lateFeeRule.name}`}
                          subtitle={`${assign.lateFeeRule.gracePeriodDays} ${t("days grace period")}`}
                          showDivider={false}
                        />
                      </SurfaceGroup>
                    ) : null}
                  </View>
                ))}

                {(structureQ.data.concessions?.length ?? 0) > 0 ? (
                  <View style={{ gap: spacing.sm }}>
                    <SectionHeader title={t("Approved Discounts & Concessions")} />
                    <SurfaceGroup>
                      {structureQ.data.concessions.map((c, idx, arr) => (
                        <ListRow
                          key={c.id}
                          title={c.name}
                          trailing={
                            <StatusIndicator
                              label={
                                c.amountMinor
                                  ? formatMinorCurrency(c.amountMinor, currency, formatCurrency)
                                  : c.basisPoints
                                    ? `${(c.basisPoints / 100).toFixed(1)}%`
                                    : c.discountKind
                              }
                              tone="success"
                              showIcon={false}
                            />
                          }
                          showDivider={idx < arr.length - 1}
                        />
                      ))}
                    </SurfaceGroup>
                  </View>
                ) : null}
              </View>
            )
          ) : (
            <View style={{ gap: spacing.sm }}>
              {!!data.onlinePaymentOrders?.length && (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={t("Online transaction history")} />
                  <SurfaceGroup>
                    {data.onlinePaymentOrders.map((row, i, rows) => {
                      const status = orderState(row);
                      return (
                        <ListRow
                          key={row.id}
                          title={
                            row.provider +
                            " · " +
                            formatMinorCurrency(row.amountMinor, row.currency, formatCurrency)
                          }
                          subtitle={studentSchoolDate(row.createdAt, timezone)}
                          trailing={
                            <StatusIndicator
                              label={t(status.replaceAll("_", " "))}
                              tone={
                                status === "CAPTURED"
                                  ? "success"
                                  : status === "FAILED" || status === "MISMATCH"
                                    ? "error"
                                    : "neutral"
                              }
                              showIcon={false}
                            />
                          }
                          showDivider={i < rows.length - 1}
                          onPress={() =>
                            router.push({
                              pathname: "/(parent)/payment-return",
                              params: { orderId: row.id, studentId: activeChild.id },
                            })
                          }
                        />
                      );
                    })}
                  </SurfaceGroup>
                </View>
              )}
              <SectionHeader title={t("Payment History & Official Receipts")} />
              {data.payments.length === 0 ? (
                <EmptyState title={t("No payments recorded yet")} />
              ) : (
                <SurfaceGroup>
                  {data.payments.map((p, idx, arr) => {
                    const paidDate = studentSchoolDate(p.verifiedAt ?? p.claimedAt ?? "", timezone);
                    const receipt = p.receipt;
                    if (receipt && !receipt.cancelledAt && p.status === "VERIFIED") {
                      return (
                        <DocumentRow
                          key={p.id}
                          title={`${receipt.receiptNumber} · ${formatMinorCurrency(p.amountMinor, currency, formatCurrency)}`}
                          subtitle={[paidDate, p.method].filter(Boolean).join(" · ")}
                          actionLabel={t("Receipt")}
                          showDivider={idx < arr.length - 1}
                          onPress={() =>
                            router.push({
                              pathname: "/(shared)/document-viewer",
                              params: {
                                title: `Receipt ${receipt.receiptNumber}`,
                                path: MOBILE_ENDPOINTS.parentFeeReceiptPdf(receipt.id),
                                mimeType: "application/pdf",
                                sensitive: "1",
                              },
                            })
                          }
                        />
                      );
                    }
                    return (
                      <ListRow
                        key={p.id}
                        title={formatMinorCurrency(p.amountMinor, currency, formatCurrency)}
                        subtitle={[paidDate || t("Pending"), p.method, p.paymentNumber]
                          .filter(Boolean)
                          .join(" · ")}
                        trailing={
                          <StatusIndicator
                            label={p.status}
                            tone={
                              p.status === "VERIFIED"
                                ? "success"
                                : p.status === "FAILED"
                                  ? "error"
                                  : "warning"
                            }
                            showIcon={false}
                          />
                        }
                        showDivider={idx < arr.length - 1}
                      />
                    );
                  })}
                </SurfaceGroup>
              )}
            </View>
          )}
        </View>
      )}

      <BottomSheet
        visible={canAccessFees && Boolean(checkoutInv)}
        title={t("Review Fee Payment")}
        onClose={() => {
          if (!submittingCheckout) setCheckoutInv(null);
        }}
      >
        {checkoutInv ? (
          <View style={{ gap: spacing.md }}>
            <SurfaceGroup>
              <ListRow
                title={t("Invoice")}
                trailing={<AppText variant="bodyMedium">{checkoutInv.invoiceNumber}</AppText>}
              />
              <ListRow
                title={t("Outstanding")}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {formatMinorCurrency(checkoutInv.outstandingMinor, currency, formatCurrency)}
                  </AppText>
                }
                showDivider={false}
              />
            </SurfaceGroup>

            {providers.length > 1 ? (
              <SelectInput
                label={t("Payment Gateway")}
                value={selectedProvider}
                options={providers.map((p) => ({ label: p, value: p }))}
                onSelect={(val) => setSelectedProvider(val as "RAZORPAY" | "CASHFREE")}
              />
            ) : null}

            <TextInputField
              label={`${t("Amount to Pay")} (${currency})`}
              keyboardType="decimal-pad"
              value={customAmountInput}
              onChangeText={(value) => {
                setCustomAmountInput(value);
                setNotice(null);
              }}
              helperText={t("You can pay the full balance or a permitted partial installment.")}
            />

            {notice && (
              <AppText variant="micro" color={colors.error}>
                {notice.text}
              </AppText>
            )}
            <AppText variant="micro" color={colors.textSecondary}>
              {t("Amounts are validated on the school server before completing payment.")}
            </AppText>

            <PrimaryButton
              label={submittingCheckout ? t("Starting Checkout...") : t("Proceed to Pay")}
              loading={submittingCheckout}
              disabled={submittingCheckout}
              onPress={() => void handleConfirmCheckout()}
            />
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
