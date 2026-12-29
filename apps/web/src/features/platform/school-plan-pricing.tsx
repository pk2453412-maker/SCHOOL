"use client";
import { formatBillingAmount, formatBillingDate } from "./billing-format";
import {
  emptyPricing,
  pricingPreview,
  type PricingDraft,
  type PricingPanel,
} from "./school-pricing";
import { SchoolLink } from "./school-control-navigation";

const title = (key: string) => key.toLowerCase().replaceAll("_", " ");
export function RateSummary({ panel, draft }: { panel: PricingPanel; draft: PricingDraft }) {
  const q = pricingPreview(panel, draft);
  if (!q.minor || !q.currency || !q.cycle) return null;
  return (
    <div className="soft">
      <div className="line">
        <b>{q.offer?.name ?? panel.current?.name}</b>
        <b>
          {formatBillingAmount(q.currency, q.minor)} · {title(q.cycle)}
        </b>
      </div>
      {q.offer
        ? draft.trial
          ? "Trial · " + draft.days + " days"
          : "Pending payment · Paid features start after payment verification."
        : draft.price.trim()
          ? "Fixed price for " +
            (panel.current?.nextOnly
              ? "future renewals."
              : "the next unbilled period and renewals.")
          : "Current subscription"}
      {draft.cancel !== undefined && (
        <div>
          {draft.cancel ? "Stop renewal on " : "Restore renewal on "}
          {formatBillingDate(panel.current?.end)}
        </div>
      )}
    </div>
  );
}

export function PlanPricing({
  schoolId,
  panel,
  draft,
  update,
}: {
  schoolId: string;
  panel: PricingPanel;
  draft: PricingDraft;
  update: (data: PricingDraft) => void;
}) {
  const { current, offers } = panel;
  const q = pricingPreview(panel, draft);
  const active = q.offer ?? current;
  const starting = !!offers.length;
  function choose(id: string) {
    const item = offers.find((o) => o.id === id);
    update({
      ...emptyPricing(),
      offerId: id,
      cycle: item?.cycles[0]?.key ?? "",
      trial: panel.demo,
      days: String(item?.trialDays || 14),
    });
  }
  return (
    <details className="pricing-panel">
      <summary>
        Pricing &amp; subscription{" "}
        <span className="chip">
          {q.changed ? "Draft" : current ? title(current.status) : "Not assigned"}
        </span>
        {q.minor && q.currency && q.cycle && (
          <span className="rate">
            {formatBillingAmount(q.currency, q.minor)} · {title(q.cycle)}
          </span>
        )}
      </summary>
      {current && (
        <div className="line">
          <div>
            <b>{current.name}</b>
            <p className="muted">
              {current.custom ? "Negotiated" : "Plan"} rate ·{" "}
              {formatBillingAmount(current.currency, current.minor)} · {title(current.cycle)}
            </p>
          </div>
          <div>
            {current.cancel ? "Stops" : "Period ends"} · {formatBillingDate(current.end)}
          </div>
        </div>
      )}
      {starting && (
        <label className="field">
          Published plan
          <select value={draft.offerId} onChange={(e) => choose(e.target.value)}>
            <option value="">Keep subscription unchanged</option>
            {offers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} · {o.currency}
              </option>
            ))}
          </select>
        </label>
      )}
      {q.offer && (
        <div className="price-fields">
          <label className="field">
            Billing cycle
            <select
              value={draft.cycle}
              onChange={(e) => update({ ...draft, price: "", cycle: e.target.value })}
            >
              {q.offer.cycles.map((c) => (
                <option key={c.key} value={c.key}>
                  {title(c.key)} · {formatBillingAmount(q.offer!.currency, c.minor)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Start as
            <select
              disabled={panel.demo}
              value={draft.trial ? "trial" : "paid"}
              onChange={(e) => update({ ...draft, trial: e.target.value === "trial" })}
            >
              <option value="paid">Pending payment</option>
              <option value="trial">Trial</option>
            </select>
          </label>
          {draft.trial && (
            <label className="field">
              Trial days
              <input
                type="number"
                min={1}
                max={365}
                value={draft.days}
                onChange={(e) => update({ ...draft, days: e.target.value })}
              />
            </label>
          )}
        </div>
      )}
      {active && (q.offer ? panel.canNegotiate : current?.canEditPrice) && (
        <>
          <label className="field">
            Custom price per cycle ({active.currency})
            <input
              inputMode="decimal"
              value={draft.price}
              maxLength={24}
              placeholder={
                q.offer ? "Leave blank for plan rate" : "Leave blank to keep the current rate"
              }
              onChange={(e) => update({ ...draft, price: e.target.value })}
            />
          </label>
          <p className="muted">
            Enter the total fixed rate before taxes, coupons and add-ons. Changing features or seats
            alone keeps the agreed price. Existing invoices stay unchanged.
          </p>
        </>
      )}
      {current?.canSchedule && (
        <label className="confirm">
          <input
            type="checkbox"
            checked={draft.cancel ?? current.cancel}
            onChange={(e) =>
              update({
                ...draft,
                cancel: e.target.checked === current.cancel ? undefined : e.target.checked,
              })
            }
          />
          Stop renewal at period end
        </label>
      )}
      {q.issue && <p role="alert">{q.issue}</p>}
      {q.changed && <RateSummary panel={panel} draft={draft} />}
      {current?.status === "PENDING_PAYMENT" && (
        <p className="muted">
          Selections are saved now. Verify the paid invoice to activate paid features.
        </p>
      )}
      <div className="inline">
        <SchoolLink href={"/admin/schools/" + schoolId + "/subscription"} className="linker">
          Manage subscription &amp; trial →
        </SchoolLink>
        {current && !panel.demo && (
          <SchoolLink
            className="linker"
            href={"/admin/billing/workflows/invoice?subscriptionId=" + current.id}
          >
            Invoices &amp; renewal →
          </SchoolLink>
        )}
        {q.changed && (
          <button className="linker" onClick={() => update(emptyPricing())}>
            Reset pricing
          </button>
        )}
      </div>
    </details>
  );
}
