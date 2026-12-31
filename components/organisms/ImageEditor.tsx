"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { getFrameLayout, memeTextPixelSize, type EditorSticker, type Settings, type ToolId } from "../../lib/tools";

type EditorTool = Extract<ToolId, "resize" | "crop" | "rotate" | "watermark" | "blur" | "edit" | "meme">;
type DragOperation = "resize" | "crop-move" | "crop-resize" | "effect-move" | "effect-resize" | "watermark" | "meme-top" | "meme-bottom" | "sticker-move";
type Point = { x: number; y: number };
type CropValues = Pick<Settings, "cropX" | "cropY" | "cropWidth" | "cropHeight">;
type EffectValues = Pick<Settings, "effectX" | "effectY" | "effectWidth" | "effectHeight">;

type DragState = {
  operation: DragOperation;
  handle: string;
  start: Point;
  frame: { width: number; height: number; scale: number };
  resize: { width: number; height: number; keepAspect: boolean; aspect: number };
  crop: CropValues;
  effect: EffectValues;
  positions: Pick<Settings, "watermarkX" | "watermarkY" | "memeTopX" | "memeTopY" | "memeBottomX" | "memeBottomY">;
  sticker: EditorSticker | null;
};

const MAX_DIMENSION = 12000;

const handles = [
  { id: "nw", className: "-left-3 -top-3 cursor-nwse-resize", label: "top left" },
  { id: "n", className: "left-1/2 -top-3 -translate-x-1/2 cursor-ns-resize", label: "top" },
  { id: "ne", className: "-right-3 -top-3 cursor-nesw-resize", label: "top right" },
  { id: "e", className: "-right-3 top-1/2 -translate-y-1/2 cursor-ew-resize", label: "right" },
  { id: "se", className: "-bottom-3 -right-3 cursor-nwse-resize", label: "bottom right" },
  { id: "s", className: "-bottom-3 left-1/2 -translate-x-1/2 cursor-ns-resize", label: "bottom" },
  { id: "sw", className: "-bottom-3 -left-3 cursor-nesw-resize", label: "bottom left" },
  { id: "w", className: "-left-3 top-1/2 -translate-y-1/2 cursor-ew-resize", label: "left" }
] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

function normalizeRotation(rotation: number): number {
  return ((rotation % 360) + 360) % 360;
}

function handleSign(handle: string, axis: "x" | "y"): number {
  const direction = axis === "x" ? (handle.includes("w") ? "w" : handle.includes("e") ? "e" : "") : (handle.includes("n") ? "n" : handle.includes("s") ? "s" : "");
  return direction === "w" || direction === "n" ? -1 : direction ? 1 : 0;
}

