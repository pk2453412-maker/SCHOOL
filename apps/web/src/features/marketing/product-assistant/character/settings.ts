import catalog from "./catalog.json";

export const audienceKeys = ["admin", "owner", "visitor"] as const;
export const funnyLooks = catalog.looks.filter((look) => look.signature);
export const funnyRotationSeconds = 15;
export type SmartMode = "smart-funny" | "smart-all";
export function isSmartMode(value: string | number): value is SmartMode {
  return value === "smart-funny" || value === "smart-all";
}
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
  rotation: number | SmartMode;
  motion?: Motion;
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
  welcome: "hello",
  hover: "jump",
  wake: "wake",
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
export const paceKeys = ["fast", "normal", "slow"] as const;
export type Pace = (typeof paceKeys)[number];
// Seconds. Even the shortest look window leaves space to finish a 2.7s stunt.
export const intervals = {
  looks: { fast: [10, 15], normal: [20, 30], slow: [45, 60] },
  faces: { fast: [3, 5], normal: [5, 8], slow: [10, 15] },
  moves: { fast: [5, 7], normal: [8, 12], slow: [15, 20] },
} as const;
export type Timing = Record<keyof typeof intervals, Pace> & { specialAfter: number };
export type Trigger = Exclude<Reaction, "ready">;
const gentle = ["calm", "concern", "nod", "listen"];
export const triggers = {
  welcome: ["Page visit", ["hello", "wave", "wink", "nod"]],
  hover: ["Hover or focus", ["jump", "wink", "wave", "sway", "laugh"]],
  open: ["Chat opens", ["wave", "hello", "wink", "nod"]],
  typing: ["Typing", ["listen", "nod", "read", "idle"]],
  searching: ["Preparing answer", ["think", "read", "write", "listen"]],
  scanning: ["Image check", ["scan", "think", "read", "clue"]],
  reading: ["Reading reply", ["read", "listen", "nod", "think"]],
  writing: ["Writing ticket", ["write", "read", "listen"]],
  ticket: ["Ticket created", ["nod", "wave", "wink"]],
  solved: ["Helpful answer", ["celebrate", "dance", "jump", "wink", "nod", "laugh"]],
  inactive: ["Sleep", ["sleep", "snooze", "idle"]],
  wake: ["Wake up", ["wake", "wave", "wink", "jump"]],
  payment: ["Payment issue", gentle],
  recovery: ["Account recovery", gentle],
  denied: ["Access denied", gentle],
  offline: ["Service offline", gentle],
} satisfies Record<Trigger, [string, string[]]>;
export const triggerKeys = Object.keys(triggers) as Trigger[];
export type Motion = Timing & {
  effect: "shuffle" | "off" | number;
  speed: number;
  sleepAfter: number;
  napAfter: number;
  bindings: Partial<Record<Trigger, string>>;
};
export const defaultMotion: Motion = {
  looks: "normal",
  faces: "normal",
  moves: "normal",
  specialAfter: 45,
  effect: "shuffle",
  speed: 1,
  sleepAfter: 90,
  napAfter: 120,
  bindings: {},
};
export function isActive(s: Settings, a: Audience, bucket: number) {
  return s.enabled && s.audiences.includes(a) && bucket < s.rollout;
}
export function scheduled(s: Settings, now: number) {
  const e = s.schedule;
  return e && Date.parse(e.start) <= now && now < Date.parse(e.end) ? e.outfit : null;
}
export function outfitAt(s: Settings, now: number, step: number) {
  const fixed = scheduled(s, now);
  if (fixed) return fixed;
  if (!s.rotation || isSmartMode(s.rotation)) return s.outfit;
  if (s.rotation === funnyRotationSeconds) {
    const start = Math.max(
      0,
      funnyLooks.findIndex((look) => look.id === s.outfit),
    );
    return funnyLooks[(start + step) % funnyLooks.length].id;
  }
  return 1 + ((s.outfit - 1 + step) % catalog.looks.length);
}
export function actionFor(s: Settings, event: Reaction, extra?: string) {
  const override = event !== "ready" && s.motion?.bindings[event];
  if (override) return s.actions.includes(override) ? override : null;
  if (event === "hover" && !s.stunts) return s.actions.includes("wink") ? "wink" : null;
  const id = event === "ready" && s.stunts && extra ? extra : reactions[event];
  return s.actions.includes(id) ? id : null;
}
