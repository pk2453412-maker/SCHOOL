import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { modelBytes } from "./modelAssets";
import catalog from "./catalog.json";
import data from "./tracks.json";
import { loadMagic, type ChangeEffect } from "./magic";
const { defaults, tracks } = data;

type Pose = typeof defaults;
type Part = (typeof catalog.looks)[number]["parts"][number];
export type SceneInput = {
  outfit: number;
  colour: number;
  expression: number;
  action: string | null;
  paused: boolean;
  loop: boolean;
  speed: number;
  effect?: ChangeEffect;
  previewChange?: number;
};
const rad = Math.PI / 180;
const points = Object.keys(defaults) as (keyof Pose)[];
const palettes = Object.values(catalog.colours);
const loader = new GLTFLoader();
async function load(file: { id: string; bytes: number }, signal: AbortSignal) {
  const bytes = await modelBytes(file, signal);
  return (await loader.parseAsync(bytes, "")).scene;
}

function dispose(group: T.Object3D) {
  group.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
    }
  });
}
function sample(t: (typeof tracks)[number], frame: number) {
  const pose = { ...defaults };
  const k = Math.floor(frame),
    a = t.samples[k],
    b = t.samples[k + 1] ?? a;
  t.channels.forEach(
    (channel, i) => (pose[channel as keyof Pose] = a[i] + (frame - k) * (b[i] - a[i])),
  );
  return pose;
}

