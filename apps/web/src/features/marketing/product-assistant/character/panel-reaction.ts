"use client";
import { createContext, useContext, useEffect } from "react";
import type { Reaction } from "./settings";

// Panel lifetimes own the reaction. Keep drafts, responses and IDs in the panel.
export const PanelReaction = createContext<(value: Reaction | undefined) => void>(() => {});
export function usePanelReaction(reaction: Reaction) {
  const notify = useContext(PanelReaction);
  useEffect(() => {
    notify(reaction);
    return () => notify(undefined);
  }, [notify, reaction]);
}
