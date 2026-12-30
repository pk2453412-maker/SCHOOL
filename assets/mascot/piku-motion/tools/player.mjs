// Only coarse event names enter the motion controller. No support data is used.
export const events = {
  manual: ["Manual preview"],
  open: ["Guide opened", "wave", "idle"],
  typing: ["Typing", "listen", "repeat"],
  reading: ["Reading answer", "read", "repeat"],
  searching: ["Finding answer", "think", "repeat"],
  scanning: ["Scanning screenshot", "scan", "repeat"],
  writing: ["Writing response", "write", "repeat"],
  denied: ["Access denied", "concern", "hold"],
  offline: ["Offline", "concern", "hold"],
  payment: ["Payment failed", "concern", "hold"],
  recovery: ["Account recovery", "calm", "hold"],
  ticket: ["Ticket created", "nod", "idle"],
  solved: ["Issue solved", "celebrate", "idle"],
  inactive: ["Inactive", "idle", "sleep"],
  ready: ["Ready", "idle", "repeat"],
};
export const quiet = new Set([
  "typing",
  "reading",
  "searching",
  "scanning",
  "writing",
  "denied",
  "offline",
  "payment",
  "recovery",
]);
export function allowed(event, clip, reduced) {
  return (
    !!clip &&
    Object.hasOwn(events, event) &&
    (clip.group !== "Stunts" || (!reduced && !quiet.has(event)))
  );
}

export function sample(clip, frame, defaults) {
  const a = Math.min(clip.frames - 1, Math.max(0, frame));
  const i = Math.floor(a),
    u = a - i;
  const left = clip.samples[i],
    right = clip.samples[Math.min(i + 1, clip.frames - 1)];
  const state = { ...defaults };
  clip.channels.forEach((k, j) => (state[k] = left[j] + u * (right[j] - left[j])));
  return state;
}

// Blend on interruption, taking the shorter arc when a full rotation is winding down.
export function transition(from, to, fraction) {
  if (!from || fraction >= 1) return to;
  const t = fraction * fraction * (3 - 2 * fraction);
  const s = { ...to };
  for (const k of Object.keys(s)) {
    let d = (from[k] ?? to[k]) - to[k];
    if (k === "turn" || k === "pitch") d -= 360 * Math.round(d / 360);
    s[k] += d * (1 - t);
  }
  return s;
}