export function mount(canvas: HTMLCanvasElement, ready: (ok: boolean) => void, fail: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const abort = new AbortController();
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2.8, 2.8, 2.8, -2.8, 6, 20);
  camera.position.set(0, 4.15, 12);
  camera.lookAt(0, 2.2, 0);
  scene.add(new T.HemisphereLight(0xfffaff, 0xffe4c9, 1.53));
  for (const [x, y, z, power, color] of [
    [-4, 6, 6, 1.53, 0xfff8f3],
    [5, 4, 5, 0.96, 0xe4edff],
    [2, 3, -3, 1.9, 0xfff2e8],
  ]) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const nodes = new Map<string, T.Object3D>(),
    shapes: T.Mesh[] = [],
    paints = new Set<T.MeshStandardMaterial>();
  const partCache = new Map<string, Promise<T.Group>>();
  const carrier = new T.Group();
  const centre = new T.Group();
  carrier.position.y = 2;
  centre.position.y = -2;
  carrier.add(centre);
  scene.add(carrier);
  let magic: Awaited<ReturnType<typeof loadMagic>> | undefined;
  let loading: Promise<void> | undefined;
  let swap: (() => void) | undefined;
  function preload() {
    return (loading ??= loadMagic(abort.signal)
      .then((fx) => {
        if (abort.signal.aborted) {
          fx.dispose();
          dispose(fx.scene);
          return;
        }
        magic = fx;
        scene.add(fx.scene);
      })
      .catch(() => {
        /* The normal outfit swap still works without effects. */
      }));
  }
  function finishChange() {
    if (!magic?.scene.visible) return;
    swap?.();
    swap = undefined;
    magic.stop();
    carrier.position.set(0, 2, 0);
    carrier.quaternion.identity();
    carrier.scale.setScalar(1);
    delete canvas.dataset.transition;
  }
  function transition(effect: ChangeEffect, apply: () => void) {
    if (!magic) {
      apply();
      return;
    }
    magic.start(effect);
    canvas.dataset.transition = magic.name;
    swap = apply;
  }
  const body = load(catalog.body, abort.signal).then((model) => {
    if (abort.signal.aborted) {
      dispose(model);
      return model;
    }
    centre.add(model);
    model.traverse((o) => {
      nodes.set(o.userData.name || o.name, o);
      if (o instanceof T.Mesh) {
        o.frustumCulled = false;
        if (o.morphTargetDictionary) shapes.push(o);
        if (o.material.name.startsWith("01 |")) paints.add(o.material);
        if (o.material.name.startsWith("03 |")) o.material.metalness = 0.12;
      }
    });
    return model;
  });
  async function attach(file: Part) {
    const item = await load(file, abort.signal);
    if (abort.signal.aborted) {
      dispose(item);
      return item;
    }
    const parent = nodes.get(file.mount);
    if (!parent || item.children[0]?.userData.socket !== file.mount) {
      dispose(item);
      throw Error("Invalid mount");
    }
    item.visible = false;
    parent.add(item);
    return item;
  }
  let model: T.Group | undefined,
    gazeY = 0,
    items: T.Group[] = [],
    generation = 0;
  let props: SceneInput,
    started = false,
    raf = 0,
    last = 0,
    time = 0,
    pose = { ...defaults },
    previous = pose,
    elapsed = 0;
  let weights = catalog.expressions.map(() => 0),
    blinkAt = 2000 + Math.random() * 3000,
    clock = 0;
  let clip: (typeof tracks)[number] | undefined;
  let nextFrame: ReturnType<typeof setTimeout> | undefined;
  let inView = true;
  function request() {
    clearTimeout(nextFrame);
    if (!raf && inView && !document.hidden && model && !abort.signal.aborted)
      raf = requestAnimationFrame(render);
  }
  function render(now: number) {
    raf = 0;
    if (!model || document.hidden || !inView) return;
    try {
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      if (!props.paused) {
        time += dt * props.speed;
        clock += dt;
        elapsed += dt;
        if (magic?.scene.visible) {
          const { swap: reveal, done } = magic.tick(dt);
          if (reveal && swap) {
            swap();
            swap = undefined;
          }
          carrier.position.copy(magic.pivot.position);
          carrier.quaternion.copy(magic.pivot.quaternion);
          carrier.scale.copy(magic.pivot.scale);
          if (done) finishChange();
        }
      }
      const frame = clip ? (time * clip.fps) / 1000 : 0;
      const playing = clip && (props.loop || frame < clip.samples.length);
      const next = clip && playing ? sample(clip, frame % clip.samples.length) : { ...defaults };
      const blend = Math.min(1, elapsed / 170);
      for (const k of points) {
        let delta = previous[k] - next[k];
        if (k === "turn" || k === "pitch") delta -= Math.round(delta / 360) * 360;
        next[k] += delta * (1 - blend) ** 2 * (1 + 2 * blend);
      }
      pose = next;
      const look = catalog.looks[shownOutfit - 1];
      if ([7, 13, 25].includes(look.id)) {
        pose.armL = Math.min(pose.armL, -22);
        pose.armR = Math.min(pose.armR, -38);
      }
      if (look.parts.some((p) => p.mount === "Mount.Hand.L")) {
        pose.armL = T.MathUtils.clamp(pose.armL, -32, 6);
        pose.handL = T.MathUtils.clamp(pose.handL, -12, 12);
      }
      const scale = pose.stretch / 100,
        width = 1 / Math.sqrt(scale);
      const bodyBone = nodes.get("Body")!;
      bodyBone.rotation.z = -pose.tilt * rad;
      bodyBone.scale.set(width, scale, width);
      const gaze = nodes.get("Gaze")!;
      gaze.rotation.z = -0.00125 * pose.x;
      gaze.position.y = gazeY + 0.00074 * pose.y;
      for (const side of ["L", "R"])
        for (const joint of ["Arm", "Hand"]) {
          nodes.get(joint + "." + side)!.rotation.z =
            rad * (side === "L" ? 1 : -1) * pose[(joint.toLowerCase() + side) as keyof Pose];
        }
      model.rotation.set(pose.pitch * rad, pose.turn * rad, 0, "YXZ");
      model.position.set(0, -2, 0).applyQuaternion(model.quaternion);
      model.position.y += 2 + pose.lift;
      model.position.x += pose.shift;
      const hold = clip?.id === "concern" || clip?.id === "calm";
      const expression =
        clip && clip.id !== "idle" && (playing || hold) ? clip.expression : props.expression;
      weights = weights.map((w, i) =>
        T.MathUtils.lerp(w, Number(expression === i), started ? 1 - Math.exp(-dt / 65) : 1),
      );
      if (clock > blinkAt + 240) blinkAt = clock + 1760 + Math.random() * 3000;
      const blink =
        clock > blinkAt && ![1, 8, 11, 13, 14].includes(expression)
          ? Math.sin((Math.PI * (clock - blinkAt)) / 240) ** 2
          : pose.blink;
      for (const mesh of shapes) {
        const dict = mesh.morphTargetDictionary!,
          values = mesh.morphTargetInfluences!;
        const eyes = "Blink" in dict;
        for (let i = 1; i < weights.length; i++)
          values[dict[catalog.expressions[i]]] = weights[i] * (eyes ? 1 - blink : 1);
        if (eyes) values[dict.Blink] = blink;
      }
      renderer.render(scene, camera);
      if (!started) {
        ready(true);
        started = true;
      }
      // The source clips run at 24 fps. Leave time for rendering and the browser's next frame.
      if (!props.paused) nextFrame = setTimeout(request, 26);
    } catch {
      fail();
    }
  }
  let shownOutfit = 1;
  async function update(p: SceneInput) {
    const old = props;
    props = p;
    if (old?.action !== p.action || old?.loop !== p.loop) {
      clip = tracks.find((c) => c.id === p.action);
      previous = pose;
      elapsed = 0;
      time = 0;
    }
    if (old?.paused !== p.paused) last = 0;
    if (
      p.effect === undefined ||
      p.paused ||
      p.outfit !== old?.outfit ||
      p.previewChange !== old?.previewChange
    )
      finishChange();
    if (p.effect !== undefined) void preload();
    if (!old || p.outfit !== old.outfit) {
      const id = ++generation;
      const look = catalog.looks[p.outfit - 1];
      const base = await body;
      if (abort.signal.aborted || generation !== id) return;
      const parts = await Promise.all(
        look.parts.map((file) => {
          if (!partCache.has(file.id))
            partCache.set(
              file.id,
              attach(file).catch((error) => {
                partCache.delete(file.id);
                throw error;
              }),
            );
          return partCache.get(file.id)!;
        }),
      ).catch(() => null);
      if (abort.signal.aborted || generation !== id) return;
      // An unavailable accessory should not stop the rest of the wardrobe.
      const visibleLook = parts ? look : catalog.looks[0];
      if (!model) gazeY = nodes.get("Gaze")!.position.y;
      model = base;
      const apply = () => {
        items.forEach((o) => (o.visible = false));
        items = parts ?? [];
        shownOutfit = visibleLook.id;
        items.forEach((o) => (o.visible = true));
        const extra = visibleLook.signature
          ? 1.06
          : visibleLook.id === 20
            ? 1.25
            : [9, 13, 19].includes(visibleLook.id)
              ? 0.72
              : [3, 4].includes(visibleLook.id)
                ? 0.3
                : 0;
        camera.zoom = 1 / (1 + extra * 0.19);
        camera.position.y = 4.15 + extra * 0.45;
        camera.updateProjectionMatrix();
        paints.forEach((m) => m.color.set("#" + palettes[props.colour]));
        canvas.dataset.shown = String(shownOutfit);
      };
      if (started && props.effect !== undefined && !props.paused && old?.effect !== undefined)
        transition(props.effect, apply);
      else apply();
    } else if (p.previewChange && old.previewChange !== p.previewChange && p.effect !== undefined) {
      await preload();
      if (
        !abort.signal.aborted &&
        props.previewChange === p.previewChange &&
        !props.paused &&
        props.effect !== undefined
      )
        transition(p.effect, () => {});
    }
    if (!swap && canvas.dataset.shown === String(props.outfit))
      paints.forEach((m) => m.color.set("#" + palettes[props.colour]));
    request();
  }
  function resize() {
    const n = Math.min(640, Math.ceil(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
    if (n > 0) renderer.setSize(n, n, false);
    request();
  }
  function visibility() {
    last = 0;
    clearTimeout(nextFrame);
    cancelAnimationFrame(raf);
    raf = 0;
    if (!document.hidden && inView) request();
  }
  const viewport =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(([entry]) => {
          if (entry.isIntersecting === inView) return;
          inView = entry.isIntersecting;
          visibility();
        });
  viewport?.observe(canvas);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", visibility);
  canvas.addEventListener("webglcontextlost", fail);
  return {
    update: (p: SceneInput) =>
      update(p).catch(() => {
        if (!abort.signal.aborted) fail();
      }),
    destroy() {
      abort.abort();
      clearTimeout(nextFrame);
      cancelAnimationFrame(raf);
      observer.disconnect();
      viewport?.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", fail);
      magic?.dispose();
      delete canvas.dataset.transition;
      delete canvas.dataset.shown;
      dispose(scene);
      renderer.dispose();
    },
  };
}
