import { describe, it, expect } from "vitest";
import { characterSchema, publishSchema } from "./schema";
import { initial, outfitAt, actionFor, isActive, scheduled, type Reaction } from "./settings";
import catalog from "./catalog.json";
import data from "./tracks.json";

describe("Piku support appearance", () => {
  it("ships one validated set of 40 footless looks and 51 actions", () => {
    expect(characterSchema.parse(initial)).toEqual(initial);
    expect(catalog.looks.map((l) => l.id)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    expect(data.tracks.map((t) => t.id)).toEqual(initial.actions);
    expect(data.tracks).toHaveLength(51);
    expect(
      catalog.looks
        .flatMap((l) => l.parts)
        .every((p) => /^Mount\./.test(p.mount) && /^[a-z]+$/.test(p.id)),
    ).toBe(true);
  });
  it("pairs each funny look with a distinct stunt and preserves older releases", () => {
    const moves = catalog.looks.slice(20).map((l) => l.signature);
    expect(new Set(moves).size).toBe(20);
    for (const move of moves)
      expect(catalog.actions.find((a) => a.id === move)?.group).toBe("Stunts");
    const legacy = { ...initial, outfit: 20, actions: initial.actions.slice(0, 25) };
    expect(characterSchema.parse(legacy)).toEqual(legacy);
  });
  it("loops only the 20 funny looks from the selected character and respects schedules", () => {
    const s = characterSchema.parse({ ...initial, rotation: 15, outfit: 39 });
    const cycle = Array.from({ length: 20 }, (_, i) => outfitAt(s, 0, i));
    expect(cycle).toEqual([39, 40, ...Array.from({ length: 18 }, (_, i) => 21 + i)]);
    expect(outfitAt(s, 0, 20)).toBe(39);
    expect(outfitAt({ ...s, outfit: 1 }, 0, 0)).toBe(21);
    const schedule = { start: "2030-01-01T00:00:00Z", end: "2030-01-02T00:00:00Z", outfit: 2 };
    expect(outfitAt({ ...s, schedule }, Date.parse(schedule.start), 10)).toBe(2);
  });
  it("rejects unreviewed assets, invalid dates, names and audiences", () => {
    for (const bad of [
      { model: "remote" },
      { expression: 16 },
      { actions: ["unknown"] },
      { audiences: ["student"] },
      { audiences: [] },
      { size: 350 },
      { outfit: 41 },
      { colour: 12 },
      { rotation: 1 },
      { actions: ["wave", "wave"] },
      { schedule: { start: "2030-02-01T00:00:00Z", end: "2030-01-01T00:00:00Z", outfit: 19 } },
    ]) {
      expect(
        publishSchema.safeParse({ action: "publish", version: 1, settings: { ...initial, ...bad } })
          .success,
      ).toBe(false);
    }
  });
  it("gives the schedule priority then returns to rotation", () => {
    const start = "2030-01-01T00:00:00.000Z",
      end = "2030-01-03T00:00:00.000Z";
    const s = { ...initial, outfit: 40, rotation: 180, schedule: { start, end, outfit: 19 } };
    expect(scheduled(s, 0)).toBeNull();
    expect(outfitAt(s, 0, 1)).toBe(1);
    expect(outfitAt(s, Date.parse(start), 1)).toBe(19);
    expect(outfitAt(s, Date.parse(end), 1)).toBe(1);
    expect(outfitAt({ ...s, rotation: 0 }, 0, 5)).toBe(40);
  });
  it("gates appearance separately from school access", () => {
    const s = { ...initial, audiences: ["admin" as const], rollout: 25 };
    expect(isActive(s, "admin", 24)).toBe(true);
    expect(isActive(s, "admin", 25)).toBe(false);
    expect(isActive(s, "owner", 0)).toBe(false);
    expect(isActive(s, "visitor", 0)).toBe(false);
    expect(isActive({ ...s, enabled: false }, "admin", 12)).toBe(false);
  });
  it("interrupts stunts and respects the action allowlist", () => {
    const s = { ...initial, stunts: true };
    for (const event of [
      "recovery",
      "payment",
      "typing",
      "reading",
      "scanning",
      "searching",
    ] as Reaction[]) {
      expect(actionFor(s, event, "flip")).not.toBe("flip");
    }
    expect(actionFor(s, "ready", "flip")).toBe("flip");
    expect(actionFor(initial, "ready", "flip")).toBe("idle");
    expect(actionFor({ ...s, actions: [] }, "solved")).toBeNull();
  });
});
