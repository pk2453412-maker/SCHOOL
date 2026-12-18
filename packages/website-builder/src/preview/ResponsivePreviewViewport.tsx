"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { PreviewZoomValue } from "./preview-presets";
import { computeFitZoomScale } from "./preview-presets";

function syncHeadStyles(sourceDoc: Document, targetDoc: Document) {
  const existingHead = targetDoc.head;
  if (!existingHead) return;
  existingHead.innerHTML = "";

  const base = targetDoc.createElement("base");
  base.href = sourceDoc.location.origin;
  existingHead.appendChild(base);

  const fontVars = sourceDoc.documentElement.getAttribute("style");
  if (fontVars) {
    targetDoc.documentElement.setAttribute("style", fontVars);
  }
  const classNames = sourceDoc.documentElement.className;
  if (classNames) {
    targetDoc.documentElement.className = classNames;
  }

  // Synchronously inline active stylesheet rules so iframe paints styled immediately with zero FOUC
  const collectedCss: string[] = [];
  for (const sheet of Array.from(sourceDoc.styleSheets)) {
    try {
      const rules = Array.from(sheet.cssRules ?? []);
      if (rules.length > 0) {
        collectedCss.push(rules.map((r) => r.cssText).join("\n"));
      }
    } catch {
      // Cross-origin stylesheet skipped; cloned <link> below covers allowed origins
    }
  }
  if (collectedCss.length > 0) {
    const styleEl = targetDoc.createElement("style");
    styleEl.id = "ws-synced-styles";
    styleEl.textContent = collectedCss.join("\n");
    existingHead.appendChild(styleEl);
  }

  for (const node of Array.from(sourceDoc.querySelectorAll('link[rel="stylesheet"]'))) {
    existingHead.appendChild(node.cloneNode(true));
  }
}

export function ResponsivePreviewViewport({
  viewportWidthPx,
  viewportHeightPx,
  zoom = "fit",
  mode = "container",
  iframeSrc,
  iframeTitle = "Isolated school website preview",
  testId = "responsive-preview-viewport",
  frameTestId,
  className = "",
  children,
}: {
  viewportWidthPx: number;
  viewportHeightPx?: number;
  zoom?: PreviewZoomValue;
  mode?: "container" | "iframe";
  iframeSrc?: string;
  iframeTitle?: string;
  testId?: string;
  frameTestId?: string;
  className?: string;
  children?: ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [stageWidth, setStageWidth] = useState<number>(viewportWidthPx);
  const [contentHeight, setContentHeight] = useState<number>(viewportHeightPx ?? 800);
  const [iframeMount, setIframeMount] = useState<{
    frame: HTMLIFrameElement;
    node: HTMLElement;
  } | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) {
        setStageWidth(Math.max(240, el.clientWidth - 24));
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale =
    zoom === "fit"
      ? computeFitZoomScale({ availableStageWidthPx: stageWidth, viewportWidthPx, maxScale: 1 })
      : Math.max(0.25, Math.min(1.5, zoom));

  useEffect(() => {
    if (mode !== "container") return;
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const updateH = () => {
      const next = Math.max(viewportHeightPx ?? 480, el.scrollHeight);
      setContentHeight(next);
    };
    updateH();
    const ro = new ResizeObserver(updateH);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, viewportWidthPx, viewportHeightPx]);

  useEffect(() => {
    if (mode !== "iframe" || iframeSrc) return;
    const iframe = iframeRef.current;
    if (!iframe) return;

    const attach = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;
      syncHeadStyles(document, doc);
      doc.body.style.margin = "0";
      doc.body.style.backgroundColor = "#ffffff";
      let mount = doc.getElementById("ws-isolated-preview-root");
      if (!mount) {
        mount = doc.createElement("div");
        mount.id = "ws-isolated-preview-root";
        doc.body.appendChild(mount);
      }
      setIframeMount({ frame: iframe, node: mount });
    };

    if (iframe.contentDocument?.readyState === "complete") {
      attach();
    }
    iframe.addEventListener("load", attach);
    return () => iframe.removeEventListener("load", attach);
  }, [mode, iframeSrc, viewportWidthPx, viewportHeightPx]);

  const iframeMountNode = iframeMount?.frame.isConnected ? iframeMount.node : null;

  const effectiveHeight = viewportHeightPx ?? contentHeight;
  const scaledOuterWidth = Math.round(viewportWidthPx * scale);
  const scaledOuterHeight =
    scale === 1 ? undefined : Math.round(Math.max(viewportHeightPx ?? 640, contentHeight) * scale);

  return (
    <div
      ref={stageRef}
      data-testid={testId}
      data-preview-mode={mode}
      data-viewport-width={viewportWidthPx}
      data-viewport-height={effectiveHeight}
      data-preview-scale={scale}
      className={className}
      style={{
        width: "100%",
        overflowX: "auto",
        display: "flex",
        justifyContent: "center",
        padding: "12px",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: `${scaledOuterWidth}px`,
          minHeight: scaledOuterHeight ? `${scaledOuterHeight}px` : undefined,
          flexShrink: 0,
          position: "relative",
        }}
      >
        <div
          ref={innerRef}
          data-testid={frameTestId}
          data-viewport-width={viewportWidthPx}
          data-viewport-height={effectiveHeight}
          style={{
            width: `${viewportWidthPx}px`,
            minHeight: viewportHeightPx ? `${viewportHeightPx}px` : undefined,
            transform: scale === 1 ? undefined : `scale(${scale})`,
            transformOrigin: "top left",
            backgroundColor: "#ffffff",
            borderRadius: "10px",
            boxShadow: "0 0 0 1px #cbd5e1, 0 18px 42px rgba(15, 23, 42, 0.14)",
            overflowX: "auto",
            overflowY: "visible",
          }}
        >
          {mode === "iframe" && iframeSrc ? (
            <iframe
              src={iframeSrc}
              title={iframeTitle}
              sandbox="allow-same-origin allow-scripts allow-forms"
              style={{
                width: `${viewportWidthPx}px`,
                height: `${effectiveHeight}px`,
                border: "none",
                display: "block",
                backgroundColor: "#ffffff",
              }}
            />
          ) : mode === "iframe" ? (
            <>
              <iframe
                ref={iframeRef}
                title={iframeTitle}
                srcDoc="<!doctype html><html lang='en'><head></head><body><div id='ws-isolated-preview-root'></div></body></html>"
                style={{
                  width: `${viewportWidthPx}px`,
                  height: `${effectiveHeight}px`,
                  border: "none",
                  display: "block",
                  backgroundColor: "#ffffff",
                }}
              />
              {iframeMountNode ? createPortal(children, iframeMountNode) : null}
            </>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}
