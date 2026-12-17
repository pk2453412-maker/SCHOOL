import { verifyPublicStudentCertificateQr } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export default async function PublicCertificateVerificationPage(props: {
  searchParams: Promise<{ ref?: string; t?: string; sample?: string }>;
}) {
  const sp = await props.searchParams;
  const isSample = sp.sample === "1";
  const ref = sp.ref ?? "";
  const token = sp.t ?? "";

  const verification =
    !isSample && ref && token
      ? await verifyPublicStudentCertificateQr(ref, token, "public-page").catch(() => ({
          status: "NOT_FOUND" as const,
          verified: false,
        }))
      : null;

  const isValid = verification?.verified === true;
  const statusLabel = isSample
    ? "SAMPLE PREVIEW"
    : !ref || !token
      ? "VERIFICATION LINK INCOMPLETE"
      : verification?.status ?? "NOT_FOUND";

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-indigo-400 uppercase">
              Arclivo Credential Verification
            </p>
            <h1 className="mt-1 text-xl font-bold text-white">Student Certificate</h1>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              isValid
                ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                : isSample
                  ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                  : "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
            }`}
          >
            {statusLabel}
          </span>
        </div>

        {isSample ? (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
            This QR code comes from an unissued draft/sample certificate preview. Approve and issue an official certificate to activate public verification.
          </div>
        ) : verification && "certificateNumber" in verification && verification.certificateNumber ? (
          <dl className="mt-5 grid grid-cols-1 gap-3 text-sm">
            <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
              <dt className="text-slate-400">Certificate Number</dt>
              <dd className="font-mono font-semibold text-white">{verification.certificateNumber}</dd>
            </div>
            <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
              <dt className="text-slate-400">Document Title</dt>
              <dd className="font-semibold text-white">{verification.documentTitle ?? verification.certificateType}</dd>
            </div>
            <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
              <dt className="text-slate-400">Institution</dt>
              <dd className="font-semibold text-white">{verification.schoolName}</dd>
            </div>
            {verification.studentName ? (
              <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
                <dt className="text-slate-400">Issued To</dt>
                <dd className="font-semibold text-white">{verification.studentName}</dd>
              </div>
            ) : null}
            {verification.issuedDate ? (
              <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
                <dt className="text-slate-400">Issue Date</dt>
                <dd className="font-medium text-slate-200">{verification.issuedDate}</dd>
              </div>
            ) : null}
            {verification.academicSessionName ? (
              <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
                <dt className="text-slate-400">Academic Session</dt>
                <dd className="font-medium text-slate-200">{verification.academicSessionName}</dd>
              </div>
            ) : null}
          </dl>
        ) : (
          <p className="mt-5 text-sm text-slate-300">
            No matching issued certificate was found for this cryptographic reference.
          </p>
        )}

        <p className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-400">
          Public certificate verification displays only minimal confirmation details and prevents enumeration of protected student records.
        </p>
      </div>
    </main>
  );
}
