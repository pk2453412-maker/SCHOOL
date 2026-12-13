"use client";

import { useState } from "react";
import { Lock, Send, ShieldAlert } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, InlineAlert, Input, Label, NativeSelect, Textarea } from "@arclivo/ui";

export interface ConversationRowView {
  id: string;
  subject: string;
  channel: string;
  externalAddress: string | null;
  resolutionStatus: string;
  linkedStudentId: string | null;
  status: string;
  unreadCount: number;
  lastMessageAt: string;
  privacyWarning?: string | null;
  whatsappWindow?: { windowOpen: boolean; requiresApprovedTemplate: boolean; reason: string } | null;
}

export interface ConversationThreadView extends ConversationRowView {
  inboundMessages: Array<{ id: string; bodyText: string; receivedAt: string; senderAddress: string }>;
  outboundMessages: Array<{ id: string; bodyText: string; createdAt: string; status: string }>;
  notes: Array<{ id: string; noteBody: string; createdAt: string }>;
}

export function ConversationList({
  conversations,
  selectedId,
  onSelect,
}: {
  conversations: ConversationRowView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (conversations.length === 0) {
    return (
      <EmptyState
        title="No inbox threads yet"
        description="Verified incoming WhatsApp or Email parent messages will appear here."
      />
    );
  }
  return (
    <div className="divide-y divide-border rounded-lg border border-border bg-card">
      {conversations.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onSelect(c.id)}
          className={`flex w-full flex-col gap-1 p-3 text-left transition hover:bg-muted/50 ${
            selectedId === c.id ? "bg-primary/5" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium text-foreground">{c.subject}</span>
            {c.unreadCount > 0 && <Badge>{c.unreadCount}</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Badge variant="outline">{c.channel}</Badge>
            <span>{c.status}</span>
            <span>· {c.resolutionStatus}</span>
          </div>
        </button>
      ))}
    </div>
  );
}

export function ConversationThread({ thread }: { thread: ConversationThreadView | null }) {
  if (!thread) {
    return (
      <Card className="h-full">
        <CardContent className="p-6 text-sm text-muted-foreground">
          Select a conversation thread to view timeline and internal staff notes.
        </CardContent>
      </Card>
    );
  }

  const timeline = [
    ...thread.inboundMessages.map((m) => ({
      id: m.id,
      kind: "INBOUND" as const,
      text: m.bodyText,
      at: m.receivedAt,
      meta: m.senderAddress,
    })),
    ...thread.outboundMessages.map((m) => ({
      id: m.id,
      kind: "OUTBOUND" as const,
      text: m.bodyText,
      at: m.createdAt,
      meta: m.status,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  return (
    <div className="space-y-3">
      {thread.privacyWarning && (
        <InlineAlert variant="warning">
          <span className="flex items-center gap-1.5">
            <ShieldAlert className="size-4" aria-hidden="true" />
            {thread.privacyWarning}
          </span>
        </InlineAlert>
      )}
      {thread.whatsappWindow?.requiresApprovedTemplate && (
        <InlineAlert variant="warning">{thread.whatsappWindow.reason}</InlineAlert>
      )}
      <div className="space-y-2 rounded-lg border border-border bg-card p-4">
        {timeline.map((item) => (
          <div
            key={item.id}
            className={`rounded-md p-2.5 text-sm ${
              item.kind === "OUTBOUND" ? "ml-6 bg-primary/10" : "mr-6 bg-muted"
            }`}
          >
            <p className="text-foreground">{item.text}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {item.kind} · {item.meta} · {item.at.slice(0, 16)}
            </p>
          </div>
        ))}
        {thread.notes.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-border pt-3">
            <p className="flex items-center gap-1 text-xs font-medium text-amber-700">
              <Lock className="size-3.5" aria-hidden="true" />
              Internal Staff Notes (Never Sent Externally)
            </p>
            {thread.notes.map((n) => (
              <div key={n.id} className="rounded bg-amber-50/70 p-2 text-xs text-amber-950">
                {n.noteBody}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MessageComposer({
  channel,
  onSendReply,
}: {
  channel: string;
  onSendReply: (body: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  return (
    <div className="space-y-2">
      <Textarea
        aria-label="Reply message"
        rows={2}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
        placeholder={`Reply via ${channel}...`}
      />
      <Button
        type="button"
        size="sm"
        disabled={!text.trim()}
        onClick={async () => {
          await onSendReply(text);
          setText("");
        }}
      >
        <Send className="mr-1.5 size-3.5" aria-hidden="true" />
        Send Verified Reply
      </Button>
    </div>
  );
}

export function InternalNoteEditor({
  onSaveNote,
}: {
  onSaveNote: (noteBody: string) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  return (
    <div className="space-y-2 rounded-md border border-amber-300/60 bg-amber-50/40 p-3">
      <Label htmlFor="inbox-internal-note" className="flex items-center gap-1.5 text-xs">
        <Lock className="size-3.5" aria-hidden="true" />
        Internal Staff Note (Isolated from Parent/External Channels)
      </Label>
      <Textarea
        id="inbox-internal-note"
        rows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!note.trim()}
        onClick={async () => {
          await onSaveNote(note);
          setNote("");
        }}
      >
        Save Internal Note
      </Button>
    </div>
  );
}

export function ConversationAssignment({
  currentStatus,
  onUpdateStatus,
}: {
  currentStatus: string;
  onUpdateStatus: (status: string) => Promise<void>;
}) {
  return (
    <div className="flex items-center gap-2">
      <NativeSelect
        aria-label="Conversation status"
        value={currentStatus}
        onChange={(e) => void onUpdateStatus(e.currentTarget.value)}
        className="h-8 text-xs"
      >
        <option value="OPEN">OPEN</option>
        <option value="PENDING">PENDING</option>
        <option value="AWAITING_REPLY">AWAITING REPLY</option>
        <option value="RESOLVED">RESOLVED</option>
      </NativeSelect>
    </div>
  );
}

export function UnifiedInbox({
  conversations,
  activeThread,
  onSelectConversation,
  onSendReply,
  onSaveInternalNote,
  onUpdateStatus,
}: {
  conversations: ConversationRowView[];
  activeThread: ConversationThreadView | null;
  onSelectConversation: (id: string) => void;
  onSendReply: (conversationId: string, bodyText: string, channel: string) => Promise<void>;
  onSaveInternalNote: (conversationId: string, noteBody: string) => Promise<void>;
  onUpdateStatus: (conversationId: string, status: string) => Promise<void>;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <ConversationList
          conversations={conversations}
          selectedId={activeThread?.id ?? null}
          onSelect={onSelectConversation}
        />
      </div>
      <div className="space-y-4 lg:col-span-5">
        <ConversationThread thread={activeThread} />
        {activeThread && (
          <MessageComposer
            channel={activeThread.channel}
            onSendReply={(body) => onSendReply(activeThread.id, body, activeThread.channel)}
          />
        )}
      </div>
      <div className="space-y-4 lg:col-span-3">
        {activeThread && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Context & Routing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p>Contact: {activeThread.externalAddress ?? "Unlinked"}</p>
              <p>Resolution: {activeThread.resolutionStatus}</p>
              <ConversationAssignment
                currentStatus={activeThread.status}
                onUpdateStatus={(s) => onUpdateStatus(activeThread.id, s)}
              />
              <InternalNoteEditor
                onSaveNote={(note) => onSaveInternalNote(activeThread.id, note)}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export function AnnouncementEditor({
  onPublish,
}: {
  onPublish?: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [requiresAcknowledgement, setRequiresAcknowledgement] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);
  const [bodyMarkdown, setBodyMarkdown] = useState("");

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">School Internal & Emergency Announcement Publisher</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="ann-title">Title</Label>
            <Input id="ann-title" value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
          </div>
          <div>
            <Label htmlFor="ann-prio">Priority</Label>
            <NativeSelect
              id="ann-prio"
              value={priority}
              onChange={(e) => {
                const v = e.currentTarget.value;
                setPriority(v);
                setIsEmergency(v === "EMERGENCY");
              }}
            >
              <option value="NORMAL">Normal</option>
              <option value="HIGH">Important</option>
              <option value="EMERGENCY">Emergency (Dedicated Permission Required)</option>
            </NativeSelect>
          </div>
        </div>
        <div>
          <Label htmlFor="ann-body">Announcement Details</Label>
          <Textarea id="ann-body" rows={3} value={bodyMarkdown} onChange={(e) => setBodyMarkdown(e.currentTarget.value)} />
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={requiresAcknowledgement}
            onChange={(e) => setRequiresAcknowledgement(e.currentTarget.checked)}
          />
          Require recipient acknowledgement confirmation
        </label>
        <Button
          type="button"
          size="sm"
          onClick={() =>
            onPublish?.({
              title,
              priority,
              isEmergency,
              requiresAcknowledgement,
              bodyMarkdown,
            })
          }
        >
          Publish Announcement
        </Button>
      </CardContent>
    </Card>
  );
}
