"use client";

import { useEffect, useState } from "react";
import { InlineAlert, Card, CardContent, CardHeader, CardTitle, Badge } from "@arclivo/ui";
import {
  CommunicationDashboard,
  ProviderHealthPanel,
  SMTPConfigurationForm,
  WhatsAppConnectionWizard,
  type ProviderSummaryView,
} from "./ChannelProvidersComponents";
import {
  CampaignApprovalPanel,
  CampaignWizard,
  TemplateEditor,
} from "./TemplatesCampaignsComponents";
import {
  AnnouncementEditor,
  UnifiedInbox,
  type ConversationRowView,
  type ConversationThreadView,
} from "./InboxAnnouncementsComponents";
import {
  CommunicationBudgetEditor,
  CommunicationReportFilters,
  ConsentManager,
  DeliveryStatusTable,
  NotificationCenter,
} from "./ComplianceAnalyticsComponents";

export type CommunicationSectionMode =
  | "HUB"
  | "SETTINGS"
  | "TEMPLATES"
  | "CAMPAIGNS"
  | "INBOX"
  | "ANNOUNCEMENTS"
  | "CONSENT"
  | "LOGS"
  | "BUDGETS";

export function CommunicationPortalSection({ mode }: { mode: CommunicationSectionMode }) {
  const [errorMsg, setErrorMsg] = useState("");
  const [metrics, setMetrics] = useState({
    totalOutbound: 0,
    deliveredCount: 0,
    failedCount: 0,
    deliveryRatePercent: null as number | null,
    campaignsCount: 0,
    openConversations: 0,
    unreadInboxMessages: 0,
    publishedAnnouncements: 0,
    outboxPending: 0,
  });
  const [providers, setProviders] = useState<ProviderSummaryView[]>([]);
  const [templates, setTemplates] = useState<Array<{ id: string; code: string; name: string; channel: string; language: string; status: string }>>([]);
  const [campaigns, setCampaigns] = useState<Array<{ id: string; code: string; title: string; status: string; channel: string }>>([]);
  const [conversations, setConversations] = useState<ConversationRowView[]>([]);
  const [activeThread, setActiveThread] = useState<ConversationThreadView | null>(null);
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string; priority: string; status: string }>>([]);
  const [consents, setConsents] = useState<Array<{ id: string; subjectType: string; channel: string; purpose: string; status: string }>>([]);
  const [suppressions, setSuppressions] = useState<Array<{ id: string; channel: string; endpoint: string; reason: string; isActive: boolean }>>([]);
  const [logs, setLogs] = useState<Array<{ id: string; channel: string; purpose: string; recipientAddress: string; status: string; isSimulated: boolean; createdAt: string }>>([]);
  const [logChannel, setLogChannel] = useState("");

  const loadData = async () => {
    setErrorMsg("");
    try {
      if (mode === "HUB") {
        const [mRes, sRes] = await Promise.all([
          fetch("/api/v1/school/communication"),
          fetch("/api/v1/school/communication/settings"),
        ]);
        if (mRes.ok) setMetrics((await mRes.json()).data ?? metrics);
        if (sRes.ok) setProviders((await sRes.json()).data?.providers ?? []);
      } else if (mode === "SETTINGS") {
        const res = await fetch("/api/v1/school/communication/settings");
        if (res.ok) setProviders((await res.json()).data?.providers ?? []);
      } else if (mode === "TEMPLATES") {
        const res = await fetch("/api/v1/school/communication/templates");
        if (res.ok) setTemplates((await res.json()).data?.templates ?? []);
      } else if (mode === "CAMPAIGNS") {
        const res = await fetch("/api/v1/school/communication/campaigns");
        if (res.ok) setCampaigns((await res.json()).data ?? []);
      } else if (mode === "INBOX") {
        const res = await fetch("/api/v1/school/communication/inbox");
        if (res.ok) setConversations((await res.json()).data ?? []);
      } else if (mode === "ANNOUNCEMENTS") {
        const res = await fetch("/api/v1/school/communication/announcements");
        if (res.ok) setAnnouncements((await res.json()).data ?? []);
      } else if (mode === "CONSENT") {
        const res = await fetch("/api/v1/school/communication/consent");
        if (res.ok) {
          const json = await res.json();
          setConsents(json.data?.consents ?? []);
          setSuppressions(json.data?.suppressions ?? []);
        }
      } else if (mode === "LOGS") {
        const qs = logChannel ? `?channel=${encodeURIComponent(logChannel)}` : "";
        const res = await fetch(`/api/v1/school/communication/logs${qs}`);
        if (res.ok) setLogs((await res.json()).data ?? []);
      }
    } catch {
      setErrorMsg("Unable to load school communication data.");
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, logChannel]);

  const jsonPost = async (url: string, body: unknown, method = "POST") => {
    setErrorMsg("");
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      setErrorMsg(err?.error?.message ?? "Communication action failed.");
      return;
    }
    await loadData();
  };

  return (
    <div className="space-y-6">
      {errorMsg && <InlineAlert variant="destructive">{errorMsg}</InlineAlert>}

      {mode === "HUB" && (
        <div className="space-y-6">
          <CommunicationDashboard metrics={metrics} providers={providers} />
          <NotificationCenter />
        </div>
      )}

      {mode === "SETTINGS" && (
        <div className="space-y-6">
          <ProviderHealthPanel
            providers={providers}
            onRunHealthCheck={(id) => jsonPost(`/api/v1/school/communication/providers/${id}/test`, {})}
          />
          <WhatsAppConnectionWizard
            onConnect={(p) => jsonPost("/api/v1/school/communication/providers/whatsapp/connect", p)}
          />
          <SMTPConfigurationForm
            onConnect={(p) => jsonPost("/api/v1/school/communication/providers/email/connect", p)}
          />
        </div>
      )}

      {mode === "TEMPLATES" && (
        <div className="space-y-6">
          <TemplateEditor onSave={(p) => jsonPost("/api/v1/school/communication/templates", p)} />
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Multilingual Template Library ({templates.length})</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {templates.map((t) => (
                <div key={t.id} className="rounded border border-border p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-foreground">{t.name}</span>
                    <Badge>{t.status}</Badge>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    <code>{t.code}</code> · {t.channel} · {t.language}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {mode === "CAMPAIGNS" && (
        <div className="space-y-6">
          <CampaignWizard onSubmitCampaign={(p) => jsonPost("/api/v1/school/communication/campaigns", p)} />
          <div className="space-y-2">
            {campaigns.map((c) => (
              <CampaignApprovalPanel
                key={c.id}
                campaign={c}
                onAction={(id, action) => jsonPost(`/api/v1/school/communication/campaigns/${id}`, { action })}
              />
            ))}
          </div>
        </div>
      )}

      {mode === "INBOX" && (
        <UnifiedInbox
          conversations={conversations}
          activeThread={activeThread}
          onSelectConversation={async (id) => {
            const res = await fetch(`/api/v1/school/communication/inbox/${id}`);
            if (res.ok) setActiveThread((await res.json()).data ?? null);
          }}
          onSendReply={async (id, bodyText, channel) => {
            await jsonPost(`/api/v1/school/communication/inbox/${id}`, { bodyText, channel });
            const res = await fetch(`/api/v1/school/communication/inbox/${id}`);
            if (res.ok) setActiveThread((await res.json()).data ?? null);
          }}
          onSaveInternalNote={async (id, noteBody) => {
            await jsonPost(`/api/v1/school/communication/inbox/${id}`, {
              bodyText: noteBody,
              channel: "IN_APP",
              isInternalNote: true,
              visibility: "INTERNAL_STAFF_ONLY",
            });
            const res = await fetch(`/api/v1/school/communication/inbox/${id}`);
            if (res.ok) setActiveThread((await res.json()).data ?? null);
          }}
          onUpdateStatus={(id, status) => jsonPost(`/api/v1/school/communication/inbox/${id}`, { status }, "PATCH")}
        />
      )}

      {mode === "ANNOUNCEMENTS" && (
        <div className="space-y-6">
          <AnnouncementEditor onPublish={(p) => jsonPost("/api/v1/school/communication/announcements", p)} />
          <div className="grid gap-2">
            {announcements.map((a) => (
              <Card key={a.id}>
                <CardContent className="flex items-center justify-between p-4 text-sm">
                  <span className="font-medium text-foreground">{a.title}</span>
                  <div className="flex gap-2">
                    <Badge variant={a.priority === "EMERGENCY" ? "destructive" : "secondary"}>{a.priority}</Badge>
                    <Badge variant="outline">{a.status}</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {mode === "CONSENT" && (
        <ConsentManager
          consents={consents}
          suppressions={suppressions}
          onToggleSuppression={(p) => jsonPost("/api/v1/school/communication/consent", p)}
        />
      )}

      {mode === "LOGS" && (
        <div className="space-y-4">
          <CommunicationReportFilters channel={logChannel} onChannelChange={setLogChannel} />
          <DeliveryStatusTable
            logs={logs}
            onRetry={(id) => jsonPost("/api/v1/school/communication/logs", { outboundMessageId: id })}
          />
        </div>
      )}

      {mode === "BUDGETS" && (
        <CommunicationBudgetEditor onSaveBudget={(p) => jsonPost("/api/v1/school/communication/budgets", p)} />
      )}
    </div>
  );
}
