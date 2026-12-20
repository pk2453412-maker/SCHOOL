import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { workspaceRoot } from "./core.mjs";

const [image, ...expectedCodes] = process.argv.slice(2);
assert(image, "Pass a rasterized fictional barcode label page");
const mobile = createRequire(resolve(workspaceRoot, "apps/mobile/package.json"));
const camera = createRequire(mobile.resolve("expo-camera/package.json"));
const detector = createRequire(camera.resolve("barcode-detector"));
const { prepareZXingModule, readBarcodes } = detector("zxing-wasm/reader");
await prepareZXingModule({
  overrides: { wasmBinary: await readFile(detector.resolve("zxing-wasm/reader/zxing_reader.wasm")) },
  fireImmediately: true,
});
const results = await readBarcodes(await readFile(image), { formats: ["Code128"], tryHarder: true });
const found = [...new Set(results.map(({ text }) => text))].sort();
assert(found.length > 0, "No Code 128 symbols were decoded");
if (expectedCodes.length) assert.deepEqual(found, [...expectedCodes].sort());
console.log(JSON.stringify({ count: found.length, codes: found }, null, 2));
