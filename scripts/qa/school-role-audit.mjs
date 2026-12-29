// Offline inventory of shipped templates. Does not initialize an application or a database.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { defaultRoleTemplates } from "../../packages/permissions/src/registry/role-registry.ts";
import { permissionRegistry } from "../../packages/permissions/src/registry/permission-registry.ts";
import { evaluateAuthorization } from "../../packages/permissions/src/engine/policy-evaluator.ts";
import {
  erpModuleRegistry,
  evaluateERPModuleAccess,
} from "../../apps/web/src/features/navigation/erp-module-registry.ts";
import {
  ALL_12_TARGET_ROLES,
  isFeatureModuleEnabled,
} from "../../apps/mobile/src/features/workspace/role-registry.ts";

const root = new URL("../../", import.meta.url);
const out = new URL("artifacts/qa/school-role-audit/", root);
const read = (file) => readFileSync(new URL(file, root), "utf8");
const unique = (list) => [...new Set(list)].sort();
const count = (items, fn) => items.filter(fn).length;
const school = permissionRegistry.filter((p) => p.contexts.includes("SCHOOL"));
const byKey = new Map(school.map((p) => [p.key, p]));
const templates = defaultRoleTemplates.filter((r) => r.context === "SCHOOL");
assert.equal(byKey.size, school.length);
assert.equal(unique(templates.map((r) => r.key)).length, templates.length);

