"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { libraryActions, roleRequirements, type Selection } from "@arclivo/database/school-plan";
import type { BuilderData } from "@/server/platform/school-plan.service";
import {
  actionLabels,
  dutyKey,
  featureGroups,
  roleGroups,
  prune,
  preset,
  type Teacher,
} from "./school-plan";
import { RoleControls, StaffRoles, AccessReview } from "./school-plan-access";
import { withPlanRoles, responsibilityIssue } from "./school-plan";
import { PlanPricing, RateSummary } from "./school-plan-pricing";
import { emptyPricing, pricingPreview, type PricingDraft } from "./school-pricing";
import {
  SchoolPlanStorage,
  StorageReview,
  previewStorage,
  storageDraft,
} from "./school-plan-storage";
import "./school-plan-builder.css";

const pages = ["Features", "Roles", "Staff duties", "Review"];
function toggle<T>(items: T[], item: T) {
  return items.includes(item) ? items.filter((k) => k !== item) : [...items, item];
}
function Person({ person }: { person: Teacher }) {
  return (
    <div className="person">
      <div aria-hidden className="avatar">
        {person.name
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => word[0])
          .join("")
          .toUpperCase()}
      </div>
      <div>
        <b>{person.name}</b>
        <div className="aux">Teacher · {person.branch}</div>
      </div>
    </div>
  );
}
function row(label: string, value: number) {
  return (
    <div className="line">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
function head(title: string, count: string) {
  return (
    <div className="line">
      <h2>{title}</h2>
      <span className="chip">{count}</span>
    </div>
  );
}
function diff(title: string, before: string[], after: string[], label: (k: string) => string) {
  const added = after.filter((k) => !before.includes(k)),
    removed = before.filter((k) => !after.includes(k));
  return (
    <>
      <h3>
        {title} · {before.length} → {after.length}
      </h3>
      <div className="muted">
        {!!added.length && <div>Added · {added.map(label).join(", ")}</div>}
        {!!removed.length && <div>Removed · {removed.map(label).join(", ")}</div>}
        {!added.length && !removed.length && "Unchanged"}
      </div>
    </>
  );
}
export function SchoolPlanBuilder({ data }: { data: BuilderData }) {
  const router = useRouter();
  const nav = useRef<HTMLElement>(null);
  const { counts } = data;
  const [page, setPage] = useState(1);
  const [base, setBase] = useState(data.initial);
  const [draft, setDraft] = useState(data.selection);
  const [version, setVersion] = useState(data.version);
  const [start, setStart] = useState("current");
  const [teacher, setTeacher] = useState(
    data.selection.duties[0] ? dutyKey(data.selection.duties[0]) : "",
  );
  const [pending, setPending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [panel, setPanel] = useState(data.billing);
  const [pricing, setPricing] = useState(emptyPricing);
  const quote = pricingPreview(panel, pricing);
  const [usage, setUsage] = useState(data.storage?.usage);
  const [storage, setStorage] = useState(() => storageDraft(usage?.terms));
  const capacity = usage ? previewStorage(usage, storage, quote.offer, pricing.trial) : undefined;
  function pricedCatalog(value: PricingDraft) {
    const offer = pricingPreview(panel, value).offer;
    if (!offer) return data.catalog;
    return {
      ...data.catalog,
      customRoleLimit: offer.customRoleLimit,
      features: data.catalog.features.map((f) => ({
        ...f,
        eligible: f.eligible || offer.features.includes(f.key),
      })),
    };
  }
  const sourceCatalog = pricedCatalog(pricing);
  const catalog = withPlanRoles(sourceCatalog, draft);
  function updatePrice(value: PricingDraft) {
    setPricing(value);
    setConfirmed(false);
    setSaved(false);
    setError("");
    if (value.offerId !== pricing.offerId)
      setDraft(prune(draft, withPlanRoles(pricedCatalog(value), draft)));
  }
  const disabledEdit = draft.customRoles?.find(
    (r) =>
      !draft.roles.includes(r.id) &&
      !base.customRoles?.some(
        (old) => old.id === r.id && JSON.stringify(old) === JSON.stringify(r),
      ),
  );
  const issue = disabledEdit
    ? "Enable " + disabledEdit.name + " to save its changes or reset the draft."
    : capacity?.issue || quote.issue || responsibilityIssue(draft, catalog);
  const { features, roles, duties } = draft;
  const changed =
    capacity?.changed || quote.changed || JSON.stringify(base) !== JSON.stringify(draft);
  const portals = roles.filter((k) => ["STUDENT", "PARENT"].includes(k)).length;
  const person = catalog.teachers.find((t) => dutyKey(t) === teacher) ?? catalog.teachers[0];
  const actions = duties.find((d) => person && dutyKey(d) === dutyKey(person))?.actions ?? [];
  const missing = !features.includes("library")
    ? "Enable Library in Features"
    : !roles.includes("TEACHER")
      ? "Select Teacher in Roles"
      : !person
        ? "No active teacher with a branch assignment."
        : "";
  const roleName = (key: string) => catalog.roles.find((r) => r.key === key)?.name ?? key;
  const featureName = (key: string) => catalog.features.find((f) => f.key === key)?.name ?? key;
  const affected = catalog.roles.filter(
    (r) => r.accounts && base.roles.includes(r.key) && !roles.includes(r.key),
  );
  const dutyLabel = (key: string) => {
    const t = catalog.teachers.find((t) => dutyKey(t) === key);
    return t ? t.name + " · " + t.branch : "Inactive teacher assignment";
  };
  function go(n: number) {
    setPage(n);
    nav.current?.querySelectorAll("button")[n]?.focus({ preventScroll: true });
    nav.current?.scrollIntoView?.({ block: "nearest" });
  }
  function update(next: Selection, source = "custom") {
    setDraft(prune(next, withPlanRoles(sourceCatalog, next)));
    setStart(source);
    setConfirmed(false);
    setSaved(false);
    setError("");
  }
  function selectDuty(key: (typeof libraryActions)[number]) {
    if (!person) return;
    const next = toggle(actions, key);
    if (key === "library.view" && actions.includes(key)) next.length = 0;
    if (next.length && !next.includes("library.view")) next.unshift("library.view");
    const rest = duties.filter((d) => dutyKey(d) !== dutyKey(person));
    if (next.length)
      rest.push({ assignmentId: person.assignmentId, branchId: person.branchId, actions: next });
    update({ ...draft, duties: rest });
  }
  async function save() {
    if (pending || issue || !confirmed || reason.trim().length < 5) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(
        "/api/platform/schools/" + data.schoolId + "/control/custom-plan",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            schoolId: data.schoolId,
            version,
            selection: draft,
            billing: quote.request,
            storage: capacity?.changed ? capacity.terms : undefined,
            confirm: confirmed,
            reason,
          }),
        },
      );
      const result = await response.json();
      if (!response.ok || result?.data?.version !== version + 1) {
        setError(
          result?.error?.message ?? "Save could not be verified. Reload before trying again.",
        );
        return;
      }
      if (result.data.billing) {
        setPanel(result.data.billing);
        setPricing(emptyPricing());
      }
      if (result.data.usage) {
        setUsage(result.data.usage);
        setStorage(storageDraft(result.data.usage.terms));
      }
      setBase(draft);
      setVersion(result.data.version);
      setStart("current");
      setReason("");
      setConfirmed(false);
      setSaved(true);
      router.refresh();
    } catch {
      setError("Unable to confirm the save. Check your connection and reload the plan.");
    } finally {
      setPending(false);
    }
  }
  function choices(type: "roles" | "features") {
    const isRole = type === "roles";
    const groups = isRole ? roleGroups : featureGroups;
    const keys = (isRole ? catalog.roles.filter((r) => !r.managed) : catalog.features).map(
      (item) => item.key,
    );
    const rest = keys.filter((k) => !Object.values(groups).flat().includes(k));
    return Object.entries({ ...groups, [isRole ? "School roles" : "Other features"]: rest }).map(
      ([name, items]) => {
        const visible = items.filter((k) => keys.includes(k));
        if (!visible.length) return null;
        return (
          <div key={name}>
            <h3>{name}</h3>
            <div className="choices">
              {visible.map((k) => {
                const need = isRole
                  ? roleRequirements[k]
                  : k === "custom-domains"
                    ? "website-builder"
                    : null;
                const hint =
                  k === "SCHOOL_OWNER"
                    ? "Required"
                    : !isRole && !catalog.features.find((f) => f.key === k)?.eligible
                      ? "Requires an eligible subscription"
                      : need && !features.includes(need)
                        ? "Needs " + featureName(need)
                        : "";
                return (
                  <label key={k}>
                    <input
                      type="checkbox"
                      disabled={!!hint}
                      checked={draft[type].includes(k)}
                      onChange={() => update({ ...draft, [type]: toggle(draft[type], k) })}
                    />
                    <span>
                      {isRole ? roleName(k) : featureName(k)}
                      {hint && <small>{hint}</small>}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      },
    );
  }
  const dutyChanges = [...new Set([...base.duties, ...duties].map(dutyKey))];
  const status = version && !changed ? "Saved" : "Draft";
  return (
    <div id="ar-school-builder" aria-label="School plan builder">
      <div className="bar">
        <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none">
          <path d="M2 23 13 3h3l10 20h-6l-6-13-6 13Z" fill="var(--gold)" />
          <path d="m10 22 8-6 2 4-7 5Z" fill="var(--snow)" />
        </svg>
        <b>Arclivo</b>
        <span>Super Admin</span>
      </div>
      <fieldset className="main" disabled={pending}>
        <div className="line">
          <div>
            <div className="aux">Schools &nbsp; / &nbsp; Custom plan &nbsp; / &nbsp; {status}</div>
            <h1>{data.name}</h1>
          </div>
          <label className="inline">
            <span className="aux">Starting set</span>
            <select
              value={start}
              onChange={(e) => {
                const value = e.target.value;
                update(
                  value === "current"
                    ? base
                    : {
                        ...preset(Number(value), catalog),
                        customRoles: draft.customRoles,
                        roleLimits: draft.roleLimits,
                      },
                  value,
                );
                setReason("");
                go(1);
              }}
            >
              <option value="current">{version ? "Saved plan" : "Current access"}</option>
              <option value="8">Small school · 8 roles</option>
              <option value="17">Medium school · 17 roles</option>
              <option value="26">All 26 roles</option>
              <option value="1">Owner only</option>
              {start === "custom" && <option value="custom">Custom selection</option>}
            </select>
          </label>
        </div>
        {!data.editable && <p className="soft">Restore school access before saving a plan.</p>}
        {["8", "17", "26"].includes(start) && roles.length < Number(start) && (
          <p className="soft" role="status">
            {roles.length} of {start} roles available. Check Features for subscription requirements.
          </p>
        )}
        {panel && (
          <PlanPricing
            schoolId={data.schoolId}
            panel={panel}
            draft={pricing}
            update={updatePrice}
          />
        )}
        {usage && capacity && data.storage && (
          <SchoolPlanStorage
            usage={usage}
            draft={storage}
            preview={capacity}
            editable={data.editable && data.storage.canManage}
            update={(value) => {
              setStorage(value);
              setConfirmed(false);
              setError("");
              setSaved(false);
            }}
          />
        )}
        <nav ref={nav} className="nav" aria-label="Plan sections">
          {pages.map((title, i) => (
            <button type="button" key={title} aria-pressed={page === i} onClick={() => go(i)}>
              <i>{i + 1}</i>
              {title}
            </button>
          ))}
        </nav>
        <div className="cols">
          <section className="panel">
            {page === 0 && (
              <>
                {head("Choose features", features.length + " selected")}
                <p className="muted">
                  Turning off a feature clears dependent roles and duties. Subscription limits still
                  apply.
                </p>
                {choices("features")}
              </>
            )}
            {page === 1 && (
              <>
                {head("Choose roles", roles.length + " selected")}
                <p className="muted">
                  Choose which roles can be assigned or used in this school. Existing accounts keep
                  their assignment history.
                </p>
                <RoleControls base={base} draft={draft} update={update} catalog={catalog} />
                {choices("roles")}
              </>
            )}
            {page === 2 && (
              <>
                {head(
                  "Additional duties",
                  duties.length + (draft.responsibilities?.length ?? 0) + " selected",
                )}
                <StaffRoles draft={draft} catalog={catalog} update={update} />
                {missing ? (
                  <>
                    <div className="soft">{missing}</div>
                    {(!features.includes("library") || !roles.includes("TEACHER")) && (
                      <button
                        className="linker"
                        onClick={() => go(features.includes("library") ? 1 : 0)}
                      >
                        Edit selection →
                      </button>
                    )}
                  </>
                ) : (
                  person && (
                    <>
                      <label className="field">
                        Teacher and branch
                        <select
                          value={dutyKey(person)}
                          onChange={(e) => setTeacher(e.target.value)}
                        >
                          {catalog.teachers.map((t) => (
                            <option key={dutyKey(t)} value={dutyKey(t)}>
                              {t.name} · {t.branch}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Person person={person} />
                      <div className="soft">Teacher + Library · One staff login</div>
                      <h3>Library permissions</h3>
                      <div className="choices">
                        {libraryActions.map((k) => (
                          <label key={k}>
                            <input
                              type="checkbox"
                              checked={actions.includes(k)}
                              onChange={() => selectDuty(k)}
                            />
                            {actionLabels[k]}
                          </label>
                        ))}
                      </div>
                      <p className="muted">
                        Every book action requires catalog access. Removing catalog access clears
                        these duties for this branch.
                      </p>
                    </>
                  )
                )}
                <div className="sep" />
                <button className="linker" onClick={() => go(3)}>
                  Review changes →
                </button>
              </>
            )}
            {page === 3 && (
              <>
                {head("Review access", status)}
                {panel && quote.changed && <RateSummary panel={panel} draft={pricing} />}
                {usage && capacity && !capacity.issue && (capacity.changed || quote.offer) && (
                  <StorageReview usage={usage} preview={capacity} />
                )}
                {saved && (
                  <p className="soft" role="status">
                    Plan saved for {data.name} · Version {version}
                  </p>
                )}
                {diff("Features", base.features, features, featureName)}
                {diff("Role types", base.roles, roles, roleName)}
                <AccessReview draft={draft} base={base} catalog={catalog} />
                {dutyChanges.map((key) => (
                  <div key={key}>
                    {diff(
                      dutyLabel(key),
                      base.duties.find((d) => dutyKey(d) === key)?.actions ?? [],
                      duties.find((d) => dutyKey(d) === key)?.actions ?? [],
                      (k) => actionLabels[k] ?? k,
                    )}
                  </div>
                ))}
                {!!affected.length && (
                  <div className="soft">
                    Assignments losing role access ·{" "}
                    {affected.map((r) => r.name + " (" + r.accounts + ")").join(", ")}. Restoring
                    the role will restore access to active assignments.
                  </div>
                )}
                <div className="sep" />
                <h3>Available roles</h3>
                <div className="inline">
                  {roles.map((k) => (
                    <span key={k} className="chip">
                      {roleName(k)}
                    </span>
                  ))}
                </div>
                <h3>Selected features</h3>
                <div className="inline">
                  {features.length
                    ? features.map((k) => (
                        <span key={k} className="chip">
                          {featureName(k)}
                        </span>
                      ))
                    : "None"}
                </div>
                {features.includes("library") && !roles.includes("LIBRARIAN") && !duties.length && (
                  <p className="soft">No Librarian role or extra teacher duty selected.</p>
                )}
                <p className="muted">
                  This plan applies only to {data.name}.{" "}
                  {quote.changed
                    ? "Review the price and subscription changes above. Saving does not collect payment."
                    : "The agreed subscription rate stays unchanged."}
                </p>
                {data.editable && (!version || changed) && (
                  <>
                    <label className="field">
                      Reason for change
                      <input
                        value={reason}
                        minLength={5}
                        maxLength={500}
                        placeholder="Enter at least 5 characters"
                        onChange={(e) => setReason(e.target.value)}
                      />
                    </label>
                    <label className="confirm">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />
                      I reviewed access for {data.name} and confirm these changes.
                    </label>
                    {error && <p role="alert">{error}</p>}
                    <button
                      className="primary"
                      disabled={!!issue || !confirmed || reason.trim().length < 5 || pending}
                      onClick={save}
                    >
                      {pending ? "Saving…" : "Save custom plan"}
                    </button>
                  </>
                )}
              </>
            )}
          </section>
          <div className="aside">
            <section className="panel">
              {head("Plan summary", status)}
              <div className="stats" aria-live="polite">
                <div>
                  <strong>{features.length}</strong>
                  <span className="aux">Features</span>
                </div>
                <div>
                  <strong>
                    {roles.length} / {catalog.roles.length}
                  </strong>
                  <span className="aux">Role types</span>
                </div>
              </div>
              {row("Management & staff", roles.length - portals)}
              {row("Portal roles", portals)}
              {!!draft.responsibilities?.length &&
                row("Additional roles", draft.responsibilities.length)}
              {!!Object.keys(draft.roleLimits ?? {}).length &&
                row("Roles with limits", Object.keys(draft.roleLimits ?? {}).length)}
              {issue && <p role="alert">{issue}</p>}
              <div className="sep" />
              <div className="aux">Active accounts</div>
              {row("Staff logins", counts.staff)}
              {row("Student logins", counts.students)}
              {row("Parent logins", counts.parents)}
              {panel && quote.changed && <RateSummary panel={panel} draft={pricing} />}
              {page < 3 && (
                <button className="primary" onClick={() => go(page + 1)}>
                  Next · {pages[page + 1]} →
                </button>
              )}
              {changed && (
                <button
                  className="linker"
                  onClick={() => {
                    setPricing(emptyPricing());
                    setStorage(storageDraft(usage?.terms));
                    update(base, "current");
                    setReason("");
                  }}
                >
                  Reset changes
                </button>
              )}
            </section>
            <section className="panel">
              <h2>Library duty</h2>
              {missing ? (
                <p className="muted">{missing}</p>
              ) : (
                person && (
                  <>
                    <Person person={person} />
                    <div className="inline">
                      {actions.length
                        ? actions.map((k) => (
                            <span key={k} className="chip">
                              {actionLabels[k]}
                            </span>
                          ))
                        : "No extra duties selected"}
                    </div>
                  </>
                )
              )}
              <p className="muted">Librarian role · {roles.includes("LIBRARIAN") ? "On" : "Off"}</p>
              <button className="linker" onClick={() => go(2)}>
                Edit duties →
              </button>
            </section>
          </div>
        </div>
      </fieldset>
    </div>
  );
}
