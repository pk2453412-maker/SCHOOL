import { verifyPublicStudentIdCardQr } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export default async function PublicIdCardVerificationPage(props: {
  searchParams: Promise<{ ref?: string; t?: string; sample?: string }>;
}) {
  const sp = await props.searchParams;
  const isSample = sp.sample === "1";
  const ref = sp.ref ?? "";
  const token = sp.t ?? "";

  const verification =
    !isSample && ref && token
      ? await verifyPublicStudentIdCardQr(ref, token, "public-page").catch(() => ({
          status: "INVALID" as const,
          verified: false,
        }))
      : null;

  const isValid = verification?.verified === true;
  const statusLabel = isSample
    ? "SAMPLE PREVIEW"
    : !ref || !token
      ? "VERIFICATION LINK INCOMPLETE"
      : verification?.status === "ACTIVE"
        ? "VALID CREDENTIAL"
        : verification?.status ?? "NOT FOUND";

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-indigo-400 uppercase">
              Arclivo Credential Verification
            </p>
            <h1 className="mt-1 text-xl font-bold text-white">Student Identity Card</h1>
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
            This QR code comes from an unissued draft/sample ID card preview. Issue an official ID card to activate live verification.
          </div>
        ) : verification && "cardNumber" in verification && verification.cardNumber ? (
          <dl className="mt-5 grid grid-cols-1 gap-3 text-sm">
            <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
              <dt className="text-slate-400">Card Reference</dt>
              <dd className="font-mono font-semibold text-white">{verification.cardNumber}</dd>
            </div>
            <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
              <dt className="text-slate-400">Institution</dt>
              <dd className="font-semibold text-white">{verification.schoolName}</dd>
            </div>
            {"studentName" in verification && verification.studentName ? (
              <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
                <dt className="text-slate-400">Student Name</dt>
                <dd className="font-semibold text-white">{verification.studentName}</dd>
              </div>
            ) : null}
            {"branchName" in verification && verification.branchName ? (
              <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
                <dt className="text-slate-400">Campus Branch</dt>
                <dd className="font-medium text-slate-200">{verification.branchName}</dd>
              </div>
            ) : null}
            {"classSection" in verification && verification.classSection ? (
              <div className="flex justify-between rounded-lg bg-slate-800/60 px-3.5 py-2.5">
                <dt className="text-slate-400">Class / Section</dt>
                <dd className="font-medium text-slate-200">{verification.classSection}</dd>
              </div>
            ) : null}
          </dl>
        ) : (
          <p className="mt-5 text-sm text-slate-300">
            No matching verified identity card record was found for this cryptographic reference. Check with the issuing school office if you suspect tampering.
          </p>
        )}

        <p className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-400">
          Only minimum approved credential details are disclosed on public verification. Detailed student records remain authenticated inside the school portal.
        </p>
      </div>
    </main>
  );
}
