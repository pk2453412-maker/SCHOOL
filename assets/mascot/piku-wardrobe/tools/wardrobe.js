// Injected only in the Phase 3 offline studio. The base scene persists across swaps.
const $ = (id) => document.getElementById(id);
const {
  characters: [piku],
  pieces,
} = JSON.parse("MANIFEST_DATA");
const encoded = JSON.parse("PARTS_DATA");
const thumbnails = JSON.parse("THUMBS_DATA");
const slots = [...new Set(Object.values(pieces).map((p) => p.slot))];
const labels = {
  Head: "Headwear",
  Eyes: "Eyewear",
  Neck: "Collar & jacket",
  Back: "Back",
  Audio: "Headphones",
  Hand: "Handheld prop",
};

function conflict(items) {
  for (const key of items) {
    const a = pieces[key];
    if (!a) return "Missing accessory";
    for (const other of items) {
      if (key === other) continue;
      const b = pieces[other];
      if (!b) return "Missing accessory";
      if (a.slot === b.slot || a.blocks.includes(b.slot) || a.blocks.includes(other))
        return a.name + " and " + b.name + " cannot be worn together.";
    }
  }
}

export async function installWardrobe({
  model,
  cam,
  loader,
  invalidate,
  pose,
  select,
  paint,
  colour,
  setPlay,
  autoColour,
  setYaw,
  reduceMotion,
}) {
  const mounts = new Map();
  model.traverse((o) => {
    if (o.userData.name?.startsWith("Mount.")) mounts.set(o.userData.name, o);
  });
  const cache = new Map();
  const controls = {};
  let current = piku.fallback,
    active = [],
    generation = 0,
    timer = null;
  function cycle(on) {
    clearInterval(timer);
    timer = null;
    $("rotateLooks").textContent = on ? "Pause outfits" : "Auto outfit";
    $("rotateLooks").setAttribute("aria-pressed", String(on));
    if (on) {
      const advance = () => {
        if (!document.hidden) preset((current % piku.looks.length) + 1);
      };
      advance();
      timer = setInterval(advance, 3600);
    }
  }
  function part(key) {
    if (!cache.has(key)) {
      const spec = pieces[key];
      const mount = mounts.get(spec.mount);
      if (!mount || !encoded[key]) throw Error("missing part");
      const bytes = Uint8Array.from(atob(encoded[key]), (c) => c.charCodeAt(0));
      cache.set(
        key,
        loader.parseAsync(bytes.buffer, "").then(({ scene }) => {
          if (scene.children.length !== 1 || scene.children[0].userData.socket !== spec.mount)
            throw Error("wrong socket");
          scene.visible = false;
          mount.add(scene);
          return scene;
        }),
      );
    }
    return cache.get(key);
  }
  function sync(items, look, loaded = []) {
    for (const node of active) node.visible = false;
    for (const node of loaded) node.visible = true;
    active = loaded;
    current = look?.id ?? 0;
    const title = look?.name ?? "Your mix";
    $("lookTitle").textContent = title;
    $("counter").textContent = look ? String(look.id).padStart(2, "0") + " / " + piku.looks.length : "Custom";
    $("looks")
      .querySelectorAll("button")
      .forEach((btn, i) => btn.setAttribute("aria-pressed", String(current === i + 1)));
    for (const [slot, input] of Object.entries(controls)) {
      const other = items.filter((k) => pieces[k].slot !== slot);
      for (const opt of input.options) {
        const issue = opt.value && conflict([...other, opt.value]);
        opt.disabled = !!issue;
        opt.title = issue || "";
      }
      input.value = items.find((k) => pieces[k].slot === slot) || "";
    }
    // The ear cups displace the hands. Restore the user's pose on removal.
    const headphones = items.includes("headset") || items.includes("visor") || items.includes("bunny");
    const prop = items.some((k) => pieces[k].slot === "Hand");
    for (const id of ["armL", "armR", "handL"]) {
      const el = $(id);
      el.min = id === "handL" ? (prop ? -12 : -35) : prop && id === "armL" ? -32 : -72;
      el.max =
        id === "handL"
          ? prop
            ? 12
            : 35
          : headphones
            ? id === "armL"
              ? -22
              : -38
            : prop && id === "armL"
              ? 6
              : 26;
      el.value = el.dataset.requested ?? pose[id];
      pose[id] = el.valueAsNumber;
    }
    const extra = look?.id >= 21 ? 1.08 : items.includes("party")
      ? 1.28
      : items.includes("beanie") || items.includes("antenna")
        ? 0.74
        : items.includes("turban")
          ? 0.52
          : items.some((k) => pieces[k].slot === "Head")
            ? 0.27
            : 0;
    cam.position.y = 3.95 + extra * 0.5;
    cam.zoom = 5.1 / (5.1 + extra * 1.22);
    if ($("motionTab")) {
      cam.zoom *= 0.83;
      cam.position.y += 0.16;
    }
    cam.updateProjectionMatrix();
    if (look && $("match").checked) {
      setPlay(false);
      autoColour(false);
      select(look.expression);
      paint(look.colour);
    }
    $("view").dataset.outfit = String(current);
    $("view").dataset.pieces = items.join(" ");
    invalidate();
  }
  async function wear(items, look) {
    const issue = conflict(items);
    if (issue) {
      $("outfitStatus").textContent = issue;
      return;
    }
    const request = ++generation;
    $("outfitStatus").textContent = "";
    try {
      const loaded = await Promise.all(items.map(part));
      if (request !== generation) return;
      sync(items, look, loaded);
    } catch {
      if (request !== generation) return;
      cycle(false);
      sync([], piku.looks[piku.fallback - 1]);
      $("outfitStatus").textContent = "Accessory unavailable. Classic restored.";
    }
  }
  function preset(id, matchColour = false) {
    const look = piku.looks.find((l) => l.id === id) ?? piku.looks[piku.fallback - 1];
    if (matchColour) paint(look.colour);
    return wear(look.items, look);
  }
  function change(delta) {
    cycle(false);
    preset((((current || 1) - 1 + delta + piku.looks.length) % piku.looks.length) + 1);
  }
  for (const item of piku.looks) {
    const button = document.createElement("button"),
      img = document.createElement("img"),
      label = document.createElement("span");
    img.alt = "";
    img.src = "data:image/png;base64," + thumbnails[item.id];
    label.textContent = item.name;
    button.append(img, label);
    button.onclick = () => {
      cycle(false);
      preset(item.id);
    };
    $("looks").append(button);
  }
  for (const slot of slots) {
    const label = document.createElement("label"),
      input = document.createElement("select");
    label.textContent = labels[slot];
    input.id = "slot" + slot;
    input.add(new Option("None", ""));
    Object.entries(pieces)
      .filter(([, p]) => p.slot === slot)
      .forEach(([key, p]) => input.add(new Option(p.name, key)));
    controls[slot] = input;
    input.onchange = () => {
      cycle(false);
      const items = Object.values(controls)
        .map((el) => el.value)
        .filter(Boolean);
      const match = piku.looks.find(
        (l) => l.items.length === items.length && l.items.every((k) => items.includes(k)),
      );
      wear(items, match);
    };
    label.append(input);
    $("slots").append(label);
  }
  for (const key of ["armL", "armR", "handL"]) {
    const el = $(key);
    el.dataset.requested = el.value;
    el.addEventListener("input", () => (el.dataset.requested = el.value));
  }
  $("clearMix").onclick = () => {
    cycle(false);
    preset(1);
  };
  $("prev").onclick = () => change(-1);
  $("next").onclick = () => change(1);
  $("rotateLooks").onclick = () => cycle(!timer);
  $("reset").addEventListener("click", () => {
    cycle(false);
    for (const id of ["armL", "armR", "handL"]) $(id).dataset.requested = "0";
    $("match").checked = false;
    preset(1);
    setYaw(0);
  });
  const tabs = ["looks", "mix", "face"];
  if ($("motionTab")) tabs.unshift("motion");
  for (const name of tabs) {
    $(name + "Tab").onclick = () => {
      for (const t of tabs) {
        $(t + "Tab").setAttribute("aria-pressed", String(t === name));
        $(t + "Panel").hidden = t !== name;
      }
      if (name === "mix") cycle(false);
    };
  }
  $("faces").addEventListener("click", () => {
    $("match").checked = false;
  });
  $("colours").addEventListener("click", () => {
    $("match").checked = false;
  });
  for (const id of ["play", "cycle"])
    $(id).addEventListener("click", () => {
      $("match").checked = false;
    });
  reduceMotion.addEventListener("change", (e) => {
    if (e.matches) cycle(false);
  });
  await preset($("motionTab") ? 1 : 7);
  return {
    preset,
    cycle,
    snapshot(restoreColour = false) {
      const items = $("view").dataset.pieces.split(" ").filter(Boolean);
      const prior = piku.looks.find((l) => l.id === current);
      const saved = colour();
      return () => {
        if (restoreColour) paint(saved);
        return wear(items, prior);
      };
    },
  };
}
