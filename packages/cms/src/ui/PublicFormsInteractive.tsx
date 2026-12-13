"use client";

import { useState } from "react";

export function PublicAdmissionEnquiryForm({
  availableClasses = ["Nursery", "Kindergarten", "Grade 1", "Grade 6", "Grade 9", "Grade 11"],
  endpoint = "/api/v1/public/forms/admission-enquiry/submit",
}: {
  availableClasses?: readonly string[];
  endpoint?: string;
}) {
  const [guardianName, setGuardianName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [interestedClass, setInterestedClass] = useState(availableClasses[0] ?? "Grade 1");
  const [message, setMessage] = useState("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function submit() {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guardianName,
          ...(email ? { email } : {}),
          ...(phone ? { phone } : {}),
          interestedClass,
          ...(message ? { message } : {}),
          privacyAccepted,
          website_hp: hp,
        }),
      });
      const json = (await res.json()) as { data?: { referenceCode: string }; error?: { message?: string } };
      if (!res.ok || !json.data) throw new Error(json.error?.message || "Enquiry submission failed.");
      setResult({ kind: "ok", text: `Enquiry recorded safely. Reference: ${json.data.referenceCode}` });
    } catch (err) {
      setResult({ kind: "err", text: err instanceof Error ? err.message : "Could not submit enquiry." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-900 shadow-sm">
      <h3 className="text-base font-bold">Request Admissions Information</h3>
      <div className="sr-only" aria-hidden="true">
        <input tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>
      {result ? (
        <div className={`rounded border p-2.5 ${result.kind === "ok" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-rose-300 bg-rose-50 text-rose-800"}`}>
          {result.text}
        </div>
      ) : null}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <input value={guardianName} onChange={(e) => setGuardianName(e.target.value)} placeholder="Parent / Guardian Name *" className="h-9 rounded border border-slate-300 px-3" />
        <select value={interestedClass} onChange={(e) => setInterestedClass(e.target.value)} className="h-9 rounded border border-slate-300 px-2.5">
          {availableClasses.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" className="h-9 rounded border border-slate-300 px-3" />
        <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone Number" className="h-9 rounded border border-slate-300 px-3" />
      </div>
      <textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Optional questions..." className="w-full rounded border border-slate-300 p-2.5" />
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={privacyAccepted} onChange={(e) => setPrivacyAccepted(e.target.checked)} />
        <span>I agree to receive admission response communication under the school privacy notice.</span>
      </label>
      <button type="button" disabled={busy || !privacyAccepted || !guardianName.trim()} onClick={submit} className="h-9 rounded bg-indigo-600 px-4 font-medium text-white disabled:opacity-50">
        {busy ? "Sending..." : "Submit Admission Enquiry"}
      </button>
    </div>
  );
}

export function PublicContactForm({
  endpoint = "/api/v1/public/forms/contact-enquiry/submit",
}: {
  endpoint?: string;
}) {
  const [senderName, setSenderName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState<"GENERAL" | "ADMISSIONS" | "TRANSPORT" | "FEEDBACK" | "OTHER">("GENERAL");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName,
          ...(email ? { email } : {}),
          ...(phone ? { phone } : {}),
          category,
          subject,
          message,
          privacyAccepted,
          website_hp: hp,
        }),
      });
      const json = (await res.json()) as { data?: { referenceCode: string }; error?: { message?: string } };
      if (!res.ok || !json.data) throw new Error(json.error?.message || "Failed to send message.");
      setFeedback(`Inquiry sent securely. Reference: ${json.data.referenceCode}`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Error sending inquiry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-900 shadow-sm">
      <h3 className="text-base font-bold">Send a Message to School Administration</h3>
      <div className="sr-only" aria-hidden="true">
        <input tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>
      {feedback ? <p className="rounded border border-indigo-200 bg-indigo-50 p-2.5 text-indigo-900">{feedback}</p> : null}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <input value={senderName} onChange={(e) => setSenderName(e.target.value)} placeholder="Your Name *" className="h-9 rounded border border-slate-300 px-3" />
        <select value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className="h-9 rounded border border-slate-300 px-2.5">
          <option value="GENERAL">General Enquiry</option>
          <option value="ADMISSIONS">Admissions</option>
          <option value="TRANSPORT">Transport Desk</option>
          <option value="FEEDBACK">Feedback</option>
          <option value="OTHER">Other</option>
        </select>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" className="h-9 rounded border border-slate-300 px-3" />
        <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone Number" className="h-9 rounded border border-slate-300 px-3" />
      </div>
      <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject *" className="h-9 w-full rounded border border-slate-300 px-3" />
      <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Your inquiry message *" className="w-full rounded border border-slate-300 p-2.5" />
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={privacyAccepted} onChange={(e) => setPrivacyAccepted(e.target.checked)} />
        <span>I acknowledge the school privacy policy regarding inquiry responses.</span>
      </label>
      <button type="button" disabled={busy || !privacyAccepted || !senderName.trim() || !subject.trim() || !message.trim()} onClick={submit} className="h-9 rounded bg-indigo-600 px-4 font-medium text-white disabled:opacity-50">
        {busy ? "Sending..." : "Submit Contact Enquiry"}
      </button>
    </div>
  );
}

