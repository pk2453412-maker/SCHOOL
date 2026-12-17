"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { renderDocumentSceneToSvg, type DocumentScene } from "@arclivo/students/studio";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from "@arclivo/ui";
import {
  Maximize2,
  Redo2,
  RefreshCw,
  RotateCcw,
  Scan,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

const CSS_PX_PER_MM = 96 / 25.4;

export function SceneSvgThumbnail({
  scene,
  className = "",
}: {
  scene: DocumentScene;
  className?: string;
}) {
  const svgMarkup = useMemo(
    () => renderDocumentSceneToSvg(scene, { className: "w-full h-full block" }),
    [scene],
  );
  return (
    <div
      className={`relative overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-black/10 ${className}`}
      style={{ aspectRatio: `${scene.widthMm} / ${scene.heightMm}` }}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}

interface DocumentPreviewCanvasProps {
  scene: DocumentScene;
  secondaryScene?: DocumentScene | null;
  titleBadge: string;
  dimensionsLabel: string;
  sideTabs?: React.ReactNode;
  dataSourceToggle?: React.ReactNode;
  statusBanner?: React.ReactNode;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onReset?: () => void;
  onRegenerate?: () => void;
}

export function DocumentPreviewCanvas({
  scene,
  secondaryScene = null,
  titleBadge,
  dimensionsLabel,
  sideTabs,
  dataSourceToggle,
  statusBanner,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onReset,
  onRegenerate,
}: DocumentPreviewCanvasProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ width: 640, height: 480 });
  const [zoomMode, setZoomMode] = useState<"fit" | "actual" | number>("fit");
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) {
        setStageSize({ width: Math.max(240, rect.width), height: Math.max(240, rect.height) });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const basePxW = scene.widthMm * CSS_PX_PER_MM;
  const basePxH = scene.heightMm * CSS_PX_PER_MM;
  const totalBaseW = secondaryScene ? basePxW * 2 + 24 : basePxW;

  const fitScale = useMemo(() => {
    const availW = Math.max(180, stageSize.width - 40);
    const availH = Math.max(180, stageSize.height - 40);
    const s = Math.min(availW / totalBaseW, availH / basePxH);
    return Math.max(0.22, Math.min(2.6, Number(s.toFixed(3))));
  }, [stageSize.width, stageSize.height, totalBaseW, basePxH]);

  const effectiveScale =
    zoomMode === "fit" ? fitScale : zoomMode === "actual" ? 1 : zoomMode;

  const zoomPct = Math.round(effectiveScale * 100);

  const primarySvg = useMemo(
    () => renderDocumentSceneToSvg(scene, { className: "w-full h-full block" }),
    [scene],
  );
  const secondarySvg = useMemo(
    () =>
      secondaryScene
        ? renderDocumentSceneToSvg(secondaryScene, { className: "w-full h-full block" })
        : null,
    [secondaryScene],
  );

  const stepZoom = (delta: number) => {
    const next = Math.max(0.25, Math.min(2.5, Number((effectiveScale + delta).toFixed(2))));
    setZoomMode(next);
  };

  return (
    <div className="flex h-full min-h-[420px] flex-col rounded-xl border border-border bg-card shadow-sm">
      {/* Top Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            {titleBadge}
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {dimensionsLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {sideTabs}
          {dataSourceToggle}
        </div>
      </div>

      {statusBanner ? <div className="border-b border-border px-3 py-2">{statusBanner}</div> : null}

      {/* Neutral Print Preview Stage (document obeys its own design colors in light & dark mode) */}
      <div
        ref={stageRef}
        className="relative flex flex-1 items-center justify-center overflow-auto bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] bg-[length:14px_14px] p-4 dark:bg-[radial-gradient(#334155_1px,transparent_1px)]"
        style={{ minHeight: "360px" }}
      >
        <div className="flex flex-wrap items-center justify-center gap-6">
          <div
            className="shrink-0 overflow-hidden rounded-sm bg-white shadow-[0_14px_38px_-10px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/15 transition-all duration-150"
            style={{
              width: `${Math.round(basePxW * effectiveScale)}px`,
              height: `${Math.round(basePxH * effectiveScale)}px`,
            }}
            data-testid="studio-primary-preview"
            dangerouslySetInnerHTML={{ __html: primarySvg }}
          />
          {secondarySvg && secondaryScene ? (
            <div
              className="shrink-0 overflow-hidden rounded-sm bg-white shadow-[0_14px_38px_-10px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/15 transition-all duration-150"
              style={{
                width: `${Math.round(secondaryScene.widthMm * CSS_PX_PER_MM * effectiveScale)}px`,
                height: `${Math.round(secondaryScene.heightMm * CSS_PX_PER_MM * effectiveScale)}px`,
              }}
              data-testid="studio-secondary-preview"
              dangerouslySetInnerHTML={{ __html: secondarySvg }}
            />
          ) : null}
        </div>
      </div>

      {/* Bottom Viewport & History Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-3 py-2">
        <div className="flex items-center gap-1">
          {onUndo ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo design change"
              className="h-7 gap-1 px-2 text-xs"
            >
              <Undo2 className="size-3.5" />
              <span className="hidden sm:inline">Undo</span>
            </Button>
          ) : null}
          {onRedo ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo design change"
              className="h-7 gap-1 px-2 text-xs"
            >
              <Redo2 className="size-3.5" />
              <span className="hidden sm:inline">Redo</span>
            </Button>
          ) : null}
          {onReset ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onReset}
              title="Reset customization to preset defaults"
              className="h-7 gap-1 px-2 text-xs"
            >
              <RotateCcw className="size-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </Button>
          ) : null}
          {onRegenerate ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onRegenerate}
              title="Re-sync live preview"
              className="h-7 gap-1 px-2 text-xs"
            >
              <RefreshCw className="size-3.5" />
              <span className="hidden md:inline">Refresh</span>
            </Button>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => stepZoom(-0.15)}
            aria-label="Zoom out"
            className="h-7 w-7 p-0"
          >
            <ZoomOut className="size-3.5" />
          </Button>
          <span className="w-12 text-center font-mono text-xs font-medium text-foreground">
            {zoomPct}%
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => stepZoom(0.15)}
            aria-label="Zoom in"
            className="h-7 w-7 p-0"
          >
            <ZoomIn className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={zoomMode === "fit" ? "secondary" : "outline"}
            onClick={() => setZoomMode("fit")}
            className="h-7 px-2 text-xs"
          >
            Fit
          </Button>
          <Button
            type="button"
            size="sm"
            variant={zoomMode === "actual" ? "secondary" : "outline"}
            onClick={() => setZoomMode("actual")}
            className="h-7 gap-1 px-2 text-xs"
            title="View at 100% physical scale"
          >
            <Scan className="size-3.5" />
            <span>1:1</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsFullscreen(true)}
            aria-label="Fullscreen preview"
            className="h-7 w-7 p-0"
          >
            <Maximize2 className="size-3.5" />
          </Button>
        </div>
      </div>

      <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
        <DialogContent className="max-h-[92vh] max-w-5xl overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between pr-6 text-sm">
              <span>{titleBadge}</span>
              <span className="font-mono text-xs font-normal text-muted-foreground">
                {dimensionsLabel}
              </span>
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-wrap items-center justify-center gap-6 rounded-xl bg-slate-100 p-6 dark:bg-slate-900">
            <div
              className="w-full max-w-[540px] overflow-hidden rounded-sm bg-white shadow-xl ring-1 ring-black/15"
              style={{ aspectRatio: `${scene.widthMm} / ${scene.heightMm}` }}
              dangerouslySetInnerHTML={{ __html: primarySvg }}
            />
            {secondarySvg && secondaryScene ? (
              <div
                className="w-full max-w-[540px] overflow-hidden rounded-sm bg-white shadow-xl ring-1 ring-black/15"
                style={{ aspectRatio: `${secondaryScene.widthMm} / ${secondaryScene.heightMm}` }}
                dangerouslySetInnerHTML={{ __html: secondarySvg }}
              />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
