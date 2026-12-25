"use client";

import { useState } from "react";
import { Briefcase, ClipboardCheck, FileSpreadsheet, Inbox, Plus, Trash2 } from "lucide-react";
import { assertSafeAdmissionFormFields } from "../policies";
import type {
  AdmissionApplicationStatus,
  CmsDashboardMetrics,
  PublicFormFieldDefinition,
  PublicFormFieldType,
} from "../types";

export function CMSDashboard({
  metrics,
  recentActivity = [],
}: {
  metrics: CmsDashboardMetrics;
  recentActivity?: ReadonlyArray<{ id: string; summary: string; createdAt: string }>;
}) {
  const cards = [
    { label: "Configured Pages", value: metrics.configuredPages },
    { label: "Approved Content", value: metrics.approvedContentCount },
    { label: "Draft Content", value: metrics.draftContentCount },
    { label: "Awaiting Review", value: metrics.inReviewCount },
    { label: "Active Notices", value: metrics.publishedNoticesCount },
    { label: "Upcoming Events", value: metrics.upcomingEventsCount },
    { label: "Gallery Albums", value: metrics.galleryAlbumsCount },
    { label: "Tracked Media (MB)", value: (metrics.trackedMediaBytes / (1024 * 1024)).toFixed(2) },
    { label: "New Applications", value: metrics.newAdmissionApplicationsCount },
    { label: "Pending Contact Enquiries", value: metrics.pendingContactEnquiriesCount },
    { label: "New Career Applications", value: metrics.newCareerApplicationsCount },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{card.label}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-semibold">Recent Verified Activity</h3>
        {recentActivity.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">No recent CMS mutations recorded yet.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-xs">
            {recentActivity.map((item) => (
              <li key={item.id} className="flex items-center justify-between border-b border-border/50 pb-1.5">
                <span>{item.summary}</span>
                <span className="text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function AdmissionFormBuilder({
  initialFormName = "Online Admission Form",
  initialSession = "2027-2028",
  initialFields = [],
  onSaveForm,
}: {
  initialFormName?: string;
  initialSession?: string;
  initialFields?: PublicFormFieldDefinition[];
  onSaveForm: (payload: {
    formName: string;
    academicSession: string;
    successMessage: string;
    fields: PublicFormFieldDefinition[];
  }) => Promise<void> | void;
}) {
  const [formName, setFormName] = useState(initialFormName);
  const [academicSession, setAcademicSession] = useState(initialSession);
  const [successMessage, setSuccessMessage] = useState(
    "Your admission application has been received. Retain your application reference number and private tracking key for status checks.",
  );
  const [fields, setFields] = useState<PublicFormFieldDefinition[]>(initialFields);
  const [newKey, setNewKey] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newType, setNewType] = useState<PublicFormFieldType>("text");
  const [newRequired, setNewRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addField() {
    setError(null);
    const cleanKey = newKey.trim();
    if (!/^[a-z][a-zA-Z0-9_]*$/.test(cleanKey)) {
      setError("Field key must start with a lowercase letter and use letters, digits, or underscores.");
      return;
    }
    const safety = assertSafeAdmissionFormFields([cleanKey]);
    if (!safety.safe) {
      setError(`Sensitive identifier "${cleanKey}" is restricted by default admission privacy policy.`);
      return;
    }
    if (!newLabel.trim()) {
      setError("Field label is required.");
      return;
    }
    setFields((prev) => [
      ...prev,
      { key: cleanKey, label: newLabel.trim(), type: newType, required: newRequired, step: 1 },
    ]);
    setNewKey("");
    setNewLabel("");
  }

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <FileSpreadsheet className="h-4 w-4 text-primary" />
        <span>Schema-Driven Admission Form Builder</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Form name" className="h-9 rounded border border-border bg-background px-3" />
        <input value={academicSession} onChange={(e) => setAcademicSession(e.target.value)} placeholder="Academic session (e.g., 2027-2028)" className="h-9 rounded border border-border bg-background px-3" />
      </div>
      <textarea rows={2} value={successMessage} onChange={(e) => setSuccessMessage(e.target.value)} placeholder="Submission confirmation message" className="w-full rounded border border-border bg-background p-2.5" />

      <div className="grid gap-2 rounded border border-border bg-muted/20 p-3 md:grid-cols-5">
        <input value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="fieldKey" className="h-8 rounded border border-border bg-background px-2 font-mono" />
        <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Field Label" className="h-8 rounded border border-border bg-background px-2" />
        <select value={newType} onChange={(e) => setNewType(e.target.value as PublicFormFieldType)} className="h-8 rounded border border-border bg-background px-2">
          <option value="text">text</option>
          <option value="email">email</option>
          <option value="phone">phone</option>
          <option value="date">date</option>
          <option value="number">number</option>
          <option value="select">select</option>
          <option value="radio">radio</option>
          <option value="checkbox">checkbox</option>
          <option value="textarea">textarea</option>
          <option value="file">file</option>
        </select>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={newRequired} onChange={(e) => setNewRequired(e.target.checked)} />
          <span>Required</span>
        </label>
        <button type="button" onClick={addField} className="inline-flex h-8 items-center justify-center gap-1 rounded bg-primary px-3 font-medium text-primary-foreground">
          <Plus className="h-3.5 w-3.5" /> Add Field
        </button>
      </div>
      {error ? <p className="text-rose-600 font-medium">{error}</p> : null}

      <div className="space-y-1.5">
        {fields.map((f, idx) => (
          <div key={f.key} className="flex items-center justify-between rounded border border-border p-2">
            <span>
              <strong>{f.label}</strong> (<code className="text-muted-foreground">{f.key}</code> · {f.type}
              {f.required ? " · required" : ""})
            </span>
            <button type="button" onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))} className="text-rose-600 hover:underline">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onSaveForm({ formName, academicSession, successMessage, fields })}
        className="inline-flex h-9 items-center rounded-md bg-primary px-4 font-medium text-primary-foreground"
      >
        Save Form Definition (New Version)
      </button>
    </div>
  );
}

export function AdmissionApplicationWizard({
  schoolName,
  academicSession,
  availableClasses,
  preferredBranchId,
  submitEndpoint = "/api/v1/public/forms/admission-application/submit",
  uploadEndpoint = "/api/v1/public/forms/admission-application/upload",
}: {
  schoolName: string;
  academicSession: string;
  availableClasses: readonly string[];
  preferredBranchId?: string | null;
  submitEndpoint?: string;
  uploadEndpoint?: string;
}) {
  const [step, setStep] = useState(1);
  const [studentName, setStudentName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [applyingClass, setApplyingClass] = useState(availableClasses[0] ?? "Grade 1");
  const [guardianName, setGuardianName] = useState("");
  const [relationship, setRelationship] = useState("Parent");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [contactPreference, setContactPreference] = useState<"PHONE" | "EMAIL" | "EITHER">("EITHER");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [previousSchool, setPreviousSchool] = useState("");
  const [previousClass, setPreviousClass] = useState("");
  const [documentAssetIds, setDocumentAssetIds] = useState<string[]>([]);
  const [uploadedNames, setUploadedNames] = useState<string[]>([]);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [guardianConfirmed, setGuardianConfirmed] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    referenceNumber: string;
    trackingToken: string;
  } | null>(null);

  async function handleDocumentUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    const remainingSlots = Math.max(0, 6 - documentAssetIds.length);
    if (remainingSlots === 0) {
      setError("You can attach up to 6 documents.");
      return;
    }
    const selectedFiles = Array.from(files);
    if (selectedFiles.length > remainingSlots) {
      setError(`You can attach ${remainingSlots} more document${remainingSlots === 1 ? "" : "s"}.`);
      return;
    }
    setUploading(true);
    setError(null);
    try {
      for (const file of selectedFiles) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(uploadEndpoint, { method: "POST", body: fd });
        const json = (await res.json()) as { data?: { assetId: string; filename: string }; error?: { message: string } };
        if (!res.ok || !json.data) throw new Error(json.error?.message || "Document upload failed.");
        setDocumentAssetIds((prev) => [...prev, json.data!.assetId]);
        setUploadedNames((prev) => [...prev, json.data!.filename]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload rejected.");
    } finally {
      setUploading(false);
    }
  }

  function handleNextStep() {
    setError(null);
    if (step === 1 && (studentName.trim().length < 2 || availableClasses.length === 0)) {
      setError(availableClasses.length === 0
        ? "Applications are not open for any class right now."
        : "Enter the student's full name before continuing.");
      return;
    }
    if (step === 2 && (guardianName.trim().length < 2 || relationship.trim().length < 2 || guardianPhone.trim().length < 6)) {
      setError("Enter the guardian name, relationship, and a valid contact number before continuing.");
      return;
    }
    if (step === 3 && (addressLine.trim().length < 3 || !city.trim() || !stateProvince.trim() || postalCode.trim().length < 2)) {
      setError("Complete the address, city, state, and postal code before continuing.");
      return;
    }
    setStep((current) => Math.min(6, current + 1));
  }

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(submitEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          academicSession,
          applyingClass,
          studentName,
          ...(dateOfBirth ? { dateOfBirth } : {}),
          ...(preferredBranchId ? { preferredBranchId } : {}),
          guardianName,
          relationship,
          guardianPhone,
          ...(guardianEmail ? { guardianEmail } : {}),
          contactPreference,
          addressLine,
          city,
          stateProvince,
          postalCode,
          ...(previousSchool ? { previousSchool } : {}),
          ...(previousClass ? { previousClass } : {}),
          documentAssetIds,
          privacyAccepted,
          guardianConfirmed,
          website_hp: honeypot,
        }),
      });
      const json = (await res.json()) as {
        data?: { referenceNumber: string; trackingToken: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) throw new Error(json.error?.message || "Failed to submit application.");
      setSubmittedReceipt(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedReceipt) {
    return (
      <div className="space-y-3 rounded-xl border border-emerald-300 bg-emerald-50/70 p-6 text-sm text-emerald-950">
        <h3 className="text-lg font-bold">Application Received — {schoolName}</h3>
        <p>Your online admission application for <strong>{applyingClass}</strong> ({academicSession}) has been recorded securely.</p>
        <div className="rounded-lg border border-emerald-300 bg-white p-4 font-mono text-xs space-y-1">
          <p><strong>Reference Number:</strong> {submittedReceipt.referenceNumber}</p>
          <p><strong>Private Status Access Key:</strong> {submittedReceipt.trackingToken}</p>
        </div>
        <p className="text-xs">
          Please save both values cleanly. Draft data is not kept in browser storage after submission to protect applicant privacy.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-xl border border-border bg-white p-6 text-sm text-slate-900 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold">{schoolName} — Online Admission Application</h2>
          <p className="text-xs text-slate-600">Session: {academicSession} · Step {step} of 6</p>
        </div>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <span
              key={n}
              className={`h-2 w-6 rounded-full ${n <= step ? "bg-indigo-600" : "bg-slate-200"}`}
            />
          ))}
        </div>
      </div>

      {/* Honeypot anti-spam trap */}
      <div className="sr-only" aria-hidden="true">
        <label>
          Leave empty
          <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </label>
      </div>

      {error ? <div className="rounded border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</div> : null}

      {step === 1 ? (
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-xs font-medium">
            <span>Student Full Name *</span>
            <input value={studentName} onChange={(e) => setStudentName(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" required />
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>Applying Class *</span>
            <select value={applyingClass} onChange={(e) => setApplyingClass(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-2.5">
              {availableClasses.map((cls) => <option key={cls} value={cls}>{cls}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>Date of Birth (where applicable)</span>
            <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" />
          </label>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-xs font-medium">
            <span>Parent / Guardian Name *</span>
            <input value={guardianName} onChange={(e) => setGuardianName(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" required />
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>Relationship to Student *</span>
            <input value={relationship} onChange={(e) => setRelationship(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" required />
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>Contact Number *</span>
            <input type="tel" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" required />
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>Guardian Email</span>
            <input type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" />
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>Preferred Contact Method</span>
            <select value={contactPreference} onChange={(e) => setContactPreference(e.target.value as typeof contactPreference)} className="h-9 w-full rounded border border-slate-300 px-2.5">
              <option value="EITHER">Phone or Email</option>
              <option value="PHONE">Phone</option>
              <option value="EMAIL">Email</option>
            </select>
          </label>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-xs font-medium md:col-span-2">
            <span>Residential Street Address *</span>
            <input value={addressLine} onChange={(e) => setAddressLine(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" required />
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>City *</span>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" required />
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>State / Province *</span>
            <input value={stateProvince} onChange={(e) => setStateProvince(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" required />
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>Postal Code *</span>
            <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" required />
          </label>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-xs font-medium">
            <span>Previous School (if applicable)</span>
            <input value={previousSchool} onChange={(e) => setPreviousSchool(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" />
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>Previous Grade Completed</span>
            <input value={previousClass} onChange={(e) => setPreviousClass(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3" />
          </label>
        </div>
      ) : null}

      {step === 5 ? (
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            Document upload is optional during intake. Submit only school-requested records (PDF, JPEG, or PNG); files are scanned by signature and isolated in private school storage.
          </p>
          <input
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={(e) => handleDocumentUpload(e.target.files)}
            className="block text-xs"
          />
          {uploadedNames.length > 0 ? (
            <ul className="list-disc pl-4 text-emerald-700">
              {uploadedNames.map((n, i) => <li key={i}>{n} (private upload received)</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}

      {step === 6 ? (
        <div className="space-y-3 text-xs">
          <div className="rounded border border-slate-200 bg-slate-50 p-3 space-y-1">
            <p><strong>Student:</strong> {studentName} ({applyingClass})</p>
            <p><strong>Guardian:</strong> {guardianName} · {guardianPhone}</p>
            <p><strong>Address:</strong> {addressLine}, {city}, {stateProvince} {postalCode}</p>
            <p><strong>Attached Documents:</strong> {uploadedNames.length}</p>
          </div>
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={privacyAccepted} onChange={(e) => setPrivacyAccepted(e.target.checked)} />
            <span>I acknowledge the school website privacy policy regarding limited collection and authorized review of applicant details.</span>
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={guardianConfirmed} onChange={(e) => setGuardianConfirmed(e.target.checked)} />
            <span>I confirm I am the lawful parent or guardian submitting genuine information without expectation of automatic school enrollment until formal office review.</span>
          </label>
        </div>
      ) : null}

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          className="h-9 rounded border border-slate-300 px-4 text-xs font-medium disabled:opacity-40"
        >
          Previous
        </button>
        {step < 6 ? (
          <button
            type="button"
            onClick={handleNextStep}
            className="h-9 rounded bg-indigo-600 px-4 text-xs font-medium text-white hover:bg-indigo-700"
          >
            Next Step
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting || !privacyAccepted || !guardianConfirmed || !studentName.trim() || !guardianName.trim()}
            onClick={handleSubmit}
            className="h-9 rounded bg-indigo-600 px-5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit Application"}
          </button>
        )}
      </div>
    </div>
  );
}

export interface ApplicationInboxRow {
  id: string;
  referenceNumber: string;
  studentName: string;
  applyingClass: string;
  academicSession: string;
  guardianName: string;
  status: AdmissionApplicationStatus;
  submittedAt: string;
}

export function ApplicationInbox({
  applications,
  onOpen,
}: {
  applications: readonly ApplicationInboxRow[];
  onOpen?: (id: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const filtered = applications.filter((a) => statusFilter === "ALL" || a.status === statusFilter);

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <ClipboardCheck className="h-4 w-4 text-primary" />
          <span>Admission Applications ({filtered.length})</span>
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 rounded border border-border bg-background px-2">
          <option value="ALL">All Statuses</option>
          <option value="SUBMITTED">SUBMITTED</option>
          <option value="UNDER_REVIEW">UNDER_REVIEW</option>
          <option value="ADDITIONAL_INFORMATION_REQUIRED">ADDITIONAL_INFORMATION_REQUIRED</option>
          <option value="SHORTLISTED">SHORTLISTED</option>
          <option value="ACCEPTED_FOR_NEXT_STEP">ACCEPTED_FOR_NEXT_STEP</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="py-2 pr-3">Reference</th>
              <th className="py-2 pr-3">Student</th>
              <th className="py-2 pr-3">Class</th>
              <th className="py-2 pr-3">Guardian</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((app) => (
              <tr key={app.id} className="border-b border-border/50">
                <td className="py-2 pr-3 font-mono">{app.referenceNumber}</td>
                <td className="py-2 pr-3 font-medium">{app.studentName}</td>
                <td className="py-2 pr-3">{app.applyingClass}</td>
                <td className="py-2 pr-3">{app.guardianName}</td>
                <td className="py-2 pr-3"><span className="rounded bg-muted px-1.5 py-0.5">{app.status}</span></td>
                <td className="py-2">
                  {onOpen ? (
                    <button type="button" onClick={() => onOpen(app.id)} className="rounded border border-border px-2 py-1 hover:bg-muted">
                      Review
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ApplicationStatusTimeline({
  history,
}: {
  history: ReadonlyArray<{ id: string; toStatus: AdmissionApplicationStatus; note?: string | null; createdAt: string }>;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-4 text-xs">
      <h4 className="text-sm font-semibold">Application Review Timeline</h4>
      {history.map((item) => (
        <div key={item.id} className="border-l-2 border-primary pl-3 py-1">
          <p className="font-medium">{item.toStatus.replaceAll("_", " ")}</p>
          {item.note ? <p className="text-muted-foreground">{item.note}</p> : null}
          <p className="text-[11px] text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</p>
        </div>
      ))}
    </div>
  );
}

export function ApplicationDetail({
  application,
  history,
  onUpdateStatus,
}: {
  application: {
    id: string;
    referenceNumber: string;
    studentName: string;
    applyingClass: string;
    academicSession: string;
    guardianName: string;
    guardianPhone: string;
    guardianEmail?: string | null;
    addressSummary: string;
    status: AdmissionApplicationStatus;
    formVersion: number;
    documents: ReadonlyArray<{ id: string; filename: string; assetId: string }>;
  };
  history: ReadonlyArray<{ id: string; toStatus: AdmissionApplicationStatus; note?: string | null; createdAt: string }>;
  onUpdateStatus?: (nextStatus: AdmissionApplicationStatus, note: string) => Promise<void> | void;
}) {
  const [nextStatus, setNextStatus] = useState<AdmissionApplicationStatus>(application.status);
  const [note, setNote] = useState("");

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-card p-4 text-xs space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">{application.studentName} ({application.referenceNumber})</h3>
          <span className="rounded border border-border px-2 py-0.5 font-medium">{application.status}</span>
        </div>
        <p>Class: <strong>{application.applyingClass}</strong> · Session: {application.academicSession} · Form v{application.formVersion}</p>
        <p>Guardian: {application.guardianName} · {application.guardianPhone} {application.guardianEmail ? `(${application.guardianEmail})` : ""}</p>
        <p>Address: {application.addressSummary}</p>
        <p className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-amber-900">
          Enrollment Boundary: Intake applications never auto-create enrolled student records, roll numbers, portal logins, or fee ledgers (deferred to Phase 17 handoff).
        </p>
        {application.documents.length > 0 ? (
          <div className="pt-2">
            <p className="font-semibold">Submitted Private Documents</p>
            <ul className="mt-1 space-y-1">
              {application.documents.map((doc) => (
                <li key={doc.id}>
                  <a
                    href={`/api/v1/school/cms/documents/${encodeURIComponent(doc.assetId)}`}
                    className="text-primary underline"
                  >
                    {doc.filename}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {onUpdateStatus ? (
          <div className="mt-3 space-y-2 border-t border-border pt-3">
            <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as AdmissionApplicationStatus)} className="h-8 rounded border border-border bg-background px-2">
              <option value="UNDER_REVIEW">UNDER_REVIEW</option>
              <option value="ADDITIONAL_INFORMATION_REQUIRED">ADDITIONAL_INFORMATION_REQUIRED</option>
              <option value="SHORTLISTED">SHORTLISTED</option>
              <option value="ACCEPTED_FOR_NEXT_STEP">ACCEPTED_FOR_NEXT_STEP</option>
              <option value="REJECTED">REJECTED</option>
              <option value="WITHDRAWN">WITHDRAWN</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Private review note..." className="w-full rounded border border-border bg-background p-2" />
            <button type="button" onClick={() => onUpdateStatus(nextStatus, note)} className="h-8 rounded bg-primary px-3 font-medium text-primary-foreground">
              Save Review Decision
            </button>
          </div>
        ) : null}
      </div>
      <ApplicationStatusTimeline history={history} />
    </div>
  );
}

export function EnquiryTable({
  title = "Enquiries Inbox",
  items,
  onStatusChange,
}: {
  title?: string;
  items: ReadonlyArray<{ id: string; referenceCode: string; name: string; contact: string; topic: string; status: string; createdAt: string }>;
  onStatusChange?: (id: string, nextStatus: string) => Promise<void> | void;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Inbox className="h-4 w-4 text-primary" />
        <span>{title} ({items.length})</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="py-2 pr-3">Ref</th>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Contact</th>
              <th className="py-2 pr-3">Subject / Class</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={row.id} className="border-b border-border/50">
                <td className="py-2 pr-3 font-mono">{row.referenceCode}</td>
                <td className="py-2 pr-3 font-medium">{row.name}</td>
                <td className="py-2 pr-3">{row.contact}</td>
                <td className="py-2 pr-3">{row.topic}</td>
                <td className="py-2">
                  {onStatusChange ? (
                    <select
                      value={row.status}
                      onChange={(e) => onStatusChange(row.id, e.target.value)}
                      className="h-7 rounded border border-border bg-background px-1.5 text-[11px]"
                    >
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="FOLLOW_UP">FOLLOW_UP</option>
                      <option value="INTERESTED">INTERESTED</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  ) : (
                    <span>{row.status}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CareerApplicationViewer({
  applications,
}: {
  applications: ReadonlyArray<{
    id: string;
    jobTitle: string;
    applicantName: string;
    email: string;
    phone: string;
    qualifications: string;
    status: string;
    resumeAssetId?: string | null;
  }>;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Briefcase className="h-4 w-4 text-primary" />
        <span>Career Applications Inbox ({applications.length})</span>
      </div>
      {applications.map((item) => (
        <div key={item.id} className="rounded border border-border p-3 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-sm">{item.applicantName} — {item.jobTitle}</span>
            <span className="rounded bg-muted px-2 py-0.5">{item.status}</span>
          </div>
          <p className="text-muted-foreground">{item.email} · {item.phone}</p>
          <p>{item.qualifications}</p>
          {item.resumeAssetId ? (
            <a href={`/api/v1/school/cms/documents/${encodeURIComponent(item.resumeAssetId)}`} className="inline-block text-primary underline">
              Download Private Resume
            </a>
          ) : null}
        </div>
      ))}
    </div>
  );
}
