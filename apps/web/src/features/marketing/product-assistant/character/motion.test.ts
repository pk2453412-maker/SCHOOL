import { act, cleanup, renderHook } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import {
  actionFor,
  defaultMotion,
  initial,
  triggerKeys,
  triggers,
  reactions,
  intervals,
  paceKeys,
  type Motion,
} from "./settings";
import { characterSchema, publishSchema } from "./schema";
import { advance, begin, nextDelay, rotationPlan, restore, checkpoint } from "./rotation";
import { useActivity } from "./useActivity";

describe("published motion controls", () => {
  it("supports earlier releases and every curated trigger without bypassing Library", () => {
    expect(characterSchema.parse(initial)).toEqual(initial);
    for (const event of triggerKeys) {
      const choices = triggers[event][1];
      expect(choices).toContain(reactions[event]);
      for (const id of [...choices, "off"]) {
        const settings = { ...initial, motion: { ...defaultMotion, bindings: { [event]: id } } };
        const data = characterSchema.parse(settings);
        expect(actionFor(data, event)).toBe(id === "off" ? null : id);
        expect(actionFor({ ...data, actions: [] }, event)).toBeNull();
      }
    }
  });
  it("rejects unknown or inappropriate actions, speeds, times and transition indices", () => {
    for (const patch of [
      { speed: 0 },
      { faces: "instant" },
      { moves: "random" },
      { looks: -1 },
      { specialAfter: 2 },
      { napAfter: -1 },
      { sleepAfter: 5 },
      { effect: 6 },
      { effect: -1 },
      { effect: "unknown" },
      { bindings: { other: "jump" } },
      { bindings: { payment: "celebrate" } },
      { bindings: { open: "http://untrusted" } },
      { bindings: { ready: "jump" } },
    ]) {
      expect(
        publishSchema.safeParse({
          action: "publish",
          version: 2,
          settings: { ...initial, motion: { ...defaultMotion, ...patch } },
        }).success,
      ).toBe(false);
    }
  });
  it("keeps each interval independent, finishes every stunt and discards stale timing", () => {
    for (const looks of paceKeys)
      for (const moves of paceKeys)
        for (const faces of paceKeys) {
          const timing = { looks, faces, moves, specialAfter: 30 };
          const plan = rotationPlan("smart-funny", 40, initial.actions, 2, timing);
          const state = begin(plan);
          let time = 0,
            lookAt = 0,
            faceAt = 0,
            moveAt = 0,
            bigAt = 0;
          for (let i = 0; i < 140; i++) {
            const before = { ...state };
            const d = nextDelay(state);
            advance(state, plan, d);
            time += d;
            if (state.outfit !== before.outfit) {
              expect(before.move && before.restIn > d).toBeFalsy();
              expect(time - lookAt).toBeGreaterThanOrEqual(intervals.looks[looks][0] * 1000);
              expect(time - lookAt).toBeLessThanOrEqual(intervals.looks[looks][1] * 1000);
              lookAt = faceAt = time;
            } else if (state.expression !== before.expression) {
              expect(time - faceAt).toBeGreaterThanOrEqual(intervals.faces[faces][0] * 1000);
              expect(time - faceAt).toBeLessThanOrEqual(intervals.faces[faces][1] * 1000);
              faceAt = time;
            }
            if (state.move && before.move !== state.move) {
              if (moveAt) {
                expect(time - moveAt).toBeGreaterThanOrEqual(intervals.moves[moves][0] * 1000);
                expect(time - moveAt).toBeLessThanOrEqual(intervals.moves[moves][1] * 1000);
              }
              moveAt = time;
              if (state.specialCount !== before.specialCount) {
                expect(time - bigAt).toBeGreaterThanOrEqual(30000);
                expect(time - bigAt).toBeLessThanOrEqual(30000 + intervals.moves[moves][1] * 1000);
                bigAt = time;
              }
            }
          }
          expect(bigAt).toBeGreaterThan(0);
          const next = rotationPlan("smart-funny", 40, initial.actions, 2, {
            ...timing,
            specialAfter: 90,
          });
          expect(restore(next, checkpoint(state)).lookAge).toBe(0);
        }
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  it("scales reaction duration, honours both inactivity clocks and supports Never", () => {
    vi.useFakeTimers();
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const tick = (ms: number) =>
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    const motion: Motion = { ...defaultMotion, speed: 1.25, napAfter: 60, sleepAfter: 30 };
    const hook = renderHook(
      ({ surface, motion }: { surface: "dialog" | "launcher"; motion: Motion }) =>
        useActivity({ surface, motion }),
      { initialProps: { surface: "dialog" as "dialog" | "launcher", motion } },
    );
    tick(1599);
    expect(hook.result.current.gesture).toBe("open");
    tick(1);
    expect(hook.result.current.gesture).toBe("ready");
    tick(28400);
    expect(hook.result.current.gesture).toBe("inactive");
    hook.rerender({ surface: "dialog", motion: { ...motion, sleepAfter: 0 } });
    tick(360000);
    expect(hook.result.current.gesture).toBe("ready");
    hook.rerender({ surface: "launcher", motion });
    tick(60000);
    expect(hook.result.current.gesture).toBe("inactive");
    tick(5000);
    expect(hook.result.current.gesture).toBe("ready");
    hook.rerender({ surface: "launcher", motion: { ...motion, bindings: { inactive: "off" } } });
    tick(60000);
    expect(hook.result.current.gesture).toBe("ready");
  });
});
