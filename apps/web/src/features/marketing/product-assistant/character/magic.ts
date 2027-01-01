import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { modelBytes } from "./modelAssets";
import catalog from "./catalog.json";

const { magic } = catalog;
export type ChangeEffect = "shuffle" | number;
export function chooseEffect(queue: number[], previous: number) {
  if (!queue.length) queue.push(...magic.names.map((_, i) => i));
  const pool = queue.filter((i) => i !== previous);
  const id = pool[Math.floor(Math.random() * pool.length)];
  queue.splice(queue.indexOf(id), 1);
  return id;
}

// The six Blender scenes share a pivot. Keep the pencil rig separate so its
// skeletal pose and face can play beneath the swap without reloading the body.
export async function loadMagic(signal: AbortSignal) {
  const bytes = await modelBytes({ id: "outfit-fx", bytes: magic.bytes }, signal);
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes, "");
  const pivot = scene.getObjectByName("MorphPivot");
  if (!pivot || !animations.length) throw Error("Invalid transition scene");
  const mixer = new T.AnimationMixer(scene);
  for (const clip of animations) {
    const action = mixer.clipAction(clip);
    action.setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
  }
  const meshes: T.Mesh[] = [];
  scene.traverse((o) => {
    if (o instanceof T.Mesh) meshes.push(o);
  });
  scene.visible = false;
  const pending: number[] = [];
  let index = -1,
    time = 0;
  function stop() {
    scene.visible = false;
    pivot!.position.set(0, 2, 0);
    pivot!.quaternion.identity();
    pivot!.scale.setScalar(1);
  }
  function start(effect: ChangeEffect) {
    if (effect === "shuffle") index = chooseEffect(pending, index);
    else {
      index = effect;
      pending.length = 0;
    }
    scene.visible = true;
    time = 0;
  }
  function tick(dt: number) {
    time += dt;
    const frame = Math.min(magic.frames - 1, (time * magic.fps) / 1000);
    // Blender exports frame 1 at 1/fps. Avoid wrapping the last key to frame 1.
    // Keep LoopOnce tracks playable after the last scene. Hitting the exact
    // end time pauses the action, even after a subsequent seek.
    const seconds = (index * magic.frames + 1 + frame) / magic.fps;
    mixer.setTime(Math.min(seconds, (magic.frames * magic.names.length) / magic.fps - 0.0001));
    for (const mesh of meshes) mesh.visible = mesh.scale.lengthSq() > 1e-6;
    return { swap: frame >= Math.floor(magic.frames / 2), done: frame >= magic.frames - 1 };
  }
  return {
    scene,
    pivot,
    start,
    stop,
    tick,
    get name() {
      return magic.names[index];
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
    },
  };
}