export function PublicCareerApplicationForm({
  jobOpeningId,
  jobTitle,
  submitEndpoint = "/api/v1/public/forms/career-application/submit",
  uploadEndpoint = "/api/v1/public/forms/career-application/upload",
}: {
  jobOpeningId: string;
  jobTitle: string;
  submitEndpoint?: string;
  uploadEndpoint?: string;
}) {
  const [applicantName, setApplicantName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [experienceSummary, setExperienceSummary] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [resumeAssetId, setResumeAssetId] = useState<string | null>(null);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [hp, setHp] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function uploadResume(file: File | undefined) {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(uploadEndpoint, { method: "POST", body: fd });
    const json = (await res.json()) as { data?: { assetId: string } };
    if (res.ok && json.data) setResumeAssetId(json.data.assetId);
  }

  async function submit() {
    const res = await fetch(submitEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobOpeningId,
        applicantName,
        email,
        phone,
        qualifications,
        experienceSummary,
        ...(coverLetter ? { coverLetter } : {}),
        resumeAssetId,
        privacyAccepted,
        website_hp: hp,
      }),
    });
    const json = (await res.json()) as { data?: { referenceCode: string }; error?: { message?: string } };
    setStatusMsg(res.ok && json.data ? `Application recorded (${json.data.referenceCode}).` : (json.error?.message ?? "Submission failed."));
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-900">
      <h3 className="text-base font-bold">Apply for {jobTitle}</h3>
      <div className="sr-only" aria-hidden="true"><input tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} /></div>
      {statusMsg ? <p className="rounded border border-indigo-200 bg-indigo-50 p-2">{statusMsg}</p> : null}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <input value={applicantName} onChange={(e) => setApplicantName(e.target.value)} placeholder="Full Name *" className="h-9 rounded border border-slate-300 px-3" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email *" className="h-9 rounded border border-slate-300 px-3" />
        <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone *" className="h-9 rounded border border-slate-300 px-3" />
        <input value={qualifications} onChange={(e) => setQualifications(e.target.value)} placeholder="Highest Qualifications *" className="h-9 rounded border border-slate-300 px-3" />
      </div>
      <textarea rows={2} value={experienceSummary} onChange={(e) => setExperienceSummary(e.target.value)} placeholder="Teaching / Professional experience *" className="w-full rounded border border-slate-300 p-2.5" />
      <textarea rows={2} value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} placeholder="Cover note (optional)" className="w-full rounded border border-slate-300 p-2.5" />
      <input type="file" accept="application/pdf" onChange={(e) => uploadResume(e.target.files?.[0])} />
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={privacyAccepted} onChange={(e) => setPrivacyAccepted(e.target.checked)} />
        <span>I consent to private HR review of my career submission.</span>
      </label>
      <button type="button" disabled={!privacyAccepted || !applicantName.trim() || !email.trim()} onClick={submit} className="h-9 rounded bg-indigo-600 px-4 font-medium text-white disabled:opacity-50">
        Submit Career Application
      </button>
    </div>
  );
}

