import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const $ = (id) => document.getElementById(id);
const config = CONTROL_DATA;
const names = config.expressions;
const colours = Object.entries(config.colours);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const defaultPose = {
  tilt: 0,
  stretch: 100,
  armL: 0,
  armR: 0,
  handL: 0,
  handR: 0,
  x: 0,
  y: 0,
};
const pose = { ...defaultPose };
const rad = Math.PI / 180;
let yaw = 0,
  index = config.defaultExpression,
  follow = true,
  drag = null,
  playing = false;
const view = $("view");

async function init() {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const bytes = Uint8Array.from(atob("GLB_DATA"), (c) => c.charCodeAt(0));
  const model = (await new GLTFLoader().parseAsync(bytes.buffer, "")).scene;
  const scene = new THREE.Scene();
  scene.add(model, new THREE.HemisphereLight(0xfffaff, 0xffe4c9, 1.53));
  function softbox(x, y, z, power, colour) {
    const light = new THREE.DirectionalLight(colour, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  softbox(-4, 6, 6, 1.53, 0xfff8f3);
  softbox(5, 4, 5, 0.96, 0xe4edff);
  softbox(2, 3, -3, 1.9, 0xfff2e8);
  const cam = new THREE.OrthographicCamera(-2.6, 2.6, 2.6, -2.6, 7, 18);
  cam.position.set(0, 3.95, 12);
  cam.lookAt(0, 2, 0);
  const bones = {},
    shapes = [],
    paints = new Set();
  model.traverse((o) => {
    if (o.isBone) bones[o.userData.name || o.name] = o;
    if (o.isMesh) {
      o.frustumCulled = false;
      if (o.morphTargetDictionary) shapes.push(o);
      if (o.material.name.startsWith("01 |")) paints.add(o.material);
      if (o.material.name.startsWith("03 |")) o.material.metalness = 0.12;
    }
  });
  if (!paints.size || !shapes.length || !bones["Arm.L"]) throw Error("Incomplete model");
  view.append(renderer.domElement);
  $("still").hidden = true;
  $("tip").textContent = "Drag or use arrow keys to rotate";
  const weights = names.map((_, i) => +(i === index));
  const target = weights.slice();
  const gazeStart = bones.Gaze.position.y;
  let motion;
  let last = 0,
    blinkStart = -1,
    nextBlink = 0,
    nextFace = 0,
    waiting = false;
  function invalidate() {
    if (!waiting && !document.hidden) {
      waiting = true;
      requestAnimationFrame(render);
    }
  }
  function render(now) {
    waiting = false;
    if (document.hidden) return;
    const frame = motion?.tick(now);
    const applied = frame || pose;
    const dt = Math.min(80, now - last);
    last = now;
    const blend = reduceMotion.matches ? 1 : 1 - Math.exp(-dt / 79);
    let moving = false;
    weights.forEach((w, i) => {
      if (w === target[i]) return;
      weights[i] = Math.abs(w - target[i]) < 0.002 ? target[i] : w + (target[i] - w) * blend;
      moving = true;
    });
    const t = (now - blinkStart) / 260;
    const blink = frame
      ? frame.blink
      : blinkStart < 0 || t >= 1
        ? 0
        : Math.sin(Math.PI * Math.max(0, t)) ** 2;
    if (t >= 1) blinkStart = -1;
    for (const o of shapes) {
      const dict = o.morphTargetDictionary;
      const isEye = "Blink" in dict;
      for (let i = 1; i < names.length; i++)
        o.morphTargetInfluences[dict[names[i]]] = weights[i] * (isEye ? 1 - blink : 1);
      if (isEye) o.morphTargetInfluences[dict.Blink] = blink;
    }
    if (motion) motion.transform(model, frame, yaw);
    else model.rotation.y = yaw;
    const s = applied.stretch / 100,
      side = 1 / Math.sqrt(s);
    bones.Body.scale.set(side, s, side);
    bones.Body.rotation.z = -rad * applied.tilt;
    bones.Gaze.rotation.z = -0.00125 * applied.x;
    bones.Gaze.position.y = gazeStart + 0.00074 * applied.y;
    for (const suffix of ["L", "R"]) {
      const sign = suffix === "L" ? 1 : -1;
      for (const joint of ["Arm", "Hand"]) {
        const b = bones[joint + "." + suffix];
        const angle = sign * rad * applied[joint.toLowerCase() + suffix];
        b.rotation.z = angle;
      }
    }
    renderer.render(scene, cam);
    if (moving || blinkStart >= 0) invalidate();
  }
  function resize() {
    const w = view.clientWidth,
      h = view.clientHeight,
      r = w / h;
    const span = Math.max(2.55, 2.32 / r);
    cam.top = span;
    cam.bottom = -span;
    cam.left = -span * r;
    cam.right = span * r;
    cam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    invalidate();
  }
  new ResizeObserver(resize).observe(view);
  resize();
  function select(i) {
    index = i;
    target.forEach((_, j) => (target[j] = +(i === j)));
    ($("emotion") || document.querySelector("h1")).textContent = "Piku · " + names[i];
    Array.from($("faces").children).forEach((el, n) =>
      el.setAttribute("aria-pressed", String(n === i)),
    );
    invalidate();
  }
  let finish = 0,
    cycling = false,
    colourTimer;
  function autoColour(enable) {
    clearInterval(colourTimer);
    cycling = enable;
    $("cycle").setAttribute("aria-pressed", String(enable));
    if (enable) {
      const advance = () => {
        if (!document.hidden) paint((finish + 1) % colours.length);
      };
      advance();
      colourTimer = setInterval(advance, 3300);
    }
  }
  $("cycle").onclick = () => autoColour(!cycling);
  function paint(i) {
    finish = i;
    const [label, hex] = colours[i];
    $("colourName").textContent = label;
    paints.forEach((material) => material.color.set("#" + hex));
    Array.from($("colours").children).forEach((el, n) =>
      el.setAttribute("aria-pressed", String(n === i)),
    );
    invalidate();
  }
  function setPlay(on) {
    playing = on;
    clearInterval(nextFace);
    $("play").textContent = on ? "Pause" : "Play expressions";
    if (on) {
      const advance = () => {
        if (!document.hidden) select((index + 1) % names.length);
      };
      advance();
      nextFace = setInterval(advance, 1650);
    }
  }
  names.forEach((label, i) => {
    const el = document.createElement("button");
    el.textContent = label;
    el.onclick = () => {
      setPlay(false);
      select(i);
    };
    $("faces").append(el);
  });
  colours.forEach(([label, hex], i) => {
    const el = document.createElement("button");
    el.title = label;
    el.setAttribute("aria-label", label);
    el.style.backgroundColor = "#" + hex;
    el.onclick = () => {
      autoColour(false);
      paint(i);
    };
    $("colours").append(el);
  });
  const sliders = [
    ["Tilt", "tilt", -12, 12],
    ["Stretch", "stretch", 86, 114],
    ["Left arm", "armL", -72, 26],
    ["Right arm", "armR", -72, 26],
    ["Left hand", "handL", -35, 35],
    ["Right hand", "handR", -35, 35],
    ["Look across", "x", -100, 100],
    ["Look up", "y", -100, 100],
  ];
  sliders.forEach(([label, key, min, max], i) => {
    const wrap = document.createElement("label");
    wrap.textContent = label;
    const el = document.createElement("input");
    Object.assign(el, { type: "range", min, max, id: key, value: pose[key] });
    el.oninput = () => {
      if (key === "x" || key === "y") enableGaze(false);
      pose[key] = el.valueAsNumber;
      invalidate();
    };
    wrap.append(el);
    $(i < 4 ? "controls" : "extra").append(wrap);
  });
  function look(x, y) {
    $("x").value = pose.x = x;
    $("y").value = pose.y = y;
    invalidate();
  }
  function enableGaze(on) {
    follow = on;
    $("follow").setAttribute("aria-pressed", String(on));
  }
  function blink() {
    blinkStart = performance.now();
    invalidate();
  }
  function autoBlink() {
    clearTimeout(nextBlink);
    if (document.hidden || reduceMotion.matches) return;
    nextBlink = setTimeout(
      () => {
        if (!["Sleepy", "Happy", "Polite", "Laughing", "Relaxed"].includes(names[index])) blink();
        autoBlink();
      },
      3600 + Math.random() * 1800,
    );
  }
  $("play").onclick = () => setPlay(!playing);
  $("follow").onclick = () => {
    enableGaze(!follow);
    look(0, 0);
  };
  $("blink").onclick = blink;
  function reset() {
    setPlay(false);
    enableGaze(!reduceMotion.matches);
    yaw = 0;
    blinkStart = -1;
    autoColour(false);
    Object.assign(pose, defaultPose);
    Object.keys(pose).forEach((key) => ($(key).value = pose[key]));
    select(0);
    paint(0);
    autoBlink();
  }
  $("reset").onclick = reset;
  view.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    drag = { x: e.clientX, start: yaw };
    if (follow && e.pointerType === "touch") {
      const box = view.getBoundingClientRect();
      look(
        ((e.clientX - box.left) / box.width) * 200 - 100,
        100 - ((e.clientY - box.top) / box.height) * 200,
      );
    }
    view.setPointerCapture(e.pointerId);
  };
  view.onpointermove = (e) => {
    if (drag) {
      yaw = drag.start + ((e.clientX - drag.x) * Math.PI * 2) / view.clientWidth;
      invalidate();
    } else if (follow) {
      const box = view.getBoundingClientRect();
      look(
        ((e.clientX - box.left) / box.width) * 200 - 100,
        100 - ((e.clientY - box.top) / box.height) * 200,
      );
    }
  };
  view.onpointerleave = () => {
    if (follow) look(0, 0);
  };
  view.onlostpointercapture = () => {
    drag = null;
  };
  view.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      yaw += e.key === "ArrowLeft" ? -0.21 : 0.21;
      invalidate();
    }
  };
  document.addEventListener("visibilitychange", () => {
    autoBlink();
    if (!document.hidden) invalidate();
  });
  reduceMotion.addEventListener("change", () => {
    autoBlink();
    if (reduceMotion.matches) {
      enableGaze(false);
      setPlay(false);
      autoColour(false);
    }
  });
  enableGaze(!reduceMotion.matches);
  select(index);
  paint(0);
  autoBlink();
  // Optional build-time extension. Standalone expression previews have no wardrobe.
  if (typeof installWardrobe === "function") {
    const wardrobe = await installWardrobe({
      model,
      cam,
      invalidate,
      pose,
      select,
      paint,
      colour: () => finish,
      setPlay,
      autoColour,
      reduceMotion,
      loader: new GLTFLoader(),
      setYaw: (angle) => {
        yaw = angle;
        invalidate();
      },
    });
    if (typeof installMotion === "function") {
      motion = installMotion({
        wardrobe,
        invalidate,
        select,
        setPlay,
        autoColour,
        reduceMotion,
        pose,
        cam,
        view,
        expression: () => index,
      });
    }
  }
  view.dataset.ready = "true";
}

init().catch((error) => {
  console.error(error);
  $("tip").textContent = "3D unavailable. Open Piku_Demo.mp4 or the PNG previews.";
  $("still").hidden = false;
  document.querySelectorAll("button,input,canvas").forEach((el) => (el.hidden = true));
  document.querySelector(".panel").hidden = true;
});
