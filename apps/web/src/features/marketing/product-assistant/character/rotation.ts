import catalog from "./catalog.json";
import { defaultMotion, intervals, funnyLooks, type Timing, type SmartMode } from "./settings";

const cheerful = [
  "Happy",
  "Wink",
  "Excited",
  "Surprised",
  "Cool",
  "Celebration",
  "Laughing",
  "Relaxed",
  "Welcome",
].map((name) => catalog.expressions.indexOf(name));
const special = ["spin", "flip", "backflip", "twirl"];
const surprise = ["rocket", "celebrate"];
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];
const between = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

export function rotationPlan(
  mode: SmartMode,
  outfit: number,
  actions: string[],
  expression?: number,
  timing: Timing = defaultMotion,
) {
  const looksIn = intervals.looks[timing.looks];
  const facesIn = intervals.faces[timing.faces];
  const movesIn = intervals.moves[timing.moves];
  const specialIn = timing.specialAfter * 1000;
  const looks = (mode === "smart-funny" ? funnyLooks : catalog.looks).map((l) => l.id);
  const first = looks.includes(outfit) ? outfit : looks[0];
  const moves = catalog.actions
    .filter((a) => a.group === "Stunts" && actions.includes(a.id))
    .map((a) => a.id);
  const firstFace =
    first === outfit && expression !== undefined ? expression : catalog.looks[first - 1].expression;
  const key = JSON.stringify([mode, first, moves, firstFace, looksIn, facesIn, movesIn, specialIn]);
  return { looks, first, firstFace, moves, key, looksIn, facesIn, movesIn, specialIn };
}
export type RotationPlan = ReturnType<typeof rotationPlan>;

function delay([min, max]: readonly [number, number]) {
  return between(min * 1000, max * 1000);
}

// Count only visible, unpaused idle time. No chat or account data enters the checkpoint.
export function begin(plan: RotationPlan) {
  return {
    key: plan.key,
    outfit: plan.first,
    remaining: plan.looks.filter((id) => id !== plan.first),
    expression: plan.firstFace,
    signaturePending: true,
    recent: [] as string[],
    move: "",
    specialCount: 0,
    sinceSpecial: 0,
    lookAge: 0,
    lookIn: delay(plan.looksIn),
    faceIn: delay(plan.facesIn),
    moveIn: plan.moves.length ? 3200 : Infinity,
    restIn: Infinity,
  };
}
export type Rotation = ReturnType<typeof begin>;

export function nextDelay(r: Rotation) {
  return Math.min(r.faceIn, r.lookIn, r.moveIn, r.restIn);
}

function changeLook(r: Rotation, plan: RotationPlan) {
  // Draw without replacement. At the cycle boundary the last look is still eligible later.
  if (!r.remaining.length) r.remaining = [...plan.looks];
  r.outfit = pick(r.remaining.filter((id) => id !== r.outfit));
  r.remaining = r.remaining.filter((id) => id !== r.outfit);
  r.signaturePending = true;
  r.expression = r.outfit === plan.first ? plan.firstFace : catalog.looks[r.outfit - 1].expression;
  r.faceIn = delay(plan.facesIn);
  r.lookAge = 0;
  r.lookIn = delay(plan.looksIn);
}

function perform(r: Rotation, plan: RotationPlan) {
  const { moves } = plan;
  const fresh = moves.filter((id) => !r.recent.includes(id));
  const signature = catalog.looks[r.outfit - 1].signature;
  const big = r.sinceSpecial >= plan.specialIn;
  const featured = big ? (r.specialCount === 2 ? surprise : special) : [];
  const normal = fresh.filter((id) =>
    [
      "jump",
      "dance",
      "sway",
      "laugh",
      "hiccup",
      "paddle",
      "rubber",
      "peek",
      "windup",
      "boomerang",
    ].includes(id),
  );
  const feature = featured.filter((id) => fresh.includes(id));
  if (feature.length) r.move = pick(feature);
  else if (r.signaturePending && signature && fresh.includes(signature)) r.move = signature;
  else r.move = pick(normal.length ? normal : fresh);
  if (big) {
    r.sinceSpecial = 0;
    r.specialCount = (r.specialCount + 1) % 3;
  }
  if (!feature.length || r.move === signature) r.signaturePending = false;
  r.recent = [r.move, ...r.recent].slice(0, Math.min(4, moves.length - 1));
  r.restIn = 2700;
  r.moveIn = delay(plan.movesIn);
}

// Advance a single deadline at most. A slow tab must never replay missed actions in a burst.
export function advance(r: Rotation, plan: RotationPlan, elapsed: number) {
  const delta = Math.max(0, Math.min(elapsed, nextDelay(r)));
  r.lookIn -= delta;
  r.lookAge += delta;
  r.faceIn -= delta;
  r.moveIn -= delta;
  r.restIn -= delta;
  r.sinceSpecial += delta;
  if (r.restIn <= 0) {
    r.move = "";
    r.restIn = Infinity;
  }
  if (r.lookIn <= 0) changeLook(r, plan);
  if (r.faceIn <= 0) {
    r.expression = pick(cheerful.filter((face) => face !== r.expression));
    r.faceIn = delay(plan.facesIn);
  }
  if (r.moveIn <= 0) {
    // If a move would be cut off, bring the change forward within the chosen window
    // or finish the move first when the current look has only just appeared.
    if (r.lookIn < 2700) {
      if (r.lookAge >= plan.looksIn[0] * 1000) changeLook(r, plan);
      else r.lookIn = 2700;
    }
    perform(r, plan);
  }
}

export function checkpoint(r: Rotation) {
  return JSON.stringify({ ...r, move: "", restIn: null });
}

export function restore(plan: RotationPlan, raw: string | null): Rotation {
  if (raw) {
    try {
      const r = JSON.parse(raw);
      const validDelay = (value: number, max: number) =>
        Number.isFinite(value) && value >= 0 && value <= max;
      if (
        r.key === plan.key &&
        plan.looks.includes(r.outfit) &&
        Array.isArray(r.remaining) &&
        r.remaining.length < plan.looks.length &&
        new Set(r.remaining).size === r.remaining.length &&
        r.remaining.every((id: number) => id !== r.outfit && plan.looks.includes(id)) &&
        Array.isArray(r.recent) &&
        r.recent.length <= Math.min(4, Math.max(0, plan.moves.length - 1)) &&
        r.recent.every((id: string) => plan.moves.includes(id)) &&
        typeof r.signaturePending === "boolean" &&
        Number.isInteger(r.expression) &&
        catalog.expressions[r.expression] &&
        [0, 1, 2].includes(r.specialCount) &&
        validDelay(r.lookIn, plan.looksIn[1] * 1000) &&
        validDelay(r.lookAge, plan.looksIn[1] * 1000) &&
        validDelay(r.faceIn, plan.facesIn[1] * 1000) &&
        (!plan.moves.length ||
          (validDelay(r.moveIn, plan.movesIn[1] * 1000) &&
            validDelay(r.sinceSpecial, plan.specialIn + plan.movesIn[1] * 1000)))
      ) {
        return {
          ...r,
          move: "",
          restIn: Infinity,
          moveIn: plan.moves.length ? r.moveIn : Infinity,
          sinceSpecial: plan.moves.length ? r.sinceSpecial : 0,
        };
      }
    } catch {
      /* Ignore a corrupt or outdated tab checkpoint. */
    }
  }
  return begin(plan);
}
