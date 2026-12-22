import React, { useMemo, useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap, Mail, MessageSquare, Phone, PhoneCall, Plus } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  hasReceptionPermission,
  invalidateReceptionist,
} from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { useAuthStore } from "@/stores/auth.store";

type EnquiryTab = "ADMISSION" | "CONTACT" | "APPLICATIONS" | "INBOX";

interface AdmissionEnquiryRow {
  id: string;
  reference_code: string;
  guardian_name: string;
  email?: string | null;
  phone?: string | null;
  interested_class: string;
  message?: string | null;
  status: string;
  follow_up_notes?: string | null;
  created_at?: string;
}

interface ContactEnquiryRow {
  id: string;
  reference_code: string;
  sender_name: string;
  email?: string | null;
  phone?: string | null;
  category: string;
  subject: string;
  message: string;
  status: string;
  internal_notes?: string | null;
  created_at?: string;
}

interface ApplicationRow {
  id: string;
  reference_number: string;
  student_name: string;
  applying_class: string;
  academic_session: string;
  status: string;
}

interface InboxRow {
  id: string;
  subject: string;
  channel: string;
  status: string;
  lastMessageAt?: string;
}

const ADMISSION_NEXT: Record<string, { next: string; label: string }> = {
  NEW: { next: "CONTACTED", label: "Mark Contacted" },
  CONTACTED: { next: "FOLLOW_UP", label: "Schedule Follow-up" },
  FOLLOW_UP: { next: "INTERESTED", label: "Mark Interested" },
  INTERESTED: { next: "CONVERTED_TO_APPLICATION", label: "Mark Converted" },
};

const CONTACT_NEXT: Record<string, string> = {
  NEW: "ASSIGNED",
  ASSIGNED: "IN_PROGRESS",
  IN_PROGRESS: "RESOLVED",
  RESOLVED: "CLOSED",
};

const CONTACT_CATEGORIES = ["GENERAL", "ADMISSIONS", "TRANSPORT", "FEEDBACK", "OTHER"] as const;