// Read literal data only. Importing the seed or mobile store would start unrelated runtime code.
function initializer(path, name) {
  const file = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true);
  const decl = file.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => [...s.declarationList.declarations])
    .find((d) => d.name.getText() === name);
  assert(decl?.initializer, "Missing " + name);
  return ts.isAsExpression(decl.initializer) ? decl.initializer.expression : decl.initializer;
}
function literals(node) {
  assert(ts.isArrayLiteralExpression(node));
  return node.elements.map((item) => {
    assert(ts.isStringLiteral(item));
    return item.text;
  });
}
const seed = initializer("packages/database/prisma/seed.ts", "featureDefinitions");
const catalog = Object.fromEntries(seed.elements.map(literals));
const capabilities = initializer(
  "apps/mobile/src/permissions/role-capabilities.ts",
  "SCHOOL_ROLE_CAPABILITY_MATRIX",
);
const mobile = new Map(
  capabilities.properties.map((entry) => {
    const row = Object.fromEntries(
      entry.initializer.properties.map((p) => [p.name.getText(), p.initializer]),
    );
    return [
      row.roleKey.text,
      {
        family: row.workspaceFamily.text,
        dashboard: row.authorizedDashboard.text,
        modules: literals(row.authorizedModules),
      },
    ];
  }),
);
const webAddOns = unique(
  [
    ...read("apps/web/src/server/school/website-entitlements.ts").matchAll(
      /planFeatures\.has\("([^"]+)"\)/g,
    ),
  ]
    .map((m) => m[1])
    .filter((k) => !catalog[k]),
);
const keys = unique(
  [
    ...Object.keys(catalog),
    ...school.map((p) => p.featureKey),
    ...erpModuleRegistry.map((m) => m.featureKey),
    ...webAddOns,
  ].filter(Boolean),
);
const implemented = (p) => p.status === "IMPLEMENTED";
const stats = { policyChecks: 0, webChecks: 0, mobileChecks: 0 };
function checkPermission(p, scope) {
  const grant = {
    permissionKey: p.key,
    scopes: [scope],
    schoolId: "a",
    branchId: scope === "BRANCH" ? "east" : null,
    restrictedResourceIds: [],
  };
  const resource = {
    schoolId: "a",
    branchId: "east",
    ownerMembershipId: "user",
    linkedMembershipIds: ["user"],
    assignedMembershipIds: ["user"],
  };
  const subject = {
    authenticated: true,
    accountActive: true,
    membershipActive: true,
    schoolActive: true,
    schoolId: "a",
    membershipId: "user",
    context: "SCHOOL",
    twoFactorVerified: true,
    twoFactorRequired: false,
    grants: [grant],
    denies: [],
  };
  const request = {
    permission: p.key,
    permissionDefinition: p,
    subject,
    policyVersion: 1,
    requestId: "audit",
    resourcePolicyVerified: true,
    resource,
    featureEnabled: true,
  };
  function check(expected, changes = {}) {
    assert.equal(
      evaluateAuthorization({ ...request, ...changes }).reason,
      expected,
      p.key + " " + scope + " " + expected,
    );
    stats.policyChecks++;
  }
  if (!implemented(p)) return check("permission_not_implemented");
  check("allowed");
  check("scope_denied", { resource: { ...resource, schoolId: "b" } });
  check("explicit_deny", { subject: { ...subject, denies: [grant] } });
  if (scope === "BRANCH") check("scope_denied", { resource: { ...resource, branchId: "west" } });
  if (p.featureKey) check("feature_disabled", { featureEnabled: false });
}
const roles = templates.map((t) => {
  const grants = t.permissions.map((g) => {
    const p = byKey.get(g.permissionKey);
    assert(p, "Unknown school permission " + g.permissionKey);
    for (const scope of g.scopes) {
      assert(p.allowedScopes.includes(scope), t.key + " " + p.key + " " + scope);
      checkPermission(p, scope);
    }
    return {
      key: p.key,
      status: p.status,
      feature: p.featureKey ?? "",
      scopes: g.scopes,
      risk: p.risk,
      delegable: p.delegable,
    };
  });
  const active = grants.filter(implemented);
  assert.equal(unique(grants.map((g) => g.key)).length, grants.length, t.key + " duplicate grant");
  const spec = ALL_12_TARGET_ROLES.find((s) => s.roleKey === t.key);
  const scopes = unique(active.flatMap((g) => g.scopes));
  return {
    name: t.displayName,
    key: t.key,
    mobile: mobile.get(t.key) ?? null,
    mobileRequiredModule: spec?.requiredModule ?? "",
    twoFactor: t.requiresTwoFactor,
    scopes,
    implemented: active.length,
    planned: grants.length - active.length,
    unmapped: count(active, (g) => !g.feature),
    features: unique(active.map((g) => g.feature).filter(Boolean)),
    grants,
  };
});
const featureRows = keys.map((key) => {
  const perms = school.filter((p) => p.featureKey === key);
  return {
    key,
    name: catalog[key] ?? key,
    seeded: Boolean(catalog[key]),
    websiteAddOn: webAddOns.includes(key),
    implemented: count(perms, implemented),
    planned: count(perms, (p) => !implemented(p)),
    webEntries: count(erpModuleRegistry, (m) => m.featureKey === key),
    roles: roles.filter((r) => r.features.includes(key)).map((r) => r.name),
  };
});
const nav = erpModuleRegistry.map((m) => {
  const context = {
    schoolStatus: "ACTIVE",
    roleKeys: new Set(roles.map((r) => r.key)),
    permissions: new Set(m.requiredPermissions),
    enabledFeatures: new Set(keys),
  };
  const enabled = evaluateERPModuleAccess(m, context).accessible;
  if (m.featureKey && enabled) {
    context.enabledFeatures.delete(m.featureKey);
    assert.equal(evaluateERPModuleAccess(m, context).accessible, false, m.key);
    stats.webChecks++;
  }
  return {
    key: m.key,
    route: m.route,
    status: m.implementationStatus,
    feature: m.featureKey ?? "",
    mode: m.permissionMode ?? "ALL",
    permissions: m.requiredPermissions,
    permissionFeatures: unique(
      m.requiredPermissions.map((k) => byKey.get(k)?.featureKey).filter(Boolean),
    ),
    unknown: m.requiredPermissions.filter((k) => !byKey.has(k)),
  };
});
for (const key of keys) {
  for (const selected of [[], [key]]) {
    assert.equal(
      isFeatureModuleEnabled({ capabilities: { enabledFeatures: selected } }, key),
      selected.includes(key),
    );
    stats.mobileChecks++;
  }
}
const assigned = new Set(roles.flatMap((r) => r.grants.map((p) => p.key)));
Object.assign(stats, {
  schoolRoles: roles.length,
  mobileMissing: roles.filter((r) => !r.mobile).map((r) => r.key),
  schoolPermissions: school.length,
  implemented: count(school, implemented),
  planned: count(school, (p) => !implemented(p)),
  implementedWithoutFeature: count(school, (p) => implemented(p) && !p.featureKey),
  unassignedImplemented: count(school, (p) => implemented(p) && !assigned.has(p.key)),
  grants: roles.flatMap((r) => r.grants).length,
  plannedGrants: roles.reduce((n, r) => n + r.planned, 0),
  rolesWithPlanned: count(roles, (r) => r.planned > 0),
  seeded: Object.keys(catalog).length,
  permissionFeatures: unique(school.map((p) => p.featureKey).filter(Boolean)).length,
  missingFromSeed: featureRows.filter((f) => !f.seeded && !f.websiteAddOn).map((f) => f.key),
  webAddOns,
  nav: nav.length,
  rolesWithPersonalScope: count(roles, (r) =>
    r.grants.some(
      (g) => implemented(g) && g.scopes.every((s) => !["SCHOOL", "BRANCH"].includes(s)),
    ),
  ),
});
mkdirSync(out, { recursive: true });
const write = (name, data) => writeFileSync(new URL(name, out), data);
function csv(name, rows) {
  const cols = Object.keys(rows[0]);
  const quote = (x) =>
    '"' + String(Array.isArray(x) ? x.join(" | ") : (x ?? "")).replaceAll('"', '""') + '"';
  write(
    name,
    "\uFEFF" +
      [cols, ...rows.map((row) => cols.map((col) => row[col]))]
        .map((row) => row.map(quote).join(","))
        .join("\r\n") +
      "\r\n",
  );
}
csv(
  "roles.csv",
  roles.map(({ grants, mobile, ...r }) => ({
    ...r,
    appDashboard: mobile?.dashboard,
    appFamily: mobile?.family,
    appModules: mobile?.modules,
  })),
);
csv(
  "role-permissions.csv",
  roles.flatMap((r) => r.grants.map((g) => ({ role: r.key, ...g }))),
);
csv(
  "permissions.csv",
  school.map((p) => ({
    permission: p.key,
    status: p.status,
    feature: p.featureKey,
    allowedScopes: p.allowedScopes,
    risk: p.risk,
    delegable: p.delegable,
    templates: roles.filter((r) => r.grants.some((g) => g.key === p.key)).map((r) => r.key),
  })),
);
csv("features.csv", featureRows);
csv("web-pwa.csv", nav);
const data = { stats, roles, features: featureRows };
write("audit.json", JSON.stringify(data, null, 2) + "\n");
const viewer = read("scripts/qa/school-role-audit.html");
write(
  "index.html",
  viewer.replace("<!--AUDIT_DATA-->", () => JSON.stringify(data).replaceAll("<", "\\u003c")),
);
console.log(JSON.stringify(stats, null, 2));
