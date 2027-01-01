import { basePath } from "./settings";

type Asset = { id: string; bytes: number };
type Download = {
  controller: AbortController;
  consumers: number;
  release?: ReturnType<typeof setTimeout>;
  bytes: Promise<ArrayBuffer>;
};

// Keep only public GLB bytes across launcher, chat and Studio mounts. Every
// renderer owns its own rig, materials and animations and disposes them separately.
const budget = 5 * 1024 * 1024;
const recent = new Map<string, ArrayBuffer>();
const pending = new Map<string, Download>();
let used = 0;

async function download(file: Asset, key: string, signal: AbortSignal) {
  const res = await fetch(basePath + file.id + ".glb", {
    signal,
    credentials: "omit",
    redirect: "error",
    mode: "same-origin",
  });
  if (!res.ok) throw Error("Missing mascot model");
  const bytes = await res.arrayBuffer();
  signal.throwIfAborted();
  const header = new DataView(bytes);
  if (
    bytes.byteLength !== file.bytes ||
    bytes.byteLength < 12 ||
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== bytes.byteLength
  )
    throw Error("Invalid mascot model");
  if (bytes.byteLength <= budget) {
    for (const [id, data] of recent) {
      if (used + bytes.byteLength <= budget) break;
      used -= data.byteLength;
      recent.delete(id);
    }
    recent.set(key, bytes);
    used += bytes.byteLength;
  }
  return bytes;
}

export async function modelBytes(file: Asset, signal: AbortSignal) {
  signal.throwIfAborted();
  const key = file.id + ":" + file.bytes;
  const cached = recent.get(key);
  if (cached) {
    recent.delete(key);
    recent.set(key, cached);
    return cached;
  }
  let task = pending.get(key);
  if (!task) {
    const controller = new AbortController();
    const bytes = download(file, key, controller.signal).finally(() => {
      const current = pending.get(key);
      if (current?.controller === controller) {
        clearTimeout(current.release);
        pending.delete(key);
      }
    });
    task = { controller, consumers: 0, bytes };
    pending.set(key, task);
  }
  const shared = task;
  clearTimeout(shared.release);
  shared.consumers++;
  const cancel = () => {
    if (--shared.consumers === 0 && pending.get(key) === shared) {
      // Opening a chat unmounts its launcher before the header mounts.
      // Give the next view a moment to take over a slow transfer.
      shared.release = setTimeout(() => {
        if (pending.get(key) !== shared || shared.consumers) return;
        pending.delete(key);
        shared.controller.abort();
      }, 1000);
    }
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const bytes = await shared.bytes;
    signal.throwIfAborted();
    return bytes;
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}
