"use client";
import { useState } from "react";
import type { PlanRole, Responsibility, Selection } from "@arclivo/database/school-plan";
import { roleAvailable, seatUsage, type Catalog } from "./school-plan";

type Props = { draft: Selection; catalog: Catalog; update: (next: Selection) => void };
const label = (catalog: Catalog, key: string) =>
  catalog.roles.find((r) => r.key === key)?.name ?? key;
const staffKey = (p: { membershipId: string; branchId: string }) =>
  p.membershipId + "/" + p.branchId;
function RoleEditor({
  draft,
  catalog,
  update,
  close,
  role,
}: { role?: PlanRole; close: () => void } & Props) {
  const [name, setName] = useState(role?.name ?? "");
  const [permissions, setPermissions] = useState(role?.permissions ?? []);
  const choices = (catalog.permissions ?? []).filter((p) => draft.features.includes(p.feature));
  const modules = catalog.features.filter((f) => choices.some((p) => p.feature === f.key));
  const [feature, setFeature] = useState(
    choices.find((p) => permissions.includes(p.key))?.feature ?? modules[0]?.key,
  );
  const normalized = name.trim();
  const duplicate = catalog.roles.some(
    (r) => r.key !== role?.id && r.name.toLowerCase() === normalized.toLowerCase(),
  );
  const unavailable = permissions.filter((k) => !choices.some((p) => p.key === k));
  function toggle(key: string) {
    const group = key.slice(0, key.lastIndexOf(".") + 1);
    const view = group + "view";
    if (permissions.includes(key)) {
      setPermissions(
        permissions.filter(
          (k) => k !== key && !(key === view && k.slice(0, k.lastIndexOf(".") + 1) === group),
        ),
      );
    } else {
      setPermissions([
        ...new Set([...permissions, ...(choices.some((p) => p.key === view) ? [view] : []), key]),
      ]);
    }
  }
  function apply() {
    const id = role?.id ?? crypto.randomUUID();
    const next = { id, name: normalized, permissions };
    update({
      ...draft,
      roles: [...new Set([...draft.roles, id])],
      customRoles: [...(draft.customRoles ?? []).filter((r) => r.id !== id), next],
    });
    close();
  }
  return (
    <div className="role-editor">
      <div className="line">
        <h2>{role ? "Edit custom role" : "New custom role"}</h2>
        <button className="linker" onClick={close}>
          Cancel
        </button>
      </div>
      <label className="field">
        Role name
        <input
          maxLength={80}
          placeholder="e.g. Circulation assistant"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {duplicate && <p role="alert">Choose a unique name for this school.</p>}
      {modules.length ? (
        <>
          <label className="field">
            Feature
            <select value={feature} onChange={(e) => setFeature(e.target.value)}>
              {modules.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <h3>Branch permissions · {permissions.length} selected</h3>
          <div className="choices">
            {choices
              .filter((p) => p.feature === feature)
              .map((p) => (
                <label key={p.key}>
                  <input
                    type="checkbox"
                    checked={permissions.includes(p.key)}
                    onChange={() => toggle(p.key)}
                  />
                  {p.name}
                </label>
              ))}
          </div>
          <p className="muted">
            Select actions across features. Required view access is included automatically. Changes
            apply to everyone using this role.
          </p>
        </>
      ) : (
        <p className="soft">Enable a feature with available branch permissions first.</p>
      )}
      {!!unavailable.length && (
        <div className="soft">
          Unavailable permissions · {unavailable.join(", ")}{" "}
          <button
            className="linker"
            onClick={() => setPermissions(permissions.filter((k) => !unavailable.includes(k)))}
          >
            Remove unavailable actions
          </button>
        </div>
      )}
      <button
        className="primary"
        disabled={normalized.length < 2 || duplicate || !permissions.length || !!unavailable.length}
        onClick={apply}
      >
        {role ? "Update role in draft" : "Add role to draft"}
      </button>
    </div>
  );
}

export function RoleControls(props: Props & { base: Selection }) {
  const { draft, catalog, update } = props;
  const [editor, setEditor] = useState<string>();
  const [limits, setLimits] = useState(false);
  const usage = seatUsage(draft, catalog);
  const custom = draft.customRoles ?? [];
  const available = (id: string) =>
    catalog.roles.some((r) => r.key === id && roleAvailable(r, draft.features));
  function discard(id: string) {
    const roleLimits = { ...draft.roleLimits };
    delete roleLimits[id];
    update({
      ...draft,
      roleLimits,
      roles: draft.roles.filter((k) => k !== id),
      customRoles: custom.filter((r) => r.id !== id),
    });
    setEditor(undefined);
  }
  const caps = draft.roleLimits ?? {};
  function limit(key: string, value: string) {
    const roleLimits = { ...caps };
    if (value === "") delete roleLimits[key];
    else roleLimits[key] = Number(value);
    update({ ...draft, roleLimits });
  }
  return (
    <>
      <div className="role-tools inline">
        <button
          onClick={() => {
            setEditor("new");
            setLimits(false);
          }}
        >
          + Custom role
        </button>
        <button
          aria-expanded={limits}
          onClick={() => {
            setLimits(!limits);
            setEditor(undefined);
          }}
        >
          User limits · {Object.keys(caps).length}
        </button>
        {catalog.customRoleLimit != null && (
          <span className="aux">Up to {catalog.customRoleLimit} custom roles</span>
        )}
      </div>
      {editor && (
        <RoleEditor
          key={editor}
          {...props}
          role={custom.find((r) => r.id === editor)}
          close={() => setEditor(undefined)}
        />
      )}
      {limits && (
        <div className="role-editor">
          <h2>Role-wise user limits</h2>
          <p className="muted">
            Blank means unlimited. Each login counts once per role across branches. Active
            assignments reserve seats until revoked or expired, even if a login is suspended.
          </p>
          {catalog.roles
            .filter((r) => draft.roles.includes(r.key) || caps[r.key] != null)
            .map((r) => (
              <label key={r.key} className="capacity">
                <span>
                  {r.name}
                  <small>
                    {usage.get(r.key)} assigned{!draft.roles.includes(r.key) ? " · Role off" : ""}
                  </small>
                </span>
                <input
                  aria-label={r.name + " user limit"}
                  aria-invalid={(caps[r.key] ?? Infinity) < (usage.get(r.key) ?? 0)}
                  type="number"
                  min={1}
                  max={1000000}
                  step={1}
                  placeholder="Unlimited"
                  value={caps[r.key] ?? ""}
                  onChange={(e) => limit(r.key, e.target.value)}
                />
              </label>
            ))}
        </div>
      )}
      {!!custom.length && (
        <>
          <h3>Custom roles</h3>
          {custom.map((r) => (
            <div className="line custom-item" key={r.id}>
              <label className="inline">
                <input
                  type="checkbox"
                  disabled={!available(r.id)}
                  checked={draft.roles.includes(r.id)}
                  onChange={() =>
                    update({
                      ...draft,
                      roles: draft.roles.includes(r.id)
                        ? draft.roles.filter((k) => k !== r.id)
                        : [...draft.roles, r.id],
                    })
                  }
                />
                <span>
                  {r.name}
                  <small>
                    {available(r.id)
                      ? r.permissions.length + " permissions · " + usage.get(r.id) + " assigned"
                      : "Enable a feature used by this role"}
                  </small>
                </span>
              </label>
              <button
                className="linker"
                aria-label={"Edit " + r.name}
                onClick={() => {
                  setEditor(r.id);
                  setLimits(false);
                }}
              >
                Edit
              </button>
              {!props.base.customRoles?.some((b) => b.id === r.id) && (
                <button
                  className="linker"
                  aria-label={"Discard " + r.name}
                  onClick={() => discard(r.id)}
                >
                  Discard
                </button>
              )}
            </div>
          ))}
        </>
      )}
    </>
  );
}

export function StaffRoles({ draft, catalog, update }: Props) {
  const staff = catalog.staff ?? [];
  const [key, choose] = useState("");
  const person = staff.find((p) => staffKey(p) === key) ?? staff[0];
  const links = draft.responsibilities ?? [];
  const usage = seatUsage(draft, catalog);
  const options = catalog.roles.filter((r) => r.assignable && draft.roles.includes(r.key));
  function toggle(role: string, current?: Responsibility) {
    if (!person) return;
    const { membershipId, branchId } = person;
    const responsibilities = current
      ? links.filter((l) => l.id !== current.id)
      : [...links, { id: crypto.randomUUID(), membershipId, branchId, role }];
    update({ ...draft, responsibilities });
  }
  if (!catalog.staff) return null;
  return (
    <>
      <p className="muted">
        One staff login can carry several roles. Choose the branch where each responsibility
        applies.
      </p>
      {person ? (
        <>
          <label className="field">
            Staff member and branch
            <select value={staffKey(person)} onChange={(e) => choose(e.target.value)}>
              {staff.map((p) => (
                <option key={staffKey(p)} value={staffKey(p)}>
                  {p.name} · {p.branch}
                </option>
              ))}
            </select>
          </label>
          <h3>Additional roles</h3>
          <div className="choices">
            {options.map((r) => {
              const link = links.find((a) => a.role === r.key && staffKey(a) === staffKey(person));
              const active = person.existing.some(
                (a) => a.role === r.key && (!a.branchId || a.branchId === person.branchId),
              );
              const alreadyCounted =
                person.existing.some((a) => a.role === r.key) ||
                links.some((a) => a.role === r.key && a.membershipId === person.membershipId);
              const limit = draft.roleLimits?.[r.key],
                used = usage.get(r.key) ?? 0;
              const hint = active
                ? "Assigned outside this plan"
                : !link && r.requiresTwoFactor && !person.hasTwoFactor
                  ? "Requires two-factor authentication"
                  : !link && !alreadyCounted && limit != null && used >= limit
                    ? "User limit reached"
                    : "";
              return (
                <label key={r.key}>
                  <input
                    type="checkbox"
                    checked={!!link || active}
                    disabled={!!hint}
                    onChange={() => toggle(r.key, link)}
                  />
                  <span>
                    {r.name}
                    <small>
                      {hint ||
                        (limit != null ? used + " / " + limit + " users" : used + " assigned")}
                    </small>
                  </span>
                </label>
              );
            })}
          </div>
          {!options.length && (
            <p className="soft">Select a staff role with branch access under Roles first.</p>
          )}
        </>
      ) : (
        <p className="soft">No active staff with a branch membership.</p>
      )}
      <div className="sep" />
      <h2>Library duty</h2>
    </>
  );
}

export function AccessReview({
  base,
  draft,
  catalog,
}: {
  base: Selection;
  draft: Selection;
  catalog: Catalog;
}) {
  const before = base.responsibilities ?? [],
    after = draft.responsibilities ?? [];
  const keys = [
    ...new Set([...Object.keys(base.roleLimits ?? {}), ...Object.keys(draft.roleLimits ?? {})]),
  ];
  const changes = keys.filter((k) => draft.roleLimits?.[k] !== base.roleLimits?.[k]);
  const removed = before.filter((a) => !after.some((b) => b.id === a.id));
  function assignment(a: Responsibility, action: string) {
    const p = catalog.staff?.find((p) => staffKey(a) === staffKey(p));
    return (
      <p className="muted" key={a.id}>
        {action} · {p ? p.name + " · " + p.branch : "Inactive staff assignment"} ·{" "}
        {label(catalog, a.role)}
      </p>
    );
  }
  return (
    <>
      {!!changes.length && (
        <>
          <h3>User limit changes</h3>
          {changes.map((k) => (
            <p key={k} className="muted">
              {label(catalog, k)} · {base.roleLimits?.[k] ?? "Unlimited"} →{" "}
              {draft.roleLimits?.[k] ?? "Unlimited"}
            </p>
          ))}
        </>
      )}
      {draft.customRoles?.map((r) => {
        const old = base.customRoles?.find((o) => o.id === r.id);
        if (old && JSON.stringify(old) === JSON.stringify(r)) return null;
        return (
          <div key={r.id}>
            <h3>
              {old ? "Updated" : "New"} custom role · {r.name}
            </h3>
            <p className="muted">
              {r.permissions
                .map((k) => catalog.permissions?.find((p) => p.key === k)?.name ?? k)
                .join(", ")}
            </p>
            {old && (
              <p className="muted">
                Previously · {old.name} · {old.permissions.join(", ")}
              </p>
            )}
          </div>
        );
      })}
      {!!(after.length + removed.length) && (
        <>
          <h3>Staff responsibilities</h3>
          {removed.map((a) => assignment(a, "Remove"))}
          {after.map((a) => assignment(a, before.some((b) => b.id === a.id) ? "Keep" : "Add"))}
        </>
      )}
    </>
  );
}
