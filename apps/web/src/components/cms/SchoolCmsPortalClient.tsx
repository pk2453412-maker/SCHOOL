"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { WebsiteCmsDataSourceConfig } from "@arclivo/website-builder";
import {
  type AdmissionApplicationStatus,
  type CmsApprovalStatus,
  type CmsContentEntryRecord,
  type CmsDashboardMetrics,
  type CmsMediaConsentStatus,
  type CmsRevisionRecord,
  type PublicFormFieldDefinition,
} from "@arclivo/cms";
import {
  AdmissionFormBuilder,
  ApplicationDetail,
  ApplicationInbox,
  CalendarManager,
  CareerApplicationViewer,
  CMSCollectionPicker,
  CMSContentTable,
  CMSDashboard,
  ContentApprovalPanel,
  ContentPreview,
  ContentRevisionHistory,
  ContentStatus,
  EnquiryTable,
  EventEditor,
  GalleryAlbumManager,
  MediaApprovalPanel,
  MultiImageUploader,
  NoticeEditor,
  PublicDocumentManager,
  PublicProfileEditor,
} from "@arclivo/cms/ui";

export type CmsPortalSectionMode =
  | "dashboard"
  | "school-info"
  | "profiles"
  | "teachers"
  | "notices"
  | "events"
  | "calendar"
  | "gallery"
  | "videos"
  | "academics"
  | "facilities"
  | "achievements"
  | "testimonials"
  | "fees"
  | "downloads"
  | "disclosures"
  | "careers"
  | "alumni"
  | "admissions-settings"
  | "admissions-enquiries"
  | "admissions-applications"
  | "admissions-application-detail"
  | "admissions-forms"
  | "contact-enquiries"
  | "media-consents"
  | "approvals";

export interface SchoolCmsPortalData {
  metrics?: CmsDashboardMetrics;
  recentActivity?: Array<{ id: string; summary: string; createdAt: string }>;
  entries?: CmsContentEntryRecord[];
  revisions?: CmsRevisionRecord[];
  schoolProfile?: Record<string, unknown> | null;
  profiles?: Array<Record<string, unknown>>;
  notices?: Array<Record<string, unknown>>;
  editingNotice?: Record<string, unknown> | null;
  events?: Array<Record<string, unknown>>;
  calendarEntries?: Array<Record<string, unknown>>;
  albums?: Array<Record<string, unknown>>;
  moduleRows?: Array<Record<string, unknown>>;
  mediaConsents?: Array<Record<string, unknown>>;
  admissionConfig?: Record<string, unknown> | null;
  admissionForms?: Array<Record<string, unknown>>;
  admissionEnquiries?: Array<Record<string, unknown>>;
  admissionApplications?: Array<Record<string, unknown>>;
  applicationDetail?: Record<string, unknown> | null;
  contactEnquiries?: Array<Record<string, unknown>>;
  careerApplications?: Array<Record<string, unknown>>;
  uploadedFileOptions?: Array<{ id: string; filename: string; category: string }>;
}

async function postCmsJson(url: string, method: "POST" | "PATCH", payload?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  });
  const parsed = (await response.json().catch(() => ({}))) as {
    data?: unknown;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(parsed.error?.message ?? `Request failed (${response.status})`);
  }
  return parsed.data;
}

