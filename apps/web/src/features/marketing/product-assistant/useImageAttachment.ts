import { useCallback, useEffect, useRef, useState } from "react";
import { previewScreenshot, imageThumbnail, scanScreenshot } from "./screenshot";

type Draft = { thumb: string; reading: boolean };
export function useImageAttachment(enabled: boolean) {
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState<"invalid" | "failed">();
  const fileInput = useRef<HTMLInputElement>(null);
  const task = useRef<{ controller: AbortController; canvas: HTMLCanvasElement } | null>(null);
  const release = useCallback(() => {
    const current = task.current;
    if (!current) return;
    current.controller.abort();
    current.canvas.width = current.canvas.height = 0;
    task.current = null;
  }, []);
  const clear = useCallback(() => {
    release();
    setDraft(undefined);
    setError(undefined);
  }, [release]);
  useEffect(() => release, [release]);
  useEffect(() => {
    if (!enabled) clear();
  }, [enabled, clear]);
  useEffect(() => {
    if (!draft) return;
    const timer = window.setTimeout(clear, 300000);
    const hide = () => {
      if (document.hidden) clear();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [draft, clear]);

  async function attach(files: File[]) {
    if (!enabled || draft?.reading || !files.length) return;
    clear();
    const file = files[0]!;
    if (files.length !== 1 || !["image/png", "image/jpeg"].includes(file.type)) {
      setError("invalid");
      return;
    }
    const canvas = document.createElement("canvas");
    const controller = new AbortController();
    task.current = { canvas, controller };
    setDraft({ thumb: "", reading: false });
    try {
      await previewScreenshot(file, canvas, controller.signal);
      if (!controller.signal.aborted) setDraft({ thumb: imageThumbnail(canvas), reading: false });
    } catch {
      if (!controller.signal.aborted) {
        clear();
        setError("invalid");
      }
    }
  }
  async function analyze(hindi: boolean) {
    const current = task.current;
    if (!enabled || !current || !draft?.thumb || draft.reading) return;
    const { canvas, controller } = current;
    setDraft({ ...draft, reading: true });
    try {
      const facts = await scanScreenshot(canvas, hindi, controller.signal);
      if (!controller.signal.aborted) {
        clear();
        return { facts, thumb: draft.thumb };
      }
    } catch {
      if (!controller.signal.aborted) {
        clear();
        setError("failed");
      }
    }
  }
  return { draft, error, fileInput, attach, clear, analyze };
}
