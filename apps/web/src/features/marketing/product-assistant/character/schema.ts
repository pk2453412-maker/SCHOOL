import { z } from "zod";
import catalog from "./catalog.json";
import { audienceKeys, funnyRotationSeconds, paceKeys, triggerKeys, triggers } from "./settings";
const outfit = z.int().min(1).max(catalog.looks.length);
const version = z.int().nonnegative();
const unique = (a: string[]) => new Set(a).size === a.length;
const motion = z.strictObject({
  looks: z.enum(paceKeys),
  faces: z.enum(paceKeys),
  moves: z.enum(paceKeys),
  specialAfter: z.literal([30, 45, 60, 90]),
  effect: z.union([
    z.enum(["shuffle", "off"]),
    z
      .int()
      .min(0)
      .max(catalog.magic.names.length - 1),
  ]),
  speed: z.literal([0.75, 1, 1.25]),
  sleepAfter: z.literal([0, 30, 60, 90, 120, 180, 300]),
  napAfter: z.literal([0, 30, 60, 90, 120, 180, 300]),
  bindings: z.partialRecord(z.enum(triggerKeys), z.string()).refine((bindings) =>
    triggerKeys.every((key) => {
      const id = bindings[key];
      return id === undefined || id === "off" || triggers[key][1].includes(id);
    }),
  ),
});
export const characterSchema = z.strictObject({
  enabled: z.boolean(),
  audiences: z.array(z.enum(audienceKeys)).min(1).max(3).refine(unique),
  rollout: z.int().min(0).max(100),
  outfit,
  colour: z.int().min(0).max(11),
  expression: z.int().min(0).max(15),
  size: z.int().min(44).max(80),
  side: z.enum(["left", "right"]),
  rotation: z.union([
    z.enum(["smart-funny", "smart-all"]),
    z.literal(0),
    z.literal(funnyRotationSeconds),
    z.literal(180),
    z.literal(240),
    z.literal(300),
  ]),
  motion: motion.optional(),
  stunts: z.boolean(),
  actions: z
    .array(z.string().refine((id) => catalog.actions.some((a) => a.id === id)))
    .max(catalog.actions.length)
    .refine(unique),
  schedule: z
    .strictObject({ start: z.iso.datetime(), end: z.iso.datetime(), outfit })
    .refine((e) => Date.parse(e.start) < Date.parse(e.end))
    .nullable(),
});
export const publishSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("publish"), version, settings: characterSchema }),
  z.strictObject({ action: z.literal("rollback"), version, target: version }),
]);