export default function ReceptionistEnquiriesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useReceptionistLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const canAdmView = hasReceptionPermission(bootstrap, "school.admission_enquiries.view");
  const canAdmManage = hasReceptionPermission(bootstrap, "school.admission_enquiries.manage");
  const canCntView = hasReceptionPermission(bootstrap, "school.contact_enquiries.view");
  const canCntManage = hasReceptionPermission(bootstrap, "school.contact_enquiries.manage");
  const canAppsView = hasReceptionPermission(bootstrap, "school.admission_applications.view");
  const canInboxView = hasReceptionPermission(bootstrap, "school.communication.inbox.view");
  const canInboxReply = hasReceptionPermission(bootstrap, "school.communication.inbox.reply");

  const tabs: Array<{ value: EnquiryTab; label: string }> = [
    ...(canAdmView ? [{ value: "ADMISSION" as const, label: t("Admission Enquiries") }] : []),
    ...(canCntView ? [{ value: "CONTACT" as const, label: t("General & Call Logs") }] : []),
    ...(canAppsView ? [{ value: "APPLICATIONS" as const, label: "Applications" }] : []),
    ...(canInboxView ? [{ value: "INBOX" as const, label: "Inbox" }] : []),
  ];

  const [tab, setTab] = useState<EnquiryTab>(tabs[0]?.value ?? "ADMISSION");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [newOpen, setNewOpen] = useState<"ADMISSION" | "CONTACT" | null>(null);
  const [personName, setPersonName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [classOrSubject, setClassOrSubject] = useState("");
  const [category, setCategory] = useState<(typeof CONTACT_CATEGORIES)[number]>("GENERAL");
  const [notes, setNotes] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);

  const [selectedAdm, setSelectedAdm] = useState<AdmissionEnquiryRow | null>(null);
  const [admFollowUp, setAdmFollowUp] = useState("");
  const [selectedCnt, setSelectedCnt] = useState<ContactEnquiryRow | null>(null);
  const [cntNotes, setCntNotes] = useState("");
  const [selectedInbox, setSelectedInbox] = useState<InboxRow | null>(null);
  const [replyText, setReplyText] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const admQ = useQuery({
    queryKey: ["rec-admission-enquiries", schoolId, epoch],
    enabled: Boolean(schoolId) && canAdmView && tab === "ADMISSION",
    queryFn: ({ signal }) =>
      mobileApi.get<AdmissionEnquiryRow[]>("/api/v1/school/cms/admission-enquiries", { signal }),
  });

  const cntQ = useQuery({
    queryKey: ["rec-contact-enquiries", schoolId, epoch],
    enabled: Boolean(schoolId) && canCntView && tab === "CONTACT",
    queryFn: ({ signal }) =>
      mobileApi.get<ContactEnquiryRow[]>("/api/v1/school/cms/contact-enquiries", { signal }),
  });

  const appsQ = useQuery({
    queryKey: ["rec-admission-apps", schoolId, epoch],
    enabled: Boolean(schoolId) && canAppsView && tab === "APPLICATIONS",
    queryFn: ({ signal }) =>
      mobileApi.get<ApplicationRow[]>("/api/v1/school/cms/admission-applications", { signal }),
  });

  const inboxQ = useQuery({
    queryKey: ["rec-comm-inbox", schoolId, epoch],
    enabled: Boolean(schoolId) && canInboxView && tab === "INBOX",
    queryFn: ({ signal }) =>
      mobileApi.get<InboxRow[]>("/api/v1/school/communication/inbox", { signal }),
  });

  const createAdmMut = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/cms/admission-enquiries", {
        guardianName: personName.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
        interestedClass: classOrSubject.trim(),
        preferredBranchId: branchId ?? null,
        ...(notes.trim() ? { message: notes.trim() } : {}),
      }),
    onSuccess: () => {
      invalidateReceptionist(queryClient);
      setNewOpen(null);
      setPersonName("");
      setPhone("");
      setEmail("");
      setClassOrSubject("");
      setNotes("");
      setFormErr(null);
      setNotice({ text: "Admission enquiry logged.", tone: "success" });
    },
    onError: (err) => setFormErr(toConciseErrorMessage(err)),
  });

  const createCntMut = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/cms/contact-enquiries", {
        senderName: personName.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
        category,
        subject: classOrSubject.trim(),
        message: notes.trim(),
      }),
    onSuccess: () => {
      invalidateReceptionist(queryClient);
      setNewOpen(null);
      setPersonName("");
      setPhone("");
      setEmail("");
      setClassOrSubject("");
      setNotes("");
      setFormErr(null);
      setNotice({ text: "Contact / phone call inquiry recorded.", tone: "success" });
    },
    onError: (err) => setFormErr(toConciseErrorMessage(err)),
  });

  const updateAdmMut = useMutation({
    mutationFn: (vars: { id: string; status: string; followUpNotes?: string }) =>
      mobileApi.patch("/api/v1/school/cms/admission-enquiries", vars),
    onSuccess: () => {
      invalidateReceptionist(queryClient);
      setSelectedAdm(null);
      setNotice({ text: "Admission enquiry updated.", tone: "success" });
    },
    onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const updateCntMut = useMutation({
    mutationFn: (vars: { id: string; status: string; internalNotes?: string }) =>
      mobileApi.patch("/api/v1/school/cms/contact-enquiries", vars),
    onSuccess: () => {
      invalidateReceptionist(queryClient);
      setSelectedCnt(null);
      setNotice({ text: "Contact enquiry updated.", tone: "success" });
    },
    onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const replyMut = useMutation({
    mutationFn: (vars: { convo: InboxRow; bodyText: string }) =>
      mobileApi.post(`/api/v1/school/communication/inbox/${encodeURIComponent(vars.convo.id)}`, {
        channel: vars.convo.channel,
        bodyText: vars.bodyText,
      }),
    onSuccess: () => {
      invalidateReceptionist(queryClient);
      setSelectedInbox(null);
      setReplyText("");
      setNotice({ text: "Reply sent to inbox thread.", tone: "success" });
    },
    onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const admRows = useMemo(() => {
    const raw = admQ.data ?? [];
    const q = search.trim().toLowerCase();
    return raw.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.guardian_name.toLowerCase().includes(q) ||
        r.reference_code.toLowerCase().includes(q) ||
        r.interested_class.toLowerCase().includes(q) ||
        (r.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [admQ.data, statusFilter, search]);

  const cntRows = useMemo(() => {
    const raw = cntQ.data ?? [];
    const q = search.trim().toLowerCase();
    return raw.filter((r) => {
      if (!q) return true;
      return (
        r.sender_name.toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q) ||
        r.reference_code.toLowerCase().includes(q)
      );
    });
  }, [cntQ.data, search]);

  if (tabs.length === 0) {
    return (
      <AppScreen header={<AppHeader title={t("Enquiries")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const canCreateHere =
    (tab === "ADMISSION" && canAdmManage) || (tab === "CONTACT" && canCntManage);

  return (
    <AppScreen
      refreshing={admQ.isRefetching || cntQ.isRefetching || appsQ.isRefetching || inboxQ.isRefetching}
      onRefresh={() => {
        if (tab === "ADMISSION") void admQ.refetch();
        else if (tab === "CONTACT") void cntQ.refetch();
        else if (tab === "APPLICATIONS") void appsQ.refetch();
        else void inboxQ.refetch();
      }}
      header={
        <AppHeader
          title={t("Enquiries")}
          subtitle={bootstrap?.school.name}
          rightAction={
            canCreateHere ? (
              <IconButton
                accessibilityLabel={tab === "ADMISSION" ? t("New Enquiry") : t("Log Contact / Call")}
                onPress={() => {
                  setFormErr(null);
                  setNewOpen(tab === "ADMISSION" ? "ADMISSION" : "CONTACT");
                }}
                icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      <LeadershipContextBar />

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      {tabs.length > 1 ? <SegmentedControl options={tabs} value={tab} onChange={setTab} /> : null}

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search by name, phone, reference or subject"
      />

      {tab === "ADMISSION" ? (
        <View style={{ gap: spacing.sm }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              {["ALL", "NEW", "CONTACTED", "FOLLOW_UP", "INTERESTED", "CONVERTED_TO_APPLICATION", "CLOSED"].map((st) => (
                <FilterChip
                  key={st}
                  label={st === "ALL" ? t("All") : st.replace(/_/g, " ")}
                  selected={statusFilter === st}
                  onPress={() => setStatusFilter(st)}
                />
              ))}
            </View>
          </ScrollView>

          {admQ.isLoading && !admQ.data ? (
            <ListSkeleton rows={5} />
          ) : admQ.isError ? (
            <ApiQueryErrorState error={admQ.error} onRetry={() => void admQ.refetch()} />
          ) : admRows.length === 0 ? (
            <EmptyState
              title="No admission enquiries"
              description="Tap + to record a walk-in or telephone admission lead"
            />
          ) : (
            <SurfaceGroup>
              {admRows.map((row, idx, arr) => (
                <ListRow
                  key={row.id}
                  title={`${row.guardian_name} • ${row.interested_class}`}
                  subtitle={`${row.reference_code}${row.phone ? ` • ${row.phone}` : ""}${row.follow_up_notes ? ` • ${row.follow_up_notes}` : ""}`}
                  leading={<GraduationCap size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    <StatusIndicator
                      label={row.status.replace(/_/g, " ")}
                      tone={
                        row.status === "CONVERTED_TO_APPLICATION"
                          ? "success"
                          : row.status === "CLOSED"
                            ? "neutral"
                            : "warning"
                      }
                      showIcon={false}
                    />
                  }
                  showChevron={canAdmManage}
                  showDivider={idx < arr.length - 1}
                  onPress={() => {
                    setSelectedAdm(row);
                    setAdmFollowUp(row.follow_up_notes ?? "");
                  }}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "CONTACT" ? (
        cntQ.isLoading && !cntQ.data ? (
          <ListSkeleton rows={5} />
        ) : cntQ.isError ? (
          <ApiQueryErrorState error={cntQ.error} onRetry={() => void cntQ.refetch()} />
        ) : cntRows.length === 0 ? (
          <EmptyState
            title="No general or call enquiries"
            description="Tap + to log an incoming phone call or general reception query"
          />
        ) : (
          <SurfaceGroup>
            {cntRows.map((row, idx, arr) => (
              <ListRow
                key={row.id}
                title={`${row.sender_name} • ${row.subject}`}
                subtitle={`${row.reference_code} • ${row.category}${row.phone ? ` • ${row.phone}` : ""}`}
                leading={<PhoneCall size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={row.status}
                    tone={row.status === "RESOLVED" || row.status === "CLOSED" ? "success" : "warning"}
                    showIcon={false}
                  />
                }
                showChevron={canCntManage}
                showDivider={idx < arr.length - 1}
                onPress={() => {
                  setSelectedCnt(row);
                  setCntNotes(row.internal_notes ?? "");
                }}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "APPLICATIONS" ? (
        appsQ.isLoading && !appsQ.data ? (
          <ListSkeleton rows={5} />
        ) : appsQ.isError ? (
          <ApiQueryErrorState error={appsQ.error} onRetry={() => void appsQ.refetch()} />
        ) : (appsQ.data ?? []).length === 0 ? (
          <EmptyState title="No admission applications" />
        ) : (
          <SurfaceGroup>
            {(appsQ.data ?? []).map((app, idx, arr) => (
              <ListRow
                key={app.id}
                title={`${app.student_name} (${app.applying_class})`}
                subtitle={`${app.reference_number} • ${app.academic_session}`}
                trailing={<StatusIndicator label={app.status.replace(/_/g, " ")} tone="accent" showIcon={false} />}
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() =>
                  router.push({ pathname: "/(leadership)/admissions/[id]", params: { id: app.id } } as never)
                }
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "INBOX" ? (
        inboxQ.isLoading && !inboxQ.data ? (
          <ListSkeleton rows={5} />
        ) : inboxQ.isError ? (
          <ApiQueryErrorState error={inboxQ.error} onRetry={() => void inboxQ.refetch()} />
        ) : (inboxQ.data ?? []).length === 0 ? (
          <EmptyState title="No inbox conversations" />
        ) : (
          <SurfaceGroup>
            {(inboxQ.data ?? []).map((c, idx, arr) => (
              <ListRow
                key={c.id}
                title={c.subject}
                subtitle={`${c.channel} • ${c.status}`}
                leading={<Mail size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron={canInboxReply}
                showDivider={idx < arr.length - 1}
                onPress={
                  canInboxReply
                    ? () => {
                        setSelectedInbox(c);
                        setReplyText("");
                      }
                    : undefined
                }
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      <BottomSheet
        visible={Boolean(newOpen)}
        title={newOpen === "ADMISSION" ? t("Walk-in / Phone Enquiry") : t("Log Contact / Call")}
        onClose={() => setNewOpen(null)}
      >
        <View style={{ gap: spacing.sm }}>
          <TextInputField
            label={newOpen === "ADMISSION" ? t("Guardian Name") : "Caller / Sender Name"}
            required
            value={personName}
            onChangeText={setPersonName}
          />
          <TextInputField
            label={t("Contact Phone")}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="Phone number (required if email omitted)"
          />
          <TextInputField
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          {newOpen === "CONTACT" ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: "row", gap: spacing.xs }}>
                {CONTACT_CATEGORIES.map((c) => (
                  <FilterChip
                    key={c}
                    label={c}
                    selected={category === c}
                    onPress={() => setCategory(c)}
                  />
                ))}
              </View>
            </ScrollView>
          ) : null}
          <TextInputField
            label={newOpen === "ADMISSION" ? t("Interested Class") : "Call / Enquiry Subject"}
            required
            value={classOrSubject}
            onChangeText={setClassOrSubject}
            placeholder={newOpen === "ADMISSION" ? "Grade 5" : "Fee inquiry / Transport callback"}
          />
          <TextInputField
            label={newOpen === "ADMISSION" ? "Student & Enquiry Notes" : "Call Message / Summary"}
            required={newOpen === "CONTACT"}
            value={notes}
            onChangeText={setNotes}
            multiline
          />
          {formErr ? (
            <AppText variant="micro" color={colors.error}>
              {formErr}
            </AppText>
          ) : null}
          <AppButton
            label={newOpen === "ADMISSION" ? t("New Enquiry") : t("Log Contact / Call")}
            loading={createAdmMut.isPending || createCntMut.isPending}
            onPress={() => {
              if (personName.trim().length < 2) {
                setFormErr("Name must be at least 2 characters.");
                return;
              }
              if (!phone.trim() && !email.trim()) {
                setFormErr("Provide either phone number or email.");
                return;
              }
              if (classOrSubject.trim().length < 2) {
                setFormErr(newOpen === "ADMISSION" ? "Interested class is required." : "Subject is required.");
                return;
              }
              if (newOpen === "CONTACT" && notes.trim().length < 5) {
                setFormErr("Call/contact message must be at least 5 characters.");
                return;
              }
              setFormErr(null);
              if (newOpen === "ADMISSION") createAdmMut.mutate();
              else createCntMut.mutate();
            }}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(selectedAdm)}
        title={selectedAdm?.reference_code ?? t("Admission Enquiries")}
        onClose={() => setSelectedAdm(null)}
      >
        {selectedAdm ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="rowTitle">
              {selectedAdm.guardian_name} • {selectedAdm.interested_class}
            </AppText>
            {selectedAdm.message ? (
              <AppText variant="body" tone="secondary">
                {selectedAdm.message}
              </AppText>
            ) : null}
            {selectedAdm.phone ? (
              <AppButton
                label={`${t("Call")} (${selectedAdm.phone})`}
                variant="outline"
                compact
                icon={<Phone size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => void Linking.openURL(`tel:${selectedAdm.phone}`)}
              />
            ) : null}
            {canAdmManage ? (
              <>
                <TextInputField
                  label={t("Follow-up Notes")}
                  value={admFollowUp}
                  onChangeText={setAdmFollowUp}
                  multiline
                />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  {ADMISSION_NEXT[selectedAdm.status] ? (
                    <AppButton
                      label={t(ADMISSION_NEXT[selectedAdm.status].label)}
                      variant="primary"
                      compact
                      loading={updateAdmMut.isPending}
                      onPress={() =>
                        updateAdmMut.mutate({
                          id: selectedAdm.id,
                          status: ADMISSION_NEXT[selectedAdm.status].next,
                          followUpNotes: admFollowUp.trim() || undefined,
                        })
                      }
                    />
                  ) : null}
                  {selectedAdm.status !== "CLOSED" ? (
                    <AppButton
                      label={t("Close Enquiry")}
                      variant="outline"
                      compact
                      loading={updateAdmMut.isPending}
                      onPress={() =>
                        updateAdmMut.mutate({
                          id: selectedAdm.id,
                          status: "CLOSED",
                          followUpNotes: admFollowUp.trim() || undefined,
                        })
                      }
                    />
                  ) : null}
                </View>
              </>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={Boolean(selectedCnt)}
        title={selectedCnt?.reference_code ?? t("General & Call Logs")}
        onClose={() => setSelectedCnt(null)}
      >
        {selectedCnt ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="rowTitle">
              {selectedCnt.sender_name} • {selectedCnt.subject}
            </AppText>
            <AppText variant="body" tone="secondary">
              {selectedCnt.message}
            </AppText>
            {selectedCnt.phone ? (
              <AppButton
                label={`${t("Call")} (${selectedCnt.phone})`}
                variant="outline"
                compact
                icon={<Phone size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => void Linking.openURL(`tel:${selectedCnt.phone}`)}
              />
            ) : null}
            {canCntManage ? (
              <>
                <TextInputField
                  label="Internal Call / Desk Notes"
                  value={cntNotes}
                  onChangeText={setCntNotes}
                  multiline
                />
                {CONTACT_NEXT[selectedCnt.status] ? (
                  <AppButton
                    label={`Move to ${CONTACT_NEXT[selectedCnt.status].replace(/_/g, " ")}`}
                    loading={updateCntMut.isPending}
                    onPress={() =>
                      updateCntMut.mutate({
                        id: selectedCnt.id,
                        status: CONTACT_NEXT[selectedCnt.status],
                        internalNotes: cntNotes.trim() || undefined,
                      })
                    }
                  />
                ) : null}
              </>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={Boolean(selectedInbox)}
        title={selectedInbox?.subject ?? t("Communication Inbox")}
        onClose={() => setSelectedInbox(null)}
      >
        {selectedInbox ? (
          <View style={{ gap: spacing.md }}>
            <TextInputField
              label="Reply Message"
              value={replyText}
              onChangeText={setReplyText}
              placeholder="Enter reply message"
              multiline
            />
            <AppButton
              label="Send Reply"
              icon={<MessageSquare size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              disabled={!replyText.trim()}
              loading={replyMut.isPending}
              onPress={() =>
                replyMut.mutate({ convo: selectedInbox, bodyText: replyText.trim() })
              }
            />
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
