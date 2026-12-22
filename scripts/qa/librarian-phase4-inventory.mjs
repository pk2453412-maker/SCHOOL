import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { relative, resolve, sep } from "node:path";

const root = process.cwd();
const output = resolve(root, "docs/librarian-portal-v2/phase-4");
const require = createRequire(import.meta.url);
const ts = require("typescript");
const routeInventory = JSON.parse(await readFile(resolve(root, "docs/qa/ROUTE_INVENTORY.json"), "utf8"));
const routes = routeInventory.routes.filter(
  (route) => route.route.startsWith("/portal/library") || route.route.includes("/school/library"),
);
const webPages = routes.filter((route) => route.kind === "PAGE" && route.route.startsWith("/portal/library"));
const apiRoutes = routes.filter((route) => route.kind === "API" && route.route.includes("/school/library"));
const knownUnitEvidence = "Phase 4 focused Vitest profile: 8 files, 49 tests passed. This does not demonstrate route or API behavior.";

function csv(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function makeCsv(headers, records) {
  return [headers, ...records].map((row) => row.map(csv).join(",")).join("\r\n") + "\r\n";
}

async function sourceFiles(directory) {
  const absolute = resolve(root, directory);
  const entries = await readdir(absolute, { withFileTypes: true }).catch(() => []);
  const files = [];
  for (const entry of entries) {
    const path = resolve(absolute, entry.name);
    if (entry.isDirectory()) files.push(...(await sourceFiles(relative(root, path))));
    else if (/\.(?:tsx|jsx)$/.test(entry.name)) files.push(path);
  }
  return files;
}

function attr(opening, name) {
  const found = opening.attributes.properties.find(
    (item) => ts.isJsxAttribute(item) && item.name.getText() === name,
  );
  if (!found?.initializer) return "";
  return ts.isStringLiteral(found.initializer)
    ? found.initializer.text
    : found.initializer.getText().replace(/^\{|\}$/g, "").slice(0, 120);
}

function literalChildren(node) {
  if (ts.isJsxText(node)) return node.text.replace(/\s+/g, " ").trim();
  if (ts.isJsxExpression(node)) return "";
  if (ts.isJsxElement(node)) return node.children.map(literalChildren).filter(Boolean).join(" ");
  if (ts.isJsxSelfClosingElement(node)) return "";
  if (ts.isStringLiteral(node)) return node.text;
  return "";
}

function routeForSource(source) {
  const path = relative(root, source).replaceAll("\\", "/");
  const view = path.match(/views\/(?:LibrarianDashboard|Library)([A-Za-z]+)?View\.tsx$/)?.[1];
  if (path.includes("apps/web/src/features/librarian-portal/views/LibrarianDashboardView")) return "/portal/library";
  if (view) {
    if (view === "BookDetail") return "/portal/library/catalog/:titleId";
    const key = view.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replace(/^-/, "");
    const mappings = { acquisition: "acquisition", barcodes: "barcodes", categories: "categories", fines: "fines", locations: "locations", "lost-damaged": "lost-damaged", overdue: "overdue", reports: "reports", "stock-verification": "stock-verification" };
    if (mappings[key]) return "/portal/library/" + mappings[key];
  }
  if (path.endsWith("/LibraryPortalSections.tsx")) return "/portal/library/catalog|copies|members|issue|returns|reservations|policies";
  if (path.includes("apps/mobile/app/(librarian)/")) {
    const sub = path.split("apps/mobile/app/(librarian)/")[1].replace(/\.tsx$/, "");
    return sub === "index" ? "/(librarian)" : "/(librarian)/" + sub.replace(/\/index$/, "");
  }
  if (path.includes("apps/mobile/src/features/librarian/LibraryScanner")) return "/(librarian)/scan";
  if (path.includes("apps/mobile/src/features/operations/library-desk")) return "/(librarian)";
  return "SHARED LIBRARIAN COMPONENT";
}

function controlsIn(source, kind) {
  const text = require("node:fs").readFileSync(source, "utf8");
  const file = ts.createSourceFile(source, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const controls = [];
  const recognized = new Set([
    "a", "button", "form", "input", "select", "textarea", "Button", "IconButton", "Link",
    "Pressable", "TouchableOpacity", "TouchableHighlight", "TextInput", "Checkbox", "Switch",
  ]);
  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText();
      const events = ["onClick", "onPress", "onSubmit", "onChange", "onValueChange"]
        .filter((name) => node.attributes.properties.some((item) => ts.isJsxAttribute(item) && item.name.getText() === name));
      const isForm = tag === "form" && events.includes("onSubmit");
      if (recognized.has(tag) && (tag !== "a" || attr(node, "href")) || isForm || events.length) {
        let textLabel = "";
        if (ts.isJsxOpeningElement(node)) {
          const parent = node.parent;
          if (ts.isJsxElement(parent)) textLabel = parent.children.map(literalChildren).filter(Boolean).join(" ").slice(0, 120);
        }
        const label = attr(node, "aria-label") || attr(node, "title") || attr(node, "placeholder") || textLabel || tag;
        const pos = file.getLineAndCharacterOfPosition(node.getStart(file));
        controls.push({
          id: `${kind.toUpperCase()}-CONTROL:${routeForSource(source)}:${pos.line + 1}:${tag}`,
          platform: kind,
          route: routeForSource(source),
          source: relative(root, source).replaceAll("\\", "/"),
          line: pos.line + 1,
          element: tag,
          label,
          behavior: events.join("/") || (tag === "a" || tag === "Link" ? `navigate to ${attr(node, "href")}` : "native control action"),
          status: "NOT_TESTED",
          evidence: "Source-discovered control only; authenticated interaction execution is blocked by isolated QA Docker service startup.",
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return controls;
}

const sourceGroups = [
  ["WEB", await sourceFiles("apps/web/src/features/librarian-portal")],
  ["WEB", [resolve(root, "apps/web/src/features/library/LibraryPortalSections.tsx")]],
  ["MOBILE", await sourceFiles("apps/mobile/app/(librarian)")],
  ["MOBILE", await sourceFiles("apps/mobile/src/features/librarian")],
  ["MOBILE", [resolve(root, "apps/mobile/src/features/operations/library-desk.tsx")]],
];
const controls = sourceGroups.flatMap(([kind, files]) =>
  files.filter((file) => require("node:fs").existsSync(file)).flatMap((file) => controlsIn(file, kind)),
);

const featureRows = routes.map((route) => {
  const surface = route.kind === "PAGE" ? "WEBSITE" : "API";
  const identifier = `${surface}:${route.route}`;
  return [identifier, route.route, surface, route.kind === "PAGE" ? "LIBRARIAN" : "Server permission applies; role-level outcome NOT TESTED", route.sourceFile, route.methods.join(" "), route.kind === "PAGE" ? "Authenticated browser smoke with fictional Librarian account" : "Authenticated API schema, authorization, and persistence tests", "BLOCKED", route.kind === "PAGE" ? "Source page discovered; no current authenticated route visit." : "Source handler discovered; no current authenticated API request.", "Authenticated browser/API testing requires QA PostgreSQL and Redis, currently unavailable because Docker Desktop Engine did not start."];
});
const businessFeatures = [
  ["LIBRARY-DASHBOARD", "dashboard metrics", "overview, local calendar boundaries", "PARTIALLY_TESTED", "49-test Phase 4 profile; school timezone unit test"],
  ["LIBRARY-CATALOG", "book catalog and editions", "ISBN, duplicate matching, title and edition", "PARTIALLY_TESTED", "catalog domain tests; no database persistence session"],
  ["LIBRARY-COPIES", "physical copies and locations", "status, shelf, accession and barcode", "PARTIALLY_TESTED", "copy schema and barcode domain tests"],
  ["LIBRARY-BARCODE", "barcode labels", "Code 128 encode/decode and PDF label generation", "PARTIALLY_TESTED", "unit PDF test; six historical sample labels decoded, printer/camera unavailable"],
  ["LIBRARY-MEMBERS", "student and staff memberships", "ERP identity and borrowing eligibility", "PARTIALLY_TESTED", "member schema and reader integration history; no live ERP retest"],
  ["LIBRARY-CIRCULATION", "issue, return and renew", "loan rules, return condition and idempotency", "PARTIALLY_TESTED", "domain tests and existing isolated integration report; no new live integration"],
  ["LIBRARY-RESERVATIONS", "reservation queue", "eligibility, cancellation, renew blocking", "PARTIALLY_TESTED", "reservation schema and renewal policy unit tests"],
  ["LIBRARY-FINES", "fines and accountant integration", "quote-only estimates, approved ledger settlement", "REVIEW_REQUIRED", "posted Accountant ledger workflow is not implemented in current library service"],
  ["LIBRARY-ACQUISITION", "acquisition and receiving", "received quantity, copy creation and history", "PARTIALLY_TESTED", "existing isolated history evidence, database now unavailable"],
  ["LIBRARY-STOCK", "stock verification", "session, observations, discrepancies and history", "PARTIALLY_TESTED", "existing isolated history evidence, database now unavailable"],
  ["LIBRARY-LOST-DAMAGED", "lost and damaged items", "state changes, history and charge approval", "PARTIALLY_TESTED", "existing isolated status checks, no new API retest"],
  ["LIBRARY-DIGITAL", "dedicated library digital resources", "library-owned resource lifecycle", "NOT_IMPLEMENTED", "No separate digital library repository; existing LMS access is documented separately"],
  ["LIBRARY-REPORTS", "reports and exports", "inventory, circulation, CSV and PDF", "PARTIALLY_TESTED", "PDF/CSV unit tests, no fresh HTTP report read-back"],
  ["LIBRARY-PORTAL-INTEGRATION", "student and parent portals", "membership scope, due dates, return state", "BLOCKED", "connected ERP read-back needs isolated database and authenticated school sessions"],
  ["LIBRARY-MOBILE", "dedicated Librarian mobile workspace", "routing, catalog, circulation and scan input", "PARTIALLY_TESTED", "focused profile includes mobile librarian unit files; device/API validation blocked"],
  ["LIBRARY-ANDROID", "native Android camera workspace", "signed build, installation and camera", "BLOCKED", "No Android SDK, ADB, emulator or installed application was found"],
  ["LIBRARY-IPHONE-PWA", "school PWA", "manifest and mobile browser runtime", "BLOCKED", "No authenticated web server or physical Safari device was available"],
  ["LIBRARY-SUPPORT", "employee self-service and notifications", "role-specific navigation and private employee controls", "PARTIALLY_TESTED", "source/UI unit coverage; no current authenticated browser execution"],
];
for (const [id, module, expected, status, evidence] of businessFeatures) {
  featureRows.push([id, module, "WEBSITE + MOBILE + ERP", "Librarian; connected roles where applicable", "Existing implementation as indexed in phase-2/3 docs", expected, "Domain, UI and connected ERP tests as applicable", status, evidence, status === "BLOCKED" ? "See phase-4 report for environment and device blockers." : "See phase-4 functional and regression reports."]);
}

const webRouteRows = webPages.map((route) => ["WEB-ROUTE:" + route.route, route.route, route.sourceFile, "LIBRARIAN", "Dedicated Library Desk route", "BLOCKED", "No authenticated route smoke due to unavailable isolated QA database and Redis."]);
webRouteRows.push(...controls.filter((control) => control.platform === "WEB").map((control) => [control.id, control.route, `${control.source}:${control.line}`, "LIBRARIAN or connected school role", `${control.element} “${control.label}” (${control.behavior})`, control.status, control.evidence]));

const mobileFiles = sourceGroups.filter(([kind]) => kind === "MOBILE").flatMap(([, files]) => files).filter((file) => require("node:fs").existsSync(file));
const mobileRoutes = mobileFiles.filter((file) => file.includes(`${sep}app${sep}(librarian)`) && !file.endsWith(`${sep}_layout.tsx`)).map((file) => {
  const path = relative(root, file).replaceAll("\\", "/").split("apps/mobile/app/(librarian)/")[1].replace(/\.tsx$/, "");
  return ["MOBILE-ROUTE:/(librarian)/" + path, path, relative(root, file).replaceAll("\\", "/"), "LIBRARIAN", "Expo Router screen discovered in source", "PARTIALLY_TESTED", "Focused librarian mobile Vitest assertions passed; no native installation or authenticated backend run."];
});
mobileRoutes.push(...controls.filter((control) => control.platform === "MOBILE").map((control) => [control.id, control.route, `${control.source}:${control.line}`, "LIBRARIAN", `${control.element} “${control.label}” (${control.behavior})`, control.status, control.evidence]));

await mkdir(output, { recursive: true });
await Promise.all([
  writeFile(resolve(output, "02_COMPLETE_FEATURE_INVENTORY.csv"), makeCsv(["Feature ID", "Feature", "Platform", "Intended roles", "Source", "Expected behavior or HTTP methods", "Test method", "Actual status", "Evidence", "Limitation"], featureRows), "utf8"),
  writeFile(resolve(output, "03_WEBSITE_ROUTE_AND_CONTROL_MATRIX.csv"), makeCsv(["Stable ID", "Route", "Source file or line", "Role", "Observed control/expected behavior", "Status", "Evidence"], webRouteRows), "utf8"),
  writeFile(resolve(output, "04_MOBILE_ROUTE_AND_CONTROL_MATRIX.csv"), makeCsv(["Stable ID", "Screen", "Source file or line", "Role", "Observed control/expected behavior", "Status", "Evidence"], mobileRoutes), "utf8"),
]);
console.log(JSON.stringify({
  websiteRoutes: webPages.length,
  apiRoutes: apiRoutes.length,
  mobileScreens: mobileRoutes.filter((row) => row[0].startsWith("MOBILE-ROUTE:")).length,
  controlsDiscovered: controls.length,
  websiteControls: controls.filter((control) => control.platform === "WEB").length,
  mobileControls: controls.filter((control) => control.platform === "MOBILE").length,
  inventoryRows: featureRows.length,
}, null, 2));
