import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initial, actionFor, type Reaction } from "./settings";
import { useActivity } from "./useActivity";

const tick = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
function mount(initialProps: Parameters<typeof useActivity>[0]) {
  return renderHook((props) => useActivity(props), { initialProps });
}
describe("Piku reactions", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("waits for the model, greets once and lets opening interrupt a hover", () => {
    const { result, rerender } = mount({});
    tick(4000);
    rerender({ surface: "launcher" });
    expect(result.current.gesture).toBe("welcome");
    act(() => result.current.launcherEvents.onPointerEnter({ pointerType: "touch" }));
    expect(result.current.gesture).toBe("welcome");
    act(() => result.current.launcherEvents.onPointerEnter({ pointerType: "mouse" }));
    expect(result.current.gesture).toBe("hover");
    tick(350);
    rerender({ surface: "dialog" });
    tick(1200);
    expect(result.current.gesture).toBe("open");
    tick(800);
    expect(result.current.gesture).toBe("ready");
    rerender({ surface: "launcher" });
    expect(result.current.gesture).toBe("ready");
  });

  it("stays attentive during a draft, sleeps after inactivity and reads a completed turn once", () => {
    const { result, rerender } = mount({ surface: "dialog" });
    rerender({ surface: "dialog", composing: true });
    act(() => result.current.typing());
    tick(48000);
    expect(result.current.gesture).toBe("typing");
    tick(42000);
    expect(result.current.gesture).toBe("inactive");
    rerender({ surface: "dialog", busy: true });
    tick(95000);
    expect(result.current.gesture).not.toBe("inactive");
    rerender({ surface: "dialog", reply: 1 });
    expect(result.current.gesture).toBe("reading");
    tick(2700);
    rerender({ surface: "dialog", reply: 1 });
    expect(result.current.gesture).toBe("ready");
  });

  it("inspects attachments briefly, cancels on removal and listens to a caption", () => {
    const { result, rerender } = mount({ surface: "dialog" });
    rerender({ surface: "dialog", attachment: true });
    expect(result.current.gesture).toBe("scanning");
    rerender({ surface: "dialog" });
    expect(result.current.gesture).toBe("ready");
    rerender({ surface: "dialog", attachment: true });
    rerender({ surface: "dialog", attachment: true, composing: true });
    act(() => result.current.typing());
    tick(2500);
    expect(result.current.gesture).toBe("typing");
    rerender({ surface: "dialog", attachment: true, busy: true });
    rerender({ surface: "dialog", reply: 2 });
    expect(result.current.gesture).toBe("reading");
  });

  it("counts inactivity from the last interaction and wakes on return", () => {
    const { result, unmount } = mount({ surface: "dialog" });
    tick(87000);
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    tick(89999);
    expect(result.current.gesture).toBe("ready");
    tick(1);
    expect(result.current.gesture).toBe("inactive");
    act(() => {
      window.dispatchEvent(new Event("pointermove"));
    });
    expect(result.current.gesture).toBe("wake");
    tick(1600);
    expect(result.current.gesture).toBe("ready");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("skips hidden time and never leaves the closed launcher asleep", () => {
    const { result, rerender } = mount({ surface: "launcher" });
    function hidden(value: boolean) {
      vi.spyOn(document, "hidden", "get").mockReturnValue(value);
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
    }
    hidden(true);
    tick(180000);
    hidden(false);
    tick(119999);
    expect(result.current.gesture).toBe("ready");
    tick(1);
    expect(result.current.gesture).toBe("inactive");
    tick(5000);
    expect(result.current.gesture).toBe("ready");
    rerender({});
    tick(180000);
    expect(result.current.gesture).toBe("ready");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("uses only published actions and replaces a jump with a wink when stunts are off", () => {
    const actions = {
      welcome: "hello",
      hover: "jump",
      open: "wave",
      typing: "listen",
      searching: "think",
      scanning: "scan",
      solved: "celebrate",
      inactive: "sleep",
      wake: "wake",
    };
    for (const [event, id] of Object.entries(actions)) {
      const settings = { ...initial, stunts: true };
      expect(actionFor(settings, event as Reaction, "flip")).toBe(id);
      expect(actionFor({ ...settings, actions: [] }, event as Reaction, "flip")).toBeNull();
    }
    expect(actionFor(initial, "hover")).toBe("wink");
  });
});