export function PublicAlumniRegistrationForm({
  endpoint = "/api/v1/public/forms/alumni-registration/submit",
}: {
  endpoint?: string;
}) {
  const [fullName, setFullName] = useState("");
  const [graduationYear, setGraduationYear] = useState("2018");
  const [email, setEmail] = useState("");
  const [profession, setProfession] = useState("");
  const [storyNote, setStoryNote] = useState("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [hp, setHp] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function submit() {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        graduationYear: Number(graduationYear) || 2018,
        email,
        ...(profession ? { professionOrAchievement: profession } : {}),
        ...(storyNote ? { storyNote } : {}),
        privacyAccepted,
        website_hp: hp,
      }),
    });
    const json = (await res.json()) as { data?: { referenceCode: string }; error?: { message?: string } };
    setStatusMsg(res.ok && json.data ? `Alumni registration recorded privately (${json.data.referenceCode}). Public alumni spotlights require separate school approval.` : (json.error?.message ?? "Submission failed."));
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-900">
      <h3 className="text-base font-bold">Alumni Association Registration</h3>
      <div className="sr-only" aria-hidden="true"><input tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} /></div>
      {statusMsg ? <p className="rounded border border-indigo-200 bg-indigo-50 p-2">{statusMsg}</p> : null}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name *" className="h-9 rounded border border-slate-300 px-3" />
        <input type="number" value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} placeholder="Graduation Year *" className="h-9 rounded border border-slate-300 px-3" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address *" className="h-9 rounded border border-slate-300 px-3" />
        <input value={profession} onChange={(e) => setProfession(e.target.value)} placeholder="Current Role / Profession" className="h-9 rounded border border-slate-300 px-3" />
      </div>
      <textarea rows={2} value={storyNote} onChange={(e) => setStoryNote(e.target.value)} placeholder="Share a reflection (optional; kept private unless explicitly approved)" className="w-full rounded border border-slate-300 p-2.5" />
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={privacyAccepted} onChange={(e) => setPrivacyAccepted(e.target.checked)} />
        <span>I acknowledge private storage of my alumni contact registration.</span>
      </label>
      <button type="button" disabled={!privacyAccepted || !fullName.trim() || !email.trim()} onClick={submit} className="h-9 rounded bg-indigo-600 px-4 font-medium text-white disabled:opacity-50">
        Register as Alumnus
      </button>
    </div>
  );
}

export function ApplicationStatusTracker({
  endpoint = "/api/v1/public/applications/status",
}: {
  endpoint?: string;
}) {
  const [referenceNumber, setReferenceNumber] = useState("");
  const [trackingToken, setTrackingToken] = useState("");
  const [lookupResult, setLookupResult] = useState<{ status: string; applyingClass: string; updatedAt: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function lookup() {
    setErr(null);
    setLookupResult(null);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ referenceNumber, trackingToken }),
    });
    const json = (await res.json()) as {
      data?: { status: string; applyingClass: string; updatedAt: string };
      error?: { message?: string };
    };
    if (!res.ok || !json.data) {
      setErr(json.error?.message || "Application status could not be verified.");
      return;
    }
    setLookupResult(json.data);
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-900">
      <h3 className="text-base font-bold">Check Application Status</h3>
      <p className="text-slate-600">Requires both your application reference and private access key issued at submission.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <input value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} placeholder="APP-2027-000001" className="h-9 rounded border border-slate-300 px-3 font-mono" />
        <input value={trackingToken} onChange={(e) => setTrackingToken(e.target.value)} placeholder="Private tracking key" className="h-9 rounded border border-slate-300 px-3 font-mono" />
      </div>
      <button type="button" onClick={lookup} className="h-9 rounded border border-indigo-600 px-4 font-medium text-indigo-700 hover:bg-indigo-50">
        Verify Status
      </button>
      {err ? <p className="text-rose-700">{err}</p> : null}
      {lookupResult ? (
        <div className="rounded border border-slate-200 bg-slate-50 p-3">
          <p><strong>Status:</strong> {lookupResult.status.replaceAll("_", " ")}</p>
          <p><strong>Applying Class:</strong> {lookupResult.applyingClass}</p>
          <p className="text-slate-500">Updated: {new Date(lookupResult.updatedAt).toLocaleString()}</p>
        </div>
      ) : null}
    </div>
  );
}
