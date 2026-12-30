import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { basePath } from "./settings";
import catalog from "./catalog.json";
import data from "./tracks.json";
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
};
const rad = Math.PI / 180;
const points = Object.keys(defaults) as (keyof Pose)[];
const palettes = Object.values(catalog.colours);
const loader = new GLTFLoader();
async function load(file: { id: string; bytes: number }, signal: AbortSignal) {
  const res = await fetch(basePath + file.id + ".glb", {
    signal,
    credentials: "omit",
    redirect: "error",
    mode: "same-origin",
  });
  if (!res.ok) throw Error("Missing asset");
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength !== file.bytes) throw Error("Unexpected model length");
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
  const body = load(catalog.body, abort.signal).then((model) => {
    if (abort.signal.aborted) {
      dispose(model);
      return model;
    }
    scene.add(model);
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
    blinkAt = 4000,
    clock = 0;
  let clip: (typeof tracks)[number] | undefined;
  let nextFrame: ReturnType<typeof setTimeout> | undefined;
  function request() {
    clearTimeout(nextFrame);
    if (!raf && !document.hidden && model && !abort.signal.aborted)
      raf = requestAnimationFrame(render);
  }
  function render(now: number) {
    raf = 0;
    if (!model || document.hidden) return;
    try {
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      if (!props.paused) {
        time += dt;
        clock += dt;
        elapsed += dt;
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
      const look = catalog.looks[props.outfit - 1];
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
      if (clock > blinkAt + 240) blinkAt = clock + 3000 + Math.random() * 2600;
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
    if (!old || p.outfit !== old.outfit) {
      const id = ++generation;
      const look = catalog.looks[p.outfit - 1];
      const base = await body;
      if (abort.signal.aborted || generation !== id) return;
      const parts = await Promise.all(
        look.parts.map((file) => {
          if (!partCache.has(file.id)) partCache.set(file.id, attach(file));
          return partCache.get(file.id)!;
        }),
      );
      if (abort.signal.aborted || generation !== id) return;
      if (!model) gazeY = nodes.get("Gaze")!.position.y;
      model = base;
      items.forEach((o) => (o.visible = false));
      items = parts;
      parts.forEach((o) => (o.visible = true));
      const extra = look.signature
        ? 1.06
        : look.id === 20
          ? 1.25
          : [9, 13, 19].includes(look.id)
            ? 0.72
            : [3, 4].includes(look.id)
              ? 0.3
              : 0;
      camera.zoom = 1 / (1 + extra * 0.19);
      camera.position.y = 4.15 + extra * 0.45;
      camera.updateProjectionMatrix();
    }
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
    if (!document.hidden) request();
  }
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
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", fail);
      dispose(scene);
      renderer.dispose();
    },
  };
}
