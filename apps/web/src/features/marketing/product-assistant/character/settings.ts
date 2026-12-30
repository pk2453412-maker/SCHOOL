import catalog from "./catalog.json";

export const audienceKeys = ["admin", "owner", "visitor"] as const;
export type Audience = (typeof audienceKeys)[number];
export type Settings = {
  enabled: boolean;
  audiences: Audience[];
  rollout: number;
  outfit: number;
  colour: number;
  expression: number;
  size: number;
  side: "left" | "right";
  rotation: number;
  stunts: boolean;
  actions: string[];
  schedule: { start: string; end: string; outfit: number } | null;
};
export type StudioState = {
  settings: Settings;
  version: number;
  history: { version: number; date: string; reason: string; actor: string }[];
};
export const initial: Settings = {
  enabled: true,
  audiences: [...audienceKeys],
  rollout: 100,
  outfit: 7,
  colour: 0,
  expression: 15,
  size: 56,
  side: "right",
  rotation: 0,
  stunts: false,
  actions: catalog.actions.map((a) => a.id),
  schedule: null,
};
export const basePath = "/marketing/images/piku-v1/";
export const portrait = (id: number) => basePath + id + ".png";
export const reactions = {
  open: "wave",
  typing: "listen",
  searching: "think",
  scanning: "scan",
  reading: "read",
  writing: "write",
  payment: "concern",
  denied: "concern",
  recovery: "calm",
  offline: "concern",
  ticket: "nod",
  solved: "celebrate",
  ready: "idle",
  inactive: "sleep",
} as const;
export type Reaction = keyof typeof reactions;
export function isActive(s: Settings, a: Audience, bucket: number) {
  return s.enabled && s.audiences.includes(a) && bucket < s.rollout;
}
export function scheduled(s: Settings, now: number) {
  const e = s.schedule;
  return e && Date.parse(e.start) <= now && now < Date.parse(e.end) ? e.outfit : null;
}
export function outfitAt(s: Settings, now: number, step: number) {
  return (
    scheduled(s, now) ??
    (s.rotation ? 1 + ((s.outfit - 1 + step) % catalog.looks.length) : s.outfit)
  );
}
export function actionFor(s: Settings, event: Reaction, extra?: string) {
  const id = event === "ready" && s.stunts && extra ? extra : reactions[event];
  return s.actions.includes(id) ? id : null;
}
