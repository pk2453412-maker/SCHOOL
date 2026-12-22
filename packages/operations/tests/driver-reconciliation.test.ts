import { describe, expect, it } from "vitest";
import { reconcilePickupTrip } from "../src/transport/reconciliation";

describe("pickup reconciliation", () => {
  it.each([
    [[], true],
    [["BOARDED"], true],
    [["EXCEPTION"], true],
    [["DROPPED"], true],
    [["PICKUP_ABSENT"], false],
    [["BOARDED", "DROPPED"], false],
    [["BOARDED", "PICKUP_ABSENT"], true],
    [["BOARDED", "BOARDED", "DROPPED"], true],
    [["BOARDED", "DROPPED", "EXCEPTION"], true],
  ] as const)("checks individual history %j", (types, pending) => {
    const result = reconcilePickupTrip(
      ["a"],
      types.map((eventType) => ({ studentId: "a", eventType })),
    );
    expect(result.unresolved).toEqual(pending ? ["a"] : []);
  });
  it("retains a boarded passenger who was removed from the allocation", () => {
    expect(reconcilePickupTrip([], [{ studentId: "a", eventType: "BOARDED" }])).toEqual({
      onboard: ["a"],
      unresolved: ["a"],
    });
  });
});
