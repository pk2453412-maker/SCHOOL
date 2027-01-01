import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initial, type Settings } from "./settings";
import { useSmartRotation } from "./useSmartRotation";

const settings: Settings = { ...initial, rotation: "smart-funny", outfit: 40, stunts: true };
const elapse = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
describe("automatic rotation in the active tab", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
    sessionStorage.removeItem("support.piku.rotation.v1");
  });
  it("freezes in the background and resumes without catching up", () => {
    let hidden = false;
    vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
    const { result, unmount } = renderHook(() => useSmartRotation(settings, true));
    elapse(1700);
    hidden = true;
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    elapse(120000);
    expect(result.current?.outfit).toBe(40);
    expect(result.current?.move).toBe("");
    hidden = false;
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    elapse(1499);
    expect(result.current?.move).toBe("");
    elapse(1);
    expect(result.current?.move).toBe("clack");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("preserves the same look and remaining timer through interruptions, refreshes and navigation", () => {
    const hook = renderHook(
      (running: boolean) =>
        useSmartRotation({ ...settings, actions: [...settings.actions] }, running),
      { initialProps: true },
    );
    elapse(10000);
    hook.rerender(true);
    elapse(8000);
    hook.rerender(false);
    elapse(50000);
    expect(hook.result.current?.outfit).toBe(40);
    hook.rerender(true);
    // The 19.2s stunt finishes at 21.9s before the look changes.
    elapse(3899);
    expect(hook.result.current?.outfit).toBe(40);
    elapse(1);
    expect(hook.result.current?.outfit).toBe(21);
    hook.unmount();
    const next = renderHook(() => useSmartRotation(settings, true));
    expect(next.result.current?.outfit).toBe(21);
    elapse(20000);
    expect(next.result.current?.outfit).toBe(22);
  });
  it("still rotates without stunts or storage, and stops in fixed mode", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw Error("storage unavailable");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw Error("storage unavailable");
    });
    const { result, rerender } = renderHook((s: Settings) => useSmartRotation(s, true), {
      initialProps: { ...settings, stunts: false },
    });
    elapse(5000);
    expect(result.current?.move).toBe("");
    elapse(15001);
    expect(result.current?.outfit).toBe(21);
    rerender(initial);
    expect(result.current).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
