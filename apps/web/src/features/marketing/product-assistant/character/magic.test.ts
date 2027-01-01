import { describe, expect, it } from "vitest";
import catalog from "./catalog.json";
import { chooseEffect } from "./magic";
import { initial } from "./settings";
import { characterSchema } from "./schema";
import { rotationPlan } from "./rotation";

describe("Blender transformations", () => {
  it("shuffles every transition once per cycle without repeating at the boundary", () => {
    expect(catalog.magic.names).toHaveLength(6);
    const pending: number[] = [];
    let last = -1;
    for (let i = 0; i < 12; i++) {
      const cycle = new Set<number>();
      for (const _ of catalog.magic.names) {
        const id = chooseEffect(pending, last);
        expect(id).not.toEqual(last);
        expect(catalog.magic.names[id]).toBeTruthy();
        cycle.add(id);
        last = id;
      }
      expect(cycle.size).toEqual(6);
    }
  });
  it("keeps older published lists intact and honors explicit permissions for each new stunt", () => {
    const prior = { ...initial, actions: initial.actions.slice(0, 45) };
    expect(characterSchema.parse(prior)).toEqual(prior);
    for (const id of ["hiccup", "paddle", "rubber", "peek", "windup", "boomerang"]) {
      expect(rotationPlan("smart-funny", 40, prior.actions).moves).not.toContain(id);
      expect(rotationPlan("smart-funny", 40, [id]).moves).toEqual([id]);
    }
  });
});
