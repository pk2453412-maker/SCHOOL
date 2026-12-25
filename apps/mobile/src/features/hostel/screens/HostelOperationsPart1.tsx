import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ClipboardCheck,
  HeartPulse,
  IndianRupee,
  Megaphone,
  Package,
  Settings,
  ShieldAlert,
  Users,
  UtensilsCrossed,
  Wrench,
} from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  BottomSheet,
  ConfirmationDialog,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useNetInfo } from "@react-native-community/netinfo";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  useHostelDerived,
  useHostelEndpointMutation,
  useHostelIntegrations,
  useHostelMutation,
  useHostelWorkspace,
} from "../hostel-api";
import { useHostelStrings } from "../hostel-locale";
import { HostelShell } from "../HostelShell";

export type OpsPart1Mode = "hub" | "mess" | "fees" | "inspections" | "housekeeping" | "maintenance" | "inventory";

export function HostelOperationsPart1({ mode = "hub" }: { mode?: OpsPart1Mode }) {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const strings = useHostelStrings();
  const isOnline = useNetInfo().isConnected !== false;

  const [hostelId, setHostelId] = useState("");
  const [sheet, setSheet] = useState<null | "menu" | "meal" | "inspection" | "housekeeping" | "maintenance" | "inventory" | "feeQuery">(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [mealType, setMealType] = useState("BREAKFAST");
  const [mealDate, setMealDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mealCount, setMealCount] = useState("40");
  const [foodItems, setFoodItems] = useState("");
  const [allergens, setAllergens] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [itemId, setItemId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [itemQty, setItemQty] = useState("1");
  const [confirmClearRoom, setConfirmClearRoom] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const query = useHostelWorkspace({ hostelId });
  const data = query.data;
  const derived = useHostelDerived(data, hostelId);
  const caps = derived.capabilities;
  const integrationsQ = useHostelIntegrations(
    derived.activeHostelId,
    ["fees", "inventory", "mess"].includes(mode),
  );

  const createMut = useHostelMutation("/api/v1/school/hostel/workspace");
  const decideMut = useHostelMutation("/api/v1/school/hostel/workspace", "PATCH");
  const endpointMut = useHostelEndpointMutation();
  const invMut = useHostelMutation("/api/v1/school/hostel/workspace/integrations");

  const recordsByKind = (k: string) => (data?.records ?? []).filter((r) => r.kind === k);

  if (mode === "hub") {
    const sections = [
      { title: strings.modules.buildings, route: "/(roles)/hostel-buildings", Icon: Building2, show: caps.canViewHostel },
      { title: strings.modules.floors, route: "/(roles)/hostel-floors", Icon: Building2, show: caps.canViewHostel },
      { title: strings.modules.students, route: "/(roles)/hostel-students", Icon: Users, show: caps.canViewHostel },
      { title: strings.modules.transfers, route: "/(roles)/hostel-transfers", Icon: Users, show: caps.canTransfer },
      { title: strings.modules.visitors, route: "/(roles)/hostel-visitors", Icon: Users, show: caps.canManageVisitors },
      { title: strings.modules.mess, route: "/(roles)/hostel-mess", Icon: UtensilsCrossed, show: caps.canManageMess || caps.canViewHostel },
      { title: strings.modules.fees, route: "/(roles)/hostel-fees", Icon: IndianRupee, show: caps.canViewFees },
      { title: strings.modules.inspections, route: "/(roles)/hostel-inspections", Icon: ClipboardCheck, show: caps.canInspectMaintenance },
      { title: strings.modules.housekeeping, route: "/(roles)/hostel-housekeeping", Icon: ClipboardCheck, show: caps.canInspectMaintenance },
      { title: strings.modules.maintenance, route: "/(roles)/hostel-maintenance", Icon: Wrench, show: caps.canInspectMaintenance },
      { title: strings.modules.inventory, route: "/(roles)/hostel-inventory", Icon: Package, show: caps.canManageInventory },
      { title: strings.modules.complaints, route: "/(roles)/hostel-safety?focus=complaints", Icon: ShieldAlert, show: caps.canManageComplaints || caps.canViewHostel },
      { title: strings.modules.discipline, route: "/(roles)/hostel-safety?focus=discipline", Icon: ShieldAlert, show: caps.canManageDiscipline },
      { title: strings.modules.welfare, route: "/(roles)/hostel-safety?focus=welfare", Icon: HeartPulse, show: caps.canManageSensitive },
      { title: strings.modules.emergency, route: "/(roles)/hostel-safety?focus=emergency", Icon: ShieldAlert, show: caps.canManageEmergency || caps.canViewHostel },
      { title: strings.modules.staff, route: "/(roles)/hostel-staff", Icon: Users, show: caps.canManageStaff },
      { title: strings.modules.activities, route: "/(roles)/hostel-community?focus=activities", Icon: Activity, show: caps.canViewHostel },
      { title: strings.modules.notices, route: "/(roles)/hostel-community?focus=notices", Icon: Megaphone, show: caps.canManageNotices || caps.canViewHostel },
      { title: strings.modules.reports, route: "/(roles)/hostel-reports", Icon: BarChart3, show: caps.canViewReports },
      { title: strings.modules.notifications, route: "/(roles)/hostel-notifications", Icon: Bell, show: true },
      { title: strings.modules.myWorkspace, route: "/(roles)/hostel-workspace", Icon: Briefcase, show: true },
      { title: strings.modules.settings, route: "/(roles)/hostel-settings", Icon: Settings, show: true },
    ].filter((s) => s.show);

    return (
      <HostelShell
        activeTab="more"
        title={strings.tabs.more}
        data={data}
        selectedHostelId={derived.activeHostelId}
        onSelectHostelId={setHostelId}
        isOffline={!isOnline}
        refreshing={query.isRefetching}
        onRefresh={() => void query.refetch()}
      >
        <SurfaceGroup>
          {sections.map((sec, idx, arr) => {
            const Icon = sec.Icon;
            return (
              <ListRow
                key={sec.title}
                title={sec.title}
                leading={<Icon size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() => router.push(sec.route as never)}
              />
            );
          })}
        </SurfaceGroup>
      </HostelShell>
    );
  }

  return (
    <HostelShell
      activeTab="more"
      title={
        mode === "mess"
          ? strings.modules.mess
          : mode === "fees"
            ? strings.modules.fees
            : mode === "inspections"
              ? strings.modules.inspections
              : mode === "housekeeping"
                ? strings.modules.housekeeping
                : mode === "maintenance"
                  ? strings.modules.maintenance
                  : strings.modules.inventory
      }
      data={data}
      selectedHostelId={derived.activeHostelId}
      onSelectHostelId={setHostelId}
      showBack
      isOffline={!isOnline}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <Toast message={toast?.msg ?? null} tone={toast?.tone ?? "info"} onDismiss={() => setToast(null)} />

      {query.isLoading && !data ? (
        <ListSkeleton rows={5} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? null : mode === "mess" ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile label={strings.tr("Expected Meals", "अपेक्षित भोजन")} value={String(data.messSummary?.expectedMealCount ?? derived.allocations.length)} />
            <MetricTile label={strings.tr("On Leave", "छुट्टी पर")} value={String(data.messSummary?.approvedLeaveCount ?? 0)} />
            <MetricTile label={strings.tr("Published Menus", "प्रकाशित मेनू")} value={String(recordsByKind("MENU").filter((m) => m.status === "PUBLISHED").length)} />
          </View>
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            {caps.canManageMess ? (
              <>
                <AppButton compact label={`+ ${strings.tr("Food Menu", "भोजन सूची")}`} onPress={() => setSheet("menu")} />
                <AppButton compact variant="secondary" label={`+ ${strings.tr("Meal Attendance", "भोजन उपस्थिति")}`} onPress={() => setSheet("meal")} />
              </>
            ) : null}
          </View>
          <SectionHeader title={strings.modules.mess} />
          <SurfaceGroup>
            {[...recordsByKind("MENU"), ...recordsByKind("MEAL")].map((rec, idx, arr) => (
              <ListRow
                key={rec.id}
                title={`${rec.kind}: ${rec.title}`}
                subtitle={rec.createdAt.slice(0, 10)}
                trailing={
                  rec.kind === "MENU" && (rec.status === "SUBMITTED" || rec.status === "APPROVED") && caps.canManageMess ? (
                    <AppButton
                      compact
                      variant="secondary"
                      label={
                        rec.status === "SUBMITTED"
                          ? strings.tr("Approve", "स्वीकृत करें")
                          : strings.tr("Publish", "प्रकाशित करें")
                      }
                      onPress={() =>
                        decideMut.mutate(
                          {
                            id: rec.id,
                            expectedVersion: rec.version,
                            action: rec.status === "SUBMITTED" ? "APPROVE" : "PUBLISH",
                            remarks:
                              rec.status === "SUBMITTED"
                                ? "Menu approved for hostel residents"
                                : "Menu published to notice feed",
                          },
                          {
                            onSuccess: () =>
                              setToast({
                                msg:
                                  rec.status === "SUBMITTED"
                                    ? strings.tr("Menu approved.", "मेनू स्वीकृत हुआ।")
                                    : strings.tr("Menu published.", "मेनू प्रकाशित हुआ।"),
                                tone: "success",
                              }),
                            onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                          },
                        )
                      }
                    />
                  ) : (
                    <StatusIndicator label={rec.status} tone={rec.status === "PUBLISHED" ? "success" : "info"} showIcon={false} />
                  )
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      ) : mode === "fees" ? (
        <View style={{ gap: spacing.md }}>
          <AppButton
            variant="secondary"
            label={strings.tr("Submit Fee Correction / Enquiry", "शुल्क सुधार अनुरोध भेजें")}
            onPress={() => setSheet("feeQuery")}
          />
          <SectionHeader title={strings.tr("Hostel Fee Ledger (Read-Only)", "छात्रावास शुल्क (केवल देखने योग्य)")} />
          <SurfaceGroup>
            {(integrationsQ.data?.fees ?? []).map((inv, idx, arr) => (
              <ListRow
                key={inv.id}
                title={`${inv.invoiceNumber} · ${inv.category}`}
                subtitle={`${inv.description} · Due ${inv.dueDate.slice(0, 10)} · ${inv.amountMinor} ${inv.currency}`}
                trailing={<StatusIndicator label={inv.invoiceStatus} tone={inv.invoiceStatus === "PAID" ? "success" : "warning"} showIcon={false} />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      ) : mode === "inspections" || mode === "housekeeping" ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader
            title={mode === "inspections" ? strings.modules.inspections : strings.modules.housekeeping}
            actionLabel={`+ ${strings.tr("Log Record", "नया रिकॉर्ड")}`}
            onActionPress={() => setSheet(mode === "inspections" ? "inspection" : "housekeeping")}
          />
          <SurfaceGroup>
            {recordsByKind(mode === "inspections" ? "INSPECTION" : "HOUSEKEEPING").map((rec, idx, arr) => (
              <ListRow
                key={rec.id}
                title={rec.title}
                subtitle={`${rec.priority} · ${rec.createdAt.slice(0, 10)}`}
                trailing={
                  rec.status !== "COMPLETED" ? (
                    <AppButton
                      compact
                      variant="secondary"
                      label={strings.tr("Complete", "पूर्ण")}
                      onPress={() =>
                        decideMut.mutate(
                          {
                            id: rec.id,
                            expectedVersion: rec.version,
                            action: rec.status === "SUBMITTED" ? "START" : "COMPLETE",
                            remarks: "Checklist verified by hostel staff",
                          },
                          {
                            onSuccess: () => setToast({ msg: strings.tr("Completed.", "पूर्ण हुआ।"), tone: "success" }),
                            onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                          },
                        )
                      }
                    />
                  ) : (
                    <StatusIndicator label={rec.status} tone="success" showIcon={false} />
                  )
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      ) : mode === "maintenance" ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader
            title={strings.modules.maintenance}
            actionLabel={`+ ${strings.tr("Report Issue", "समस्या दर्ज करें")}`}
            onActionPress={() => setSheet("maintenance")}
          />
          <SurfaceGroup>
            {recordsByKind("MAINTENANCE").map((rec, idx, arr) => (
              <ListRow
                key={rec.id}
                title={rec.title}
                subtitle={`${rec.priority} · ${rec.createdAt.slice(0, 10)}`}
                trailing={
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {rec.status === "COMPLETED" && rec.roomId ? (
                      <AppButton
                        compact
                        label={strings.tr("Clear Room", "कमरा तैयार")}
                        onPress={() => setConfirmClearRoom(rec.roomId!)}
                      />
                    ) : rec.status !== "CLEARED" ? (
                      <AppButton
                        compact
                        variant="secondary"
                        label={rec.status === "SUBMITTED" ? strings.tr("Start", "शुरू करें") : strings.tr("Complete", "पूर्ण")}
                        onPress={() =>
                          decideMut.mutate(
                            {
                              id: rec.id,
                              expectedVersion: rec.version,
                              action: rec.status === "SUBMITTED" ? "START" : "COMPLETE",
                              remarks:
                                rec.status === "SUBMITTED"
                                  ? "Maintenance work started"
                                  : "Repair completed and ready for inspection",
                            },
                            {
                              onSuccess: () => setToast({ msg: strings.tr("Ticket updated.", "अपडेट किया गया।"), tone: "success" }),
                              onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                            },
                          )
                        }
                      />
                    ) : (
                      <StatusIndicator label="CLEARED" tone="success" showIcon={false} />
                    )}
                  </View>
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <SectionHeader
            title={strings.modules.inventory}
            actionLabel={`+ ${strings.tr("Stock Request", "सामग्री मांग")}`}
            onActionPress={() => {
              setItemId(integrationsQ.data?.items[0]?.id ?? "");
              setWarehouseId(integrationsQ.data?.warehouses[0]?.id ?? "");
              setSheet("inventory");
            }}
          />
          <SurfaceGroup>
            {(integrationsQ.data?.items ?? []).map((item, idx, arr) => (
              <ListRow
                key={item.id}
                title={item.name}
                subtitle={`${strings.tr("Unit", "इकाई")}: ${item.unitCode}`}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
          <SectionHeader title={strings.tr("Recent Inventory Requests", "हालिया सामग्री अनुरोध")} />
          <SurfaceGroup>
            {(integrationsQ.data?.requests ?? []).map((req, idx, arr) => (
              <ListRow
                key={req.id}
                title={req.reason}
                subtitle={req.createdAt.slice(0, 10)}
                trailing={<StatusIndicator label={req.status} tone="info" showIcon={false} />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      )}

      <BottomSheet
        visible={Boolean(sheet)}
        title={strings.tr("Record Entry", "नया रिकॉर्ड")}
        onClose={() => setSheet(null)}
      >
        {sheet === "menu" ? (
          <>
            <SelectInput
              label={strings.tr("Meal category", "भोजन समय")}
              value={mealType}
              options={[
                { label: "Breakfast", value: "BREAKFAST" },
                { label: "Mid-morning", value: "MID_MORNING" },
                { label: "Lunch", value: "LUNCH" },
                { label: "Evening Snack", value: "EVENING_SNACK" },
                { label: "Dinner", value: "DINNER" },
              ]}
              onSelect={setMealType}
            />
            <TextInputField label={strings.tr("Date (YYYY-MM-DD)", "तिथि")} value={mealDate} onChangeText={setMealDate} />
            <TextInputField label={strings.tr("Food items", "भोजन सामग्री")} required value={foodItems} onChangeText={setFoodItems} />
            <TextInputField label={strings.tr("Dietary / allergen info (authorized)", "एलर्जी जानकारी")} value={allergens} onChangeText={setAllergens} />
            <AppButton
              label={strings.actions.submit}
              loading={createMut.isPending}
              disabled={foodItems.trim().length < 3}
              onPress={() => {
                createMut.mutate(
                  {
                    hostelId: derived.activeHostelId,
                    kind: "MENU",
                    title: `${mealType} Menu (${mealDate})`,
                    description: foodItems.trim(),
                    data: {
                      date: mealDate,
                      meal: mealType,
                      ...(allergens.trim() ? { allergens: allergens.trim() } : {}),
                    },
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setFoodItems("");
                      setAllergens("");
                      setToast({ msg: strings.tr("Menu saved.", "मेनू सहेजा गया।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}

        {sheet === "meal" ? (
          <>
            <SelectInput
              label={strings.tr("Meal category", "भोजन समय")}
              value={mealType}
              options={[
                { label: "Breakfast", value: "BREAKFAST" },
                { label: "Lunch", value: "LUNCH" },
                { label: "Evening Snack", value: "EVENING_SNACK" },
                { label: "Dinner", value: "DINNER" },
              ]}
              onSelect={setMealType}
            />
            <TextInputField label={strings.tr("Date (YYYY-MM-DD)", "तिथि")} value={mealDate} onChangeText={setMealDate} />
            <TextInputField label={strings.tr("Served count", "परोसे गए भोजन की संख्या")} keyboardType="numeric" value={mealCount} onChangeText={setMealCount} />
            <AppButton
              label={strings.actions.submit}
              loading={createMut.isPending}
              onPress={() => {
                createMut.mutate(
                  {
                    hostelId: derived.activeHostelId,
                    kind: "MEAL",
                    title: `${mealType} Participation (${mealDate})`,
                    description: `${mealType} served count logged for ${mealDate}: ${mealCount}`,
                    data: { date: mealDate, meal: mealType, count: Number(mealCount || 0) },
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setToast({ msg: strings.tr("Meal participation recorded.", "भोजन उपस्थिति दर्ज की गई।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}

        {(sheet === "inspection" || sheet === "housekeeping" || sheet === "maintenance" || sheet === "feeQuery") ? (
          <>
            {sheet !== "feeQuery" ? (
              <SelectInput
                label={strings.tr("Room / Area", "कमरा / क्षेत्र")}
                value={selectedRoomId}
                options={[
                  { label: strings.tr("Common Area", "सामान्य क्षेत्र"), value: "" },
                  ...derived.rooms.map((r) => ({ label: `Room ${r.roomNumber}`, value: r.id })),
                ]}
                onSelect={setSelectedRoomId}
              />
            ) : null}
            <TextInputField label={strings.tr("Title", "शीर्षक")} required value={title} onChangeText={setTitle} />
            <TextInputField label={strings.tr("Details / Notes", "विवरण / टिप्पणी")} value={description} onChangeText={setDescription} />
            <SelectInput
              label={strings.tr("Priority", "प्राथमिकता")}
              value={priority}
              options={[
                { label: "LOW", value: "LOW" },
                { label: "NORMAL", value: "NORMAL" },
                { label: "HIGH", value: "HIGH" },
                { label: "URGENT", value: "URGENT" },
              ]}
              onSelect={setPriority}
            />
            <AppButton
              label={strings.actions.submit}
              loading={createMut.isPending}
              disabled={title.trim().length < 3}
              onPress={() => {
                const recordKind =
                  sheet === "inspection"
                    ? "INSPECTION"
                    : sheet === "housekeeping"
                      ? "HOUSEKEEPING"
                      : sheet === "maintenance"
                        ? "MAINTENANCE"
                        : "FEE_QUERY";
                createMut.mutate(
                  {
                    hostelId: derived.activeHostelId,
                    roomId: selectedRoomId || null,
                    kind: recordKind,
                    title: title.trim(),
                    description: description.trim().length >= 3 ? description.trim() : title.trim(),
                    priority,
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setTitle("");
                      setDescription("");
                      setToast({ msg: strings.tr("Record created.", "रिकॉर्ड सहेजा गया।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}

        {sheet === "inventory" ? (
          <>
            <SelectInput
              label={strings.tr("Warehouse", "भंडार")}
              value={warehouseId}
              options={(integrationsQ.data?.warehouses ?? []).map((w) => ({ label: w.name, value: w.id }))}
              onSelect={setWarehouseId}
            />
            <SelectInput
              label={strings.tr("Inventory item", "सामग्री चुनें")}
              value={itemId}
              options={(integrationsQ.data?.items ?? []).map((i) => ({ label: `${i.name} (${i.unitCode})`, value: i.id }))}
              onSelect={setItemId}
            />
            <TextInputField label={strings.tr("Quantity", "मात्रा")} keyboardType="numeric" value={itemQty} onChangeText={setItemQty} />
            <TextInputField label={strings.tr("Reason / Notes", "कारण / टिप्पणी")} required value={title} onChangeText={setTitle} />
            <AppButton
              label={strings.actions.submit}
              loading={invMut.isPending}
              disabled={!itemId || !warehouseId}
              onPress={() => {
                invMut.mutate(
                  {
                    hostelId: derived.activeHostelId,
                    itemId,
                    warehouseId,
                    quantity: Math.max(1, Number(itemQty || 1)),
                    reason: title.trim().length >= 3 ? title.trim() : `Hostel requisition (${derived.activeHostel?.name ?? "Hostel"})`,
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setTitle("");
                      setToast({ msg: strings.tr("Central inventory request created.", "केंद्रीय इन्वेंटरी अनुरोध दर्ज।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmClearRoom)}
        title={strings.tr("Confirm Maintenance Room Clearance", "रखरखाव कमरा स्वीकृति")}
        message={strings.tr(
          "Confirm repairs and inspection are complete before restoring room availability?",
          "क्या मरम्मत व जाँच पूर्ण हो चुकी है और कमरे को पुनः उपलब्ध किया जाए?",
        )}
        busy={endpointMut.isPending}
        onCancel={() => setConfirmClearRoom(null)}
        onConfirm={() => {
          if (!confirmClearRoom) return;
          endpointMut.mutate(
            {
              path: "/api/v1/school/hostel/workspace/room-update",
              skipIdempotencyKey: true,
              payload: {
                id: confirmClearRoom,
                status: "ACTIVE",
                reason: "Maintenance completed and room cleared by warden",
              },
            },
            {
              onSuccess: () => {
                setConfirmClearRoom(null);
                setToast({ msg: strings.tr("Room cleared for occupancy.", "कमरा उपयोग के लिए तैयार।"), tone: "success" });
              },
              onError: (err) => {
                setConfirmClearRoom(null);
                setToast({ msg: toConciseErrorMessage(err), tone: "error" });
              },
            },
          );
        }}
      />
    </HostelShell>
  );
}
