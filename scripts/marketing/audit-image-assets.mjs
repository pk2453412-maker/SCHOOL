import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const require = createRequire(resolve("apps/web/package.json"));
const sharp = require("sharp");
const root = resolve("apps/web/public/marketing/images");
const manifest = readFileSync("docs/marketing/IMAGE_ASSET_MANIFEST.md", "utf8");
const rows = manifest.split("\n").filter(line => line.startsWith("| [") && line.includes(".webp"));
const walk = dir => readdirSync(dir, { withFileTypes: true })
  .flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
const assets = [];
const failures = [];
for (const file of walk(root).filter(file => file.endsWith(".webp")).sort()) {
  const { width, height, format } = await sharp(file).metadata();
  const bytes = statSync(file).size;
  const row = rows.find(line => line.includes(`[${basename(file)}]`));
  const original = row?.match(/([\d,]+) B/);
  const asset = { file: file.slice(resolve(".").length + 1).replaceAll("\\", "/"),
    width, height, bytes, format, recordedOriginalBytes: original ? Number(original[1].replaceAll(",", "")) : null };
  assets.push(asset);
  if (!row || !row.includes(`${width} × ${height}`) || !row.replaceAll(",", "").includes(`${bytes} B`) || format !== "webp") {
    failures.push(asset);
  }
}
if (assets.length !== rows.length) failures.push({ expectedRows: rows.length, files: assets.length });
const report = { assets, failures,
  totalOptimizedBytes: assets.reduce((sum, a) => sum + a.bytes, 0),
  totalRecordedOriginalBytes: assets.reduce((sum, a) => sum + (a.recordedOriginalBytes ?? 0), 0) };
if (process.argv[2]) {
  report.http = [];
  for (const asset of assets) {
    const url = process.argv[2].replace(/\/$/, "") + "/" + asset.file.replace("apps/web/public/", "");
    try {
      const response = await fetch(url);
      const bytes = (await response.arrayBuffer()).byteLength;
      const check = { url, status: response.status, contentType: response.headers.get("content-type"), bytes };
      report.http.push(check);
      if (!response.ok || !check.contentType?.includes("image/webp") || bytes !== asset.bytes) failures.push(check);
    } catch (error) {
      failures.push({ url, error: String(error) });
    }
  }
}
writeFileSync("docs/marketing/image-review/asset-audit.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify({ count: assets.length, totalOptimizedBytes: report.totalOptimizedBytes,
  totalRecordedOriginalBytes: report.totalRecordedOriginalBytes, failures }, null, 2));
if (failures.length) process.exitCode = 1;
