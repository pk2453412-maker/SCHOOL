import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createInstallationPoster } from "../../apps/web/src/server/school-app-print.ts";
import { workspaceRoot } from "./core.mjs";

const evidence = resolve(workspaceRoot, "artifacts/qa/phase-15");
const schools = JSON.parse(await readFile(resolve(evidence, "onboarding/results.json"), "utf8"));
assert.equal(schools.length, 3);
const storage = resolve(workspaceRoot, "storage/qa/phase-15/app-assets");
const output = resolve(evidence, "posters");
await mkdir(output, { recursive: true });

const mobile = createRequire(resolve(workspaceRoot, "apps/mobile/package.json"));
const camera = createRequire(mobile.resolve("expo-camera/package.json"));
const detector = createRequire(camera.resolve("barcode-detector"));
const { prepareZXingModule, readBarcodes } = detector("zxing-wasm/reader");
await prepareZXingModule({
  overrides: {
    wasmBinary: await readFile(detector.resolve("zxing-wasm/reader/zxing_reader.wasm")),
  },
  fireImmediately: true,
});

const results = [];
for (const school of schools) {
  assert(/^[a-z0-9-]+$/.test(school.slug));
  const record = JSON.parse(
    await readFile(
      resolve(evidence, `onboarding/${school.code}-android-configuration.json`),
      "utf8",
    ),
  );
  assert.equal(record.schoolId, school.schoolId);
  assert(/^[0-9a-f-]{36}$/i.test(record.schoolId) && /^[0-9a-f-]{36}$/i.test(record.applicationId));
  const logo = await readFile(
    resolve(storage, record.schoolId, record.applicationId, "logo-v1.png"),
  );
  const url = `https://${school.slug}.arclivo.test/download-app`;
  const pdf = await createInstallationPoster({
    name: school.name,
    brandColor: school.primary,
    url,
    logo,
    contact: null,
  });
  const path = resolve(output, school.code);
  await writeFile(`${path}.pdf`, pdf);
  execFileSync("pdftoppm", [
    "-singlefile",
    "-f",
    "1",
    "-l",
    "1",
    "-r",
    "180",
    "-png",
    `${path}.pdf`,
    path,
  ]);
  const info = execFileSync("pdfinfo", [`${path}.pdf`], { encoding: "utf8" });
  assert.match(info, /^Pages:\s+1\s*$/m);
  assert.match(info, /^Page size:.*A4/m);
  const codes = await readBarcodes(await readFile(`${path}.png`), {
    formats: ["QRCode"],
    tryHarder: true,
  });
  assert.deepEqual([...new Set(codes.map(({ text }) => text))], [url]);
  results.push({
    schoolCode: school.code,
    decodedUrl: url,
    pages: 1,
    a4: true,
    source: "QA_POSTER_RENDERER",
  });
}
await writeFile(resolve(output, "results.json"), JSON.stringify(results, null, 2) + "\n");
console.log(`Rendered, checked and decoded ${results.length} A4 school installation posters.`);
