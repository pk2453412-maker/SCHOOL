"use client";
import { useState, type CSSProperties } from "react";
import {
  Monitor,
  Smartphone,
  Check,
  Undo2,
  History,
  Pause,
  Play,
  Send,
  Sparkles,
  Shirt,
  Clapperboard,
  Rocket,
  Box,
  CircleCheck,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import catalog from "./catalog.json";
import { MotionPanel } from "./MotionPanel";
import { Character } from "./Character";
import {
  audienceKeys,
  actionFor,
  type Trigger,
  funnyLooks,
  funnyRotationSeconds,
  isSmartMode,
  portrait,
  type Settings,
  type StudioState,
} from "./settings";
import { characterSchema } from "./schema";
import css from "./studio.module.css";

const labels = { admin: "Super Admin", owner: "School Owner", visitor: "Public visitor" };
const tabs = { Looks: Shirt, Motion: Clapperboard, Release: Rocket, History };
const colours = Object.entries(catalog.colours);
function localTime(value: string) {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function iso(value: string) {
  return value ? new Date(value).toISOString() : "";
}
function toggle<T>(values: T[], v: T) {
  return values.includes(v) ? values.filter((x) => x !== v) : [...values, v];
}

export function CharacterStudio({ state }: { state: StudioState }) {
  const [live, setLive] = useState(state);
  const [s, set] = useState(state.settings);
  const [mobile, setMobile] = useState(false),
    [paused, pause] = useState(false);
  const [clip, play] = useState("");
  const [trigger, setTrigger] = useState<Trigger>();
  const effect = s.motion?.effect ?? "shuffle";
  const shownClip = trigger ? (actionFor(s, trigger) ?? "") : clip;
  const [previewChange, replay] = useState(0);
  const [filter, setFilter] = useState("all");
  const funnyMoves = catalog.looks.flatMap((l) => (l.signature ? [l.signature] : []));
  const visibleLooks = catalog.looks.filter(
    (l) => filter === "all" || (filter === "funny") === Boolean(l.signature),
  );
  const funnyEnabled = s.stunts && funnyMoves.every((id) => s.actions.includes(id));
  const smart = isSmartMode(s.rotation);
  const rotatingFunny = s.rotation === funnyRotationSeconds || s.rotation === "smart-funny";
  const [tab, select] = useState("Looks");
  const [busy, saving] = useState(false),
    [status, say] = useState("");
  const [confirm, ask] = useState<"publish" | number | null>(null);
  const [previewSchedule, showSchedule] = useState(false);

  const valid = characterSchema.safeParse(s).success;
  const changed = JSON.stringify(s) !== JSON.stringify(live.settings);
  const preview = {
    ...s,
    schedule: null,
    rotation: 0,
    stunts: false,
    outfit: previewSchedule && s.schedule ? s.schedule.outfit : s.outfit,
  };
  const look = catalog.looks[trigger === "scanning" && shownClip ? 30 : preview.outfit - 1];
  function edit(p: Partial<Settings>) {
    set((old) => ({ ...old, ...p }));
    say("");
    ask(null);
  }
  function changeRotation(rotation: Settings["rotation"]) {
    if (isSmartMode(rotation)) {
      const pool = rotation === "smart-funny" ? funnyLooks : catalog.looks;
      const first = pool.find((l) => l.id === s.outfit) ?? pool[0];
      edit(
        first.id === s.outfit
          ? { rotation }
          : { rotation, outfit: first.id, colour: first.colour, expression: first.expression },
      );
      showSchedule(false);
      play("");
      pause(false);
      return;
    }
    if (rotation !== funnyRotationSeconds) return edit({ rotation });
    const first = funnyLooks.find((l) => l.id === s.outfit) ?? funnyLooks[0];
    edit({
      rotation,
      outfit: first.id,
      colour: first.colour,
      expression: first.expression,
      stunts: true,
      actions: [...new Set([...s.actions, ...funnyMoves])],
    });
    showSchedule(false);
    play(first.signature ?? "");
    pause(false);
  }
  async function publish() {
    if (busy || confirm === null) return;
    saving(true);
    say("");
    try {
      const res = await fetch("/api/v1/platform/support/character", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          confirm === "publish"
            ? { action: "publish", settings: s, version: live.version }
            : { action: "rollback", target: confirm, version: live.version },
        ),
      });
      if (!res.ok) {
        say(
          res.status === 409
            ? "A newer version is live. Reload before publishing."
            : res.status === 401
              ? "Sign in again with two-factor verification."
              : "Changes were not published. Check permissions and try again.",
        );
        return;
      }
      const next: StudioState = await res.json();
      setLive(next);
      setTrigger(undefined);
      set(next.settings);
      showSchedule(false);
      play("");
      say("Published version " + next.version + ". Open support windows refresh within a minute.");
      window.dispatchEvent(new Event("piku-published"));
    } catch {
      say("Could not confirm publication. Reload to check the latest version.");
    } finally {
      saving(false);
      ask(null);
    }
  }
  return (
    <section className={css.studio}>
      <header>
        <div className={css.identity}>
          <span className={css.mark}>
            <Sparkles size={26} aria-hidden="true" />
          </span>
          <div>
            <h1>Character Studio</h1>
            <div className={css.meta}>
              <span className={css.live}>
                {live.version ? "Live version " + live.version : "Default settings"}
              </span>
              <span>
                {changed
                  ? "Unsaved changes"
                  : `Piku · ${catalog.looks.length} looks · ${catalog.actions.length} animations`}
              </span>
            </div>
          </div>
        </div>
        <div className={css.row}>
          <button
            type="button"
            disabled={busy || !changed}
            onClick={() => {
              set(live.settings);
              setTrigger(undefined);
              play("");
              showSchedule(false);
              ask(null);
              say("");
            }}
          >
            <Undo2 size={16} />
            Discard
          </button>
          <button
            type="button"
            className={css.primary}
            disabled={busy || !changed || !valid}
            onClick={() => ask("publish")}
          >
            <Send size={16} />
            Publish
          </button>
        </div>
      </header>
      {confirm !== null && (
        <div role="group" aria-label="Confirm release" className={css.confirm}>
          <b>
            {confirm === "publish"
              ? "Publish this design?"
              : "Restore version " + confirm + " as a new release?"}
          </b>
          <p>
            {confirm === "publish"
              ? s.enabled
                ? s.audiences.map((a) => labels[a]).join(", ") + " · " + s.rollout + "% rollout"
                : "The standard support icon will replace Piku."
              : "This replaces the current draft and live settings."}
          </p>
          <button disabled={busy} onClick={() => ask(null)}>
            Cancel
          </button>
          <button disabled={busy} className={css.primary} onClick={() => void publish()}>
            {busy ? "Saving…" : "Confirm release"}
          </button>
        </div>
      )}
      {status && (
        <p role="status" className={css.note}>
          {status}
        </p>
      )}
      {!valid && (
        <p role="alert">
          Choose at least one audience and a valid schedule with an end after its start.
        </p>
      )}
      <div className={css.grid}>
        <div className={css.preview}>
          <div className={css.row}>
            <h2 className={css.previewTitle}>
              <Box size={18} aria-hidden="true" /> Preview
            </h2>
            <div className={css.devices}>
              <button
                aria-label="Desktop preview"
                aria-pressed={!mobile}
                onClick={() => setMobile(false)}
              >
                <Monitor size={16} />
              </button>
              <button
                aria-label="Mobile preview"
                aria-pressed={mobile}
                onClick={() => setMobile(true)}
              >
                <Smartphone size={16} />
              </button>
            </div>
          </div>
          <div className={css.stage}>
            <svg className={css.orbit} viewBox="0 0 400 308" aria-hidden="true">
              <g stroke="#bee6ff" fill="none" strokeWidth=".9">
                <circle cx="200" cy="146" r="126" opacity=".16" strokeDasharray="2 6" />
                <ellipse
                  cx="200"
                  cy="146"
                  rx="185"
                  ry="68"
                  transform="rotate(-27 200 146)"
                  opacity=".17"
                />
                <ellipse
                  cx="200"
                  cy="268"
                  rx="104"
                  ry="15"
                  fill="#7bc3ff"
                  fillOpacity=".09"
                  opacity=".42"
                />
                <ellipse
                  cx="200"
                  cy="268"
                  rx="80"
                  ry="10"
                  fill="#97ebff"
                  fillOpacity=".17"
                  opacity=".75"
                />
              </g>
              <path
                fill="#ffda84"
                d="M85 72q1 12 11 13-10 1-11 13-1-12-11-13 10-1 11-13M322 178q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10"
              />
              <path
                fill="#c5e4ff"
                d="M297 39q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9M59 182l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"
              />
              <g fill="#cff0ff">
                <circle cx="111" cy="44" r="2" />
                <circle cx="343" cy="120" r="2.5" />
                <circle cx="116" cy="219" r="2" />
                <circle cx="286" cy="226" r="1.5" />
              </g>
            </svg>
            <Character
              size={288}
              settings={preview}
              event={trigger ?? "ready"}
              demo={shownClip || undefined}
              previewEffect={tab === "Motion" && effect !== "off" && !trigger ? effect : undefined}
              previewChange={previewChange}
              paused={paused}
            />
            <div className={css.caption}>
              <h2>{look.name}</h2>
              <p>
                <i style={{ background: "#" + colours[s.colour][1] }} />
                {colours[s.colour][0]} ·{" "}
                {shownClip
                  ? catalog.actions.find((a) => a.id === shownClip)?.name
                  : catalog.expressions[s.expression]}
              </p>
            </div>
          </div>
          <div className={css.row}>
            <select
              aria-label="Preview animation"
              value={shownClip}
              onChange={(e) => {
                setTrigger(undefined);
                play(e.target.value);
                pause(false);
              }}
            >
              <option value="">Resting face</option>
              {catalog.actions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => pause(!paused)}
              aria-label={paused ? "Play preview" : "Pause preview"}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          </div>
          <div className={css.placement}>
            <span>Launcher preview</span>
            <span>
              {mobile ? "Mobile" : "Desktop"} · {s.size}px
            </span>
          </div>
          <div
            className={css.screen}
            data-mobile={mobile}
            style={{ justifyContent: s.side === "right" ? "flex-end" : "flex-start" }}
          >
            <div aria-hidden="true" className={css.wireframe} />
            {s.enabled ? (
              <img alt="Launcher position" width={s.size} height={s.size} src={portrait(look.id)} />
            ) : (
              <b>Standard icon</b>
            )}
          </div>
          {s.schedule && (
            <label>
              <input
                type="checkbox"
                checked={previewSchedule}
                onChange={(e) => showSchedule(e.target.checked)}
              />
              Preview scheduled look
            </label>
          )}
        </div>
        <fieldset disabled={busy} className={css.controls}>
          <div className={css.tabs}>
            {Object.entries(tabs).map(([t, Icon]) => (
              <button
                key={t}
                onClick={() => {
                  select(t);
                  setTrigger(undefined);
                  play("");
                }}
                aria-pressed={tab === t}
              >
                <Icon size={17} aria-hidden="true" />
                {t}
              </button>
            ))}
          </div>
          {tab === "Looks" && (
            <>
              <div className={css.wardrobe}>
                <h2>Wardrobe</h2>
                <div className={css.filter}>
                  <SlidersHorizontal size={15} aria-hidden="true" />
                  <select
                    aria-label="Filter characters"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="all">All ({catalog.looks.length})</option>
                    <option value="funny">Funny ({funnyMoves.length})</option>
                    <option value="original">
                      Original ({catalog.looks.length - funnyMoves.length})
                    </option>
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </div>
              </div>
              {(filter === "funny" || look.signature) && (
                <div className={css.funny}>
                  <p>Choose a look to preview its signature move.</p>
                  {funnyEnabled ? (
                    <span>
                      <CircleCheck size={15} aria-hidden="true" />
                      Funny moves enabled
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        edit({ stunts: true, actions: [...new Set([...s.actions, ...funnyMoves])] })
                      }
                    >
                      Enable funny moves
                    </button>
                  )}
                </div>
              )}
              <div className={css.looks}>
                {visibleLooks.map((l) => (
                  <button
                    key={l.id}
                    style={{ "--tint": "#" + colours[l.colour][1] } as CSSProperties}
                    aria-pressed={s.outfit === l.id}
                    onClick={() => {
                      edit(
                        l.signature || s.rotation === "smart-all"
                          ? { outfit: l.id, colour: l.colour, expression: l.expression }
                          : { outfit: l.id, rotation: rotatingFunny ? 0 : s.rotation },
                      );
                      play(l.signature ?? "");
                      pause(false);
                      showSchedule(false);
                    }}
                  >
                    {s.outfit === l.id && (
                      <span className={css.tick}>
                        <Check size={12} strokeWidth={3} aria-hidden="true" />
                      </span>
                    )}
                    <img src={portrait(l.id)} width="90" height="90" alt="" />
                    {l.name}
                  </button>
                ))}
              </div>
              <h3>Body colour</h3>
              {smart ? (
                <p>
                  The first look keeps your chosen colour and face. Other looks use their own
                  presets.
                </p>
              ) : (
                rotatingFunny && (
                  <p>
                    Rotation uses each character’s own colour and face. Choose a fixed look in
                    Motion to customise them.
                  </p>
                )
              )}
              <div className={css.palette}>
                {colours.map(([name, hex], i) => (
                  <button
                    aria-label={name}
                    title={name}
                    key={name}
                    style={{ background: "#" + hex, color: i === 10 ? "white" : "#17334b" }}
                    aria-pressed={i === s.colour}
                    disabled={rotatingFunny && !smart}
                    onClick={() => edit({ colour: i })}
                  >
                    {s.colour === i && <Check size={16} />}
                  </button>
                ))}
              </div>
              <div className={css.row}>
                <label>
                  Resting face
                  <select
                    value={s.expression}
                    disabled={rotatingFunny && !smart}
                    onChange={(e) => {
                      edit({ expression: +e.target.value });
                      play("");
                    }}
                  >
                    {catalog.expressions.map((name, i) => (
                      <option key={name} value={i}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Position
                  <select
                    value={s.side}
                    onChange={(e) => edit({ side: e.target.value as Settings["side"] })}
                  >
                    <option value="right">Bottom right</option>
                    <option value="left">Bottom left</option>
                  </select>
                </label>
              </div>
              <label>
                Launcher size · {s.size}px
                <input
                  type="range"
                  min="44"
                  max="80"
                  value={s.size}
                  onChange={(e) => edit({ size: +e.target.value })}
                />
              </label>
            </>
          )}
          {tab === "Motion" && (
            <MotionPanel
              s={s}
              edit={edit}
              changeRotation={changeRotation}
              selected={trigger}
              preview={(event) => {
                setTrigger(event);
                play("");
                pause(false);
              }}
              previewEffect={() => {
                setTrigger(undefined);
                play("");
                pause(false);
                replay((i) => i + 1);
              }}
            />
          )}
          {tab === "Release" && (
            <>
              <h2>Visibility</h2>
              <label>
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={(e) => edit({ enabled: e.target.checked })}
                />
                Show Piku on AI Support
              </label>
              <h3>Audience</h3>
              {audienceKeys.map((a) => (
                <label key={a}>
                  <input
                    type="checkbox"
                    checked={s.audiences.includes(a)}
                    onChange={() => edit({ audiences: toggle(s.audiences, a) })}
                  />
                  {labels[a]}
                </label>
              ))}
              <label>
                Rollout · {s.rollout}% of eligible sessions
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={s.rollout}
                  onChange={(e) => edit({ rollout: +e.target.value })}
                />
              </label>
              <p>
                Other sessions keep the standard support icon. This does not change access to chat.
              </p>
              <h3>Schedule a look</h3>
              <label>
                <input
                  type="checkbox"
                  checked={!!s.schedule}
                  onChange={(e) => {
                    showSchedule(e.target.checked);
                    edit({
                      schedule: e.target.checked
                        ? {
                            outfit: 19,
                            start: new Date(Date.now() + 3600000).toISOString(),
                            end: new Date(Date.now() + 90000000).toISOString(),
                          }
                        : null,
                    });
                  }}
                />
                Override the wardrobe for a limited time
              </label>
              {s.schedule && (
                <>
                  <label>
                    Scheduled outfit
                    <select
                      value={s.schedule.outfit}
                      onChange={(e) =>
                        edit({ schedule: { ...s.schedule!, outfit: +e.target.value } })
                      }
                    >
                      {catalog.looks.map((l) => (
                        <option value={l.id} key={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {(["start", "end"] as const).map((k) => (
                    <label key={k}>
                      {k === "start" ? "Starts" : "Ends"} in your local time
                      <input
                        type="datetime-local"
                        value={localTime(s.schedule![k])}
                        onChange={(e) =>
                          edit({ schedule: { ...s.schedule!, [k]: iso(e.target.value) } })
                        }
                      />
                    </label>
                  ))}
                  <p>The selected look returns after this window.</p>
                </>
              )}
            </>
          )}
          {tab === "History" && (
            <>
              <h2>Recent releases</h2>
              <p>Restoring an earlier version creates a new entry.</p>
              {live.history.map((h) => (
                <div className={css.history} key={h.version}>
                  <b>
                    Version {h.version} · {h.reason}
                  </b>
                  <p>{new Date(h.date).toLocaleString()}</p>
                  <p>Admin {h.actor}</p>
                  {h.version !== live.version && (
                    <button onClick={() => ask(h.version)}>Restore version {h.version}</button>
                  )}
                </div>
              ))}
              {live.version === 0 ? (
                <p>Default settings are active.</p>
              ) : (
                <button onClick={() => ask(0)}>Restore defaults</button>
              )}
            </>
          )}
        </fieldset>
      </div>
    </section>
  );
}
