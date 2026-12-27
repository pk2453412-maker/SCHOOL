"use client";

import { partnerRequestId } from "./partner-request-id";

import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight, ArrowUpRight, BadgePercent, Calculator as CalculatorIcon, CalendarClock,
  ChartNoAxesCombined, ChevronDown, Clock3, CreditCard, Eye, EyeOff, FileText,
  Gift, History, LockKeyhole, MessagesSquare, School, Wallet,
} from "lucide-react";

type View = "wallet" | "earnings" | "schools" | "commissions" | "withdrawals" | "methods" | "calculator" | "bonuses" | "disputes" | "transactions" | "renewals";
type RenewalRow = { school_id: string; school_name: string; school_code: string; plan_name: string | null; subscription_status: string | null; billing_cycle: string | null; eligible_amount_minor: string | null; renewal_at: string | null; last_renewal_paid_at: string | null; estimatedCommissionMinor: string; daysUntilRenewal: number | null; estimateOnly: boolean };
type RenewalData = { rateBasisPoints: number; sections: Record<"today" | "next7Days" | "next15Days" | "next30Days" | "next90Days" | "overdue" | "renewed", RenewalRow[]> };
type WalletData = {
  balances: { pendingMinor: string; availableMinor: string; reservedMinor: string; recoverableMinor: string; lifetimeNetMinor: string; totalWithdrawnMinor: string };
  performance: { thisMonthMinor: string; lastMonthMinor: string; renewalMinor: string; bonusMinor: string; payingSchools: string; openWithdrawalCount: string };
  policy: { active: boolean; minimumWithdrawalMinor: string; maximumWithdrawalMinor: string | null; payoutDayOfMonth: number; firstCollectionRateBasisPoints: number; renewalCollectionRateBasisPoints: number };
  paymentMethods: Array<{ id: string; methodType: string; beneficiaryName: string; bankName: string | null; ifsc: string | null; maskedDestination: string | null; verificationStatus: string; isDefault: boolean; verificationNote: string | null }>;
  recentTransactions: Array<{ id: string; reference: string; type: string; sourceReference: string | null; schoolName: string | null; amountMinor: string; createdAt: string }>;
  upcomingReleases: Array<{ id: string; school_name: string; hold_until: string; commission_minor: string; kind: string; amountMinor: string }>;
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { credentials: "same-origin", cache: "no-store", ...init });
  const body = await response.json() as { data: T | null; error: { message?: string } | null };
  if (!response.ok || body.error || body.data === null) throw new Error(body.error?.message ?? "The request could not be completed.");
  return body.data;
}

function rupees(minorValue: string | bigint) {
  let minor: bigint;
  try { minor = typeof minorValue === "bigint" ? minorValue : BigInt(minorValue); } catch { minor = 0n; }
  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(absolute / 100n);
  return `${negative ? "−" : ""}₹${whole}.${String(absolute % 100n).padStart(2, "0")}`;
}

