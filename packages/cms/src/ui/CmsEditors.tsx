"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Eye, FileText, Grid, ImagePlus, List, Search, Users } from "lucide-react";
import type { WebsiteCmsCollectionKey, WebsiteCmsDataSourceConfig } from "@arclivo/website-builder";
import { plainTextToRichTextDocument } from "../rich-text";
import type { CmsApprovalStatus, CmsContentEntryRecord, RichTextDocument } from "../types";
import { ContentStatus } from "./StatusAndWorkflow";
import { RichTextEditor } from "./RichTextEditor";

export function CMSContentTable({
  entries,
  onSelect,
  onFilterStatus,
  onBulkStatusChange,
}: {
  entries: readonly CmsContentEntryRecord[];
  onSelect?: (entry: CmsContentEntryRecord) => void;
  onFilterStatus?: (status: CmsApprovalStatus | "ALL") => void;
  onBulkStatusChange?: (ids: string[], status: CmsApprovalStatus) => Promise<void> | void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CmsApprovalStatus | "ALL">("ALL");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewEntry, setPreviewEntry] = useState<CmsContentEntryRecord | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (status !== "ALL" && e.status !== status) return false;
      if (!q) return true;
      return `${e.title} ${e.slug ?? ""} ${e.moduleKey} ${e.locale} ${e.summary ?? ""}`.toLowerCase().includes(q);
    });
  }, [entries, search, status]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleBulk = async (targetStatus: CmsApprovalStatus) => {
    if (!onBulkStatusChange || selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      await onBulkStatusChange(selectedIds, targetStatus);
      setSelectedIds([]);
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-52">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search CMS entries by title, slug, locale..."
            aria-label="Search CMS entries"
            className="h-9 w-full rounded-md border border-border bg-background pl-8 pr-3 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={status}
            onChange={(e) => {
              const val = e.target.value as CmsApprovalStatus | "ALL";
              setStatus(val);
              onFilterStatus?.(val);
            }}
            aria-label="Filter by approval status"
            className="h-9 rounded-md border border-border bg-background px-2.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="IN_REVIEW">IN_REVIEW</option>
            <option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option>
            <option value="APPROVED">APPROVED</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
          <div className="inline-flex rounded-md border border-border bg-background p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              className={`inline-flex items-center gap-1 rounded px-2 py-1 ${viewMode === "table" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`inline-flex items-center gap-1 rounded px-2 py-1 ${viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              <Grid className="h-3.5 w-3.5" />
              Grid
            </button>
          </div>
        </div>
      </div>

      {onBulkStatusChange && selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-xs">
          <span className="font-medium">{selectedIds.length} entry item(s) selected</span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulk("APPROVED")}
              className="rounded bg-emerald-600 px-2.5 py-1 text-white hover:bg-emerald-700"
            >
              Approve &amp; Publish
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulk("DRAFT")}
              className="rounded border border-border bg-background px-2.5 py-1 hover:bg-muted"
            >
              Move to Draft
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulk("ARCHIVED")}
              className="rounded border border-border bg-background px-2.5 py-1 hover:bg-muted"
            >
              Archive
            </button>
          </div>
        </div>
      ) : null}

      {viewMode === "grid" ? (
        filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground">No CMS records match current filters.</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((entry) => (
              <div key={entry.id} className="rounded-lg border border-border p-3 space-y-2 bg-background">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    {onBulkStatusChange ? (
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(entry.id)}
                        onChange={() => toggleSelect(entry.id)}
                        aria-label={`Select ${entry.title}`}
                        className="mt-1"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <div className="font-semibold text-xs truncate">{entry.title}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {entry.moduleKey} · {entry.locale.toUpperCase()} · v{entry.currentVersion}
                      </div>
                    </div>
                  </div>
                  <ContentStatus status={entry.status} />
                </div>
                {entry.summary ? (
                  <p className="text-[11.5px] text-muted-foreground line-clamp-2">{entry.summary}</p>
                ) : null}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setPreviewEntry(entry)}
                    className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
                  >
                    <Eye className="h-3 w-3" />
                    Preview
                  </button>
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(entry)}
                      className="rounded bg-primary px-2 py-1 text-[11px] text-primary-foreground hover:opacity-95"
                    >
                      Manage
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                {onBulkStatusChange ? <th className="py-2 pr-2 font-medium w-8"></th> : null}
                <th className="py-2 pr-3 font-medium">Title</th>
                <th className="py-2 pr-3 font-medium">Module</th>
                <th className="py-2 pr-3 font-medium">Locale</th>
                <th className="py-2 pr-3 font-medium">Version</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={onBulkStatusChange ? 7 : 6} className="py-6 text-center text-muted-foreground">
                    No CMS records match current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr key={entry.id} className="border-b border-border/50">
                    {onBulkStatusChange ? (
                      <td className="py-2 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(entry.id)}
                          onChange={() => toggleSelect(entry.id)}
                          aria-label={`Select ${entry.title}`}
                        />
                      </td>
                    ) : null}
                    <td className="py-2 pr-3 font-medium">{entry.title}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{entry.moduleKey}</td>
                    <td className="py-2 pr-3 uppercase text-muted-foreground">{entry.locale}</td>
                    <td className="py-2 pr-3">v{entry.currentVersion}</td>
                    <td className="py-2 pr-3"><ContentStatus status={entry.status} /></td>
                    <td className="py-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewEntry(entry)}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 hover:bg-muted"
                      >
                        <Eye className="h-3 w-3" />
                        Preview
                      </button>
                      {onSelect ? (
                        <button
                          type="button"
                          onClick={() => onSelect(entry)}
                          className="rounded border border-border px-2 py-1 hover:bg-muted"
                        >
                          Manage
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {previewEntry ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewEntry.title}`}
        >
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-5 space-y-3 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-muted-foreground">
                  {previewEntry.moduleKey} · {previewEntry.locale.toUpperCase()}
                </div>
                <h3 className="text-base font-bold">{previewEntry.title}</h3>
              </div>
              <ContentStatus status={previewEntry.status} />
            </div>
            {previewEntry.summary ? (
              <p className="text-sm text-muted-foreground">{previewEntry.summary}</p>
            ) : null}
            <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs space-y-1">
              <div><strong>Slug:</strong> /{previewEntry.slug || "n/a"}</div>
              <div><strong>Version:</strong> v{previewEntry.currentVersion}</div>
              <div><strong>Live website sync:</strong> Approved entries automatically appear in sections bound to this CMS collection.</div>
            </div>
            <div className="flex justify-end gap-2">
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelect(previewEntry);
                    setPreviewEntry(null);
                  }}
                  className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                >
                  Open in Editor
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setPreviewEntry(null)}
                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function CMSContentEditor({
  title = "Content Item Editor",
  initialTitle = "",
  initialSummary = "",
  initialBody = { schemaVersion: 1, blocks: [] },
  onSave,
}: {
  title?: string;
  initialTitle?: string;
  initialSummary?: string;
  initialBody?: RichTextDocument;
  onSave: (payload: { title: string; summary: string; content: RichTextDocument }) => Promise<void> | void;
}) {
  const [entryTitle, setEntryTitle] = useState(initialTitle);
  const [summary, setSummary] = useState(initialSummary);
  const [content, setContent] = useState<RichTextDocument>(initialBody);
  const [saving, setSaving] = useState(false);

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <input
        type="text"
        value={entryTitle}
        onChange={(e) => setEntryTitle(e.target.value)}
        placeholder="Title"
        className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
      />
      <textarea
        rows={2}
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        placeholder="Concise public summary..."
        className="w-full rounded-md border border-border bg-background p-2.5 text-sm"
      />
      <RichTextEditor value={content} onChange={setContent} />
      <button
        type="button"
        disabled={saving || !entryTitle.trim()}
        onClick={async () => {
          setSaving(true);
          try {
            await onSave({ title: entryTitle, summary, content });
          } finally {
            setSaving(false);
          }
        }}
        className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground disabled:opacity-50"
      >
        {saving ? "Saving Draft..." : "Save as Draft"}
      </button>
    </div>
  );
}

export function NoticeEditor({
  initialTitle = "",
  initialSlug = "",
  initialCategory = "GENERAL",
  initialPriority = "NORMAL",
  initialSummary = "",
  onSaveNotice,
}: {
  initialTitle?: string;
  initialSlug?: string;
  initialCategory?: string;
  initialPriority?: string;
  initialSummary?: string;
  onSaveNotice: (payload: {
    title: string;
    slug: string;
    category: string;
    priority: string;
    summary: string;
    content: RichTextDocument;
    featured: boolean;
  }) => Promise<void> | void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [slug, setSlug] = useState(initialSlug);
  const [category, setCategory] = useState(initialCategory);
  const [priority, setPriority] = useState(initialPriority);
  const [summary, setSummary] = useState(initialSummary);
  const [featured, setFeatured] = useState(false);
  const [content, setContent] = useState<RichTextDocument>(() => plainTextToRichTextDocument(initialSummary));
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-sm">
      <div className="grid gap-3 md:grid-cols-2">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (!initialSlug) {
              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
            }
          }}
          placeholder="Notice headline"
          className="h-9 rounded-md border border-border bg-background px-3 text-xs"
        />
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="url-slug"
          className="h-9 rounded-md border border-border bg-background px-3 font-mono text-xs"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9 rounded-md border border-border bg-background px-2.5 text-xs"
        >
          <option value="ADMISSIONS">Admissions</option>
          <option value="ACADEMICS">Academic Notices</option>
          <option value="EXAMINATIONS">Examinations</option>
          <option value="HOLIDAYS">Holidays</option>
          <option value="EVENTS">Events</option>
          <option value="IMPORTANT">Important Updates</option>
          <option value="GENERAL">General Announcements</option>
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="h-9 rounded-md border border-border bg-background px-2.5 text-xs"
        >
          <option value="LOW">Low Priority</option>
          <option value="NORMAL">Normal</option>
          <option value="HIGH">High Priority</option>
          <option value="URGENT">Urgent Banner</option>
        </select>
      </div>
      <textarea
        rows={2}
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        placeholder="Concise circular summary..."
        className="w-full rounded-md border border-border bg-background p-2.5 text-xs"
      />
      <RichTextEditor value={content} onChange={setContent} label="Notice Circular Body" />
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
        <span>Pin as featured notice candidate</span>
      </label>
      <button
        type="button"
        disabled={busy || !title.trim() || !slug.trim() || !summary.trim()}
        onClick={async () => {
          setBusy(true);
          try {
            await onSaveNotice({ title, slug, category, priority, summary, content, featured });
          } finally {
            setBusy(false);
          }
        }}
        className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground disabled:opacity-50"
      >
        {busy ? "Saving Notice..." : "Save Notice Draft"}
      </button>
    </div>
  );
}

export function EventEditor({
  onSaveEvent,
}: {
  onSaveEvent: (payload: {
    title: string;
    slug: string;
    category: string;
    startAt: string;
    timezone: string;
    venue: string;
    summary: string;
    description: RichTextDocument;
  }) => Promise<void> | void;
}) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState("ACADEMIC");
  const [startDate, setStartDate] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [venue, setVenue] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState<RichTextDocument>({ schemaVersion: 1, blocks: [] });
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="grid gap-3 md:grid-cols-2">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
          }}
          placeholder="Event title"
          className="h-9 rounded-md border border-border bg-background px-3"
        />
        <input
          type="datetime-local"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-9 rounded-md border border-border bg-background px-3"
        />
        <input
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          placeholder="Campus auditorium / courtyard"
          className="h-9 rounded-md border border-border bg-background px-3"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9 rounded-md border border-border bg-background px-2.5"
        >
          <option value="ACADEMIC">Academic</option>
          <option value="SPORTS">Sports</option>
          <option value="CULTURAL">Cultural</option>
          <option value="ANNUAL_FUNCTION">Annual Function</option>
          <option value="WORKSHOP">Workshop</option>
        </select>
      </div>
      <input
        value={timezone}
        onChange={(e) => setTimezone(e.target.value)}
        placeholder="IANA Timezone (e.g., Asia/Kolkata)"
        className="h-8 w-full rounded-md border border-border bg-background px-3"
      />
      <textarea
        rows={2}
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        placeholder="Public event overview..."
        className="w-full rounded-md border border-border bg-background p-2.5"
      />
      <RichTextEditor value={description} onChange={setDescription} label="Event Description" />
      <button
        type="button"
        disabled={busy || !title.trim() || !startDate}
        onClick={async () => {
          setBusy(true);
          try {
            await onSaveEvent({
              title,
              slug: slug || "school-event",
              category,
              startAt: new Date(startDate).toISOString(),
              timezone,
              venue,
              summary: summary || title,
              description,
            });
          } finally {
            setBusy(false);
          }
        }}
        className="inline-flex h-9 items-center rounded-md bg-primary px-4 font-medium text-primary-foreground disabled:opacity-50"
      >
        {busy ? "Saving Event..." : "Save Event Draft"}
      </button>
    </div>
  );
}

export function CalendarManager({
  entries,
}: {
  entries: ReadonlyArray<{ id: string; title: string; category: string; entryDate: string; description?: string | null }>;
}) {
  const [viewMode, setViewMode] = useState<"list" | "month">("list");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const visible = entries.filter((item) => categoryFilter === "ALL" || item.category === categoryFilter);

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <CalendarDays className="h-4 w-4 text-primary" />
          <span>Public School Calendar ({visible.length})</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-8 rounded border border-border bg-background px-2"
          >
            <option value="ALL">All Categories</option>
            <option value="HOLIDAY">Holidays</option>
            <option value="ADMISSION">Admissions</option>
            <option value="EXAMINATION">Examinations</option>
            <option value="CELEBRATION">Celebrations</option>
            <option value="SPORTS">Sports</option>
          </select>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`h-8 rounded border px-2.5 ${viewMode === "list" ? "border-primary bg-primary/10 font-medium" : "border-border"}`}
          >
            List View
          </button>
          <button
            type="button"
            onClick={() => setViewMode("month")}
            className={`h-8 rounded border px-2.5 ${viewMode === "month" ? "border-primary bg-primary/10 font-medium" : "border-border"}`}
          >
            Month Cards
          </button>
        </div>
      </div>

      <div className={viewMode === "month" ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3" : "space-y-2"}>
        {visible.length === 0 ? (
          <p className="py-4 text-muted-foreground">No approved public calendar entries configured.</p>
        ) : (
          visible.map((entry) => (
            <div key={entry.id} className="rounded border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{entry.title}</span>
                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">{entry.category}</span>
              </div>
              <p className="mt-1 text-muted-foreground">{entry.entryDate}</p>
              {entry.description ? <p className="mt-1 text-muted-foreground">{entry.description}</p> : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function PublicProfileEditor({
  profileGroup = "TEACHER",
  onSaveProfile,
}: {
  profileGroup?: "PRINCIPAL" | "DIRECTOR" | "MANAGEMENT" | "TEACHER";
  onSaveProfile: (payload: {
    profileGroup: string;
    displayName: string;
    designation: string;
    department?: string;
    subjectSpecialization?: string;
    qualifications?: string;
    publicMessage?: string;
  }) => Promise<void> | void;
}) {
  const [group, setGroup] = useState(profileGroup);
  const [displayName, setDisplayName] = useState("");
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState("");
  const [subject, setSubject] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [publicMessage, setPublicMessage] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Users className="h-4 w-4 text-primary" />
        <span>Public Leadership &amp; Faculty Profile Editor</span>
      </div>
      <p className="text-muted-foreground">
        Only public institutional titles, educational background, and approved messages are stored here—personal ERP contact/salary fields are excluded.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <select value={group} onChange={(e) => setGroup(e.target.value as typeof group)} className="h-9 rounded border border-border bg-background px-2.5">
          <option value="PRINCIPAL">Principal</option>
          <option value="DIRECTOR">Director</option>
          <option value="MANAGEMENT">Management</option>
          <option value="TEACHER">Teacher / Faculty</option>
        </select>
        <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Approved display name" className="h-9 rounded border border-border bg-background px-3" />
        <input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Designation (e.g., Principal, Senior Physics Faculty)" className="h-9 rounded border border-border bg-background px-3" />
        <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Department (optional)" className="h-9 rounded border border-border bg-background px-3" />
        <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject specialization (optional)" className="h-9 rounded border border-border bg-background px-3" />
        <input value={qualifications} onChange={(e) => setQualifications(e.target.value)} placeholder="Academic credentials" className="h-9 rounded border border-border bg-background px-3" />
      </div>
      <textarea rows={3} value={publicMessage} onChange={(e) => setPublicMessage(e.target.value)} placeholder="Public biography or message..." className="w-full rounded border border-border bg-background p-2.5" />
      <button
        type="button"
        disabled={busy || !displayName.trim() || !designation.trim()}
        onClick={async () => {
          setBusy(true);
          try {
            await onSaveProfile({ profileGroup: group, displayName, designation, department, subjectSpecialization: subject, qualifications, publicMessage });
          } finally {
            setBusy(false);
          }
        }}
        className="inline-flex h-9 items-center rounded-md bg-primary px-4 font-medium text-primary-foreground disabled:opacity-50"
      >
        Save Public Profile Draft
      </button>
    </div>
  );
}

export function GalleryAlbumManager({
  albums,
  onCreateAlbum,
}: {
  albums: ReadonlyArray<{ id: string; title: string; slug: string; category: string; itemCount: number; status: CmsApprovalStatus }>;
  onCreateAlbum?: (payload: { title: string; slug: string; category: string; description: string }) => Promise<void> | void;
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("CAMPUS");
  const [description, setDescription] = useState("");

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <ImagePlus className="h-4 w-4 text-primary" />
        <span>Photo Gallery Albums ({albums.length})</span>
      </div>
      {onCreateAlbum ? (
        <div className="grid gap-2 rounded border border-border/70 bg-muted/20 p-3 md:grid-cols-4">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New album title" className="h-8 rounded border border-border bg-background px-2.5" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-8 rounded border border-border bg-background px-2">
            <option value="CAMPUS">Campus</option>
            <option value="ANNUAL_FUNCTION">Annual Function</option>
            <option value="SPORTS">Sports</option>
            <option value="SCIENCE_EXHIBITION">Science Exhibition</option>
            <option value="CULTURAL">Cultural Activities</option>
          </select>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short caption" className="h-8 rounded border border-border bg-background px-2.5" />
          <button
            type="button"
            disabled={!title.trim()}
            onClick={() =>
              onCreateAlbum({
                title,
                slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
                category,
                description,
              })
            }
            className="h-8 rounded bg-primary px-3 font-medium text-primary-foreground disabled:opacity-50"
          >
            Create Album Draft
          </button>
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {albums.map((a) => (
          <div key={a.id} className="rounded border border-border p-3 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-sm">{a.title}</p>
              <ContentStatus status={a.status} />
            </div>
            <p className="text-muted-foreground">{a.category} · {a.itemCount} approved item(s)</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MultiImageUploader({
  onFilesSelected,
  accept = "image/jpeg,image/png,image/webp",
}: {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
}) {
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border p-6 text-center text-xs hover:border-primary/60">
      <ImagePlus className="mb-2 h-6 w-6 text-muted-foreground" />
      <span className="font-medium">Select approved campus photographs for upload</span>
      <span className="mt-1 text-muted-foreground">Stored on VPS persistent storage; requires consent approval before public delivery</span>
      <input
        type="file"
        multiple
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length > 0) onFilesSelected(files);
        }}
      />
    </label>
  );
}

export function PublicDocumentManager({
  documents,
}: {
  documents: ReadonlyArray<{ id: string; title: string; category: string; status: CmsApprovalStatus; effectiveDate?: string | null }>;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <FileText className="h-4 w-4 text-primary" />
        <span>Published Documents &amp; Disclosures ({documents.length})</span>
      </div>
      <div className="space-y-2">
        {documents.map((doc) => (
          <div key={doc.id} className="flex items-center justify-between gap-2 rounded border border-border p-2.5">
            <div>
              <p className="font-medium">{doc.title}</p>
              <p className="text-muted-foreground">{doc.category}{doc.effectiveDate ? ` · Effective ${doc.effectiveDate}` : ""}</p>
            </div>
            <ContentStatus status={doc.status} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CMSCollectionPicker({
  value,
  onChange,
}: {
  value?: WebsiteCmsDataSourceConfig;
  onChange: (next: WebsiteCmsDataSourceConfig | undefined) => void;
}) {
  const collections: readonly WebsiteCmsCollectionKey[] = [
    "notices",
    "events",
    "gallery-albums",
    "facilities",
    "academic-programs",
    "staff-profiles",
    "achievements",
    "testimonials",
    "downloads",
    "job-openings",
  ];

  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-xs">
      <p className="font-semibold">Dynamic CMS Collection Binding</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <select
          value={value?.collection ?? ""}
          onChange={(e) =>
            e.target.value
              ? onChange({
                  type: "cms",
                  collection: e.target.value as WebsiteCmsCollectionKey,
                  limit: value?.limit ?? 6,
                  sort: value?.sort ?? "newest",
                })
              : onChange(undefined)
          }
          className="h-8 rounded border border-border bg-background px-2"
        >
          <option value="">Manual section items only</option>
          {collections.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        {value ? (
          <>
            <select
              value={value.sort ?? "newest"}
              onChange={(e) => onChange({ ...value, sort: e.target.value as WebsiteCmsDataSourceConfig["sort"] })}
              className="h-8 rounded border border-border bg-background px-2"
            >
              <option value="newest">Sort: Newest</option>
              <option value="upcoming">Sort: Upcoming</option>
              <option value="order">Sort: Display Order</option>
              <option value="oldest">Sort: Oldest</option>
            </select>
            <input
              type="number"
              min={1}
              max={24}
              value={value.limit ?? 6}
              onChange={(e) => onChange({ ...value, limit: Math.min(24, Math.max(1, Number(e.target.value) || 6)) })}
              className="h-8 rounded border border-border bg-background px-2"
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
