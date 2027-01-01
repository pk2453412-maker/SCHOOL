import library from "../motion.json";
import { events, quiet, allowed, sample, transition } from "./player.mjs";
const $ = (id) => document.getElementById(id);
const tracks = JSON.parse("CLIPS_DATA");
const clips = library.clips.map((c) => ({ ...c, ...tracks[c.id] }));
const byId = new Map(clips.map((c) => [c.id, c]));
const funny = clips.slice(25, 45);
const rad = Math.PI / 180;

export function installMotion({
  wardrobe,
  invalidate,
  select,
  setPlay,
  autoColour,
  reduceMotion,
  pose,
  view,
  cam,
  expression,
}) {
  const panel = $("motionPanel"),
    progress = $("timeline"),
    pause = $("pauseMotion"),
    stop = $("stopMotion");
  const buttons = new Map(),
    event = $("supportEvent"),
    loop = $("repeat");
  let current,
    paused = false,
    mode = "",
    time = 0,
    last = null,
    from,
    state,
    restoreLook,
    originalFace,
    match;
  let held = false;
  const figure = view.closest("figure");
  const base = () => ({ ...library.defaults, ...pose });
  const limits = ["armL", "armR", "handL"].map($);
  const permit = (c) => allowed(event.value, c, reduceMotion.matches);
  for (const [key, [title]] of Object.entries(events)) event.add(new Option(title, key));
  for (const group of new Set(clips.map((c) => c.group))) {
    const h = document.createElement("h3"),
      row = document.createElement("div");
    h.textContent = group;
    $("actions").append(h, row);
    for (const c of clips.filter((c) => c.group === group)) {
      const b = document.createElement("button"),
        num = document.createElement("span");
      num.textContent = String(clips.indexOf(c) + 1).padStart(2, "0");
      num.setAttribute("aria-hidden", "true");
      b.setAttribute("aria-label", c.name);
      b.dataset.clip = c.id;
      b.append(num, c.name);
      b.onclick = () => start(c, "single");
      row.append(b);
      buttons.set(c, b);
    }
  }
  function status() {
    const reduced = reduceMotion.matches;
    panel.dataset.action = current?.id || "";
    panel.dataset.paused = String(paused);
    $("now").textContent = current
      ? current.name + (reduced ? " · still" : held ? " · holding" : paused ? " · paused" : "")
      : "Choose a clip";
    $("policy").textContent = reduced
      ? "Reduced motion is on. Faces stay still and stunts are off."
      : quiet.has(event.value)
        ? "Stunts are off during this support event."
        : event.value === "manual"
          ? "Choose a support event to preview its reaction."
          : "Return to Manual preview to clear the event.";
    pause.disabled = !current || reduced || held;
    pause.textContent = paused ? "Resume" : "Pause";
    stop.disabled = !current && event.value === "manual";
    $("reel").disabled = quiet.has(event.value) || reduced;
    $("funnyReel").disabled = $("reel").disabled;
    for (const [c, b] of buttons) {
      b.disabled = !permit(c);
      b.setAttribute("aria-pressed", String(c === current));
    }
  }
  function restore() {
    if (restoreLook) restoreLook();
    restoreLook = undefined;
  }
  function finish(reset = false) {
    const wasPlaying = !!current;
    if (!reset) restore();
    restoreLook = undefined;
    if (wasPlaying && !reset) {
      select(originalFace);
      $("match").checked = match;
    }
    mode = "";
    current = null;
    paused = false;
    state = null;
    last = null;
    progress.value = 0;
    status();
    invalidate();
  }
  function start(c, kind) {
    if (!permit(c)) return;
    if (!current) {
      originalFace = expression();
      match = $("match").checked;
    }
    if (kind === "single" && (mode === "event" || mode === "funny")) restore();
    setPlay(false);
    autoColour(false);
    $("match").checked = false;
    if (kind === "funny") wardrobe.preset(c.outfit, true);
    held = false;
    mode = kind;
    from = state || base();
    current = c;
    time = 0;
    last = null;
    paused = false;
    progress.value = 0;
    select(c.expression);
    status();
    invalidate();
  }
  function react(value) {
    if (typeof value !== "string" || !Object.hasOwn(events, value)) return;
    event.value = value;
    wardrobe.cycle(false);
    if (value === "manual") {
      finish();
      return;
    }
    const keepGlasses = value === "scanning" && mode === "event" && !!restoreLook;
    if (!keepGlasses) restore();
    let c = byId.get(events[value][1]);
    if (!permit(c)) c = byId.get("idle");
    start(c, "event");
    if (value === "scanning" && !keepGlasses) {
      restoreLook = wardrobe.snapshot();
      wardrobe.preset(2);
    }
  }
  event.onchange = () => react(event.value);
  window.addEventListener("piku:support", (e) => react(e.detail));
  $("reel").onclick = () => {
    react("manual");
    start(clips[0], "all");
  };
  $("funnyReel").onclick = () => {
    react("manual");
    restoreLook = wardrobe.snapshot(true);
    start(funny[0], "funny");
  };
  stop.onclick = () => finish();
  pause.onclick = () => {
    paused = !paused;
    last = null;
    status();
    invalidate();
  };
  $("reset").addEventListener("click", () => {
    event.value = "manual";
    loop.checked = false;
    $("speed").value = "1";
    finish(true);
  });
  for (const id of ["faces", "play", "blink", "follow"])
    $(id).addEventListener(
      "click",
      () => {
        if (current) finish();
      },
      true,
    );
  for (const id of ["controls", "extra"])
    $(id).addEventListener(
      "input",
      () => {
        if (current) finish();
      },
      true,
    );
  for (const id of ["looks", "slots", "prev", "next", "clearMix", "rotateLooks"])
    $(id).addEventListener(
      "click",
      () => {
        restoreLook = undefined;
        if (mode === "funny") finish();
      },
      true,
    );
  $("match").addEventListener("change", () => {
    if (current) {
      match = $("match").checked;
      finish();
    }
  });
  let reduced = reduceMotion.matches;
  function syncPreference() {
    if (reduced === reduceMotion.matches) return;
    reduced = reduceMotion.matches;
    react(event.value);
  }
  reduceMotion.addEventListener("change", syncPreference);
  document.addEventListener("visibilitychange", () => {
    last = null;
    if (!document.hidden) invalidate();
  });
  function next() {
    if (mode === "all" || mode === "funny") {
      const list = mode === "funny" ? funny : clips;
      const n = list.indexOf(current) + 1;
      if (n < list.length || loop.checked) return start(list[n % list.length], mode);
    } else if (mode === "event") {
      const target = events[event.value][2];
      if (target === "hold") {
        paused = true;
        held = true;
        status();
        return;
      }
      return start(target === "repeat" ? current : byId.get(target), "event");
    } else if (loop.checked) return start(current, "single");
    finish();
  }
  function tick(now) {
    syncPreference();
    if (!current) return null;
    if (reduceMotion.matches) return base();
    if (paused && state) return state;
    if (!paused && last !== null)
      time += Math.max(0, Math.min(now - last, 100)) * Number($("speed").value);
    last = now;
    const frame = (time * current.fps) / 1000;
    if (frame >= current.frames && !paused) {
      next();
      if (!current) return null;
    }
    const position = (time * current.fps) / 1000;
    progress.value = Math.min(1, position / (current.frames - 1));
    const target = sample(current, position, library.defaults);
    state = transition(from, target, Math.min(time / 145, 1));
    if (mode === "single" && !loop.checked) {
      state = transition(base(), state, Math.min(1, Math.max(0, (current.frames - position) / 3)));
    }
    for (const el of limits) state[el.id] = Math.max(+el.min, Math.min(+el.max, state[el.id]));
    if (!paused) invalidate();
    return state;
  }
  function transform(model, p, yaw) {
    // Blender Z-up becomes Y-up in the exported rig. Centre the turn at barrel height.
    const { pitch, turn, lift, shift } = p || library.defaults;
    model.rotation.set(pitch * rad, yaw + turn * rad, 0, "YXZ");
    model.position.set(0, -2, 0).applyQuaternion(model.quaternion);
    model.position.x += shift;
    model.position.y += 2 + lift;
    figure.style.setProperty(
      "--shadow-x",
      (shift * view.clientWidth * cam.zoom) / (cam.right - cam.left) + "px",
    );
    figure.style.setProperty("--shadow-size", String(1 - 0.4 * lift));
    figure.style.setProperty("--shadow-alpha", String(1 - 0.7 * lift));
  }
  status();
  return { tick, transform };
}
