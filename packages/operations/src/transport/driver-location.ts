import { z } from "zod";

export const driverLocationSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    accuracy: z.number().positive().max(150),
    timestamp: z.number().int().positive(),
  })
  .strict();

export function driverLocationWindow(timestamp: number, departedAt: number, now: number) {
  return timestamp >= departedAt && timestamp >= now - 90_000 && timestamp <= now + 5_000;
}

export const driverLocationPrefix = "driver-trip:";
