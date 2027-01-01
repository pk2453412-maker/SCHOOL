import { describe, it, expect } from "vitest";
import { advance, begin, checkpoint, nextDelay, restore, rotationPlan } from "./rotation";
import { initial } from "./settings";
import { characterSchema } from "./schema";
import catalog from "./catalog.json";

describe("smart mascot rotation", () => {
  it("keeps the starting character's chosen expression", () => {
    expect(begin(rotationPlan("smart-funny", 40, initial.actions, 6)).expression).toBe(6);
  });
  for (const mode of ["smart-funny", "smart-all"] as const)
    it(mode + " shuffles full cycles, keeps timing and never cuts a stunt short", () => {
      const s = characterSchema.parse({ ...initial, rotation: mode, outfit: 40, stunts: true });
      const plan = rotationPlan(mode, s.outfit, s.actions);
      const count = mode === "smart-funny" ? 20 : 40;
      const state = begin(plan);
      const looks = [state.outfit],
        moves: string[] = [];
      let clock = 0,
        lastLook = 0,
        lastMove = 0,
        lastFace = 0,
        lastSpecial = 0,
        lastSurprise = 0;
      for (let i = 0; i < 1800; i++) {
        const d = nextDelay(state);
        const prev = { ...state };
        advance(state, plan, d);
        clock += d;
        if (prev.outfit !== state.outfit) {
          expect(prev.move && prev.restIn > d).toBeFalsy();
          expect(clock - lastLook).toBeGreaterThanOrEqual(20000);
          expect(clock - lastLook).toBeLessThanOrEqual(30000);
          lastLook = lastFace = clock;
          expect(looks.at(-1)).not.toBe(state.outfit);
          looks.push(state.outfit);
          expect(state.expression).toBe(catalog.looks[state.outfit - 1].expression);
        } else if (prev.expression !== state.expression) {
          expect(clock - lastFace).toBeGreaterThanOrEqual(5000);
          expect(clock - lastFace).toBeLessThanOrEqual(8000);
          lastFace = clock;
        }
        if (state.move && state.move !== prev.move) {
          if (moves.length) {
            expect(clock - lastMove).toBeGreaterThanOrEqual(8000);
            expect(clock - lastMove).toBeLessThanOrEqual(12000);
          } else expect(state.move).toBe("clack");
          expect(moves.slice(-4)).not.toContain(state.move);
          moves.push(state.move);
          lastMove = clock;
          if (prev.specialCount !== state.specialCount) {
            expect(clock - lastSpecial).toBeGreaterThanOrEqual(45000);
            expect(clock - lastSpecial).toBeLessThanOrEqual(60000);
            lastSpecial = clock;
            if (state.specialCount === 0) {
              expect(["rocket", "celebrate"]).toContain(state.move);
              expect(clock - lastSurprise).toBeGreaterThanOrEqual(120000);
              expect(clock - lastSurprise).toBeLessThanOrEqual(180000);
              lastSurprise = clock;
            } else expect(["spin", "flip", "backflip", "twirl"]).toContain(state.move);
          }
        }
      }
      expect(looks.length).toBeGreaterThan(count * 3);
      expect(lastSurprise).toBeGreaterThan(0);
      for (let i = 0; i + count <= looks.length; i += count) {
        expect(new Set(looks.slice(i, i + count))).toEqual(new Set(plan.looks));
      }
    });
  it("resumes the same shuffled queue and remaining delay, discarding stale or invalid state", () => {
    const plan = rotationPlan("smart-funny", 40, initial.actions);
    const r = begin(plan);
    for (let i = 0; i < 27; i++) advance(r, plan, nextDelay(r));
    advance(r, plan, 23);
    expect(restore(plan, checkpoint(r))).toEqual({ ...r, move: "", restIn: Infinity });
    for (const bad of [
      "{",
      JSON.stringify({ ...r, outfit: 999 }),
      JSON.stringify({ ...r, lookIn: -100 }),
    ])
      expect(restore(plan, bad).outfit).toBe(40);
    expect(restore(rotationPlan("smart-all", 3, initial.actions), checkpoint(r)).outfit).toBe(3);
  });
  it("respects disabled actions and keeps moving when only a few actions are allowed", () => {
    for (const ids of [[], ["idle"], ["jump"], ["jump", "laugh"]]) {
      const plan = rotationPlan("smart-funny", 2, ids);
      let r = begin(plan);
      expect(r.outfit).toBe(21);
      let previous = "";
      for (let i = 0; i < 100; i++) {
        advance(r, plan, nextDelay(r));
        if (r.move) {
          expect(ids).toContain(r.move);
          if (ids.length > 1) expect(r.move).not.toBe(previous);
          previous = r.move;
        }
        r = restore(plan, checkpoint(r));
      }
      expect(Boolean(previous)).toBe(ids.includes("jump"));
    }
  });
});
