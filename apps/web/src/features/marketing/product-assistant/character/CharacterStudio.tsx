"use client";
import { useState } from "react";
import { Monitor, Smartphone, Check, Undo2, History, Pause, Play, Send } from "lucide-react";
import catalog from "./catalog.json";
import { Character } from "./Character";
import { audienceKeys, portrait, type Settings, type StudioState } from "./settings";
import { characterSchema } from "./schema";
import css from "./studio.module.css";

const labels = { admin: "Super Admin", owner: "School Owner", visitor: "Public visitor" };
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
  const [filter, setFilter] = useState("all");
  const funnyMoves = catalog.looks.flatMap((l) => (l.signature ? [l.signature] : []));
  const visibleLooks = catalog.looks.filter(
    (l) => filter === "all" || (filter === "funny") === Boolean(l.signature),
  );
  const funnyEnabled = s.stunts && funnyMoves.every((id) => s.actions.includes(id));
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
    outfit: previewSchedule && s.schedule ? s.schedule.outfit : s.outfit,
  };
  const look = catalog.looks[preview.outfit - 1];
  function edit(p: Partial<Settings>) {
    set((old) => ({ ...old, ...p }));
    say("");
    ask(null);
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
        <div>
          <small>AI SUPPORT &nbsp; / &nbsp; SUPER ADMIN</small>
          <h1>Character Studio</h1>
          <p>
            Piku · Classic Pencil &nbsp; · &nbsp;{" "}
            {live.version ? "Live version " + live.version : "Default settings"}
            {changed ? " · Unsaved changes" : ""}
          </p>
        </div>
        <div className={css.row}>
          <button
            type="button"
            disabled={busy || !changed}
            onClick={() => {
              set(live.settings);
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
            <b>Preview</b>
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
          <div className={css.stage}>
            <Character
              size={246}
              settings={preview}
              event="ready"
              demo={clip || undefined}
              paused={paused}
            />
            <h2>{look.name}</h2>
            <p>
              {Object.keys(catalog.colours)[s.colour]} ·{" "}
              {clip
                ? catalog.actions.find((a) => a.id === clip)?.name
                : catalog.expressions[s.expression]}
            </p>
          </div>
          <div className={css.row}>
            <select
              aria-label="Preview animation"
              value={clip}
              onChange={(e) => {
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
          <div
            className={css.screen}
            data-mobile={mobile}
            style={{ justifyContent: s.side === "right" ? "flex-end" : "flex-start" }}
          >
            <span>
              {mobile ? "Mobile" : "Desktop"} · {s.size}px
            </span>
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
            {["Looks", "Motion", "Release", "History"].map((t) => (
              <button key={t} onClick={() => select(t)} aria-pressed={tab === t}>
                {t === "History" && <History size={15} />}
                {t}
              </button>
            ))}
          </div>
          {tab === "Looks" && (
            <>
              <div className={css.row}>
                <h2>Wardrobe</h2>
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
              </div>
              {(filter === "funny" || look.signature) && (
                <>
                  <p>
                    Pick a funny look to preview its colour, expression and signature move. Enable
                    the moves to play them while idle.
                  </p>
                  <button
                    type="button"
                    disabled={funnyEnabled}
                    onClick={() =>
                      edit({ stunts: true, actions: [...new Set([...s.actions, ...funnyMoves])] })
                    }
                  >
                    {funnyEnabled ? "Funny moves enabled" : "Enable funny moves"}
                  </button>
                </>
              )}
              <div className={css.looks}>
                {visibleLooks.map((l) => (
                  <button
                    key={l.id}
                    aria-pressed={s.outfit === l.id}
                    onClick={() => {
                      edit(
                        l.signature
                          ? { outfit: l.id, colour: l.colour, expression: l.expression }
                          : { outfit: l.id },
                      );
                      play(l.signature ?? "");
                      pause(false);
                      showSchedule(false);
                    }}
                  >
                    <img src={portrait(l.id)} width="90" height="90" alt="" />
                    {l.name}
                  </button>
                ))}
              </div>
              <h3>Body colour</h3>
              <div className={css.palette}>
                {Object.entries(catalog.colours).map(([name, hex], i) => (
                  <button
                    aria-label={name}
                    title={name}
                    key={name}
                    style={{ background: "#" + hex, color: i === 10 ? "white" : "#17334b" }}
                    aria-pressed={i === s.colour}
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
            <>
              <h2>Movement</h2>
              <label>
                Change outfit
                <select value={s.rotation} onChange={(e) => edit({ rotation: +e.target.value })}>
                  <option value={0}>Keep selected look</option>
                  {[3, 4, 5].map((m) => (
                    <option key={m} value={m * 60}>
                      Every {m} minutes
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
                Random stunts while idle
              </label>
              <p>
                Stunts pause during typing, reading, payment problems and recovery. Reduced motion
                and user preferences take priority.
              </p>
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
                            onChange={() => edit({ actions: toggle(s.actions, a.id) })}
                          />
                          {a.name}
                        </label>
                      ))}
                  </div>
                </div>
              ))}
            </>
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
