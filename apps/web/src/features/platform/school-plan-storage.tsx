import {
  maxSchoolGiB,
  storageAllowance,
  storageBalance,
  storageSize,
  type SchoolStorageSummary,
  type StorageTerms,
} from "@arclivo/portal-core";
import type { Offer } from "./school-pricing";

export function storageDraft(terms?: StorageTerms) {
  return {
    base: terms?.baseGiB == null ? "" : String(terms.baseGiB),
    bonus: terms?.bonusGiB ? String(terms.bonusGiB) : "",
    end: terms?.bonusUntil ?? "",
  };
}
type Draft = ReturnType<typeof storageDraft>;

export function previewStorage(
  usage: SchoolStorageSummary,
  draft: Draft,
  offer?: Offer,
  trial = false,
) {
  const valid = (v: string) => v === "" || (/^\d{1,7}$/.test(v) && Number(v) <= maxSchoolGiB);
  const bonus = Number(draft.bonus);
  const terms: StorageTerms = {
    baseGiB: draft.base === "" ? null : Number(draft.base),
    bonusGiB: bonus,
    bonusUntil: bonus ? draft.end || null : null,
  };
  const changed =
    terms.baseGiB !== usage.terms.baseGiB ||
    terms.bonusGiB !== usage.terms.bonusGiB ||
    terms.bonusUntil !== usage.terms.bonusUntil;
  const issue =
    !valid(draft.base) || !valid(draft.bonus)
      ? "Use whole GiB values between 0 and 1,000,000."
      : bonus &&
          (!draft.end ||
            (draft.end < usage.today &&
              (bonus !== usage.terms.bonusGiB || draft.end !== usage.terms.bonusUntil)))
        ? "Choose a current or future end date for bonus storage."
        : "";
  const plan = offer ? offer.storageBytes : usage.planBytes;
  const eligible = offer ? trial : usage.eligible;
  const paidGiB = offer ? 0 : (usage.paidGiB ?? 0);
  const limit = issue ? undefined : storageAllowance(plan, terms, eligible, usage.today, paidGiB);
  const balance = storageBalance(usage.usedBytes, usage.reservedBytes, limit, eligible);
  const whenActive = issue ? undefined : storageAllowance(plan, terms, true, usage.today, paidGiB);
  return { terms, changed, issue, plan, limit, balance, eligible, whenActive, paidGiB };
}
type Preview = ReturnType<typeof previewStorage>;

export function StorageReview({
  usage,
  preview,
}: {
  usage: SchoolStorageSummary;
  preview: Preview;
}) {
  return (
    <div className="soft" aria-live="polite">
      <div className="line">
        <b>Storage limit</b>
        <b>
          {storageSize(usage.limitBytes)} → {storageSize(preview.limit)}
        </b>
      </div>
      <div>
        Base · {preview.terms.baseGiB === null ? "From plan" : preview.terms.baseGiB + " GiB"}
      </div>
      <div>
        Bonus ·{" "}
        {preview.terms.bonusGiB
          ? preview.terms.bonusGiB + " GiB through " + preview.terms.bonusUntil + " UTC"
          : "None"}
      </div>
      {preview.paidGiB > 0 && <div>Paid packs · {preview.paidGiB} GiB</div>}
      {!preview.eligible && <div>When active · {storageSize(preview.whenActive)}</div>}
      {preview.balance.warning && <strong>{preview.balance.warning}</strong>}
      {preview.balance.remainingBytes === "0" && <div>Existing files will be kept.</div>}
    </div>
  );
}

export function SchoolPlanStorage({
  usage,
  draft,
  preview,
  editable,
  update,
}: {
  usage: SchoolStorageSummary;
  draft: Draft;
  preview: Preview;
  editable: boolean;
  update: (value: Draft) => void;
}) {
  const { terms, issue, plan, limit, balance } = preview;
  return (
    <details className="pricing-panel storage-panel">
      <summary>
        <b>School storage</b>
        <span className="rate">
          {storageSize(usage.usedBytes)} used · {storageSize(usage.limitBytes)} limit
        </span>
        {preview.changed && <span className="chip">Edited</span>}
      </summary>
      <div className="storage-stats">
        <div>
          Included in plan<b>{storageSize(plan)}</b>
        </div>
        <div>
          Effective limit<b>{storageSize(limit)}</b>
        </div>
        <div>
          Available
          <b>{limit === undefined ? "Unavailable" : storageSize(balance.remainingBytes)}</b>
        </div>
      </div>
      {balance.percent !== null && (
        <progress value={balance.percent} max={100} aria-label="Storage used and reserved" />
      )}
      <p className="muted">
        {storageSize(usage.usedBytes)} in files · {storageSize(usage.reservedBytes)} reserved
      </p>
      {usage.categories.length > 0 && (
        <div className="storage-categories">
          {usage.categories.map((c) => (
            <span key={c.name}>
              {c.name} · {storageSize(c.bytes)}
            </span>
          ))}
        </div>
      )}
      <fieldset disabled={!editable} className="price-fields">
        <label className="field">
          Custom base (GiB)
          <input
            inputMode="numeric"
            placeholder="Use plan limit"
            value={draft.base}
            onChange={(e) => update({ ...draft, base: e.target.value })}
          />
        </label>
        <label className="field">
          Bonus storage (GiB)
          <input
            inputMode="numeric"
            placeholder="0"
            value={draft.bonus}
            onChange={(e) =>
              update({
                ...draft,
                bonus: e.target.value,
                end: Number(e.target.value) > 0 ? draft.end : "",
              })
            }
          />
        </label>
        <label className="field">
          Bonus through (UTC)
          <input
            type="date"
            disabled={!terms.bonusGiB}
            min={usage.today}
            value={draft.end}
            onChange={(e) => update({ ...draft, end: e.target.value })}
          />
        </label>
      </fieldset>
      <p className="muted">
        Leave the base blank to follow the plan. A custom base replaces the included amount. Storage
        edits leave the price unchanged.
      </p>
      {!preview.eligible && <p>When active · {storageSize(preview.whenActive)}</p>}
      {terms.bonusUntil && terms.bonusUntil < usage.today && (
        <p>Bonus expired on {terms.bonusUntil}.</p>
      )}
      {issue ? (
        <p role="alert">{issue}</p>
      ) : (
        balance.warning && (
          <p role="status" className="soft">
            {balance.warning}
          </p>
        )
      )}
      {editable && (draft.base || draft.bonus) && (
        <button type="button" className="linker" onClick={() => update(storageDraft())}>
          Restore plan limit and remove bonus
        </button>
      )}
    </details>
  );
}
