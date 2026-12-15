import { existsSync, readFileSync, writeFileSync } from "node:fs";

const origin = process.argv[2] ?? "http://localhost:3102";
const sitemap = await fetch(origin + "/sitemap.xml");
if (!sitemap.ok) throw new Error(`Sitemap: HTTP ${sitemap.status}`);
const xml = await sitemap.text();
const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname);
if (!paths.length) throw new Error("Sitemap contains no URLs");
const browserEvidencePath = "docs/marketing/image-review/landmarks/results.json";
const browserEvidence = existsSync(browserEvidencePath)
  ? JSON.parse(readFileSync(browserEvidencePath, "utf8")).results
  : [];
const results = [];
const links = new Set();
const previewLinks = new Set();
const samplePaths = new Set(["/academics", "/admissions", "/facilities", "/gallery", "/mandatory-disclosure"]);
let next = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (next < paths.length) {
    const path = paths[next++];
    try {
      const response = await fetch(origin + path);
      const html = await response.text();
      for (const match of html.matchAll(/<a\b[^>]*\shref="(\/(?!\/)[^"]*)"/g)) {
        const url = new URL(match[1].replaceAll("&amp;", "&"), origin);
        // These are links inside the isolated school preview. Its click handler
        // changes the preview page rather than navigating the marketing site.
        if (path.startsWith("/templates/") && samplePaths.has(url.pathname)) {
          previewLinks.add(url.pathname);
          continue;
        }
        if (!url.pathname.startsWith("/_next/") && !url.pathname.startsWith("/api/") &&
            !/\.[a-z0-9]+$/i.test(url.pathname)) links.add(url.pathname + url.search);
      }
      const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/)?.[1] ??
        html.match(/<link[^>]+href="([^"]+)"[^>]+rel="canonical"/)?.[1];
      const main = (html.match(/<main(?:\s|>)/g) ?? []).length;
      const h1 = (html.match(/<h1(?:\s|>)/g) ?? []).length;
      const hydrated = main === 0 || h1 === 0 ? browserEvidence.find(r => r.route === path) : null;
      results.push({ path, status: response.status, title: !!html.match(/<title>[^<]+<\/title>/),
        canonical: canonical ?? null, serverMain: main, serverH1: h1,
        browserLandmarks: hydrated ? { main: hydrated.main, h1: hydrated.h1 } : null,
        main: hydrated?.main ?? main, h1: hydrated?.h1 ?? h1 });
    } catch (error) {
      results.push({ path, error: String(error) });
    }
  }
}));
results.sort((a, b) => a.path.localeCompare(b.path));
const failures = results.filter(r => r.status !== 200 || !r.title || !r.canonical || r.main !== 1 || !r.h1);
const robots = await fetch(origin + "/robots.txt");
const linkResults = [];
const destinations = [...links];
next = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (next < destinations.length) {
    const path = destinations[next++];
    try {
      const response = await fetch(origin + path, { redirect: "manual" });
      linkResults.push({ path, status: response.status });
      await response.body?.cancel();
    } catch (error) {
      linkResults.push({ path, error: String(error) });
    }
  }
}));
linkResults.sort((a, b) => a.path.localeCompare(b.path));
const brokenLinks = linkResults.filter(r => !r.status || r.status >= 400);
writeFileSync("docs/marketing/image-review/route-audit.json", JSON.stringify({ origin, robotsStatus: robots.status, results, failures, linkResults, brokenLinks, previewLinks: [...previewLinks].sort() }, null, 2));
console.log(JSON.stringify({ routes: results.length, links: linkResults.length, previewLinks: previewLinks.size, robotsStatus: robots.status, failures, brokenLinks }, null, 2));
if (failures.length || brokenLinks.length || !robots.ok) process.exitCode = 1;