function paiseFromRupees(value: string) {
  const match = /^(0|[1-9]\d{0,15})(?:\.(\d{0,2}))?$/.exec(value.trim());
  if (!match) throw new Error("Enter an amount with up to two decimal places.");
  return (BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0")).toString();
}

const panel = "rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5";
const input = "min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary";
const primary = "inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex min-h-9 items-center justify-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50";

const financePages = [
  ["wallet", "Wallet", "wallet", Wallet],
  ["earnings", "Earnings", "earnings", ChartNoAxesCombined],
  ["commissions", "Commissions", "commissions", BadgePercent],
  ["transactions", "Transactions", "transactions", ArrowLeftRight],
  ["schools", "By school", "school-earnings", School],
  ["renewals", "Renewals", "renewals", CalendarClock],
  ["bonuses", "Bonuses", "bonuses", Gift],
  ["disputes", "Disputes", "disputes", MessagesSquare],
  ["withdrawals", "Withdrawals", "withdrawals", ArrowUpRight],
  ["methods", "Payment methods", "payment-methods", CreditCard],
  ["calculator", "Calculator", "commission-calculator", CalculatorIcon],
] as const;

function FinanceNav({ view }: { view: View }) {
  const [expanded, setExpanded] = useState(false);
  return <nav className="pa-nav" aria-label="Financial pages">
    {financePages.map(([key, label, path, Icon], index) =>
      <Link key={key} href={"/partner/" + path} aria-current={view === key ? "page" : undefined}
        hidden={index >= 4 && key !== view && !expanded}>
        <Icon size={16} aria-hidden />{label}
      </Link>)}
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Less" : "More"}<ChevronDown size={16} aria-hidden />
    </button>
  </nav>;
}

export function PartnerFinancialWorkspace({ view }: { view: View }) {
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [withdrawals, setWithdrawals] = useState<Array<Record<string, unknown>>>([]);
  const [commissions, setCommissions] = useState<Array<Record<string, unknown>>>([]);
  const [schoolEarnings, setSchoolEarnings] = useState<Array<Record<string, unknown>>>([]);
  const [bonuses, setBonuses] = useState<Array<Record<string, unknown>>>([]);
  const [bonusPrograms, setBonusPrograms] = useState<Array<Record<string, unknown>>>([]);
  const [disputes, setDisputes] = useState<Array<Record<string, unknown>>>([]);
  const [transactions, setTransactions] = useState<Array<Record<string, unknown>>>([]);
  const [renewals, setRenewals] = useState<RenewalData | null>(null);
  const [disputeCategory, setDisputeCategory] = useState("MISSING_COMMISSION");
  const [disputeSubject, setDisputeSubject] = useState("");
  const [disputeDescription, setDisputeDescription] = useState("");
  const [disputeReplies, setDisputeReplies] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [methodType, setMethodType] = useState<"UPI" | "BANK">("UPI");
  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [upiId, setUpiId] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [amount, setAmount] = useState("");
  const [selectedMethod, setSelectedMethod] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api<WalletData>("/api/v1/partner/wallet");
      setWallet(data);
      setSelectedMethod(data.paymentMethods.find((method) => method.isDefault && method.verificationStatus === "VERIFIED")?.id ?? data.paymentMethods.find((method) => method.verificationStatus === "VERIFIED")?.id ?? "");
      if (view === "withdrawals") setWithdrawals(await api("/api/v1/partner/withdrawals"));
      if (view === "commissions" || view === "earnings") setCommissions(await api("/api/v1/partner/commissions"));
      if (view === "schools") setSchoolEarnings(await api("/api/v1/partner/school-earnings"));
      if (view === "bonuses") {
        const bonusData = await api<{ grants: Array<Record<string, unknown>>; programs: Array<Record<string, unknown>> }>("/api/v1/partner/bonuses");
        setBonuses(bonusData.grants);
        setBonusPrograms(bonusData.programs);
      }
      if (view === "disputes") setDisputes(await api("/api/v1/partner/disputes"));
      if (view === "transactions") setTransactions(await api("/api/v1/partner/transactions"));
      if (view === "renewals") setRenewals(await api("/api/v1/partner/renewals"));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load partner financial information."); }
    finally { setLoading(false); }
  }, [view]);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);

  const title = ({ wallet: "Partner wallet", earnings: "Earnings overview", schools: "School-wise earnings", commissions: "Commission history", withdrawals: "Withdrawals", methods: "Payment methods", calculator: "Commission calculator", bonuses: "Bonuses and incentives", disputes: "Financial disputes", transactions: "Financial transactions", renewals: "Upcoming renewals" } as const)[view];
  const display = (value: string) => hidden ? "••••••" : rupees(value);
  const selectedPayment = useMemo(() => wallet?.paymentMethods.find((method) => method.id === selectedMethod), [wallet, selectedMethod]);

  async function addMethod(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const payload = methodType === "UPI"
        ? { methodType, beneficiaryName, upiId }
        : { methodType, beneficiaryName, bankName, accountNumber, confirmAccountNumber, ifsc };
      await api("/api/v1/partner/payment-methods", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      setMessage("Payment method added. Admin verification is required before withdrawals.");
      setBeneficiaryName(""); setUpiId(""); setBankName(""); setAccountNumber(""); setConfirmAccountNumber(""); setIfsc("");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not add this payment method."); }
    finally { setBusy(false); }
  }

  const withdrawalRequest = useRef<{ fingerprint: string; key: string } | null>(null);
  async function submitWithdrawal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const amountMinor = paiseFromRupees(amount);
      if (!wallet?.policy.active || selectedPayment?.verificationStatus !== "VERIFIED") throw new Error("Select a verified payment method.");
      if (BigInt(amountMinor) < BigInt(wallet.policy.minimumWithdrawalMinor)) throw new Error("Amount is below the withdrawal minimum.");
      if (wallet.policy.maximumWithdrawalMinor && BigInt(amountMinor) > BigInt(wallet.policy.maximumWithdrawalMinor)) throw new Error("Amount exceeds the withdrawal limit.");
      if (BigInt(amountMinor) > BigInt(wallet.balances.availableMinor)) throw new Error("Amount exceeds the available balance.");
      const fingerprint = selectedMethod + ":" + amountMinor;
      if (withdrawalRequest.current?.fingerprint !== fingerprint) withdrawalRequest.current = { fingerprint, key:partnerRequestId() };
      const response = await api<{status:string; duplicate:boolean;requestReference:string}>("/api/v1/partner/withdrawals", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ paymentMethodId: selectedMethod, amountMinor, idempotencyKey: withdrawalRequest.current.key })
      });
      withdrawalRequest.current = null;
      if (response.duplicate) {
        setAmount(""); setMessage("Existing withdrawal " + response.requestReference + " · " + response.status);
        await load(); return;
      }
      setAmount(""); setMessage("Withdrawal request submitted. The requested amount is reserved while it is reviewed.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not submit this withdrawal."); }
    finally { setBusy(false); }
  }

  async function cancelWithdrawal(id: string) {
    setBusy(true); setError(""); setMessage("");
    try { await api(`/api/v1/partner/withdrawals/${id}`, { method: "DELETE" }); setMessage("Withdrawal cancelled and its reserved amount released."); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not cancel this withdrawal."); }
    finally { setBusy(false); }
  }

  async function setDefault(id: string) {
    setBusy(true); setError(""); setMessage("");
    try { await api(`/api/v1/partner/payment-methods/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "SET_DEFAULT" }) }); setMessage("Default payment method updated."); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not change the default payment method."); }
    finally { setBusy(false); }
  }

  async function createDispute(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await api("/api/v1/partner/disputes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ category: disputeCategory, subject: disputeSubject, description: disputeDescription }) });
      setDisputeSubject(""); setDisputeDescription(""); setMessage("Financial dispute submitted for Admin review."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not submit this dispute."); }
    finally { setBusy(false); }
  }

  async function replyToDispute(id: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      await api(`/api/v1/partner/disputes/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: disputeReplies[id] }) });
      setDisputeReplies({ ...disputeReplies, [id]: "" }); setMessage("Reply added to the dispute."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not reply to this dispute."); }
    finally { setBusy(false); }
  }

  if (loading && !wallet) return <div className="pa-finance" role="status" aria-busy="true">
    <div className={`${panel} animate-pulse text-sm text-muted-foreground`}>Loading your financial workspace…</div>
  </div>;

  return <div className="pa-finance">
    <div className="pa-heading">
      <h1>{title}</h1>
      <div className="pa-actions">
        {view !== "methods" && view !== "calculator" &&
          <button type="button" onClick={() => setHidden(!hidden)} className={secondary}>
            {hidden ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}{hidden ? "Show balances" : "Hide balances"}
          </button>}
        <Link href="/partner/statements" className={secondary}><FileText size={16} aria-hidden />Statements</Link>
        {view !== "withdrawals" && <Link href="/partner/withdrawals" className={primary}><ArrowUpRight size={17} aria-hidden />Request withdrawal</Link>}
      </div>
    </div>
    <FinanceNav view={view} />
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>}
    {message && <p role="status" className="rounded-xl border border-emerald-600/25 bg-emerald-600/5 px-4 py-3 text-sm text-emerald-800">{message}</p>}
    {!wallet ? null : <>
      {(view === "wallet" || view === "earnings") && <>
        <section className="pa-balances" aria-label="Wallet balances">
          {([
            ["Available", wallet.balances.availableMinor, "Ready for withdrawal", Wallet],
            ["Pending hold", wallet.balances.pendingMinor, "Awaiting release", Clock3],
            ["Reserved", wallet.balances.reservedMinor, "Withdrawals in progress", LockKeyhole],
            ["Lifetime net", wallet.balances.lifetimeNetMinor, "Commissions and bonuses after refunds", ChartNoAxesCombined],
          ] as const).map(([label, value, description, Icon]) => <article key={label} className="partner-panel">
            <h2><span className="pa-icon"><Icon size={19} aria-hidden /></span>{label}</h2>
            <strong>{display(value)}</strong><p>{description}</p>
          </article>)}
        </section>
        <section className="pa-overview">
          <article className={panel}>
            <div className="pa-heading"><h2><History size={18} aria-hidden />Recent activity</h2>
              <Link className="text-sm text-primary hover:underline" href="/partner/commissions">View history</Link>
            </div>
            {wallet.recentTransactions.length ? <ul className="pa-activity">
              {wallet.recentTransactions.map(entry => <li key={entry.id}>
                <span className="pa-icon"><ArrowLeftRight size={17} aria-hidden /></span>
                <div><p>{entry.type.replaceAll("_", " ").toLowerCase()}</p>
                  <span>{entry.schoolName ?? entry.reference} · {new Date(entry.createdAt).toLocaleDateString("en-IN")}</span>
                </div>
                <strong>{display(entry.amountMinor)}</strong>
              </li>)}
            </ul> : <p className="pa-empty">Commission activity will appear after an eligible school payment is confirmed.</p>}
          </article>
          <article className={panel}><h2><ChartNoAxesCombined size={18} aria-hidden />Earnings snapshot</h2><dl className="mt-3 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">This month</dt><dd className="font-medium">{display(wallet.performance.thisMonthMinor)}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Last month</dt><dd className="font-medium">{display(wallet.performance.lastMonthMinor)}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Renewal commission</dt><dd className="font-medium">{display(wallet.performance.renewalMinor)}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Bonus grants</dt><dd className="font-medium">{display(wallet.performance.bonusMinor)}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Paid withdrawals</dt><dd className="font-medium">{display(wallet.balances.totalWithdrawnMinor)}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Schools with commission history</dt><dd className="font-medium">{wallet.performance.payingSchools}</dd></div></dl><p className="mt-4 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">Future renewals are estimates and are excluded from actual balances until payment confirmation.</p></article>
        </section>
        <section className={panel}><div className="pa-heading"><div><h2><CalendarClock size={18} aria-hidden />Upcoming commission releases</h2><p className="mt-1 text-xs text-muted-foreground">Amounts remain pending during the configured holding period.</p></div><Link href="/partner/payment-methods" className={secondary}>Payment methods</Link></div>
          {wallet.upcomingReleases.length ? <div className="pa-releases">{wallet.upcomingReleases.map((row) => <div key={row.id} className="rounded-xl border border-border p-3"><p className="text-sm font-medium">{row.school_name}</p><div className="mt-1 flex justify-between gap-2 text-xs text-muted-foreground"><span>{new Date(row.hold_until).toLocaleDateString("en-IN")}</span><span>{display(row.amountMinor)}</span></div></div>)}</div> : <p className="pa-empty">No commissions are currently waiting for release.</p>}
        </section>
      </>}

      {view === "methods" && <div className="grid gap-4 lg:grid-cols-2"><section className={panel}><h2 className="font-semibold">Saved payment destinations</h2><p className="mt-1 text-sm text-muted-foreground">Financial details are encrypted. New destinations need Admin verification.</p><div className="mt-4 space-y-2">{wallet.paymentMethods.map((method) => <div key={method.id} className="rounded-xl border border-border p-3"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-semibold">{method.methodType} · {method.beneficiaryName}</p><p className="mt-1 text-xs text-muted-foreground">{method.bankName ? `${method.bankName} · ` : ""}{method.maskedDestination}</p><p className={`mt-1 text-xs ${method.verificationStatus === "VERIFIED" ? "text-emerald-700" : method.verificationStatus === "REJECTED" ? "text-destructive" : "text-amber-700"}`}>{method.verificationStatus}{method.isDefault ? " · Default" : ""}{method.verificationNote ? ` · ${method.verificationNote}` : ""}</p></div>{method.verificationStatus === "VERIFIED" && !method.isDefault && <button type="button" disabled={busy} onClick={() => void setDefault(method.id)} className={secondary}>Set default</button>}</div></div>)}{!wallet.paymentMethods.length && <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Add a UPI ID or bank account to prepare for withdrawals.</p>}</div></section>
          <form onSubmit={(event) => void addMethod(event)} className={`${panel} space-y-3`}><div><h2 className="font-semibold">Add payment method</h2><p className="mt-1 text-sm text-muted-foreground">No PIN, password or OTP is requested or stored.</p></div><label className="block space-y-1 text-sm"><span>Method</span><select className={input} value={methodType} onChange={(event) => setMethodType(event.target.value as "UPI" | "BANK")}><option value="UPI">UPI</option><option value="BANK">Bank transfer</option></select></label><label className="block space-y-1 text-sm"><span>Beneficiary name</span><input className={input} required maxLength={160} value={beneficiaryName} onChange={(event) => setBeneficiaryName(event.target.value)} /></label>{methodType === "UPI" ? <label className="block space-y-1 text-sm"><span>UPI ID</span><input className={input} required value={upiId} onChange={(event) => setUpiId(event.target.value)} autoComplete="off" /></label> : <><label className="block space-y-1 text-sm"><span>Bank name</span><input className={input} required value={bankName} onChange={(event) => setBankName(event.target.value)} /></label><label className="block space-y-1 text-sm"><span>Account number</span><input className={input} required inputMode="numeric" value={accountNumber} onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, ""))} /></label><label className="block space-y-1 text-sm"><span>Confirm account number</span><input className={input} required inputMode="numeric" value={confirmAccountNumber} onChange={(event) => setConfirmAccountNumber(event.target.value.replace(/\D/g, ""))} /></label><label className="block space-y-1 text-sm"><span>IFSC</span><input className={input} required maxLength={11} value={ifsc} onChange={(event) => setIfsc(event.target.value.toUpperCase())} /></label></>}<button className={primary} disabled={busy}>{busy ? "Saving…" : "Add destination"}</button></form></div>}

      {view === "withdrawals" && <div className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]"><form onSubmit={(event) => void submitWithdrawal(event)} className={`${panel} space-y-3`}><div><h2 className="font-semibold">New withdrawal request</h2><p className="mt-1 text-sm text-muted-foreground">Available {display(wallet.balances.availableMinor)} · Minimum {display(wallet.policy.minimumWithdrawalMinor)}</p></div>{!wallet.policy.active && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Withdrawals are currently disabled by the platform policy.</p>}<label className="block space-y-1 text-sm"><span>Verified payment destination</span><select className={input} required value={selectedMethod} onChange={(event) => setSelectedMethod(event.target.value)}><option value="">Select a verified method</option>{wallet.paymentMethods.filter((method) => method.verificationStatus === "VERIFIED").map((method) => <option key={method.id} value={method.id}>{method.methodType} · {method.beneficiaryName} · {method.maskedDestination}</option>)}</select></label><label className="block space-y-1 text-sm"><span>Amount in INR</span><input className={input} required inputMode="decimal" placeholder="500.00" value={amount} onChange={(event) => setAmount(event.target.value)} /></label><p className="text-xs text-muted-foreground">Requests reserve funds until cancelled, rejected, paid, or a confirmed transfer failure. Unknown transfer results stay reserved for reconciliation.</p><button className={primary} disabled={busy || !wallet.policy.active || !selectedPayment || selectedPayment.verificationStatus !== "VERIFIED"}>{busy ? "Submitting…" : "Confirm withdrawal"}</button><Link href="/partner/payment-methods" className="block text-sm text-primary hover:underline">Manage payment destinations</Link></form>
          <section className={panel}><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Withdrawal history</h2><a href="/api/v1/partner/statements" className="text-sm text-primary hover:underline">Statement CSV</a></div><div className="mt-3 space-y-2">{withdrawals.map((row) => <article key={String(row.id)} className="rounded-xl border border-border p-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold"><Link href={`/partner/withdrawals/${String(row.id)}`} className="hover:text-primary hover:underline">{String(row.requestReference)} · {display(String(row.amountMinor))}</Link></p><p className="mt-1 text-xs text-muted-foreground">{String(row.methodType)} · {String(row.maskedDestination)} · {new Date(String(row.requestedAt)).toLocaleDateString("en-IN")}</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{String(row.status).replaceAll("_", " ")}</span></div>{typeof row.reason === "string" && row.reason.trim().length > 0 && <p className="mt-2 text-xs text-muted-foreground">{row.reason}</p>}{row.status === "REQUESTED" || row.status === "UNDER_REVIEW" ? <button type="button" disabled={busy} onClick={() => void cancelWithdrawal(String(row.id))} className={`${secondary} mt-3`}>Cancel request</button> : null}{row.status === "PAID" && <a className={`${secondary} mt-3`} href={`/api/v1/partner/withdrawals/${String(row.id)}/receipt`}>Download receipt</a>}{row.status === "RECONCILIATION_REQUIRED" && <p className="mt-2 text-xs text-amber-800">The payout result is being reconciled. Reserved funds remain protected.</p>}</article>)}{!withdrawals.length && <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No withdrawal requests yet.</p>}</div></section></div>}

      {(view === "commissions" || view === "earnings") && <section className={panel}><h2 className="font-semibold">School commission timeline</h2><p className="mt-1 text-sm text-muted-foreground">Each row is tied to a confirmed collection or refund and retains its applied policy version.</p><div className="pa-ledger"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b border-border text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">School</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Eligible collected</th><th className="py-2 pr-3">Rate</th><th className="py-2 pr-3">Commission</th><th className="py-2">Status</th></tr></thead><tbody className="divide-y divide-border">{commissions.map((row) => <tr key={String(row.id)}><td data-label="Date" className="py-3 pr-3">{new Date(String(row.created_at)).toLocaleDateString("en-IN")}</td><td data-label="School" className="py-3 pr-3">{String(row.school_name)}</td><td data-label="Type" className="py-3 pr-3"><Link href={`/partner/commissions/${String(row.id)}`} className="hover:text-primary hover:underline">{String(row.kind).replaceAll("_", " ").toLowerCase()}</Link></td><td data-label="Eligible collected" className="py-3 pr-3 tabular-nums">{display(String(row.eligible_basis_minor))}</td><td data-label="Rate" className="py-3 pr-3">{(Number(row.rate_basis_points) / 100).toFixed(2)}%</td><td data-label="Commission" className="py-3 pr-3 tabular-nums">{display(String(row.commission_minor))}</td><td data-label="Status" className="py-3"><span className="pa-state" data-status={String(row.status)}>{String(row.status).replaceAll("_", " ").toLowerCase()}</span><span className="block text-xs text-muted-foreground">Policy v{String(row.policy_version)}</span></td></tr>)}</tbody></table>{!commissions.length && <p className="py-5 text-sm text-muted-foreground">No commission records are available yet.</p>}</div></section>}

      {view === "transactions" && <section className={panel}><h2 className="font-semibold">Transaction history</h2><p className="mt-1 text-sm text-muted-foreground">Internal wallet transfers are shown separately and are excluded from earned income.</p><div className="mt-3 space-y-2">{transactions.map((row) => { const change = BigInt(String(row.balance_change_minor ?? "0")); return <article key={String(row.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"><div><p className="font-medium">{String(row.transaction_type).replaceAll("_", " ")}</p><p className="mt-1 text-xs text-muted-foreground">{String(row.school_name ?? row.transaction_reference)} · {new Date(String(row.created_at)).toLocaleString("en-IN")} · {String(row.transaction_reference)}</p></div><div className="text-right"><p className="font-semibold tabular-nums">{change === 0n ? "Internal transfer" : `${change > 0n ? "+" : "−"}${display(String(row.amount_minor ?? "0"))}`}</p><p className="mt-1 text-xs text-muted-foreground">Balance effect {display(String(row.balance_change_minor ?? "0"))}</p></div></article>; })}{!transactions.length && <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No financial transactions have been recorded.</p>}</div></section>}

      {view === "renewals" && <section className={panel}><h2 className="font-semibold">Renewal follow-up board</h2><p className="mt-1 text-sm text-muted-foreground">Projected commission uses the effective renewal rate ({((renewals?.rateBasisPoints ?? 0) / 100).toFixed(2)}%). Estimates stay outside wallet balances until payment is confirmed.</p>{!renewals ? <p className="mt-4 text-sm text-muted-foreground">Renewal estimates are loading.</p> : <div className="mt-4 space-y-5">{([["Due today", renewals.sections.today], ["Next 7 days", renewals.sections.next7Days], ["Next 15 days", renewals.sections.next15Days], ["Next 30 days", renewals.sections.next30Days], ["Next 90 days", renewals.sections.next90Days], ["Overdue", renewals.sections.overdue], ["Renewed in the last 90 days", renewals.sections.renewed]] as const).map(([label, rows]) => <div key={label}><h3 className="text-sm font-semibold">{label}</h3>{rows.length ? <div className="mt-2 grid gap-2 md:grid-cols-2">{rows.map((row) => <article key={`${label}-${row.school_id}`} className="rounded-xl border border-border p-3"><div className="flex justify-between gap-3"><div><p className="font-medium">{row.school_name}</p><p className="text-xs text-muted-foreground">{row.school_code} · {row.plan_name ?? "Plan unavailable"} · {row.billing_cycle ?? "Billing cycle unavailable"}</p></div><span className="shrink-0 text-xs text-muted-foreground">{row.renewal_at ? new Date(row.renewal_at).toLocaleDateString("en-IN") : "No date"}</span></div><div className="mt-2 flex flex-wrap justify-between gap-2 text-xs"><span>Status: {row.subscription_status ?? "Unknown"}</span><span>Eligible amount estimate: {display(row.eligible_amount_minor ?? "0")}</span><span>Commission estimate: {display(row.estimatedCommissionMinor)}</span></div></article>)}</div> : <p className="mt-1 text-xs text-muted-foreground">No schools in this period.</p>}</div>)}</div>}</section>}

      {view === "calculator" && <Calculator wallet={wallet} />}
      {view === "bonuses" && <section className={panel}><h2 className="font-semibold">Bonus and incentive history</h2><p className="mt-1 text-sm text-muted-foreground">Approved bonus grants are posted to the available ledger balance and kept separate from subscription commissions.</p>{bonusPrograms.length > 0 && <div className="mt-4 grid gap-3 sm:grid-cols-2">{bonusPrograms.map((program) => { const target = Number(program.target_count); const progress = Number(program.progress_count); const granted = Boolean(program.grant_id); const percent = target > 0 ? Math.min(100, Math.floor(progress * 100 / target)) : 0; return <article key={String(program.id)} className="rounded-xl border border-border p-4"><div className="flex justify-between gap-3"><div><p className="font-semibold">{String(program.name)}</p><p className="mt-1 text-xs text-muted-foreground">{String(program.description)}</p></div><span className="text-sm font-semibold tabular-nums">{progress}/{target}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} /></div><p className="mt-2 text-xs text-muted-foreground">{granted ? `Granted ${display(String(program.amount_minor))} on ${new Date(String(program.granted_at)).toLocaleDateString("en-IN")}` : `Target reward ${display(String(program.amount_minor))} · ${Math.max(0, target - progress)} more attributed schools needed`}</p></article>; })}</div>}<h3 className="mt-5 font-semibold">Posted rewards</h3><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{bonuses.map((bonus) => <article key={String(bonus.id)} className="rounded-xl border border-border p-4"><p className="font-semibold">{String(bonus.program_name ?? "Partner performance bonus")}</p><p className="mt-1 text-xs text-muted-foreground">{String(bonus.reason)}</p><p className="mt-3 text-xl font-semibold tabular-nums text-emerald-700">+{display(String(bonus.amount_minor))}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(String(bonus.created_at)).toLocaleDateString("en-IN")}</p></article>)}{!bonuses.length && <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No bonus grants have been recorded.</p>}</div></section>}
      {view === "disputes" && <div className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]"><form onSubmit={(event) => void createDispute(event)} className={`${panel} space-y-3`}><div><h2 className="font-semibold">Open a financial dispute</h2><p className="mt-1 text-sm text-muted-foreground">Include the affected school or transaction reference in your description.</p></div><label className="block space-y-1 text-sm"><span>Issue</span><select className={input} value={disputeCategory} onChange={(event) => setDisputeCategory(event.target.value)}><option value="MISSING_COMMISSION">Missing commission</option><option value="INCORRECT_COMMISSION">Incorrect commission</option><option value="SCHOOL_ATTRIBUTION">School attribution</option><option value="MISSING_RENEWAL">Missing renewal commission</option><option value="WITHDRAWAL_DELAY">Withdrawal delay</option><option value="INCORRECT_DEDUCTION">Incorrect deduction</option><option value="PAYMENT_FAILURE">Payment failure</option><option value="REFUND_ADJUSTMENT">Refund adjustment</option><option value="OTHER">Other</option></select></label><label className="block space-y-1 text-sm"><span>Subject</span><input className={input} required minLength={5} maxLength={180} value={disputeSubject} onChange={(event) => setDisputeSubject(event.target.value)} /></label><label className="block space-y-1 text-sm"><span>Description</span><textarea className={`${input} min-h-36 py-2`} required minLength={20} maxLength={4000} value={disputeDescription} onChange={(event) => setDisputeDescription(event.target.value)} /></label><button className={primary} disabled={busy}>Submit dispute</button></form><section className={panel}><h2 className="font-semibold">Your dispute history</h2><div className="mt-3 space-y-3">{disputes.map((dispute) => { const messages = Array.isArray(dispute.messages) ? dispute.messages as Array<Record<string, unknown>> : []; return <article key={String(dispute.id)} className="rounded-xl border border-border p-3"><div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold">{String(dispute.ticket_reference)} · {String(dispute.subject)}</p><p className="mt-1 text-xs text-muted-foreground">{String(dispute.category).replaceAll("_", " ")} · {new Date(String(dispute.created_at)).toLocaleDateString("en-IN")}</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs">{String(dispute.status).replaceAll("_", " ")}</span></div><p className="mt-2 whitespace-pre-wrap text-sm">{String(dispute.description)}</p>{typeof dispute.resolution === "string" && dispute.resolution.length > 0 && <p className="mt-2 rounded-lg bg-muted/50 p-2 text-sm">Resolution: {dispute.resolution}</p>}{typeof dispute.adjustment_amount_minor === "string" && dispute.adjustment_amount_minor.length > 0 && <p className="mt-2 rounded-lg bg-primary/5 p-2 text-sm">Proposed ledger credit: {display(dispute.adjustment_amount_minor)}</p>}{messages.map((message) => <p key={String(message.id)} className="mt-2 rounded-lg bg-primary/5 p-2 text-sm">{String(message.body)}</p>)}{!["RESOLVED", "REJECTED", "CLOSED"].includes(String(dispute.status)) && <div className="mt-2 flex gap-2"><input className={input} value={disputeReplies[String(dispute.id)] ?? ""} onChange={(event) => setDisputeReplies({ ...disputeReplies, [String(dispute.id)]: event.target.value })} placeholder="Reply to Admin"/><button type="button" className={secondary} disabled={busy || !(disputeReplies[String(dispute.id)] ?? "").trim()} onClick={() => void replyToDispute(String(dispute.id))}>Send</button></div>}</article>; })}{!disputes.length && <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No financial disputes have been filed.</p>}</div></section></div>}
      {view === "schools" && <section className={panel}><h2 className="font-semibold">Lifetime earnings by school</h2><p className="mt-1 text-sm text-muted-foreground">Commission is grouped by original school attribution. Paid amounts are allocated from confirmed withdrawals.</p><div className="pa-ledger"><table className="w-full min-w-[1000px] text-left text-sm"><thead className="border-b border-border text-xs text-muted-foreground"><tr><th className="py-2 pr-3">School</th><th className="py-2 pr-3">Joined</th><th className="py-2 pr-3">Plan / status</th><th className="py-2 pr-3">Next renewal</th><th className="py-2 pr-3">Collected eligible</th><th className="py-2 pr-3">First commission</th><th className="py-2 pr-3">Renewal commission</th><th className="py-2 pr-3">Pending</th><th className="py-2 pr-3">Available</th><th className="py-2 pr-3">Reserved</th><th className="py-2">Paid</th></tr></thead><tbody className="divide-y divide-border">{schoolEarnings.map((school) => <tr key={String(school.schoolId)}><td data-label="School" className="py-3 pr-3"><p className="font-medium">{String(school.schoolName)}</p><p className="text-xs text-muted-foreground">{String(school.schoolCode)}</p></td><td data-label="Joined" className="py-3 pr-3">{new Date(String(school.attributedAt)).toLocaleDateString("en-IN")}</td><td data-label="Plan / status" className="py-3 pr-3">{String(school.planName ?? "No subscription")}<span className="block text-xs text-muted-foreground">{String(school.subscriptionStatus ?? school.lifecycle)}</span></td><td data-label="Next renewal" className="py-3 pr-3">{school.renewalAt ? new Date(String(school.renewalAt)).toLocaleDateString("en-IN") : "—"}</td><td data-label="Collected eligible" className="py-3 pr-3 tabular-nums">{display(String(school.eligibleCollectedMinor))}</td><td data-label="First commission" className="py-3 pr-3 tabular-nums">{display(String(school.firstCommissionMinor))}</td><td data-label="Renewal commission" className="py-3 pr-3 tabular-nums">{display(String(school.renewalCommissionMinor))}</td><td data-label="Pending" className="py-3 pr-3 tabular-nums">{display(String(school.pendingMinor))}</td><td data-label="Available" className="py-3 pr-3 tabular-nums">{display(String(school.availableMinor))}</td><td data-label="Reserved" className="py-3 pr-3 tabular-nums">{display(String(school.reservedMinor))}</td><td data-label="Paid" className="py-3 tabular-nums">{display(String(school.paidMinor))}</td></tr>)}</tbody></table>{!schoolEarnings.length && <p className="py-5 text-sm text-muted-foreground">No attributed school earnings are available yet.</p>}</div></section>}
    </>}
  </div>;
}

function Calculator({ wallet }: { wallet: WalletData }) {
  const [schools, setSchools] = useState("10");
  const [subscription, setSubscription] = useState("30000");
  const [renewalRate, setRenewalRate] = useState("80");
  const [years, setYears] = useState("3");
  const [newSchools, setNewSchools] = useState("5");
  const result = useMemo(() => {
    try {
      const schoolCount = BigInt(schools); const annual = BigInt(subscription); const retention = BigInt(renewalRate);
      const firstRate = BigInt(wallet.policy.firstCollectionRateBasisPoints); const renewRate = BigInt(wallet.policy.renewalCollectionRateBasisPoints); const horizon = BigInt(years); const growth = BigInt(newSchools);
      const firstYear = schoolCount * annual * firstRate / 10_000n;
      let total = firstYear; let activeSchools = schoolCount;
      for (let year = 1n; year < horizon; year += 1n) {
        total += activeSchools * annual * retention / 100n * renewRate / 10_000n;
        total += growth * annual * firstRate / 10_000n;
        activeSchools += growth;
      }
      let fiveYear = schoolCount * annual * firstRate / 10_000n;
      activeSchools = schoolCount;
      for (let year = 1n; year < 5n; year += 1n) {
        fiveYear += activeSchools * annual * retention / 100n * renewRate / 10_000n;
        fiveYear += growth * annual * firstRate / 10_000n;
        activeSchools += growth;
      }
      return { firstYear, total, annualized: horizon ? total / horizon : 0n, fiveYear };
    } catch { return { firstYear: 0n, total: 0n, annualized: 0n, fiveYear: 0n }; }
  }, [schools, subscription, renewalRate, years, newSchools, wallet.policy.firstCollectionRateBasisPoints, wallet.policy.renewalCollectionRateBasisPoints]);
  return <section className={`${panel} grid gap-5 lg:grid-cols-[.75fr_1.25fr]`}><div className="space-y-3"><div><h2 className="font-semibold">Estimate a recurring commission scenario</h2><p className="mt-1 text-sm text-muted-foreground">Estimates are separate from wallet balances. Current policy rates: {(wallet.policy.firstCollectionRateBasisPoints / 100).toFixed(2)}% first term and {(wallet.policy.renewalCollectionRateBasisPoints / 100).toFixed(2)}% renewal.</p></div><label className="block space-y-1 text-sm"><span>Schools</span><input className={input} type="number" min="1" max="100000" value={schools} onChange={(event) => setSchools(event.target.value)} /></label><label className="block space-y-1 text-sm"><span>Annual eligible subscription (INR)</span><input className={input} type="number" min="0" value={subscription} onChange={(event) => setSubscription(event.target.value)} /></label><label className="block space-y-1 text-sm"><span>Expected renewal percentage</span><input className={input} type="number" min="0" max="100" value={renewalRate} onChange={(event) => setRenewalRate(event.target.value)} /></label><label className="block space-y-1 text-sm"><span>Projection years</span><input className={input} type="number" min="1" max="20" value={years} onChange={(event) => setYears(event.target.value)} /></label><label className="block space-y-1 text-sm"><span>New schools per year</span><input className={input} type="number" min="0" max="100000" value={newSchools} onChange={(event) => setNewSchools(event.target.value)} /></label></div><div className="rounded-2xl bg-gradient-to-br from-primary/10 via-muted/30 to-card p-5"><p className="text-xs font-semibold uppercase tracking-wider text-primary">Scenario estimate</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-border/70 bg-card p-4"><p className="text-xs text-muted-foreground">First year, initial schools</p><p className="mt-1 text-xl font-semibold">{rupees(result.firstYear * 100n)}</p></div><div className="rounded-xl border border-border/70 bg-card p-4"><p className="text-xs text-muted-foreground">Average per projection year</p><p className="mt-1 text-xl font-semibold">{rupees(result.annualized * 100n)}</p></div><div className="rounded-xl border border-border/70 bg-card p-4"><p className="text-xs text-muted-foreground">Selected horizon</p><p className="mt-1 text-xl font-semibold">{rupees(result.total * 100n)}</p></div><div className="rounded-xl border border-border/70 bg-card p-4"><p className="text-xs text-muted-foreground">Five-year scenario</p><p className="mt-1 text-xl font-semibold">{rupees(result.fiveYear * 100n)}</p></div></div><p className="mt-4 text-xs text-muted-foreground">Projection only; excludes plan mix, taxes, discounts, hold period, refunds, eligibility rules, and changes to Admin policy. Current configured policy is {wallet.policy.active ? "active" : "inactive"}.</p></div></section>;
}

type AdminData = {
  totals: {
    earned_minor: string; reversed_minor: string; paid_minor: string; requested_minor: string;
    open_count: string; active_partners: string; balances?: Record<string, string>;
  };
  withdrawals: Array<Record<string, unknown>>;
  methods: Array<Record<string, unknown>>;
  bonusPrograms: Array<Record<string, unknown>>;
};

export function AdminPartnerFinanceWorkspace() {
  const [data, setData] = useState<AdminData | null>(null);
  const [busyId, setBusyId] = useState("");
  const [reason, setReason] = useState("");
  const [references, setReferences] = useState<Record<string, string>>({});
  const [bonusPartnerId, setBonusPartnerId] = useState("");
  const [bonusAmount, setBonusAmount] = useState("");
  const [bonusReason, setBonusReason] = useState("");
  const [bonusProgramId, setBonusProgramId] = useState("");
  const [programName, setProgramName] = useState("");
  const [programDescription, setProgramDescription] = useState("");
  const [programAmount, setProgramAmount] = useState("");
  const [programTargetCount, setProgramTargetCount] = useState("5");
  const [programApprovalRequired, setProgramApprovalRequired] = useState(true);
  const [programStart, setProgramStart] = useState(new Date().toISOString().slice(0, 10));
  const [programReason, setProgramReason] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setError("");
    try {
      const [totals, withdrawals, methods, bonusPrograms] = await Promise.all([
        api<AdminData["totals"]>("/api/platform/finance/summary"),
        api<Array<Record<string, unknown>>>("/api/platform/finance/withdrawals"),
        api<Array<Record<string, unknown>>>("/api/platform/finance/payment-methods"),
        api<Array<Record<string, unknown>>>("/api/platform/finance/bonuses"),
      ]);
      setData({ totals, withdrawals, methods, bonusPrograms });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load partner finance controls."); }
  }
  useEffect(() => { startTransition(() => { void load(); }); }, []);

  async function action(id: string, body: Record<string, unknown>) {
    setBusyId(id); setError(""); setMessage("");
    try {
      const result = await api<{ attemptId?: string; status: string }>(`/api/platform/finance/withdrawals/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      setMessage(`Withdrawal is now ${result.status.replaceAll("_", " ").toLowerCase()}.`);
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not complete this payout action."); }
    finally { setBusyId(""); }
  }

  async function verify(methodId: string, decision: "VERIFY" | "REJECT") {
    setBusyId(methodId); setError(""); setMessage("");
    try {
      await api(`/api/platform/finance/payment-methods/${methodId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision, reason: decision === "REJECT" ? reason : undefined }) });
      setMessage(`Payment method ${decision === "VERIFY" ? "verified" : "rejected"}.`); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not review this payment method."); }
    finally { setBusyId(""); }
  }

  async function awardBonus(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusyId("bonus"); setError(""); setMessage("");
    try {
      await api("/api/platform/finance/bonus-grants", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ partnerUserId: bonusPartnerId, amountMinor: paiseFromRupees(bonusAmount), reason: bonusReason, programId: bonusProgramId || undefined, idempotencyKey: partnerRequestId() }) });
      setMessage("Bonus grant posted to the partner ledger."); setBonusAmount(""); setBonusReason(""); setBonusPartnerId(""); setBonusProgramId(""); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not grant this bonus."); }
    finally { setBusyId(""); }
  }

  async function createBonusProgram(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusyId("program"); setError(""); setMessage("");
    try {
      await api("/api/platform/finance/bonuses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: programName, description: programDescription, targetCount: Number(programTargetCount), amountMinor: paiseFromRupees(programAmount), maximumRewardMinor: null, startsAt: programStart, endsAt: null, active: false, approvalRequired: programApprovalRequired, reason: programReason }) });
      setMessage("Bonus program created inactive. Activate it after review."); setProgramName(""); setProgramDescription(""); setProgramAmount(""); setProgramReason(""); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create this bonus program."); }
    finally { setBusyId(""); }
  }

  function prepareTargetBonus(program: Record<string, unknown>, partner: Record<string, unknown>) {
    const amountMinor = BigInt(String(program.amount_minor));
    setBonusPartnerId(String(partner.partnerUserId));
    setBonusProgramId(String(program.id));
    setBonusAmount(`${amountMinor / 100n}.${String(amountMinor % 100n).padStart(2, "0")}`);
    setBonusReason(`Approved target reward: ${String(program.name)} (${String(partner.progressCount)} attributed schools)`);
  }

  async function toggleBonusProgram(program: Record<string, unknown>) {
    const id = String(program.id); setBusyId(id); setError(""); setMessage("");
    try {
      await api(`/api/platform/finance/bonuses/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ active: !program.active, reason: "Admin reviewed activation state." }) });
      setMessage(`Bonus program ${program.active ? "deactivated" : "activated"}.`); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update this bonus program."); }
    finally { setBusyId(""); }
  }

  if (!data) return <div className="mx-auto max-w-7xl p-6"><p className={`${panel} text-sm text-muted-foreground`}>{error || "Loading partner payout control center…"}</p></div>;
  const total = data.totals;
  return <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6"><header><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">Admin finance</p><h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Partner commissions & payouts</h1><p className="mt-1 text-sm text-muted-foreground">Review liabilities, verify destinations, and record externally confirmed payout results.</p></header>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}{message && <p role="status" className="rounded-xl border border-emerald-600/25 bg-emerald-600/5 p-3 text-sm text-emerald-800">{message}</p>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{([
      { label: "Commission earned", value: total.earned_minor, amount: true },
      { label: "Refund reversals", value: total.reversed_minor, amount: true },
      { label: "Paid out", value: total.paid_minor, amount: true },
      { label: "Open withdrawal requests", value: total.open_count, amount: false },
      { label: "Pending", value: total.balances?.PARTNER_PENDING ?? "0", amount: true },
      { label: "Available", value: total.balances?.PARTNER_AVAILABLE ?? "0", amount: true },
      { label: "Reserved", value: total.balances?.PARTNER_RESERVED ?? "0", amount: true },
      { label: "Active partners", value: total.active_partners, amount: false },
    ]).map((metric) => <article key={metric.label} className={panel}><p className="text-xs text-muted-foreground">{metric.label}</p><p className="mt-2 text-xl font-semibold tabular-nums">{metric.amount ? rupees(metric.value) : metric.value}</p></article>)}</section>
    <section className={panel}><div><h2 className="font-semibold">Withdrawal queue</h2><p className="mt-1 text-sm text-muted-foreground">Approve, initiate, and confirm payouts in separate Admin sessions. No transfer is sent by this console.</p></div><label className="mt-3 block max-w-xl space-y-1 text-sm"><span>Review or failure reason</span><input className={input} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Required for rejection or confirmed failure" /></label><div className="mt-4 space-y-3">{data.withdrawals.map((row) => {
      const attempts = Array.isArray(row.payoutAttempts) ? row.payoutAttempts as Array<Record<string, unknown>> : [];
      const currentAttempt = [...attempts].reverse().find((attempt) => ["PROCESSING", "UNKNOWN"].includes(String(attempt.status)));
      return <article key={String(row.id)} className="rounded-xl border border-border p-3 sm:p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{String(row.requestReference)} · {rupees(String(row.amountMinor))}</p><p className="mt-1 text-sm text-muted-foreground">{String(row.partnerName)} · {String(row.partnerId ?? row.partnerUserId)} · {new Date(String(row.requestedAt)).toLocaleString("en-IN")}</p><p className="mt-1 text-xs text-muted-foreground">{String((row.paymentDestination as Record<string, unknown> | undefined)?.methodType ?? "")} · {String((row.paymentDestination as Record<string, unknown> | undefined)?.beneficiaryName ?? "")} · {String((row.paymentDestination as Record<string, unknown> | undefined)?.destination ?? "destination unavailable")} · verification {String(row.paymentMethodVerificationStatus)}</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{String(row.status).replaceAll("_", " ")}</span></div><div className="mt-3 flex flex-wrap gap-2">{row.status === "REQUESTED" && <button disabled={busyId === row.id} onClick={() => void action(String(row.id), { action: "REVIEW" })} className={secondary}>Start review</button>}{["REQUESTED", "UNDER_REVIEW"].includes(String(row.status)) && <><button disabled={busyId === row.id} onClick={() => void action(String(row.id), { action: "APPROVE", reason: reason || undefined })} className={primary}>Approve</button><button disabled={busyId === row.id || !reason.trim()} onClick={() => void action(String(row.id), { action: "REJECT", reason })} className={secondary}>Reject</button></>}{row.status === "APPROVED" && <button disabled={busyId === row.id} onClick={() => void action(String(row.id), { action: "START_PAYOUT", reason: reason || undefined, idempotencyKey: partnerRequestId() })} className={primary}>Record manual transfer started</button>}{row.status === "PROCESSING" && !currentAttempt && <p className="text-xs text-muted-foreground">Waiting for payout attempt details.</p>}{currentAttempt && <div className="flex w-full flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-2"><span className="text-xs">Attempt {String(currentAttempt.attemptNumber)} · {String(currentAttempt.status)}</span><input aria-label="Bank UTR or transfer reference" className={`${input} max-w-xs`} value={references[String(row.id)] ?? ""} onChange={(event) => setReferences({ ...references, [String(row.id)]: event.target.value })} placeholder="Verified UTR / transfer reference"/><button disabled={busyId === row.id || !(references[String(row.id)] ?? "").trim()} onClick={() => void action(String(row.id), { action: "CONFIRM_PAYOUT", attemptId: currentAttempt.id, outcome: "PAID", transferReference: references[String(row.id)] })} className={primary}>Confirm paid</button><button disabled={busyId === row.id || !reason.trim()} onClick={() => void action(String(row.id), { action: "CONFIRM_PAYOUT", attemptId: currentAttempt.id, outcome: "FAILED", reason })} className={secondary}>Confirm failed</button><button disabled={busyId === row.id} onClick={() => void action(String(row.id), { action: "CONFIRM_PAYOUT", attemptId: currentAttempt.id, outcome: "UNKNOWN", reason: reason || "Transfer result needs reconciliation." })} className={secondary}>Mark unknown</button></div>}</div>{attempts.map((attempt) => <p key={String(attempt.id)} className="mt-2 text-xs text-muted-foreground">Attempt {String(attempt.attemptNumber)}: {String(attempt.status)}{attempt.transferReference ? ` · ${String(attempt.transferReference)}` : ""}</p>)}</article>;
    })}{!data.withdrawals.length && <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">No partner withdrawal requests.</p>}</div></section>
    <section className={panel}><h2 className="font-semibold">Payment destinations</h2><p className="mt-1 text-sm text-muted-foreground">Sensitive details are decrypted only in this authorized Admin view.</p><div className="mt-3 grid gap-2 md:grid-cols-2">{data.methods.map((method) => <article key={String(method.id)} className="rounded-xl border border-border p-3"><p className="text-sm font-semibold">{String(method.partnerName)} · {String(method.partnerId ?? method.partnerUserId)}</p><p className="mt-1 text-xs text-muted-foreground">{String(method.methodType)} · {String(method.beneficiaryName)} · {String(method.destination ?? "encrypted value unavailable")} {method.bankName ? `· ${String(method.bankName)} · ${String(method.ifsc)}` : ""}</p><p className="mt-1 text-xs">Status: {String(method.verificationStatus)} {method.verificationNote ? `· ${String(method.verificationNote)}` : ""}</p>{method.verificationStatus === "PENDING" && <div className="mt-2 flex gap-2"><button disabled={busyId === method.id} onClick={() => void verify(String(method.id), "VERIFY")} className={primary}>Verify</button><button disabled={busyId === method.id || !reason.trim()} onClick={() => void verify(String(method.id), "REJECT")} className={secondary}>Reject</button></div>}</article>)}{!data.methods.length && <p className="text-sm text-muted-foreground">No saved partner destinations.</p>}</div></section>
    <section className="grid gap-4 lg:grid-cols-2"><form onSubmit={(event) => void createBonusProgram(event)} className={`${panel} space-y-3`}><div><h2 className="font-semibold">Bonus program</h2><p className="mt-1 text-sm text-muted-foreground">Programs start inactive. Target rewards can require Admin approval or be credited automatically after an activated target is reached.</p></div><input className={input} required value={programName} onChange={(event) => setProgramName(event.target.value)} placeholder="Program name"/><textarea className={`${input} min-h-20 py-2`} required value={programDescription} onChange={(event) => setProgramDescription(event.target.value)} placeholder="Eligibility description"/><input className={input} required inputMode="decimal" value={programAmount} onChange={(event) => setProgramAmount(event.target.value)} placeholder="Bonus amount in INR"/><label className="block space-y-1 text-sm"><span>New attributed schools required</span><input className={input} type="number" min="1" max="1000000" required value={programTargetCount} onChange={(event) => setProgramTargetCount(event.target.value)}/></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={programApprovalRequired} onChange={(event) => setProgramApprovalRequired(event.target.checked)}/>Require Admin approval for each reward</label><p className="text-xs text-muted-foreground">If unchecked, an hourly worker credits a qualifying reward automatically through the ledger.</p><input className={input} type="date" required value={programStart} onChange={(event) => setProgramStart(event.target.value)}/><input className={input} required minLength={5} value={programReason} onChange={(event) => setProgramReason(event.target.value)} placeholder="Admin reason"/><button className={primary} disabled={busyId === "program"}>Create inactive program</button><div className="space-y-2">{data.bonusPrograms.map((program) => <div key={String(program.id)} className="space-y-2 rounded-lg border border-border p-2 text-sm"><div className="flex items-center justify-between gap-2"><span>{String(program.name)} · target {String(program.target_count ?? "manual")} · {String(program.active ? "Active" : "Inactive")} · {String(program.grant_count)} grants</span><button type="button" disabled={busyId === program.id} onClick={() => void toggleBonusProgram(program)} className={secondary}>{program.active ? "Deactivate" : "Activate"}</button></div>{Array.isArray(program.pending_eligible_partners) && program.pending_eligible_partners.map((partner: Record<string, unknown>) => <button key={String(partner.partnerUserId)} type="button" disabled={busyId === "bonus"} onClick={() => prepareTargetBonus(program, partner)} className="flex w-full items-center justify-between gap-3 rounded-lg bg-primary/5 px-3 py-2 text-left"><span>{String(partner.displayName)} · {String(partner.partnerId)} · {String(partner.progressCount)} schools</span><span className="font-medium text-primary">Prepare approval</span></button>)}</div>)}</div></form><form onSubmit={(event) => void awardBonus(event)} className={`${panel} space-y-3`}><div><h2 className="font-semibold">Manual partner bonus</h2><p className="mt-1 text-sm text-muted-foreground">This posts an auditable ledger credit immediately. Confirm the partner and amount before submitting.</p></div><input className={input} required value={bonusPartnerId} onChange={(event) => setBonusPartnerId(event.target.value)} placeholder="Sales Partner user ID"/>{bonusProgramId && <p className="text-xs text-muted-foreground">Selected target program: {String(data.bonusPrograms.find((program) => String(program.id) === bonusProgramId)?.name ?? bonusProgramId)}</p>}<input className={input} required inputMode="decimal" value={bonusAmount} onChange={(event) => setBonusAmount(event.target.value)} placeholder="Amount in INR"/><textarea className={`${input} min-h-20 py-2`} required minLength={5} value={bonusReason} onChange={(event) => setBonusReason(event.target.value)} placeholder="Reason"/><button className={primary} disabled={busyId === "bonus"}>Post bonus grant</button></form></section>
  </div>;
}

export function AdminPayoutBatchesWorkspace() {
  const [batches, setBatches] = useState<Array<Record<string, unknown>>>([]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    try { setBatches(await api("/api/platform/finance/payout-batches")); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load payout batches."); }
  }
  useEffect(() => { startTransition(() => { void load(); }); }, []);

  async function createBatch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const result = await api<{ reference: string; itemCount: number; totalAmountMinor: string }>("/api/platform/finance/payout-batches", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ payoutMonth: month }) });
      setMessage(`Prepared ${result.reference}: ${result.itemCount} eligible withdrawals, ${rupees(result.totalAmountMinor)}.`); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not prepare this batch."); }
    finally { setBusy(false); }
  }

  async function update(id: string, actionName: "APPROVE" | "CANCEL") {
    setBusy(true); setError(""); setMessage("");
    try {
      await api(`/api/platform/finance/payout-batches/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: actionName, reason: actionName === "CANCEL" ? reason : undefined }) });
      setMessage(`Batch ${actionName === "APPROVE" ? "approved" : "cancelled"}.`); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update this batch."); }
    finally { setBusy(false); }
  }

  async function exclude(batchId: string, itemId: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      await api(`/api/platform/finance/payout-batches/${batchId}/items/${itemId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ reason }) });
      setMessage("Withdrawal excluded with an audit reason."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not exclude this withdrawal."); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6"><header><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">Admin finance</p><h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Monthly payout batches</h1><p className="mt-1 text-sm text-muted-foreground">Preview and approve transfer instructions. Batch creation never initiates a payout.</p></header>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}{message && <p role="status" className="rounded-xl border border-emerald-600/25 bg-emerald-600/5 p-3 text-sm text-emerald-800">{message}</p>}
    <form onSubmit={(event) => void createBatch(event)} className={`${panel} flex flex-wrap items-end gap-3`}><label className="block min-w-44 space-y-1 text-sm"><span>Payout month</span><input className={input} type="month" required value={month} onChange={(event) => setMonth(event.target.value)} /></label><button className={primary} disabled={busy}>Prepare eligible batch</button><p className="basis-full text-xs text-muted-foreground">Only approved withdrawal requests not already assigned to an active batch are included.</p></form>
    <label className="block max-w-xl space-y-1 text-sm"><span>Exclusion or cancellation reason</span><input className={input} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Documented reason for removing an item" /></label>
    <section className="space-y-3">{batches.map((batch) => {
      const items = Array.isArray(batch.items) ? batch.items as Array<Record<string, unknown>> : [];
      return <article key={String(batch.id)} className={panel}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{String(batch.batch_reference)} · {new Date(String(batch.payout_month)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</h2><p className="mt-1 text-sm text-muted-foreground">Payout date {new Date(String(batch.payout_date)).toLocaleDateString("en-IN", { timeZone: "UTC" })} · {String(batch.item_count)} included · {rupees(String(batch.total_amount_minor))}</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{String(batch.status)}</span></div><div className="mt-3 flex flex-wrap gap-2">{batch.status === "DRAFT" && <><button type="button" disabled={busy} onClick={() => void update(String(batch.id), "APPROVE")} className={primary}>Approve batch</button><button type="button" disabled={busy || !reason.trim()} onClick={() => void update(String(batch.id), "CANCEL")} className={secondary}>Cancel batch</button></>}{!["DRAFT", "CANCELLED"].includes(String(batch.status)) && <a className={secondary} href={`/api/platform/finance/payout-batches/${String(batch.id)}/instructions`}>Export payment instructions CSV</a>}</div>{items.length > 0 && <div className="mt-3 divide-y divide-border rounded-xl border border-border">{items.map((item) => <div key={String(item.id)} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"><span>{String(item.withdrawalId)} · {rupees(String(item.amountMinor))} · {String(item.status)}{item.exclusionReason ? ` · ${String(item.exclusionReason)}` : ""}</span>{batch.status === "DRAFT" && item.status === "INCLUDED" && <button type="button" disabled={busy || !reason.trim()} onClick={() => void exclude(String(batch.id), String(item.id))} className={secondary}>Exclude</button>}</div>)}</div>}</article>;
    })}{!batches.length && <p className={`${panel} text-sm text-muted-foreground`}>No monthly payout batches have been prepared.</p>}</section>
  </div>;
}

export function AdminPartnerDisputesWorkspace() {
  const [disputes, setDisputes] = useState<Array<Record<string, unknown>>>([]);
  const [message, setMessage] = useState("");
  const [resolution, setResolution] = useState("");
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function load() {
    try { setDisputes(await api("/api/platform/finance/disputes")); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load financial disputes."); }
  }
  useEffect(() => { startTransition(() => { void load(); }); }, []);
  async function decide(id: string, actionName: "REQUEST_INFO" | "RESOLVE" | "APPROVE_ADJUSTMENT" | "REJECT" | "CLOSE") {
    setBusyId(id); setError(""); setNotice("");
    try {
      await api(`/api/platform/finance/disputes/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: actionName, message: actionName === "REQUEST_INFO" ? message : undefined, resolution: ["RESOLVE", "APPROVE_ADJUSTMENT", "REJECT", "CLOSE"].includes(actionName) ? resolution : undefined, adjustmentAmountMinor: actionName === "RESOLVE" && adjustmentAmount ? paiseFromRupees(adjustmentAmount) : undefined }) });
      setNotice(`Dispute ${actionName.toLowerCase().replaceAll("_", " ")} saved.`); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update this dispute."); }
    finally { setBusyId(""); }
  }
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6"><header><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">Admin finance</p><h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Partner financial disputes</h1><p className="mt-1 text-sm text-muted-foreground">Review partner reports. Post any approved financial correction through the ledger workflow.</p></header>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}{notice && <p role="status" className="rounded-xl border border-emerald-600/25 bg-emerald-600/5 p-3 text-sm text-emerald-800">{notice}</p>}
    <section className={panel}><label className="block max-w-2xl space-y-1 text-sm"><span>Public question or update</span><input className={input} value={message} onChange={(event) => setMessage(event.target.value)} /></label><label className="mt-3 block max-w-2xl space-y-1 text-sm"><span>Resolution note</span><input className={input} value={resolution} onChange={(event) => setResolution(event.target.value)} /></label><label className="mt-3 block max-w-2xl space-y-1 text-sm"><span>Optional partner credit adjustment in INR</span><input className={input} inputMode="decimal" value={adjustmentAmount} onChange={(event) => setAdjustmentAmount(event.target.value)} placeholder="Leave blank to resolve without a ledger adjustment" /><span className="block text-xs text-muted-foreground">A proposed adjustment requires approval by a different Admin before it posts to the wallet.</span></label></section>
    <section className="space-y-3">{disputes.map((dispute) => { const messages = Array.isArray(dispute.messages) ? dispute.messages as Array<Record<string, unknown>> : []; return <article key={String(dispute.id)} className={panel}><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{String(dispute.ticket_reference)} · {String(dispute.subject)}</p><p className="mt-1 text-sm text-muted-foreground">{String(dispute.partner_name)} · {String(dispute.partner_id ?? dispute.partner_user_id)} · {String(dispute.category).replaceAll("_", " ")}</p><p className="mt-1 text-xs text-muted-foreground">Opened {new Date(String(dispute.created_at)).toLocaleString("en-IN")}{dispute.related_ledger_transaction_id ? ` · transaction ${String(dispute.related_ledger_transaction_id)}` : ""}</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs">{String(dispute.status)}</span></div><p className="mt-3 whitespace-pre-wrap text-sm">{String(dispute.description)}</p>{messages.map((entry) => <div key={String(entry.id)} className={`mt-2 rounded-lg p-2 text-sm ${entry.visibility === "INTERNAL" ? "bg-amber-50 text-amber-950" : "bg-muted/50"}`}><span className="mr-2 text-xs font-medium">{entry.visibility === "INTERNAL" ? "Internal" : "Reply"}</span>{String(entry.body)}</div>)}{typeof dispute.resolution === "string" && dispute.resolution.length > 0 && <p className="mt-2 rounded-lg bg-emerald-600/5 p-2 text-sm">Resolution: {dispute.resolution}</p>}<div className="mt-3 flex flex-wrap gap-2">{dispute.status === "ADJUSTMENT_PENDING_APPROVAL" ? <><button disabled={busyId === dispute.id || resolution.trim().length < 5} onClick={() => void decide(String(dispute.id), "APPROVE_ADJUSTMENT")} className={primary}>Approve {rupees(String(dispute.adjustment_amount_minor ?? "0"))} ledger credit</button><button disabled={busyId === dispute.id || resolution.trim().length < 5} onClick={() => void decide(String(dispute.id), "REJECT")} className={secondary}>Reject adjustment</button></> : !["RESOLVED", "REJECTED", "CLOSED"].includes(String(dispute.status)) && <><button disabled={busyId === dispute.id || !message.trim()} onClick={() => void decide(String(dispute.id), "REQUEST_INFO")} className={secondary}>Request information</button><button disabled={busyId === dispute.id || resolution.trim().length < 5} onClick={() => void decide(String(dispute.id), "RESOLVE")} className={primary}>{adjustmentAmount ? "Propose credit adjustment" : "Resolve"}</button><button disabled={busyId === dispute.id || resolution.trim().length < 5} onClick={() => void decide(String(dispute.id), "REJECT")} className={secondary}>Reject</button><button disabled={busyId === dispute.id || resolution.trim().length < 5} onClick={() => void decide(String(dispute.id), "CLOSE")} className={secondary}>Close</button></>}</div></article>; })}{!disputes.length && <p className={`${panel} text-sm text-muted-foreground`}>No partner financial disputes have been filed.</p>}</section>
  </div>;
}
