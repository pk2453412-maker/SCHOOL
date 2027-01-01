"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { SupportAppearance, Mascot, useCharacter } from "./character/Character";
import { useActivity } from "./character/useActivity";
import { marketingColorVariables } from "../brand/identity";
import type { CSSProperties } from "react";
import type { PublishedSchool } from "./school-guide";

const Widget = dynamic(
  () => import("./ProductAssistantWidget").then((m) => m.ProductAssistantWidget),
  {
    loading: () => (
      <span role="status" className="rounded-xl bg-white p-3 text-sm text-slate-800 shadow-lg">
        Opening support…
      </span>
    ),
  },
);

const colors = {
  ...marketingColorVariables,
  "--marketing-border": "#dedfdc",
  "--marketing-border-strong": "#8290a1",
  "--marketing-navy-muted": "#c6d3e3",
  "--marketing-soft-blue": "#eef3fa",
  "--marketing-mint-ink": "#125640",
  colorScheme: "light",
} as CSSProperties;

type LauncherProps =
  | { audience: "admin" | "owner"; ownerScope?: string; adminScope?: string }
  | { site: PublishedSchool; marketingOrigin: string; portalOrigin: string };
export function DashboardLauncher(props: LauncherProps) {
  if (!("site" in props) && !props.ownerScope && !props.adminScope) return <Launcher {...props} />;
  return (
    <SupportAppearance audience={"site" in props ? "visitor" : props.audience}>
      <Launcher {...props} />
    </SupportAppearance>
  );
}
function Launcher(props: LauncherProps) {
  const control = useCharacter();
  const show = control.settings && control.mode !== "hide";
  const [loaded, setLoaded] = useState(false);
  const [animated, setAnimated] = useState(false);
  const activity = useActivity({
    motion: control.settings?.motion,
    surface: !loaded && animated && control.mode === "play" ? "launcher" : undefined,
  });
  return (
    <div
      style={control.settings?.side === "left" ? { ...colors, right: "auto", left: 12 } : colors}
      className="fixed right-3 bottom-[max(5rem,env(safe-area-inset-bottom))] z-40 sm:right-5 sm:bottom-5 print:hidden"
    >
      {loaded ? (
        "site" in props ? (
          <Widget {...props} supportMode="faq" />
        ) : (
          <Widget {...props} />
        )
      ) : (
        <button
          {...activity.launcherEvents}
          aria-label="Arclivo support"
          title="Arclivo support"
          aria-haspopup="dialog"
          type="button"
          onClick={() => setLoaded(true)}
          style={
            show
              ? {
                  width: "auto",
                  height: "auto",
                  background: "transparent",
                  border: 0,
                  boxShadow: "none",
                }
              : undefined
          }
          className="grid size-12 cursor-pointer place-items-center rounded-full border border-white bg-(--marketing-navy) text-white shadow-lg hover:text-(--marketing-gold)"
        >
          <Mascot control={control} event={activity.gesture} onAnimated={setAnimated} />
        </button>
      )}
    </div>
  );
}
