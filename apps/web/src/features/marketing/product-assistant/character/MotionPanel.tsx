"use client";
import { useState } from "react";
import { Play, Shuffle, Smile, Library, RotateCcw, Timer, Sparkles } from "lucide-react";
import catalog from "./catalog.json";
import {
  actionFor,
  defaultMotion,
  funnyLooks,
  funnyRotationSeconds,
  intervals,
  isSmartMode,
  paceKeys,
  reactions,
  triggers,
  triggerKeys,
  type Motion,
  type Pace,
  type Settings,
  type Trigger,
} from "./settings";
import css from "./studio.module.css";

const pages = { Rotation: Shuffle, Reactions: Smile, Library };
const timingLabels = { looks: "Outfit change", faces: "Facial expression", moves: "Idle move" };
const actionName = (id: string) => catalog.actions.find((a) => a.id === id)?.name;
const delays = [0, 30, 60, 90, 120, 180, 300];
const seconds = (n: number) => (n ? n + " seconds" : "Never");

export function MotionPanel({
  s,
  edit,
  changeRotation,
  preview,
  previewEffect,
  selected,
}: {
  s: Settings;
  edit: (patch: Partial<Settings>) => void;
  changeRotation: (rotation: Settings["rotation"]) => void;
  preview: (trigger?: Trigger) => void;
  previewEffect: () => void;
  selected?: Trigger;
}) {
  const [page, setPage] = useState<keyof typeof pages>("Rotation");
  const m = s.motion ?? defaultMotion;
  const smart = isSmartMode(s.rotation);
  const hasStunts = catalog.actions.some((a) => a.group === "Stunts" && s.actions.includes(a.id));
  function update(patch: Partial<Motion>) {
    const next = { ...m, ...patch };
    edit({ motion: JSON.stringify(next) === JSON.stringify(defaultMotion) ? undefined : next });
  }
  function bind(trigger: Trigger, value: string) {
    const bindings = { ...m.bindings };
    if (value) bindings[trigger] = value;
    else delete bindings[trigger];
    update({ bindings });
    preview(trigger);
  }
  return (
    <>
      <div className={css.motionPages} role="group" aria-label="Motion settings">
        {(Object.keys(pages) as (keyof typeof pages)[]).map((key) => {
          const Icon = pages[key];
          return (
            <button
              type="button"
              key={key}
              aria-pressed={key === page}
              onClick={() => {
                setPage(key);
                preview();
              }}
            >
              <Icon size={16} aria-hidden />
              {key}
            </button>
          );
        })}
      </div>
      {page === "Rotation" && (
        <>
          <div className={css.motionIntro}>
            <h2>Automatic rotation</h2>
            <p>
              {smart
                ? "Each look appears once before the set repeats. Changes pause while Piku helps someone."
                : "Choose a smart rotation to set the timing and transition between looks."}
            </p>
          </div>
          <label>
            Change outfit
            <select
              value={s.rotation}
              onChange={(e) =>
                changeRotation(isSmartMode(e.target.value) ? e.target.value : +e.target.value)
              }
            >
              <option value={0}>Keep selected look</option>
              <option value="smart-funny">Smart · {funnyLooks.length} funny looks</option>
              <option value="smart-all">Smart · All {catalog.looks.length} looks</option>
              <option value={funnyRotationSeconds}>
                Funny {funnyLooks.length} · every {funnyRotationSeconds} seconds
              </option>
              {[3, 4, 5].map((n) => (
                <option key={n} value={n * 60}>
                  Every {n} minutes
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={s.stunts}
              onChange={(e) => edit({ stunts: e.target.checked })}
            />
            Play stunts while idle
          </label>
          {s.stunts && !hasStunts && (
            <p>Enable at least one stunt in Library to play idle moves.</p>
          )}
          {smart && (
            <>
              <div className={css.motionBlock}>
                <h3>
                  <Timer size={17} aria-hidden /> Timing
                </h3>
                <div className={css.motionFields}>
                  {(Object.keys(intervals) as (keyof typeof intervals)[]).map((key) => (
                    <label key={key}>
                      {timingLabels[key]}
                      <select
                        disabled={key === "moves" && (!s.stunts || !hasStunts)}
                        value={m[key]}
                        onChange={(e) => update({ [key]: e.target.value as Pace })}
                      >
                        {paceKeys.map((p) => (
                          <option key={p} value={p}>
                            {intervals[key][p].join("–")} seconds
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <label>
                    Special stunt after
                    <select
                      value={m.specialAfter}
                      disabled={!s.stunts || !hasStunts}
                      onChange={(e) => update({ specialAfter: +e.target.value })}
                    >
                      {[30, 45, 60, 90].map((n) => (
                        <option key={n} value={n}>
                          {seconds(n)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <p>Special stunts use the next available move after this delay.</p>
              </div>
              <div className={css.motionBlock}>
                <h3>
                  <Sparkles size={17} aria-hidden /> Outfit transition
                </h3>
                <div className={css.motionLine}>
                  <select
                    aria-label="Outfit transition"
                    value={m.effect}
                    onChange={(e) => {
                      const v = e.target.value;
                      update({ effect: v === "off" || v === "shuffle" ? v : +v });
                    }}
                  >
                    <option value="shuffle">Shuffle all six effects</option>
                    {catalog.magic.names.map((name, i) => (
                      <option key={name} value={i}>
                        {name}
                      </option>
                    ))}
                    <option value="off">No effect</option>
                  </select>
                  <button type="button" disabled={m.effect === "off"} onClick={previewEffect}>
                    <Play size={15} aria-hidden /> Play effect
                  </button>
                </div>
              </div>
            </>
          )}
          <p>Reduced motion, pause and hide preferences always take priority.</p>
        </>
      )}
      {page === "Reactions" && (
        <>
          <div className={css.row}>
            <h2>Chat reactions</h2>
            <button
              type="button"
              onClick={() => {
                update({ bindings: {}, speed: 1, sleepAfter: 90, napAfter: 120 });
                preview();
              }}
            >
              <RotateCcw size={14} aria-hidden />
              Reset reactions
            </button>
          </div>
          <div className={css.motionBlock}>
            <label>
              Reaction speed
              <select value={m.speed} onChange={(e) => update({ speed: +e.target.value })}>
                <option value="0.75">Gentle · 0.75×</option>
                <option value="1">Normal · 1×</option>
                <option value="1.25">Quick · 1.25×</option>
              </select>
            </label>
            <div className={css.motionFields}>
              {(["sleepAfter", "napAfter"] as const).map((k) => (
                <label key={k}>
                  {k === "sleepAfter" ? "Open chat sleeps after" : "Launcher naps after"}
                  <select
                    value={m[k]}
                    disabled={m.bindings.inactive === "off"}
                    onChange={(e) => update({ [k]: +e.target.value })}
                  >
                    {delays.map((n) => (
                      <option key={n} value={n}>
                        {seconds(n)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p>The launcher naps for five seconds. An open chat wakes on activity.</p>
          </div>
          <div className={css.motionIntro}>
            <h3>When to react</h3>
            <p>Choose a move to preview it. Disabled animations can be enabled in Library.</p>
          </div>
          <div className={css.bindings}>
            {triggerKeys.map((key) => {
              const [label, options] = triggers[key];
              const standard = key === "hover" && !s.stunts ? "wink" : reactions[key];
              const active = actionFor(s, key);
              return (
                <div key={key} data-selected={selected === key} className={css.binding}>
                  <label htmlFor={"piku-" + key}>{label}</label>
                  <select
                    id={"piku-" + key}
                    value={m.bindings[key] ?? ""}
                    onChange={(e) => bind(key, e.target.value)}
                  >
                    <option value="">
                      Default · {actionName(standard)}
                      {s.actions.includes(standard) ? "" : " (disabled)"}
                    </option>
                    {options.map((id) => (
                      <option key={id} disabled={!s.actions.includes(id)} value={id}>
                        {actionName(id)}
                        {s.actions.includes(id) ? "" : " (disabled)"}
                      </option>
                    ))}
                    <option value="off">Off</option>
                  </select>
                  <button
                    type="button"
                    aria-label={"Preview " + label}
                    disabled={!active}
                    onClick={() => preview(key)}
                  >
                    <Play size={15} aria-hidden />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
      {page === "Library" && (
        <>
          <div className={css.motionIntro}>
            <h2>Animation library</h2>
            <p>
              {s.actions.length} of {catalog.actions.length} enabled. Turning off a move removes it
              from live reactions and automatic rotation.
            </p>
          </div>
          {["Gestures", "Support", "Stunts"].map((group) => (
            <div key={group}>
              <h3>{group}</h3>
              <div className={css.options}>
                {catalog.actions
                  .filter((a) => a.group === group)
                  .map((a) => (
                    <label key={a.id}>
                      <input
                        type="checkbox"
                        checked={s.actions.includes(a.id)}
                        onChange={(e) =>
                          edit({
                            actions: e.target.checked
                              ? [...s.actions, a.id]
                              : s.actions.filter((id) => id !== a.id),
                          })
                        }
                      />
                      {a.name}
                    </label>
                  ))}
              </div>
            </div>
          ))}
        </>
      )}
    </>
  );
}
