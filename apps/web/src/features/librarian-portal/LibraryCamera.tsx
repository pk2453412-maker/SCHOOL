"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ScanLine, X } from "lucide-react";
import { normalizeLibraryScan } from "@arclivo/portal-core";
import { useLibraryT } from "./LibrarianPrimitives";

type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };

// Load only when the librarian opens a camera. All image processing stays on this device.
async function createReader(video: HTMLVideoElement) {
  const Native = (window as Window & { BarcodeDetector?: new () => Detector }).BarcodeDetector;
  let detector: Detector | undefined;
  try {
    if (Native) detector = new Native();
  } catch {
    /* use the local reader */
  }
  const fallback = async () => {
    const { MultiFormatReader, BinaryBitmap, HybridBinarizer, RGBLuminanceSource } =
      await import("@zxing/library");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Canvas unavailable");
    const reader = new MultiFormatReader();
    return () => {
      if (!video.videoWidth || !video.videoHeight) return [];
      const width = Math.min(video.videoWidth, 1280);
      const height = Math.round((video.videoHeight * width) / video.videoWidth);
      canvas.width = width;
      canvas.height = height;
      context.drawImage(video, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      const gray = new Uint8ClampedArray(width * height);
      for (let i = 0, j = 0; i < gray.length; i++, j += 4)
        gray[i] = (pixels[j]! + 2 * pixels[j + 1]! + pixels[j + 2]!) >> 2;
      try {
        const source = new RGBLuminanceSource(gray, width, height);
        return [reader.decodeWithState(new BinaryBitmap(new HybridBinarizer(source))).getText()];
      } catch {
        return [];
      }
    };
  };
  let local = detector ? undefined : await fallback();
  let misses = 0;
  return async () => {
    if (detector) {
      try {
        const hits = await detector.detect(video);
        if (hits.length || ++misses < 8) return hits.map((hit) => hit.rawValue);
      } catch {
        /* some browsers expose the interface but reject live video */
      }
      detector = undefined;
      local = await fallback();
    }
    return local?.() ?? [];
  };
}

export function LibraryCamera({
  onCode,
  kind = "copy",
  disabled = false,
}: {
  onCode: (s: string) => void;
  kind?: "copy" | "card";
  disabled?: boolean;
}) {
  const { t } = useLibraryT();
  const video = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const accept = useRef(onCode);
  useEffect(() => {
    accept.current = onCode;
  }, [onCode]);
  useEffect(() => {
    const element = video.current;
    if (!element || !open || disabled) return;
    let dead = false;
    let stream: MediaStream | undefined;
    let timer: number;
    const release = () => {
      dead = true;
      stream?.getTracks().forEach((track) => track.stop());
      element.srcObject = null;
      window.clearTimeout(timer);
    };
    const close = () => {
      release();
      setOpen(false);
    };
    const hide = () => {
      if (document.hidden) close();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", close);
    const scan = async () => {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error();
        timer = window.setTimeout(() => {
          close();
          setMessage("Camera timed out. Try again or enter the code.");
        }, 30000);
        const current = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
          audio: false,
        });
        if (dead) {
          current.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = current;
        element.srcObject = current;
        await element.play();
        if (dead) return;
        const read = await createReader(element);
        while (!dead) {
          const codes = await read();
          if (dead) return;
          const value = codes.length === 1 ? normalizeLibraryScan(codes[0]!, kind) : null;
          if (value) {
            close();
            setMessage("");
            accept.current(value);
            return;
          }
          if (codes.length)
            setMessage(
              kind === "copy"
                ? "Show one physical copy barcode, not the ISBN."
                : "Scan an official student card.",
            );
          await new Promise((resolve) => window.setTimeout(resolve, 220));
        }
      } catch {
        if (!dead) {
          close();
          setMessage("Camera unavailable. Check permission or use manual entry.");
        }
      }
    };
    void scan();
    return () => {
      release();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", close);
    };
  }, [open, disabled, kind]);
  return (
    <div className="lc-camera">
      {open && !disabled ? (
        <div className="lc-video">
          <video ref={video} muted playsInline aria-label={t("Camera preview")} />
          <div className="lc-reticle" />
          <button type="button" aria-label={t("Close camera")} onClick={() => setOpen(false)}>
            <X size={19} />
          </button>
          <span>
            {t(
              kind === "copy"
                ? "Align the barcode inside the frame"
                : "Scan an official student card.",
            )}
          </span>
        </div>
      ) : (
        <button
          type="button"
          className={kind === "copy" ? "lc-viewfinder" : "lc-secondary"}
          disabled={disabled}
          onClick={() => {
            setMessage("");
            setOpen(true);
          }}
        >
          {kind === "copy" ? (
            <>
              <ScanLine size={48} strokeWidth={1.4} />
              <span>
                <Camera size={18} />
                {t("Open camera")}
              </span>
            </>
          ) : (
            <>
              <Camera size={18} />
              {t("Scan student card")}
            </>
          )}
        </button>
      )}
      {message && <p role="status">{t(message)}</p>}
    </div>
  );
}
