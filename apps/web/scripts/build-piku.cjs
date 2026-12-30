// Publish the reviewed local Blender exports only. Never accept runtime model URLs.
const fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(__dirname, "../../../assets/mascot");
const dir = path.resolve(__dirname, "../public/marketing/images/piku-v1");
const client = path.resolve(__dirname, "../src/features/marketing/product-assistant/character");
fs.mkdirSync(dir, { recursive: true });
const wardrobe = path.join(root, "piku-wardrobe");
const motion = path.join(root, "piku-motion");
const {
  characters: [p],
  pieces,
} = require(path.join(wardrobe, "wardrobe.json"));
const { defaults, clips } = require(path.join(motion, "motion.json"));
const controls = require(path.join(wardrobe, "controls.json"));
const assert = require("node:assert/strict");
assert.equal(p.looks.length, 40);
assert.equal(new Set(clips.map((c) => c.id)).size, 45);
const signatures = clips.filter((c) => c.outfit > 20);
assert.deepEqual(
  signatures.map((c) => c.outfit),
  Array.from({ length: 20 }, (_, i) => i + 21),
);
function model(file, id, mount) {
  const b = fs.readFileSync(path.join(wardrobe, file));
  assert(/^[a-z]+$/.test(id) && b.length < 3000000 && b.toString("ascii", 0, 4) === "glTF");
  const gltf = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  assert(!gltf.buffers.some((b) => b.uri) && !gltf.images?.length && !gltf.animations?.length);
  assert(gltf.nodes.every((n) => !n.name?.includes("Foot.")));
  if (mount) assert(gltf.nodes.some((n) => n.extras?.socket === mount));
  else assert.equal(gltf.skins[0].joints.length, 7);
  fs.writeFileSync(path.join(dir, id + ".glb"), b);
  return { id, mount, bytes: b.length };
}
const body = model(p.model, "piku");
const looks = p.looks.map(({ id, name, items, colour, expression }, index) => {
  assert.equal(id, index + 1);
  const signature = signatures.find((c) => c.outfit === id)?.id ?? null;
  fs.copyFileSync(path.join(wardrobe, p.looks[id - 1].preview), path.join(dir, id + ".png"));
  return {
    id,
    name,
    colour,
    expression,
    signature,
    parts: items.map((k) => model(pieces[k].file, k, pieces[k].mount)),
  };
});
const tracks = clips.map((c) => {
  assert(/^[a-z]+$/.test(c.id));
  const t = require(path.join(motion, c.file));
  assert(
    t.id === c.id &&
      t.samples.length === c.frames &&
      t.channels.every((k) => Object.hasOwn(defaults, k)),
  );
  return t;
});
fs.writeFileSync(
  path.join(client, "catalog.json"),
  JSON.stringify(
    {
      body,
      looks,
      ...controls,
      actions: clips.map(({ id, name, group }) => ({ id, name, group })),
    },
    null,
    2,
  ) + "\n",
);
fs.writeFileSync(path.join(client, "tracks.json"), JSON.stringify({ defaults, tracks }) + "\n");
