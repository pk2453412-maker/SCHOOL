import { useCallback, useEffect, useRef, useState } from "react";
import { defaultMotion, type Motion, type Reaction } from "./settings";

type Surface = "launcher" | "dialog";
type Activity = {
  surface?: Surface;
  motion?: Motion;
  busy?: boolean;
  attachment?: boolean;
  composing?: boolean;
  reply?: number;
};

// Only event flags and a local turn counter enter the animation layer.
export function useActivity({
  surface,
  motion = defaultMotion,
  busy = false,
  attachment = false,
  composing,
  reply,
}: Activity) {
  const [gesture, setGesture] = useState<Reaction>("ready");
  const until = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sleeping = useRef(false);
  const greeted = useRef(false);
  const previousReply = useRef(reply);
  const lastHover = useRef(-Infinity);

  const { speed, sleepAfter, napAfter } = motion;
  const sleepDisabled = motion.bindings.inactive === "off";
  const play = useCallback(
    (next: Reaction, duration?: number) => {
      clearTimeout(until.current);
      sleeping.current = next === "inactive";
      setGesture(next);
      if (duration) {
        until.current = setTimeout(
          () => {
            sleeping.current = false;
            setGesture("ready");
          },
          next === "inactive" ? duration : duration / speed,
        );
      }
    },
    [speed],
  );

  useEffect(() => {
    if (surface === "dialog") play("open", 2000);
    else if (surface && !greeted.current) play("welcome", 2300);
    else play("ready");
    // A close or a resume must not replay the page greeting.
    if (surface === "dialog") greeted.current = true;
    return () => clearTimeout(until.current);
  }, [surface, play]);

  useEffect(() => {
    const changed = previousReply.current !== reply;
    previousReply.current = reply;
    if (surface !== "dialog") return;
    if (busy) play("ready");
    else if (attachment) play("scanning", 2400);
    else if (changed && reply !== undefined) play("reading", 2600);
    else setGesture((current) => (current === "scanning" ? "ready" : current));
  }, [surface, busy, attachment, reply, play]);

  useEffect(() => {
    if (!surface || busy) return;
    const delay = (surface === "dialog" ? sleepAfter : napAfter) * 1000;
    if (sleepDisabled || !delay) {
      if (sleeping.current) play("ready");
      return;
    }
    let last = performance.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    function check() {
      if (document.hidden) return;
      const left = delay - (performance.now() - last);
      if (left > 0) {
        timer = setTimeout(check, left);
        return;
      }
      // A closed launcher takes a short nap, then continues its normal rotation.
      play("inactive", surface === "launcher" ? 5000 : undefined);
      if (surface === "launcher") {
        last = performance.now();
        timer = setTimeout(check, delay);
      }
    }
    function activity() {
      last = performance.now();
      if (!sleeping.current) return;
      clearTimeout(timer);
      timer = setTimeout(check, delay);
      play("wake", 1550);
    }
    function visibility() {
      clearTimeout(timer);
      if (!document.hidden) {
        last = performance.now();
        timer = setTimeout(check, delay);
        if (sleeping.current) play("wake", 1550);
      }
    }
    visibility();
    const events = ["pointermove", "pointerdown", "keydown", "scroll", "focusin"];
    for (const event of events)
      window.addEventListener(event, activity, { capture: true, passive: true });
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, activity, true);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [surface, busy, play, sleepAfter, napAfter, sleepDisabled]);

  function hover() {
    const now = performance.now();
    if (surface !== "launcher" || gesture === "wake" || now - lastHover.current < 3500) return;
    lastHover.current = now;
    play("hover", 1500);
  }
  const launcherEvents = {
    onPointerEnter: ({ pointerType }: { pointerType: string }) => {
      if (pointerType !== "touch") hover();
    },
    onFocus: ({ currentTarget }: { currentTarget: HTMLElement }) => {
      if (currentTarget.matches(":focus-visible")) hover();
    },
  };
  function typing() {
    if (surface === "dialog" && !busy) play("ready");
  }
  const listening =
    composing && surface === "dialog" && !busy && (gesture === "ready" || gesture === "reading");
  return { gesture: listening ? ("typing" as const) : gesture, launcherEvents, typing };
}
