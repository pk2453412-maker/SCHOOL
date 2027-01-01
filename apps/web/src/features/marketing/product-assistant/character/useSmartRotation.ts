import { useEffect, useMemo, useState } from "react";
import { defaultMotion, isSmartMode, type Settings } from "./settings";
import { advance, checkpoint, nextDelay, restore, rotationPlan } from "./rotation";

const storageKey = "support.piku.rotation.v1";

export function useSmartRotation(s: Settings, running: boolean) {
  const { rotation, outfit, expression } = s;
  const { looks, faces, moves, specialAfter } = s.motion ?? defaultMotion;
  const actions = s.stunts ? s.actions.join(",") : "";
  const plan = useMemo(
    () =>
      isSmartMode(rotation)
        ? rotationPlan(rotation, outfit, actions.split(","), expression, {
            looks,
            faces,
            moves,
            specialAfter,
          })
        : null,
    [rotation, outfit, actions, expression, looks, faces, moves, specialAfter],
  );
  const [frame, show] = useState<{
    key: string;
    outfit: number;
    expression: number;
    move: string;
  }>();

  useEffect(() => {
    if (!plan) {
      show(undefined);
      return;
    }
    let saved = null;
    try {
      saved = sessionStorage.getItem(storageKey);
    } catch {}
    const activePlan = plan;
    const state = restore(activePlan, saved);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let started = 0;
    function save() {
      try {
        sessionStorage.setItem(storageKey, checkpoint(state));
      } catch {}
    }
    function render() {
      const { key, outfit, expression, move } = state;
      show({ key, outfit, expression, move });
    }
    function stop() {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
        // Preserve the remaining delay without starting a new action during cleanup.
        advance(state, activePlan, Math.min(performance.now() - started, nextDelay(state) - 1));
        save();
      }
    }
    function start() {
      if (timer !== undefined || !running || document.hidden) return;
      started = performance.now();
      const delay = nextDelay(state);
      timer = setTimeout(() => {
        if (document.hidden) {
          stop();
          return;
        }
        timer = undefined;
        advance(state, activePlan, delay);
        save();
        render();
        start();
      }, delay);
    }
    function visibility() {
      if (document.hidden) stop();
      else start();
    }
    render();
    start();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", start);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", start);
    };
  }, [plan, running]);
  if (!plan) return null;
  return frame?.key === plan.key
    ? frame
    : { outfit: plan.first, expression: s.expression, move: "" };
}
