import { afterEach, expect, it, vi } from "vitest";
import { modelBytes } from "./modelAssets";

function glb(bytes = 12) {
  const buffer = new ArrayBuffer(bytes);
  new Uint32Array(buffer, 0, 3).set([0x46546c67, 2, bytes]);
  return new Response(buffer);
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("shares a download across views without letting the closed launcher cancel the chat", async () => {
  const fetch = vi.fn(async () => glb());
  vi.stubGlobal("fetch", fetch);
  const file = { id: "shared", bytes: 12 };
  const launcher = new AbortController(),
    chat = new AbortController();
  const a = modelBytes(file, launcher.signal);
  const b = modelBytes(file, chat.signal);
  launcher.abort();
  await expect(a).rejects.toMatchObject({ name: "AbortError" });
  const current = await b;
  expect(await modelBytes(file, chat.signal)).toBe(current);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining("/shared.glb"),
    expect.objectContaining({ credentials: "omit", mode: "same-origin", redirect: "error" }),
  );
});

it("drops failed and invalid assets so another view can retry", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(new ArrayBuffer(12)))
    .mockResolvedValueOnce(glb(20))
    .mockResolvedValueOnce(glb());
  vi.stubGlobal("fetch", fetch);
  const read = () => modelBytes({ id: "retry", bytes: 12 }, new AbortController().signal);
  await expect(read()).rejects.toThrow("Missing");
  await expect(read()).rejects.toThrow("Invalid");
  await expect(read()).rejects.toThrow("Invalid");
  expect((await read()).byteLength).toBe(12);
  expect(fetch).toHaveBeenCalledTimes(4);
});

it("lets a newly mounted header take over the launcher's pending request", async () => {
  const fetch = vi.fn(async () => glb());
  vi.stubGlobal("fetch", fetch);
  const file = { id: "handover", bytes: 12 };
  const launcher = new AbortController();
  const pending = modelBytes(file, launcher.signal);
  launcher.abort();
  const next = modelBytes(file, new AbortController().signal);
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  await next;
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("aborts unused downloads and does not delete a newer retry", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn(async (_url: string, init: RequestInit) => {
    await Promise.resolve();
    init.signal?.throwIfAborted();
    return glb();
  });
  vi.stubGlobal("fetch", fetch);
  const file = { id: "interrupted", bytes: 12 };
  const controller = new AbortController();
  const pending = modelBytes(file, controller.signal);
  controller.abort();
  vi.advanceTimersByTime(1000);
  const next = modelBytes(file, new AbortController().signal);
  expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  await next;
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("evicts older entries when the 5 MiB byte budget fills", async () => {
  const bytes = 2 * 1024 * 1024;
  const fetch = vi.fn(async () => glb(bytes));
  vi.stubGlobal("fetch", fetch);
  const load = (id: string) => modelBytes({ id, bytes }, new AbortController().signal);
  await load("one");
  await load("two");
  await load("one");
  await load("three");
  await load("one");
  expect(fetch).toHaveBeenCalledTimes(3);
  await load("two");
  expect(fetch).toHaveBeenCalledTimes(4);
});
