"use client";
import { createContext, useContext, type ReactNode, useEffect, useState, useRef } from "react";
import { MessageCircleQuestion, Pause, Play, Eye, EyeOff } from "lucide-react";
import {
  actionFor,
  funnyRotationSeconds,
  isActive,
  outfitAt,
  portrait,
  scheduled,
  type Audience,
  type Reaction,
  type Settings,
} from "./settings";
import type { SceneInput, mount } from "./renderer";
import catalog from "./catalog.json";
import { useSmartRotation } from "./useSmartRotation";

type Mode = "play" | "pause" | "hide";
let bucket: number | undefined;
const Context = createContext<ReturnType<typeof useSettings>>({
  settings: undefined,
  mode: "play",
  choose: () => {},
});
export function useCharacter() {
  return useContext(Context);
}
export function SupportAppearance({
  children,
  audience,
}: {
  children: ReactNode;
  audience: Audience;
}) {
  const controller = useSettings(audience);
  return <Context.Provider value={controller}>{children}</Context.Provider>;
}
function useSettings(audience: Audience) {
  const [settings, setSettings] = useState<Settings>();
  const [mode, setMode] = useState<Mode>("play");
  useEffect(() => {
    let active = true;
    try {
      const stored = localStorage.getItem("support.motion");
      if (stored === "pause" || stored === "hide") setMode(stored);
    } catch {}
    if (bucket === undefined) {
      bucket = Math.floor(Math.random() * 100);
      try {
        const saved = sessionStorage.getItem("support.stage");
        if (saved && /^\d{1,2}$/.test(saved)) bucket = Number(saved);
        sessionStorage.setItem("support.stage", String(bucket));
      } catch {}
    }
    const abort = new AbortController();
    let generation = 0;
    async function refresh() {
      if (document.hidden) return;
      const id = ++generation;
      try {
        const response = await fetch("/api/v1/public/support-character", {
          credentials: "omit",
          signal: abort.signal,
          referrerPolicy: "no-referrer",
          cache: "no-store",
        });
        if (!response.ok) return;
        const data: Settings = await response.json();
        if (active && id === generation) {
          const next = isActive(data, audience, bucket!) ? data : undefined;
          setSettings((previous) =>
            JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
          );
        }
      } catch {
        /* Keep the last published look when offline. */
      }
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("piku-published", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      abort.abort();
      clearInterval(timer);
      window.removeEventListener("piku-published", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [audience]);
  function choose(next: Mode) {
    setMode(next);
    try {
      localStorage.setItem("support.motion", next);
    } catch {}
  }
  return { settings, mode, choose };
}

export function CharacterButtons({ control }: { control: ReturnType<typeof useCharacter> }) {
  if (!control.settings) return null;
  const { mode, choose } = control;
  const hidden = mode === "hide",
    paused = mode === "pause";
  return (
    <div className="flex gap-0.5">
      {!hidden && (
        <button
          type="button"
          className="rounded-lg p-1.5 hover:bg-white/15"
          aria-label={paused ? "Resume mascot" : "Pause mascot"}
          title={paused ? "Resume mascot" : "Pause mascot"}
          onClick={() => choose(paused ? "play" : "pause")}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      )}
      <button
        type="button"
        className="rounded-lg p-1.5 hover:bg-white/15"
        aria-label={hidden ? "Show mascot" : "Hide mascot"}
        title={hidden ? "Show mascot" : "Hide mascot"}
        onClick={() => choose(hidden ? "play" : "hide")}
      >
        {hidden ? <Eye size={16} /> : <EyeOff size={16} />}
      </button>
    </div>
  );
}

export function Mascot({
  control,
  event,
  onAnimated,
  header = false,
}: {
  control: ReturnType<typeof useCharacter>;
  event: Reaction;
  onAnimated?: (ready: boolean) => void;
  header?: boolean;
}) {
  if (!control.settings || control.mode === "hide")
    return <MessageCircleQuestion aria-hidden="true" size={23} />;
  const s = control.settings;
  return (
    <Character
      settings={s}
      event={event}
      onAnimated={onAnimated}
      paused={control.mode === "pause"}
      size={header ? Math.min(s.size, 58) : s.size}
    />
  );
}

export function Character({
  settings: s,
  event,
  onAnimated,
  size,
  paused = false,
  demo,
  previewEffect,
  previewChange,
}: {
  settings: Settings;
  event: Reaction;
  onAnimated?: (ready: boolean) => void;
  size: number;
  paused?: boolean;
  demo?: string;
  previewEffect?: SceneInput["effect"];
  previewChange?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof mount> | null>(null);
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false),
    [still, setStill] = useState(true);
  const [now, setNow] = useState(0),
    [step, setStep] = useState(0),
    [stunt, setStunt] = useState<string>();
  const actions = s.actions.join(",");
  useEffect(() => {
    if (!ready || !onAnimated) return;
    onAnimated(true);
    return () => onAnimated(false);
  }, [ready, onAnimated]);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: EventTarget & { saveData?: boolean };
    };
    const check = () =>
      setStill(media.matches || (device.deviceMemory ?? 8) <= 2 || !!device.connection?.saveData);
    check();
    media.addEventListener("change", check);
    device.connection?.addEventListener?.("change", check);
    return () => {
      media.removeEventListener("change", check);
      device.connection?.removeEventListener?.("change", check);
    };
  }, []);
  useEffect(() => {
    setNow(Date.now());
    if (!s.schedule) return;
    const timer = setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [s.schedule]);
  const fixed = scheduled(s, now);
  const auto = event === "ready" && !still && !paused && !demo && !failed;
  // Reopening a paused chat only needs its portrait. Keep an already mounted pose frozen.
  const renderModel = !still && !failed && (!paused || ready);
  const smart = useSmartRotation(s, auto && !fixed && ready);
  const legacyRotation = typeof s.rotation === "number" ? s.rotation : 0;
  useEffect(() => {
    setStep(0);
  }, [s.rotation, s.outfit]);
  useEffect(() => {
    if (!auto || fixed || !legacyRotation) return;
    const timer = setInterval(() => {
      if (!document.hidden) setStep((x) => x + 1);
    }, legacyRotation * 1000);
    return () => clearInterval(timer);
  }, [auto, fixed, legacyRotation]);
  const inspecting =
    event === "scanning" && actionFor(s, event) !== null && !paused && !still && !failed;
  const inspector = catalog.looks[30]; // Inspector Oops has a magnifying glass.
  const outfit = inspecting ? inspector.id : (fixed ?? smart?.outfit ?? outfitAt(s, now, step));
  const preset =
    (smart || s.rotation === funnyRotationSeconds) && !fixed && !inspecting
      ? catalog.looks[outfit - 1]
      : s;
  const colour = inspecting
    ? inspector.colour
    : smart && outfit === s.outfit
      ? s.colour
      : preset.colour;
  const expression = smart && !fixed && auto ? smart.expression : preset.expression;
  const legacyStunts = !smart && s.stunts;
  useEffect(() => {
    setStunt(undefined);
    if (!auto || !legacyStunts) return;
    const pool = catalog.actions.filter(
      (a) => a.group === "Stunts" && actions.split(",").includes(a.id),
    );
    if (!pool.length) return;
    let timeout: ReturnType<typeof setTimeout>;
    const signature = pool.find((a) => a.id === catalog.looks[outfit - 1].signature)?.id;
    let first = true;
    const perform = () => {
      if (document.hidden) return;
      setStunt(first && signature ? signature : pool[Math.floor(Math.random() * pool.length)].id);
      first = false;
      timeout = setTimeout(() => setStunt(undefined), 2700);
    };
    const intro = signature ? setTimeout(perform, 3200) : undefined;
    const timer = setInterval(perform, 24000);
    return () => {
      clearTimeout(intro);
      clearInterval(timer);
      clearTimeout(timeout);
    };
  }, [auto, legacyStunts, actions, outfit]);
  const move = smart ? (!fixed && smart.move) || undefined : stunt;
  const action = demo ?? actionFor(s, event, auto ? move : undefined);
  const loop =
    !!demo ||
    ((!move || !auto) &&
      ["ready", "typing", "searching", "reading", "writing", "scanning", "inactive"].includes(
        event,
      ));
  const transition = s.motion?.effect ?? "shuffle";
  const effect =
    smart && ready && auto && !fixed
      ? transition === "off"
        ? undefined
        : transition
      : previewEffect;
  const speed = event === "ready" ? 1 : (s.motion?.speed ?? 1);
  const input: SceneInput = {
    outfit,
    colour,
    expression,
    action,
    paused,
    loop,
    speed,
    effect,
    previewChange,
  };
  const latest = useRef(input);
  useEffect(() => {
    latest.current = {
      outfit,
      colour,
      expression,
      action,
      paused,
      loop,
      speed,
      effect,
      previewChange,
    };
    engine.current?.update(latest.current);
  }, [outfit, colour, expression, action, paused, loop, speed, effect, previewChange]);
  useEffect(() => {
    if (!renderModel || !ref.current) return;
    let alive = true;
    const error = () => {
      if (alive) {
        setReady(false);
        setFailed(true);
      }
    };
    import("./renderer")
      .then(({ mount }) => {
        if (!alive || !ref.current) return;
        engine.current = mount(
          ref.current,
          (v) => {
            if (alive) setReady(v);
          },
          error,
        );
        engine.current.update(latest.current);
      })
      .catch(error);
    return () => {
      alive = false;
      engine.current?.destroy();
      engine.current = null;
      setReady(false);
    };
  }, [renderModel]);
  return (
    <span
      aria-hidden="true"
      data-piku={ready ? "animated" : "still"}
      data-outfit={outfit}
      data-expression={expression}
      data-reaction={event}
      data-action={action ?? "none"}
      className="relative inline-block shrink-0"
      style={{ width: size, height: size }}
    >
      {!ready && (
        <img
          alt=""
          src={portrait(outfit)}
          width={size}
          height={size}
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(portrait(1))) e.currentTarget.src = portrait(1);
          }}
          className="absolute inset-0 size-full object-contain"
        />
      )}
      {renderModel && (
        <canvas
          ref={ref}
          className="absolute inset-0 size-full"
          style={{ opacity: ready ? 1 : 0 }}
        />
      )}
    </span>
  );
}