export function SchoolCmsPortalClient({
  mode,
  basePath,
  schoolId,
  currentUserId,
  data,
}: {
  mode: CmsPortalSectionMode;
  basePath: "/website" | "/portal/website";
  schoolId: string;
  currentUserId: string;
  data: SchoolCmsPortalData;
}) {
  const router = useRouter();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(data.entries?.[0]?.id ?? null);
  const [loadedRevisions, setLoadedRevisions] = useState<CmsRevisionRecord[]>(data.revisions ?? []);
  const [pickerConfig, setPickerConfig] = useState<WebsiteCmsDataSourceConfig | undefined>();

  async function runAction(label: string, fn: () => Promise<void>) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await fn();
      setStatusMessage(label);
      router.refresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Operation failed");
    }
  }

  async function loadEntryRevisions(entryId: string) {
    setSelectedEntryId(entryId);
    try {
      const response = await fetch(`/api/v1/school/cms/content/${encodeURIComponent(entryId)}/revisions`);
      const body = (await response.json().catch(() => ({}))) as { data?: Array<Record<string, unknown>> };
      const mapped: CmsRevisionRecord[] = (body.data ?? []).map((row) => ({
        id: String(row.id),
        entryId: String(row.entry_id ?? entryId),
        version: Number(row.version ?? 1),
        status: (row.status as CmsApprovalStatus) ?? "DRAFT",
        changeSummary: row.change_summary ? String(row.change_summary) : null,
        snapshot: (row.snapshot as Record<string, unknown>) ?? {},
        authorUserId: row.author_user_id ? String(row.author_user_id) : null,
        createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
      }));
      setLoadedRevisions(mapped);
    } catch {
      setLoadedRevisions([]);
    }
  }

  return (
    <div className="space-y-6">
      {errorMessage ? (
        <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {errorMessage}
        </div>
      ) : null}
      {statusMessage ? (
        <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {statusMessage}
        </div>
      ) : null}

      {mode === "dashboard" && data.metrics ? (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <Link href={`${basePath}/cms/notices/new`} className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">
              New Notice
            </Link>
            <Link href={`${basePath}/cms/events`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
              Manage Events
            </Link>
            <Link href={`${basePath}/cms/admissions/applications`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
              Admission Applications
            </Link>
            <Link href={`${basePath}/cms/approvals`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
              Content Approvals ({data.metrics.inReviewCount})
            </Link>
            <a href="/api/v1/school/cms/content/export" className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
              Export CMS CSV
            </a>
          </div>
          <CMSDashboard metrics={data.metrics} recentActivity={data.recentActivity} />
          <CMSCollectionPicker value={pickerConfig} onChange={setPickerConfig} />
          {data.entries ? (
            <CMSContentTable
              entries={data.entries}
              onSelect={(entry) => {
                void loadEntryRevisions(entry.id);
              }}
              onBulkStatusChange={async (ids, nextStatus) => {
                if (nextStatus === "APPROVED") {
                  await runAction(`Approved ${ids.length} item(s).`, async () => {
                    for (const id of ids) {
                      await postCmsJson(`/api/v1/school/cms/content/${id}/approve`, "POST", {});
                    }
                  });
                } else {
                  await runAction(`Updated ${ids.length} item(s) status.`, async () => {
                    for (const id of ids) {
                      await postCmsJson(`/api/v1/school/cms/content/${id}/request-changes`, "POST", {
                        reason: `Moved to ${nextStatus} via bulk action`,
                      });
                    }
                  });
                }
              }}
            />
          ) : null}
        </div>
      ) : null}

      {mode === "school-info" ? (
        <SchoolProfileForm
          initial={data.schoolProfile ?? null}
          onSubmit={(payload) =>
            runAction("School profile draft saved.", async () => {
              await postCmsJson("/api/v1/school/cms/school-profile", "POST", payload);
            })
          }
        />
      ) : null}

      {(mode === "profiles" || mode === "teachers") ? (
        <div className="space-y-6">
          <PublicProfileEditor
            profileGroup={mode === "profiles" ? "PRINCIPAL" : "TEACHER"}
            onSaveProfile={(payload) =>
              runAction("Public profile saved in draft state.", async () => {
                await postCmsJson("/api/v1/school/cms/profiles", "POST", payload);
              })
            }
          />
          {mode === "teachers" ? (
            <CsvTeacherImporter
              onImport={(csvText) =>
                runAction("Teacher CSV rows processed into Draft profiles.", async () => {
                  await postCmsJson("/api/v1/school/cms/profiles", "POST", { csvText });
                })
              }
            />
          ) : null}
          <GenericCmsRowList rows={data.profiles ?? []} title="Configured Public Staff & Leadership Profiles" />
        </div>
      ) : null}

      {mode === "notices" ? (
        <div className="space-y-6">
          <NoticeEditor
            initialTitle={data.editingNotice?.title ? String(data.editingNotice.title) : ""}
            initialSlug={data.editingNotice?.slug ? String(data.editingNotice.slug) : ""}
            initialCategory={data.editingNotice?.category ? String(data.editingNotice.category) : "GENERAL"}
            initialPriority={data.editingNotice?.priority ? String(data.editingNotice.priority) : "NORMAL"}
            initialSummary={data.editingNotice?.summary ? String(data.editingNotice.summary) : ""}
            onSaveNotice={(payload) =>
              runAction(
                data.editingNotice?.id ? "Notice draft updated." : "Notice draft saved.",
                async () => {
                  if (data.editingNotice?.id) {
                    await postCmsJson(`/api/v1/school/cms/notices/${encodeURIComponent(String(data.editingNotice.id))}`, "PATCH", payload);
                  } else {
                    await postCmsJson("/api/v1/school/cms/notices", "POST", payload);
                  }
                },
              )
            }
          />
          <div className="space-y-2 rounded-lg border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">School Notices ({data.notices?.length ?? 0})</h3>
            {(data.notices ?? []).map((notice) => (
              <div key={String(notice.id)} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 py-2 text-xs">
                <div>
                  <p className="font-semibold">{String(notice.title)}</p>
                  <p className="text-muted-foreground">/{String(notice.slug)} · {String(notice.category)} · {String(notice.priority)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <ContentStatus status={(notice.status as CmsApprovalStatus) ?? "DRAFT"} />
                  <Link href={`${basePath}/cms/notices/${encodeURIComponent(String(notice.id))}`} className="rounded border border-border px-2 py-1 hover:bg-muted">
                    Open
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {mode === "events" ? (
        <div className="space-y-6">
          <EventEditor
            onSaveEvent={(payload) =>
              runAction("Event draft saved.", async () => {
                await postCmsJson("/api/v1/school/cms/events", "POST", payload);
              })
            }
          />
          <GenericCmsRowList rows={data.events ?? []} title="Configured School Events" />
        </div>
      ) : null}

      {mode === "calendar" ? (
        <div className="space-y-6">
          <CalendarEntryCreator
            onSave={(payload) =>
              runAction("Calendar entry saved.", async () => {
                await postCmsJson("/api/v1/school/cms/calendar", "POST", payload);
              })
            }
          />
          <CalendarManager
            entries={(data.calendarEntries ?? []).map((entry) => ({
              id: String(entry.id),
              title: String(entry.title ?? ""),
              category: String(entry.category ?? "ACTIVITY"),
              entryDate: String(entry.entry_date ?? ""),
              description: entry.description ? String(entry.description) : null,
            }))}
          />
        </div>
      ) : null}

      {mode === "gallery" ? (
        <div className="space-y-6">
          <GalleryAlbumManager
            albums={(data.albums ?? []).map((album) => ({
              id: String(album.id),
              title: String(album.title ?? ""),
              slug: String(album.slug ?? ""),
              category: String(album.category ?? "CAMPUS"),
              itemCount: Number(album.item_count ?? 0),
              status: (album.status as CmsApprovalStatus) ?? "DRAFT",
            }))}
            onCreateAlbum={(payload) =>
              runAction("Gallery album created.", async () => {
                await postCmsJson("/api/v1/school/cms/gallery/albums", "POST", payload);
              })
            }
          />
          <div className="rounded-lg border border-border bg-card p-4 space-y-3">
            <h3 className="text-sm font-semibold">Media Upload Guidance</h3>
            <p className="text-xs text-muted-foreground">
              Upload school photos via <Link href={`${basePath}/media`} className="underline text-primary">Media Library</Link> and verify student/community publication consent before placing photos in approved albums.
            </p>
            <MultiImageUploader
              onFilesSelected={(files) => {
                setStatusMessage(`Selected ${files.length} image(s). Upload assets in Media Library to bind verified VPS asset IDs.`);
              }}
            />
          </div>
        </div>
      ) : null}

      {(mode === "academics" ||
        mode === "facilities" ||
        mode === "achievements" ||
        mode === "testimonials" ||
        mode === "fees" ||
        mode === "downloads" ||
        mode === "disclosures" ||
        mode === "careers" ||
        mode === "alumni" ||
        mode === "videos") ? (
        <div className="space-y-6">
          {(mode === "downloads" || mode === "disclosures") ? (
            <PublicDocumentManager
              documents={(data.moduleRows ?? []).map((row) => ({
                id: String(row.id),
                title: String(row.title ?? ""),
                category: String(row.category ?? row.category_title ?? "DOCUMENT"),
                status: (row.status as CmsApprovalStatus) ?? "DRAFT",
                effectiveDate: row.effective_date ? new Date(String(row.effective_date)).toLocaleDateString() : null,
              }))}
            />
          ) : null}
          {mode === "careers" && data.careerApplications ? (
            <CareerApplicationViewer
              applications={data.careerApplications.map((app) => ({
                id: String(app.id),
                jobTitle: String(app.job_title ?? "Position"),
                applicantName: String(app.applicant_name ?? ""),
                email: String(app.email ?? ""),
                phone: String(app.phone ?? ""),
                qualifications: String(app.qualifications ?? ""),
                status: String(app.status ?? "SUBMITTED"),
                resumeAssetId: app.resume_asset_id ? String(app.resume_asset_id) : null,
              }))}
            />
          ) : null}
          <StructuredModuleDraftForm
            moduleKey={mode}
            uploadedFileOptions={data.uploadedFileOptions ?? []}
            onSave={(payload) =>
              runAction(`${mode} draft item saved.`, async () => {
                await postCmsJson(`/api/v1/school/cms/modules/${encodeURIComponent(mode)}`, "POST", payload);
              })
            }
          />
          <GenericCmsRowList rows={data.moduleRows ?? []} title={`Configured ${mode} Records`} />
        </div>
      ) : null}

      {mode === "admissions-settings" ? (
        <AdmissionSettingsForm
          initial={data.admissionConfig ?? null}
          onSave={(payload) =>
            runAction("Admission configuration updated.", async () => {
              await postCmsJson("/api/v1/school/cms/admission-settings", "POST", payload);
            })
          }
        />
      ) : null}

      {mode === "admissions-enquiries" ? (
        <EnquiryTable
          title="Admission Enquiries"
          items={(data.admissionEnquiries ?? []).map((item) => ({
            id: String(item.id),
            referenceCode: String(item.reference_code ?? ""),
            name: String(item.guardian_name ?? ""),
            contact: String(item.email ?? item.phone ?? ""),
            topic: String(item.interested_class ?? ""),
            status: String(item.status ?? "NEW"),
            createdAt: String(item.created_at ?? ""),
          }))}
          onStatusChange={(id, nextStatus) =>
            runAction("Admission enquiry status updated.", async () => {
              await postCmsJson("/api/v1/school/cms/admission-enquiries", "PATCH", { id, status: nextStatus });
            })
          }
        />
      ) : null}

      {mode === "admissions-applications" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-xs">
            <span>Accepted applicants remain pre-enrollment records until future Student Enrollment integration (Phase 17).</span>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/v1/school/cms/admission-applications?format=csv" download className="rounded border border-border px-3 py-1 font-medium hover:bg-muted">
              Export CSV (Formula-Safe)
            </a>
          </div>
          <ApplicationInbox
            applications={(data.admissionApplications ?? []).map((app) => ({
              id: String(app.id),
              referenceNumber: String(app.reference_number ?? ""),
              studentName: String(app.student_name ?? ""),
              applyingClass: String(app.applying_class ?? ""),
              academicSession: String(app.academic_session ?? ""),
              guardianName: String(app.guardian_name ?? ""),
              status: (app.status as AdmissionApplicationStatus) ?? "SUBMITTED",
              submittedAt: String(app.submitted_at ?? ""),
            }))}
            onOpen={(id) => router.push(`${basePath}/cms/admissions/applications/${encodeURIComponent(id)}`)}
          />
        </div>
      ) : null}

      {mode === "admissions-application-detail" && data.applicationDetail ? (
        <ApplicationDetail
          application={{
            id: String(data.applicationDetail.id),
            referenceNumber: String(data.applicationDetail.reference_number ?? ""),
            studentName: String(data.applicationDetail.student_name ?? ""),
            applyingClass: String(data.applicationDetail.applying_class ?? ""),
            academicSession: String(data.applicationDetail.academic_session ?? ""),
            guardianName: String(data.applicationDetail.guardian_name ?? ""),
            guardianPhone: String(data.applicationDetail.guardian_phone ?? ""),
            guardianEmail: data.applicationDetail.guardian_email ? String(data.applicationDetail.guardian_email) : null,
            addressSummary: String(data.applicationDetail.address_summary ?? ""),
            status: (data.applicationDetail.status as AdmissionApplicationStatus) ?? "SUBMITTED",
            formVersion: Number(data.applicationDetail.form_version ?? 1),
            documents: ((data.applicationDetail.documents as Array<Record<string, unknown>>) ?? []).map((d) => ({
              id: String(d.id),
              filename: String(d.original_filename ?? d.label ?? "document"),
              assetId: String(d.file_asset_id ?? ""),
            })),
          }}
          history={((data.applicationDetail.history as Array<Record<string, unknown>>) ?? []).map((h) => ({
            id: String(h.id),
            toStatus: (h.to_status as AdmissionApplicationStatus) ?? "SUBMITTED",
            note: h.internal_note ? String(h.internal_note) : null,
            createdAt: String(h.created_at ?? ""),
          }))}
          onUpdateStatus={(nextStatus, internalNote) =>
            runAction(`Application status updated to ${nextStatus}.`, async () => {
              await postCmsJson(
                `/api/v1/school/cms/admission-applications/${encodeURIComponent(String(data.applicationDetail!.id))}/review`,
                "POST",
                { status: nextStatus, internalNote: internalNote || undefined },
              );
            })
          }
        />
      ) : null}

      {mode === "admissions-forms" ? (
        <AdmissionFormBuilder
          onSaveForm={(payload) =>
            runAction("Dynamic admission form definition saved.", async () => {
              await postCmsJson("/api/v1/school/cms/admission-forms", "POST", {
                ...payload,
                isActive: true,
                availableClasses: [],
                allowedDocumentTypes: ["application/pdf", "image/jpeg", "image/png"],
              } satisfies Record<string, unknown> & { fields: PublicFormFieldDefinition[] });
            })
          }
        />
      ) : null}

      {mode === "contact-enquiries" ? (
        <EnquiryTable
          title="Contact Enquiries"
          items={(data.contactEnquiries ?? []).map((item) => ({
            id: String(item.id),
            referenceCode: String(item.reference_code ?? ""),
            name: String(item.sender_name ?? ""),
            contact: String(item.email ?? item.phone ?? ""),
            topic: String(item.subject ?? ""),
            status: String(item.status ?? "NEW"),
            createdAt: String(item.created_at ?? ""),
          }))}
          onStatusChange={(id, nextStatus) =>
            runAction("Contact enquiry status updated.", async () => {
              await postCmsJson("/api/v1/school/cms/contact-enquiries", "PATCH", { id, status: nextStatus });
            })
          }
        />
      ) : null}

      {mode === "media-consents" ? (
        <MediaApprovalPanel
          items={(data.mediaConsents ?? []).map((item) => ({
            id: String(item.file_asset_id),
            fileAssetId: String(item.file_asset_id),
            filename: String(item.original_filename ?? "media-asset"),
            approvalStatus: (item.approval_status as CmsMediaConsentStatus) ?? "PENDING",
            publicationPurpose: String(item.publication_purpose ?? "Public website showcase"),
            consentReference: item.consent_reference ? String(item.consent_reference) : null,
            approvedAt: item.approved_at ? String(item.approved_at) : null,
          }))}
          onUpdateConsent={(fileAssetId, approvalStatus, publicationPurpose, withdrawalReason) =>
            runAction(`Media publication consent updated to ${approvalStatus}.`, async () => {
              await postCmsJson("/api/v1/school/cms/media-consents", "POST", {
                fileAssetId,
                approvalStatus,
                publicationPurpose,
                withdrawalReason,
              });
            })
          }
        />
      ) : null}

      {mode === "approvals" && data.entries ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <CMSContentTable
              entries={data.entries}
              onSelect={(entry) => {
                void loadEntryRevisions(entry.id);
              }}
              onBulkStatusChange={async (ids, nextStatus) => {
                if (nextStatus === "APPROVED") {
                  await runAction(`Approved ${ids.length} item(s).`, async () => {
                    for (const id of ids) {
                      await postCmsJson(`/api/v1/school/cms/content/${id}/approve`, "POST", {});
                    }
                  });
                } else {
                  await runAction(`Updated ${ids.length} item(s).`, async () => {
                    for (const id of ids) {
                      await postCmsJson(`/api/v1/school/cms/content/${id}/request-changes`, "POST", {
                        reason: `Moved to ${nextStatus} via bulk action`,
                      });
                    }
                  });
                }
              }}
            />
          </div>
          <div className="lg:col-span-5 space-y-4">
            {(() => {
              const selected = data.entries.find((e) => e.id === selectedEntryId) ?? data.entries[0];
              if (!selected) return null;
              return (
                <>
                  <ContentApprovalPanel
                    entryId={selected.id}
                    status={selected.status}
                    authorUserId={selected.createdById}
                    currentUserId={currentUserId}
                    onSubmitReview={(id) =>
                      runAction("Submitted revision for reviewer approval.", async () => {
                        await postCmsJson(`/api/v1/school/cms/content/${encodeURIComponent(id)}/submit-review`, "POST");
                      })
                    }
                    onDecide={(id, decision, comment) =>
                      runAction(`Marked revision as ${decision}.`, async () => {
                        const slug = decision === "APPROVED" ? "approve" : "request-changes";
                        await postCmsJson(`/api/v1/school/cms/content/${encodeURIComponent(id)}/${slug}`, "POST", { comment: comment || undefined });
                      })
                    }
                  />
                  <ContentRevisionHistory
                    revisions={loadedRevisions}
                    onRestoreToDraft={(revisionId) =>
                      runAction("Restored historical revision into draft.", async () => {
                        await postCmsJson(`/api/v1/school/cms/content/${encodeURIComponent(selected.id)}/revisions`, "POST", { revisionId });
                      })
                    }
                  />
                  {loadedRevisions[0]?.snapshot?.content && typeof loadedRevisions[0].snapshot.content === "object" ? (
                    <ContentPreview
                      title={selected.title}
                      schoolId={schoolId}
                      document={loadedRevisions[0].snapshot.content as never}
                    />
                  ) : null}
                </>
              );
            })()}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function GenericCmsRowList({ rows, title }: { rows: Array<Record<string, unknown>>; title: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 text-xs space-y-2">
      <h3 className="text-sm font-semibold">{title} ({rows.length})</h3>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">No records configured yet.</p>
      ) : (
        <div className="divide-y divide-border/50">
          {rows.map((row) => (
            <div key={String(row.id ?? JSON.stringify(row).slice(0, 24))} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <p className="font-medium">{String(row.title ?? row.name ?? row.display_name ?? row.author_name ?? row.class_name ?? "Entry")}</p>
                <p className="text-muted-foreground">{String(row.category ?? row.profile_group ?? row.fee_category ?? row.academic_session ?? "")}</p>
              </div>
              {row.status ? <ContentStatus status={(row.status as CmsApprovalStatus) ?? "DRAFT"} /> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SchoolProfileForm({
  initial,
  onSubmit,
}: {
  initial: Record<string, unknown> | null;
  onSubmit: (payload: Record<string, unknown>) => void;
}) {
  const [introduction, setIntroduction] = useState(String(initial?.introduction ?? ""));
  const [mission, setMission] = useState(String(initial?.mission ?? ""));
  const [vision, setVision] = useState(String(initial?.vision ?? ""));
  const [motto, setMotto] = useState(String(initial?.motto ?? ""));
  const [educationBoard, setEducationBoard] = useState(String(initial?.education_board ?? ""));
  const [publicEmail, setPublicEmail] = useState(String(initial?.public_email ?? ""));
  const [publicPhone, setPublicPhone] = useState(String(initial?.public_phone ?? ""));
  const [publicAddress, setPublicAddress] = useState(String(initial?.public_address ?? ""));
  const [officeHours, setOfficeHours] = useState(String(initial?.office_hours ?? ""));
  const [locale, setLocale] = useState(String(initial?.locale ?? "en"));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          introduction,
          mission: mission || undefined,
          vision: vision || undefined,
          motto: motto || undefined,
          educationBoard: educationBoard || undefined,
          affiliationVerified: Boolean(initial?.affiliation_verified),
          publicEmail: publicEmail || undefined,
          publicPhone: publicPhone || undefined,
          publicAddress: publicAddress || undefined,
          officeHours: officeHours || undefined,
          locale,
        });
      }}
      className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs"
    >
      <h3 className="text-sm font-semibold">Public School Information</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <select value={locale} onChange={(e) => setLocale(e.target.value)} className="h-9 rounded border border-border bg-background px-2">
          <option value="en">English (en)</option>
          <option value="hi">Hindi (hi)</option>
        </select>
        <input value={motto} onChange={(e) => setMotto(e.target.value)} placeholder="School motto" className="h-9 rounded border border-border bg-background px-2.5" />
        <input value={educationBoard} onChange={(e) => setEducationBoard(e.target.value)} placeholder="Education curriculum/board (factual)" className="h-9 rounded border border-border bg-background px-2.5" />
        <input value={officeHours} onChange={(e) => setOfficeHours(e.target.value)} placeholder="Office hours (e.g., Mon-Fri 8am-3pm)" className="h-9 rounded border border-border bg-background px-2.5" />
        <input value={publicEmail} onChange={(e) => setPublicEmail(e.target.value)} placeholder="Public contact email" className="h-9 rounded border border-border bg-background px-2.5" />
        <input value={publicPhone} onChange={(e) => setPublicPhone(e.target.value)} placeholder="Public office phone" className="h-9 rounded border border-border bg-background px-2.5" />
      </div>
      <input value={publicAddress} onChange={(e) => setPublicAddress(e.target.value)} placeholder="Campus address" className="h-9 w-full rounded border border-border bg-background px-2.5" />
      <textarea rows={3} required value={introduction} onChange={(e) => setIntroduction(e.target.value)} placeholder="School introduction..." className="w-full rounded border border-border bg-background p-2.5" />
      <div className="grid gap-3 md:grid-cols-2">
        <textarea rows={2} value={mission} onChange={(e) => setMission(e.target.value)} placeholder="Mission statement..." className="w-full rounded border border-border bg-background p-2" />
        <textarea rows={2} value={vision} onChange={(e) => setVision(e.target.value)} placeholder="Vision statement..." className="w-full rounded border border-border bg-background p-2" />
      </div>
      <button type="submit" className="inline-flex h-9 items-center rounded-md bg-primary px-4 font-medium text-primary-foreground">
        Save School Profile Draft
      </button>
    </form>
  );
}

function CsvTeacherImporter({ onImport }: { onImport: (csvText: string) => void }) {
  const [csvText, setCsvText] = useState("displayName,designation,department,subjectSpecialization,qualifications\n");
  return (
    <div className="rounded-lg border border-border bg-card p-4 text-xs space-y-2">
      <h4 className="font-semibold">Bulk CSV Teacher Profile Import</h4>
      <p className="text-muted-foreground">Formula-injection protected CSV import creates DRAFT public teacher entries awaiting approval.</p>
      <textarea rows={3} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full rounded border border-border bg-background p-2 font-mono" />
      <button type="button" onClick={() => onImport(csvText)} className="rounded bg-primary px-3 py-1.5 font-medium text-primary-foreground">
        Import CSV Teachers
      </button>
    </div>
  );
}

function CalendarEntryCreator({ onSave }: { onSave: (payload: Record<string, unknown>) => void }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("HOLIDAY");
  const [entryDate, setEntryDate] = useState("");
  const [description, setDescription] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ title, category, entryDate, description: description || undefined, isAllDay: true });
      }}
      className="grid gap-2 rounded-lg border border-border bg-card p-4 text-xs md:grid-cols-4"
    >
      <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Calendar event title" className="h-9 rounded border border-border bg-background px-2" />
      <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 rounded border border-border bg-background px-2">
        <option value="HOLIDAY">HOLIDAY</option>
        <option value="ADMISSION">ADMISSION</option>
        <option value="EXAMINATION">EXAMINATION</option>
        <option value="CELEBRATION">CELEBRATION</option>
        <option value="SPORTS">SPORTS</option>
        <option value="PARENT_MEETING">PARENT_MEETING</option>
        <option value="ACTIVITY">ACTIVITY</option>
      </select>
      <input required type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className="h-9 rounded border border-border bg-background px-2" />
      <button type="submit" className="h-9 rounded bg-primary px-3 font-medium text-primary-foreground">Add Calendar Entry</button>
    </form>
  );
}

function AdmissionSettingsForm({
  initial,
  onSave,
}: {
  initial: Record<string, unknown> | null;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [academicSession, setAcademicSession] = useState(String(initial?.academic_session ?? "2027-2028"));
  const [isOpen, setIsOpen] = useState(Boolean(initial?.is_open));
  const [classesText, setClassesText] = useState(
    Array.isArray(initial?.available_classes) ? (initial!.available_classes as string[]).join(", ") : "Nursery, Kindergarten, Grade 1",
  );
  const [eligibilitySummary, setEligibilitySummary] = useState(String(initial?.eligibility_summary ?? ""));
  const [closesOn, setClosesOn] = useState(initial?.closes_on ? String(initial.closes_on).slice(0, 10) : "");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          academicSession,
          isOpen,
          availableClasses: classesText.split(",").map((s) => s.trim()).filter(Boolean),
          eligibilitySummary: eligibilitySummary || undefined,
          closesOn: closesOn || null,
        });
      }}
      className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs"
    >
      <h3 className="text-sm font-semibold">Admission Configuration</h3>
      <div className="grid gap-3 md:grid-cols-3">
        <input required value={academicSession} onChange={(e) => setAcademicSession(e.target.value)} placeholder="Academic Session" className="h-9 rounded border border-border bg-background px-2.5" />
        <input type="date" value={closesOn} onChange={(e) => setClosesOn(e.target.value)} className="h-9 rounded border border-border bg-background px-2.5" />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={isOpen} onChange={(e) => setIsOpen(e.target.checked)} />
          <span>Public admissions currently open</span>
        </label>
      </div>
      <input value={classesText} onChange={(e) => setClassesText(e.target.value)} placeholder="Comma-separated available classes" className="h-9 w-full rounded border border-border bg-background px-2.5" />
      <textarea rows={3} value={eligibilitySummary} onChange={(e) => setEligibilitySummary(e.target.value)} placeholder="Admission eligibility criteria..." className="w-full rounded border border-border bg-background p-2" />
      <button type="submit" className="inline-flex h-9 items-center rounded bg-primary px-4 font-medium text-primary-foreground">
        Save Admission Settings
      </button>
    </form>
  );
}

function StructuredModuleDraftForm({
  moduleKey,
  uploadedFileOptions,
  onSave,
}: {
  moduleKey: CmsPortalSectionMode;
  uploadedFileOptions: Array<{ id: string; filename: string; category: string }>;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [title, setTitle] = useState("");
  const [subtitleOrCategory, setSubtitleOrCategory] = useState("");
  const [description, setDescription] = useState("");
  const [extraValue, setExtraValue] = useState("");
  const [assetId, setAssetId] = useState(uploadedFileOptions[0]?.id ?? "");

  function buildPayload(): Record<string, unknown> {
    switch (moduleKey) {
      case "academics":
        return { category: "PROGRAM", title, description, gradeRange: subtitleOrCategory || undefined };
      case "facilities":
        return { category: "CLASSROOMS", name: title, description, isVisible: true };
      case "achievements":
        return { category: "ACADEMIC", title, description, awardingOrganization: subtitleOrCategory || undefined };
      case "testimonials":
        return { authorName: title, relationship: subtitleOrCategory || "Parent", content: description, genuineConsentVerified: true };
      case "fees":
        return { academicSession: "2027-2028", className: title, feeCategory: subtitleOrCategory || "Tuition", amountMinor: extraValue || "0", currencyCode: "INR", billingFrequency: "ANNUAL" };
      case "downloads":
        return { category: "PROSPECTUS", title, description: description || undefined, fileAssetId: assetId, languageCode: "en" };
      case "disclosures":
        return { categoryKey: "general", categoryTitle: subtitleOrCategory || "Mandatory Disclosure", title, description: description || undefined, documentAssetId: assetId };
      case "careers":
        return { title, slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), department: subtitleOrCategory || "Teaching", employmentType: "FULL_TIME", requiredQualifications: extraValue || "Qualified educator", description, isOpen: true };
      case "alumni":
        return { displayName: title, graduationYear: Number(extraValue) || 2020, achievementHeadline: subtitleOrCategory || undefined, story: description, isVisible: true };
      case "videos":
        return { title, category: "CAMPUS_TOUR", sourceType: "EXTERNAL_ALLOWLISTED", externalUrl: extraValue || undefined, description: description || undefined, isVisible: true };
      default:
        return { title, description };
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(buildPayload());
        setTitle("");
        setDescription("");
      }}
      className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs"
    >
      <h3 className="text-sm font-semibold capitalize">Add {moduleKey} Draft Item</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Primary title / name / class" className="h-9 rounded border border-border bg-background px-2.5" />
        <input value={subtitleOrCategory} onChange={(e) => setSubtitleOrCategory(e.target.value)} placeholder="Category / subtitle / role / department" className="h-9 rounded border border-border bg-background px-2.5" />
      </div>
      {(moduleKey === "fees" || moduleKey === "careers" || moduleKey === "alumni" || moduleKey === "videos") ? (
        <input value={extraValue} onChange={(e) => setExtraValue(e.target.value)} placeholder={moduleKey === "fees" ? "Minor amount integer (e.g., 250000)" : moduleKey === "videos" ? "Allowlisted YouTube or Vimeo URL" : moduleKey === "alumni" ? "Graduation Year" : "Required Qualifications"} className="h-9 w-full rounded border border-border bg-background px-2.5" />
      ) : null}
      {(moduleKey === "downloads" || moduleKey === "disclosures") ? (
        <select required value={assetId} onChange={(e) => setAssetId(e.target.value)} className="h-9 w-full rounded border border-border bg-background px-2">
          <option value="">Select verified uploaded VPS document...</option>
          {uploadedFileOptions.map((opt) => (
            <option key={opt.id} value={opt.id}>{opt.filename} ({opt.category})</option>
          ))}
        </select>
      ) : null}
      <textarea rows={3} required={moduleKey !== "downloads" && moduleKey !== "disclosures" && moduleKey !== "fees" && moduleKey !== "videos"} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Detailed factual description..." className="w-full rounded border border-border bg-background p-2" />
      <button type="submit" className="inline-flex h-9 items-center rounded bg-primary px-4 font-medium text-primary-foreground">
        Save Draft
      </button>
    </form>
  );
}