export function ImageEditor({
  src,
  fileName,
  tool,
  settings,
  onChange,
  onImageDimensions
}: {
  src: string;
  fileName: string;
  tool: EditorTool;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onImageDimensions: (dimensions: { width: number; height: number }) => void;
}) {
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [resizePreviewScale, setResizePreviewScale] = useState<number | null>(null);
  const [frameOffset, setFrameOffset] = useState<Point>({ x: 0, y: 0 });
  const [pixelatedPreview, setPixelatedPreview] = useState<string | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const svgId = useId().replace(/:/g, "");

  const sourceWidth = imageSize?.width ?? 4;
  const sourceHeight = imageSize?.height ?? 3;
  const aspect = sourceWidth / sourceHeight;
  const resizeWidth = clamp(Math.round(settings.width), 1, MAX_DIMENSION);
  const resizeHeight = settings.keepAspect
    ? clamp(Math.round(resizeWidth / aspect), 1, MAX_DIMENSION)
    : clamp(Math.round(settings.height), 1, MAX_DIMENSION);
  const imageWidth = tool === "resize" ? resizeWidth : sourceWidth;
  const imageHeight = tool === "resize" ? resizeHeight : sourceHeight;
  const rotation = tool === "rotate" ? normalizeRotation(settings.rotation) : 0;
  const swapsDimensions = rotation === 90 || rotation === 270;
  const displayWidth = swapsDimensions ? imageHeight : imageWidth;
  const displayHeight = swapsDimensions ? imageWidth : imageHeight;
  const frameLayout = tool === "edit"
    ? getFrameLayout(displayWidth, displayHeight, settings.frame, settings.frameThickness, settings.cornerRadius)
    : getFrameLayout(displayWidth, displayHeight, "none", 0, 0);
  const previewAspect = frameLayout.width / frameLayout.height;
  const frameMaxWidth = Math.min(760, Math.max(1, previewAspect * 420));
  const frameWidth = resizePreviewScale === null ? `min(100%, ${frameMaxWidth}px)` : `${displayWidth * resizePreviewScale}px`;
  const cropRight = settings.cropX + settings.cropWidth;
  const cropBottom = settings.cropY + settings.cropHeight;
  const effectRegion = tool === "crop"
    ? { x: settings.cropX, y: settings.cropY, width: settings.cropWidth, height: settings.cropHeight }
    : { x: settings.effectX, y: settings.effectY, width: settings.effectWidth, height: settings.effectHeight };
  const effectRegionRight = effectRegion.x + effectRegion.width;
  const effectRegionBottom = effectRegion.y + effectRegion.height;
  const watermarkFontSize = Math.max(16, Math.round(imageWidth * clamp(settings.watermarkSize, 1, 40) / 100));
  const memeFontSize = memeTextPixelSize(imageWidth, settings.memeFontSize);

  useEffect(() => {
    if (tool !== "blur" || settings.effect !== "pixelate" || !imageSize || !imageRef.current) {
      setPixelatedPreview(null);
      return;
    }
    const scale = clamp(Math.round(settings.strength), 2, 64);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(imageSize.width / scale));
    canvas.height = Math.max(1, Math.ceil(imageSize.height / scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Pixelation preview is not supported by this browser.");
    context.imageSmoothingEnabled = false;
    context.drawImage(imageRef.current, 0, 0, canvas.width, canvas.height);
    setPixelatedPreview(canvas.toDataURL("image/png"));
  }, [imageSize, settings.effect, settings.strength, src, tool]);

  function beginDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (!imageSize) return;
    const target = event.target as HTMLElement;
    const handle = target.closest<HTMLElement>("[data-editor-handle]")?.dataset.editorHandle;
    const movingCrop = target.closest("[data-crop-move]") !== null;
    const movingEffect = target.closest("[data-effect-move]") !== null;
    const watermark = target.closest("[data-watermark]") !== null;
    const memeText = target.closest<HTMLElement>("[data-meme-text]")?.dataset.memeText;
    const stickerId = target.closest<HTMLElement>("[data-sticker]")?.dataset.sticker;
    const operation = tool === "resize" && handle
      ? "resize"
      : tool === "crop" && handle
        ? "crop-resize"
        : tool === "crop" && movingCrop
          ? "crop-move"
          : tool === "blur" && handle
            ? "effect-resize"
            : tool === "blur" && movingEffect
              ? "effect-move"
              : tool === "watermark" && watermark
                ? "watermark"
                : tool === "meme" && memeText === "top"
                  ? "meme-top"
                  : tool === "meme" && memeText === "bottom"
                    ? "meme-bottom"
                      : tool === "edit" && stickerId
                        ? "sticker-move"
                        : null;
    if (!operation) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const sticker = settings.stickers.find((item) => item.id === stickerId) ?? null;
    if (sticker) onChange({ selectedStickerId: sticker.id });
    const currentHeight = settings.keepAspect ? resizeHeight : clamp(settings.height, 1, MAX_DIMENSION);
    dragRef.current = {
      operation,
      handle: handle ?? "",
      start: { x: event.clientX, y: event.clientY },
      frame: {
        width: rect.width * displayWidth / frameLayout.width,
        height: rect.height * displayHeight / frameLayout.height,
        scale: rect.width / frameLayout.width
      },
      resize: { width: resizeWidth, height: currentHeight, keepAspect: settings.keepAspect, aspect },
      crop: {
        cropX: settings.cropX,
        cropY: settings.cropY,
        cropWidth: settings.cropWidth,
        cropHeight: settings.cropHeight
      },
      effect: {
        effectX: settings.effectX,
        effectY: settings.effectY,
        effectWidth: settings.effectWidth,
        effectHeight: settings.effectHeight
      },
      positions: {
        watermarkX: settings.watermarkX,
        watermarkY: settings.watermarkY,
        memeTopX: settings.memeTopX,
        memeTopY: settings.memeTopY,
        memeBottomX: settings.memeBottomX,
        memeBottomY: settings.memeBottomY
      },
      sticker
    };
    if (operation === "resize") {
      setResizePreviewScale(rect.width / displayWidth);
      setFrameOffset({ x: 0, y: 0 });
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.start.x;
    const dy = event.clientY - drag.start.y;

    if (drag.operation === "crop-move" || drag.operation === "crop-resize") {
      const deltaX = dx / drag.frame.width * 100;
      const deltaY = dy / drag.frame.height * 100;
      if (drag.operation === "crop-move") {
        onChange({
          cropX: clamp(drag.crop.cropX + deltaX, 0, 100 - drag.crop.cropWidth),
          cropY: clamp(drag.crop.cropY + deltaY, 0, 100 - drag.crop.cropHeight)
        });
        return;
      }

      let left = drag.crop.cropX;
      let top = drag.crop.cropY;
      let right = left + drag.crop.cropWidth;
      let bottom = top + drag.crop.cropHeight;
      if (drag.handle.includes("w")) left = clamp(drag.crop.cropX + deltaX, 0, right - 1);
      if (drag.handle.includes("e")) right = clamp(drag.crop.cropX + drag.crop.cropWidth + deltaX, left + 1, 100);
      if (drag.handle.includes("n")) top = clamp(drag.crop.cropY + deltaY, 0, bottom - 1);
      if (drag.handle.includes("s")) bottom = clamp(drag.crop.cropY + drag.crop.cropHeight + deltaY, top + 1, 100);
      onChange({ cropX: left, cropY: top, cropWidth: right - left, cropHeight: bottom - top });
      return;
    }

    if (drag.operation === "effect-move" || drag.operation === "effect-resize") {
      const deltaX = dx / drag.frame.width * 100;
      const deltaY = dy / drag.frame.height * 100;
      if (drag.operation === "effect-move") {
        onChange({
          effectX: clamp(drag.effect.effectX + deltaX, 0, 100 - drag.effect.effectWidth),
          effectY: clamp(drag.effect.effectY + deltaY, 0, 100 - drag.effect.effectHeight)
        });
        return;
      }
      let left = drag.effect.effectX;
      let top = drag.effect.effectY;
      let right = left + drag.effect.effectWidth;
      let bottom = top + drag.effect.effectHeight;
      if (drag.handle.includes("w")) left = clamp(drag.effect.effectX + deltaX, 0, right - 1);
      if (drag.handle.includes("e")) right = clamp(drag.effect.effectX + drag.effect.effectWidth + deltaX, left + 1, 100);
      if (drag.handle.includes("n")) top = clamp(drag.effect.effectY + deltaY, 0, bottom - 1);
      if (drag.handle.includes("s")) bottom = clamp(drag.effect.effectY + drag.effect.effectHeight + deltaY, top + 1, 100);
      onChange({ effectX: left, effectY: top, effectWidth: right - left, effectHeight: bottom - top });
      return;
    }

    if (drag.operation === "watermark") {
      onChange({
        watermarkX: clamp(drag.positions.watermarkX + dx / drag.frame.width * 100, 0, 100),
        watermarkY: clamp(drag.positions.watermarkY + dy / drag.frame.height * 100, 0, 100)
      });
      return;
    }

    if (drag.operation === "sticker-move" && drag.sticker) {
      const nextX = clamp(drag.sticker.x + dx / drag.frame.width * 100, 0, 100);
      const nextY = clamp(drag.sticker.y + dy / drag.frame.height * 100, 0, 100);
      onChange({
        stickers: settings.stickers.map((sticker) => sticker.id === drag.sticker?.id
          ? { ...sticker, x: nextX, y: nextY }
          : sticker)
      });
      return;
    }

    if (drag.operation === "meme-top" || drag.operation === "meme-bottom") {
      const isTop = drag.operation === "meme-top";
      onChange(isTop
        ? {
            memeTopX: clamp(drag.positions.memeTopX + dx / drag.frame.width * 100, 0, 100),
            memeTopY: clamp(drag.positions.memeTopY + dy / drag.frame.height * 100, 0, 100)
          }
        : {
            memeBottomX: clamp(drag.positions.memeBottomX + dx / drag.frame.width * 100, 0, 100),
            memeBottomY: clamp(drag.positions.memeBottomY + dy / drag.frame.height * 100, 0, 100)
          });
      return;
    }

    const horizontal = drag.handle.includes("e") || drag.handle.includes("w");
    const vertical = drag.handle.includes("n") || drag.handle.includes("s");
    let width = drag.resize.width;
    let height = drag.resize.height;
    if (drag.resize.keepAspect) {
      let nextWidth: number;
      if (horizontal && vertical) {
        const widthDelta = handleSign(drag.handle, "x") * dx / drag.frame.width * drag.resize.width;
        const heightDelta = handleSign(drag.handle, "y") * dy / drag.frame.height * drag.resize.height * drag.resize.aspect;
        nextWidth = drag.resize.width + (Math.abs(widthDelta) >= Math.abs(heightDelta) ? widthDelta : heightDelta);
      } else if (horizontal) {
        nextWidth = drag.resize.width + handleSign(drag.handle, "x") * dx / drag.frame.width * drag.resize.width;
      } else {
        const nextHeight = drag.resize.height + handleSign(drag.handle, "y") * dy / drag.frame.height * drag.resize.height;
        nextWidth = nextHeight * drag.resize.aspect;
      }
      width = clamp(nextWidth, 1, MAX_DIMENSION);
      height = clamp(width / drag.resize.aspect, 1, MAX_DIMENSION);
      width = clamp(height * drag.resize.aspect, 1, MAX_DIMENSION);
    } else {
      if (horizontal) width = clamp(drag.resize.width + handleSign(drag.handle, "x") * dx / drag.frame.width * drag.resize.width, 1, MAX_DIMENSION);
      if (vertical) height = clamp(drag.resize.height + handleSign(drag.handle, "y") * dy / drag.frame.height * drag.resize.height, 1, MAX_DIMENSION);
    }
    if (drag.operation === "resize") {
      setFrameOffset({
        x: horizontal ? handleSign(drag.handle, "x") * (width * drag.frame.scale - drag.frame.width) / 2 : 0,
        y: vertical ? handleSign(drag.handle, "y") * (height * drag.frame.scale - drag.frame.height) / 2 : 0
      });
    }
    onChange({ width: Math.round(width), height: Math.round(height) });
  }

  function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.operation === "resize") {
      setResizePreviewScale(null);
      setFrameOffset({ x: 0, y: 0 });
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleKeyboardResize(event: ReactKeyboardEvent<HTMLButtonElement>, handle: string) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const step = event.shiftKey ? 100 : 10;
    const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
    const dy = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
    if (tool === "resize") {
      const horizontal = handle.includes("e") || handle.includes("w");
      const vertical = handle.includes("n") || handle.includes("s");
      let width = clamp(settings.width, 1, MAX_DIMENSION);
      let height = settings.keepAspect
        ? clamp(width / aspect, 1, MAX_DIMENSION)
        : clamp(settings.height, 1, MAX_DIMENSION);
      if (horizontal) width = clamp(width + handleSign(handle, "x") * dx, 1, MAX_DIMENSION);
      if (vertical) height = clamp(height + handleSign(handle, "y") * dy, 1, MAX_DIMENSION);
      if (settings.keepAspect) {
        if (vertical && !horizontal) width = clamp(height * aspect, 1, MAX_DIMENSION);
        else height = clamp(width / aspect, 1, MAX_DIMENSION);
      }
      onChange({ width: Math.round(width), height: Math.round(height) });
    } else if (tool === "crop") {
      const deltaX = dx / Math.max(1, imageSize?.width ?? 1) * 100;
      const deltaY = dy / Math.max(1, imageSize?.height ?? 1) * 100;
      let left = settings.cropX;
      let top = settings.cropY;
      let right = left + settings.cropWidth;
      let bottom = top + settings.cropHeight;
      if (handle.includes("w")) left = clamp(left + deltaX, 0, right - 1);
      if (handle.includes("e")) right = clamp(right + deltaX, left + 1, 100);
      if (handle.includes("n")) top = clamp(top + deltaY, 0, bottom - 1);
      if (handle.includes("s")) bottom = clamp(bottom + deltaY, top + 1, 100);
      onChange({ cropX: left, cropY: top, cropWidth: right - left, cropHeight: bottom - top });
    } else if (tool === "blur") {
      const deltaX = dx / Math.max(1, imageSize?.width ?? 1) * 100;
      const deltaY = dy / Math.max(1, imageSize?.height ?? 1) * 100;
      let left = settings.effectX;
      let top = settings.effectY;
      let right = left + settings.effectWidth;
      let bottom = top + settings.effectHeight;
      if (handle.includes("w")) left = clamp(left + deltaX, 0, right - 1);
      if (handle.includes("e")) right = clamp(right + deltaX, left + 1, 100);
      if (handle.includes("n")) top = clamp(top + deltaY, 0, bottom - 1);
      if (handle.includes("s")) bottom = clamp(bottom + deltaY, top + 1, 100);
      onChange({ effectX: left, effectY: top, effectWidth: right - left, effectHeight: bottom - top });
    }
  }

  const rotationTransform = rotation
    ? `translate(${displayWidth / 2} ${displayHeight / 2}) rotate(${rotation}) scale(${settings.flipX ? -1 : 1} ${settings.flipY ? -1 : 1}) translate(${-imageWidth / 2} ${-imageHeight / 2})`
    : settings.flipX || settings.flipY
      ? `translate(${imageWidth / 2} ${imageHeight / 2}) scale(${settings.flipX ? -1 : 1} ${settings.flipY ? -1 : 1}) translate(${-imageWidth / 2} ${-imageHeight / 2})`
      : undefined;

  function renderHandles() {
    const actionLabel = tool === "crop" ? "Adjust crop from" : tool === "blur" ? "Adjust effect from" : "Resize from";
    return handles.map((handle) => (
      <button
        key={handle.id}
        type="button"
        data-editor-handle={handle.id}
        aria-label={`${actionLabel} ${handle.label}`}
        title={`${actionLabel} ${handle.label}`}
        onKeyDown={(event) => handleKeyboardResize(event, handle.id)}
        className={`absolute z-20 h-7 w-7 touch-none rounded-full border-2 border-white bg-accent shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${handle.className}`}
      />
    ));
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-card sm:p-4" aria-label="Live image editor">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-[.14em] text-accent">Live preview</div>
          <div className="mt-0.5 truncate text-xs font-semibold text-ink">{fileName}</div>
        </div>
        <div className="text-[10px] tabular-nums text-slate-500" aria-live="polite">
          {tool === "resize"
            ? `${resizeWidth} × ${resizeHeight} px`
            : tool === "crop"
              ? `${Math.round(settings.cropWidth)}% × ${Math.round(settings.cropHeight)}% crop`
              : tool === "rotate"
                ? `${rotation}°${settings.flipX ? " · flipped horizontally" : ""}${settings.flipY ? " · flipped vertically" : ""}`
                : tool === "watermark"
                  ? `${Math.round(settings.watermarkX)}%, ${Math.round(settings.watermarkY)}%`
                  : tool === "blur"
                    ? `${settings.effect} · ${Math.round(settings.effectWidth)}% × ${Math.round(settings.effectHeight)}% region`
                    : tool === "edit"
                      ? `${settings.frame === "none" ? "No frame" : `${settings.frame} frame`} · ${settings.stickers.length} overlay${settings.stickers.length === 1 ? "" : "s"}`
                      : `${Math.round(settings.memeFontSize)}% text`}
        </div>
      </div>

      {tool === "rotate" && (
        <div className="mb-3 flex flex-wrap gap-2" aria-label="Rotate and flip actions">
          <button type="button" onClick={() => onChange({ rotation: normalizeRotation(rotation - 90) })} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-ink shadow-sm hover:border-accent/40 hover:text-accent" aria-label="Rotate left 90 degrees">↶ <span className="ml-1">Rotate left</span></button>
          <button type="button" onClick={() => onChange({ rotation: normalizeRotation(rotation + 90) })} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-ink shadow-sm hover:border-accent/40 hover:text-accent" aria-label="Rotate right 90 degrees">↷ <span className="ml-1">Rotate right</span></button>
          <button type="button" onClick={() => onChange({ flipX: !settings.flipX })} aria-pressed={settings.flipX} className={`rounded-lg border px-3 py-2 text-[11px] font-semibold shadow-sm ${settings.flipX ? "border-accent bg-accent-light text-accent" : "border-slate-200 bg-white text-ink hover:border-accent/40"}`}>Flip horizontal</button>
          <button type="button" onClick={() => onChange({ flipY: !settings.flipY })} aria-pressed={settings.flipY} className={`rounded-lg border px-3 py-2 text-[11px] font-semibold shadow-sm ${settings.flipY ? "border-accent bg-accent-light text-accent" : "border-slate-200 bg-white text-ink hover:border-accent/40"}`}>Flip vertical</button>
        </div>
      )}

      <div className="flex min-h-[280px] w-full items-center justify-center overflow-auto rounded-xl bg-slate-100 p-6 sm:min-h-[340px]">
        <div
          ref={frameRef}
          className="relative shrink-0 touch-none"
          style={{ width: frameWidth, aspectRatio: `${frameLayout.width} / ${frameLayout.height}`, transform: `translate(${frameOffset.x}px, ${frameOffset.y}px)` }}
          onPointerDown={beginDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 ${frameLayout.width} ${frameLayout.height}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <clipPath id={`${svgId}-effect-region`}>
                <rect x={imageWidth * settings.effectX / 100} y={imageHeight * settings.effectY / 100} width={imageWidth * settings.effectWidth / 100} height={imageHeight * settings.effectHeight / 100} />
              </clipPath>
              <filter id={`${svgId}-blur`}>
                <feGaussianBlur stdDeviation={Math.max(0, Math.min(settings.strength, 30))} />
              </filter>
              <filter id={`${svgId}-photo`}>
                <feComponentTransfer in="SourceGraphic" result="bright">
                  <feFuncR type="linear" slope={settings.brightness / 100} />
                  <feFuncG type="linear" slope={settings.brightness / 100} />
                  <feFuncB type="linear" slope={settings.brightness / 100} />
                </feComponentTransfer>
                <feComponentTransfer in="bright" result="contrast">
                  <feFuncR type="linear" slope={settings.contrast / 100} intercept={0.5 * (1 - settings.contrast / 100)} />
                  <feFuncG type="linear" slope={settings.contrast / 100} intercept={0.5 * (1 - settings.contrast / 100)} />
                  <feFuncB type="linear" slope={settings.contrast / 100} intercept={0.5 * (1 - settings.contrast / 100)} />
                </feComponentTransfer>
                <feColorMatrix in="contrast" type="saturate" values={String(settings.saturation / 100)} />
              </filter>
              {frameLayout.radius > 0 && (
                <clipPath id={`${svgId}-rounded-image`}>
                  <rect x="0" y="0" width={imageWidth} height={imageHeight} rx={frameLayout.radius} />
                </clipPath>
              )}
            </defs>
            {tool === "edit" && settings.frame !== "none" && (
              <rect
                data-frame-preview={settings.frame}
                x="0"
                y="0"
                width={frameLayout.width}
                height={frameLayout.height}
                rx={Math.min(frameLayout.radius + frameLayout.padding, Math.min(frameLayout.width, frameLayout.height) / 2)}
                fill={settings.frameColor}
              />
            )}
            <g transform={`translate(${frameLayout.padding} ${frameLayout.padding})`}>
            <image
              href={src}
              x="0"
              y="0"
              width={imageWidth}
              height={imageHeight}
              transform={rotationTransform}
              filter={tool === "edit" ? `url(#${svgId}-photo)` : undefined}
              clipPath={frameLayout.radius > 0 ? `url(#${svgId}-rounded-image)` : undefined}
              preserveAspectRatio="none"
            />
            {tool === "blur" && settings.effect === "blur" && (
              <image
                href={src}
                x="0"
                y="0"
                width={imageWidth}
                height={imageHeight}
                transform={rotationTransform}
                filter={`url(#${svgId}-blur)`}
                clipPath={`url(#${svgId}-effect-region)`}
                preserveAspectRatio="none"
              />
            )}
            {tool === "blur" && settings.effect === "pixelate" && pixelatedPreview && (
              <image
                href={pixelatedPreview}
                x="0"
                y="0"
                width={imageWidth}
                height={imageHeight}
                transform={rotationTransform}
                clipPath={`url(#${svgId}-effect-region)`}
                preserveAspectRatio="none"
                style={{ imageRendering: "pixelated" }}
              />
            )}
            {tool === "watermark" && Boolean(settings.watermark.trim()) && (
              <text
                data-watermark
                x={imageWidth * settings.watermarkX / 100}
                y={imageHeight * settings.watermarkY / 100}
                textAnchor="end"
                fontFamily="Arial, sans-serif"
                fontWeight="700"
                fontSize={watermarkFontSize}
                fill={`rgba(255,255,255,${clamp(settings.watermarkOpacity, 0, 100) / 100})`}
                style={{ cursor: "move", filter: "drop-shadow(0 1px 3px rgba(0,0,0,.6))", userSelect: "none" }}
              >
                {settings.watermark}
              </text>
            )}
            {tool === "meme" && (
              <>
                {Boolean(settings.topText.trim()) && (
                  <text
                    data-meme-text="top"
                    x={imageWidth * settings.memeTopX / 100}
                    y={imageHeight * settings.memeTopY / 100}
                    textAnchor="middle"
                    fontFamily={'Impact, "Arial Narrow", sans-serif'}
                    fontWeight="900"
                    fontSize={memeFontSize}
                    fill="#fff"
                    stroke="#15191d"
                    strokeWidth={Math.max(2, memeFontSize * 0.1)}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    style={{ cursor: "move", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.35))", userSelect: "none" }}
                  >
                    {settings.topText.toUpperCase()}
                  </text>
                )}
                {Boolean(settings.bottomText.trim()) && (
                  <text
                    data-meme-text="bottom"
                    x={imageWidth * settings.memeBottomX / 100}
                    y={imageHeight * settings.memeBottomY / 100}
                    textAnchor="middle"
                    fontFamily={'Impact, "Arial Narrow", sans-serif'}
                    fontWeight="900"
                    fontSize={memeFontSize}
                    fill="#fff"
                    stroke="#15191d"
                    strokeWidth={Math.max(2, memeFontSize * 0.1)}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    style={{ cursor: "move", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.35))", userSelect: "none" }}
                  >
                    {settings.bottomText.toUpperCase()}
                  </text>
                )}
              </>
            )}
            {tool === "edit" && settings.stickers.map((sticker) => {
              const stickerSize = Math.max(8, Math.min(sticker.size, 50)) * imageWidth / 100;
              return (
                <g
                  key={sticker.id}
                  data-sticker={sticker.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${sticker.kind === "text" ? sticker.text : sticker.kind} sticker`}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onChange({ selectedStickerId: sticker.id });
                    }
                  }}
                  transform={`translate(${imageWidth * sticker.x / 100} ${imageHeight * sticker.y / 100}) rotate(${sticker.rotation}) scale(${stickerSize / 100})`}
                  style={{ cursor: "move", touchAction: "none" }}
                >
                  {settings.selectedStickerId === sticker.id && (
                    <rect x="-58" y="-58" width="116" height="116" rx="12" fill="none" stroke="#0d9488" strokeWidth="4" strokeDasharray="8 5" />
                  )}
                  {sticker.kind === "heart" && <path d="M0 42 C-12 30 -48 4 -42 -20 C-36 -48 -5 -48 0 -25 C5 -48 36 -48 42 -20 C48 4 12 30 0 42Z" fill={sticker.color} />}
                  {sticker.kind === "star" && <polygon points="0,-48 12,-16 46,-15 20,6 29,40 0,22 -29,40 -20,6 -46,-15 -12,-16" fill={sticker.color} />}
                  {sticker.kind === "sparkle" && <path d="M0 -50 Q8 -8 50 0 Q8 8 0 50 Q-8 8 -50 0 Q-8 -8 0 -50Z" fill={sticker.color} />}
                  {sticker.kind === "smile" && (
                    <g fill="none" stroke={sticker.color} strokeWidth="8" strokeLinecap="round">
                      <circle r="43" />
                      <path d="M-20 9 Q0 31 20 9" />
                      <circle cx="-15" cy="-10" r="3" fill={sticker.color} />
                      <circle cx="15" cy="-10" r="3" fill={sticker.color} />
                    </g>
                  )}
                  {sticker.kind === "flower" && (
                    <g fill={sticker.color}>
                      {Array.from({ length: 6 }, (_, index) => <ellipse key={index} cx="0" cy="-26" rx="15" ry="22" transform={`rotate(${index * 60})`} />)}
                      <circle r="13" fill="#facc15" />
                    </g>
                  )}
                  {sticker.kind === "text" && (
                    <text x="0" y="9" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="27" fontWeight="700" fill={sticker.color} stroke="#0f172a" strokeWidth="3" paintOrder="stroke">
                      {sticker.text}
                    </text>
                  )}
                </g>
              );
            })}
            </g>
            {tool === "edit" && settings.frame === "double" && (
              <rect
                x={frameLayout.padding * 0.35}
                y={frameLayout.padding * 0.35}
                width={displayWidth + frameLayout.padding * 1.3}
                height={displayHeight + frameLayout.padding * 1.3}
                fill="none"
                stroke={settings.frameColor}
                strokeWidth={Math.max(1, frameLayout.padding * 0.12)}
              />
            )}
            {tool === "edit" && settings.frame === "film" && Array.from({ length: Math.max(2, Math.floor(displayWidth / 100)) }, (_, index) => {
              const holeSize = Math.max(2, frameLayout.padding * 0.45);
              const x = frameLayout.padding * 0.5 + index * holeSize * 1.8;
              return (
                <g key={index} fill="rgba(15, 23, 42, .65)">
                  <rect x={x} y={(frameLayout.padding - holeSize * 0.35) / 2} width={holeSize} height={holeSize * 0.35} rx="1" />
                  <rect x={x} y={frameLayout.padding + displayHeight + (frameLayout.bottomPadding - holeSize * 0.35) / 2} width={holeSize} height={holeSize * 0.35} rx="1" />
                </g>
              );
            })}
          </svg>

          {(tool === "crop" || tool === "blur") && (
            <>
              <div className="pointer-events-none absolute inset-x-0 top-0 bg-slate-950/50" style={{ height: `${effectRegion.y}%` }} />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/50" style={{ top: `${effectRegionBottom}%` }} />
              <div className="pointer-events-none absolute left-0 bg-slate-950/50" style={{ top: `${effectRegion.y}%`, width: `${effectRegion.x}%`, height: `${effectRegion.height}%` }} />
              <div className="pointer-events-none absolute right-0 bg-slate-950/50" style={{ top: `${effectRegion.y}%`, left: `${effectRegionRight}%`, height: `${effectRegion.height}%` }} />
              <div
                data-crop-move={tool === "crop" ? "" : undefined}
                data-effect-move={tool === "blur" ? "" : undefined}
                className="absolute touch-none border-2 border-white/95 shadow-[inset_0_0_0_1px_rgba(15,23,42,.18)]"
                style={{ left: `${effectRegion.x}%`, top: `${effectRegion.y}%`, width: `${effectRegion.width}%`, height: `${effectRegion.height}%` }}
                aria-label={tool === "crop" ? "Crop selection. Drag to reposition." : "Effect region. Drag to reposition."}
              >
                {renderHandles()}
                <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md bg-slate-950/60 px-2 py-1 text-[10px] font-semibold text-white">{tool === "crop" ? "Drag to move" : "Effect region"}</span>
              </div>
            </>
          )}

          {tool === "resize" && renderHandles()}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imageRef}
            src={src}
            alt=""
            className="sr-only"
            onLoad={(event) => {
              const dimensions = { width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight };
              setImageSize(dimensions);
              onImageDimensions(dimensions);
            }}
          />
        </div>
      </div>

      <p className="mt-2 text-[10px] leading-4 text-slate-500">
        {tool === "resize"
          ? "Drag any edge or corner to resize. Hold the aspect ratio toggle on to keep proportions."
          : tool === "crop"
            ? "Drag inside the frame to reposition the crop, or drag a handle to adjust its edges."
            : tool === "rotate"
              ? "The preview updates as you rotate or flip. Use the numeric controls for exact angles."
              : tool === "watermark"
                ? "Drag the watermark to position it. Adjust its opacity and size in the controls."
                : tool === "blur"
                  ? "The selected blur or pixelation effect is previewed live inside the highlighted region."
                  : tool === "edit"
                    ? "Adjust the photo, choose a frame, then add and arrange reusable stickers or text layers. Everything is included in the export."
                    : "Drag either caption to position it. Text and size remain editable in the controls."}
      </p>
    </section>
  );
}
