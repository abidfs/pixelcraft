import { memeTextPixelSize, type Settings, type ToolId } from "../../lib/tools";
import { blobToDataUrl, createSvgImage, encodeGif } from "./encode-formats";

export type ImageWorkerRequest = {
  id: number;
  file: File;
  tool: ToolId;
  settings: Settings;
};

export type ImageWorkerResponse =
  | { id: number; ok: true; blob: Blob; width: number; height: number; name: string }
  | { id: number; ok: false; error: string };

function outputType(tool: ToolId, settings: Settings, sourceType: string): string {
  if (tool === "convert" || tool === "compress") return settings.format;
  return sourceType === "image/png" || sourceType === "image/webp" ? sourceType : "image/jpeg";
}
function extension(type: string): string {
  if (type === "image/svg+xml") return "svg";
  return type === "image/jpeg" ? "jpg" : type.split("/")[1] || "png";
}

function drawText(
  context: OffscreenCanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number
) {
  if (!text.trim()) return;
  context.font = `900 ${fontSize}px Impact, "Arial Narrow", sans-serif`;
  context.textAlign = "center";
  context.lineJoin = "round";
  context.lineWidth = Math.max(2, fontSize * 0.1);
  context.strokeStyle = "#15191d";
  context.fillStyle = "#fff";
  context.strokeText(text.toUpperCase(), x, y, maxWidth);
  context.fillText(text.toUpperCase(), x, y, maxWidth);
}

export async function processImageRequest(message: ImageWorkerRequest): Promise<ImageWorkerResponse> {
  const { file, tool, settings, id } = message;
  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file);
    const sourceWidth = bitmap.width;
    const sourceHeight = bitmap.height;
    let width = sourceWidth;
    let height = sourceHeight;
    let sx = 0;
    let sy = 0;
    let sw = sourceWidth;
    let sh = sourceHeight;

    if (tool === "resize") {
      const ratio = sourceWidth / sourceHeight;
      width = Math.max(1, Math.round(settings.width));
      height = settings.keepAspect ? Math.max(1, Math.round(width / ratio)) : Math.max(1, Math.round(settings.height));
    } else if (tool === "crop") {
      sx = Math.round(sourceWidth * settings.cropX / 100);
      sy = Math.round(sourceHeight * settings.cropY / 100);
      sw = Math.max(1, Math.round(sourceWidth * settings.cropWidth / 100));
      sh = Math.max(1, Math.round(sourceHeight * settings.cropHeight / 100));
      sx = Math.min(sx, sourceWidth - 1);
      sy = Math.min(sy, sourceHeight - 1);
      sw = Math.min(sw, sourceWidth - sx);
      sh = Math.min(sh, sourceHeight - sy);
      width = sw;
      height = sh;
    }

    const rotation = tool === "rotate" ? ((settings.rotation % 360) + 360) % 360 : 0;
    const swapsDimensions = rotation === 90 || rotation === 270;
    const canvasWidth = swapsDimensions ? height : width;
    const canvasHeight = swapsDimensions ? width : height;
    if (tool === "convert" && settings.format === "image/gif" && (canvasWidth > 65_535 || canvasHeight > 65_535)) {
      throw new Error("GIF dimensions must be between 1 and 65,535 pixels.");
    }
    const canvas = new OffscreenCanvas(canvasWidth, canvasHeight);
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) throw new Error("This browser could not create an image processing canvas.");

    const type = outputType(tool, settings, file.type);
    if (type === "image/jpeg") {
      context.fillStyle = settings.backgroundColor;
      context.fillRect(0, 0, canvasWidth, canvasHeight);
    }
    context.save();
    if (rotation) {
      context.translate(canvasWidth / 2, canvasHeight / 2);
      context.rotate(rotation * Math.PI / 180);
      context.scale(settings.flipX ? -1 : 1, settings.flipY ? -1 : 1);
      context.drawImage(bitmap, sx, sy, sw, sh, -width / 2, -height / 2, width, height);
    } else {
      context.translate(settings.flipX ? canvasWidth : 0, settings.flipY ? canvasHeight : 0);
      context.scale(settings.flipX ? -1 : 1, settings.flipY ? -1 : 1);
      if (tool === "edit") {
        context.filter = `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${settings.saturation}%)`;
      }
      context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvasWidth, canvasHeight);
    }
    context.restore();

    if (tool === "blur") {
      const left = Math.max(0, Math.min(99, settings.effectX));
      const top = Math.max(0, Math.min(99, settings.effectY));
      const regionWidth = Math.max(1, Math.min(100 - left, settings.effectWidth));
      const regionHeight = Math.max(1, Math.min(100 - top, settings.effectHeight));
      const x = Math.round(canvasWidth * left / 100);
      const y = Math.round(canvasHeight * top / 100);
      const width = Math.max(1, Math.min(canvasWidth - x, Math.round(canvasWidth * regionWidth / 100)));
      const height = Math.max(1, Math.min(canvasHeight - y, Math.round(canvasHeight * regionHeight / 100)));
      const region = { x, y, width, height };

      if (settings.effect === "blur") {
        context.save();
        context.beginPath();
        context.rect(region.x, region.y, region.width, region.height);
        context.clip();
        context.translate(settings.flipX ? canvasWidth : 0, settings.flipY ? canvasHeight : 0);
        context.scale(settings.flipX ? -1 : 1, settings.flipY ? -1 : 1);
        context.filter = `blur(${Math.max(0, Math.min(settings.strength, 30))}px)`;
        context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvasWidth, canvasHeight);
        context.restore();
      } else {
        const scale = Math.max(2, Math.min(64, Math.round(settings.strength)));
        const mini = new OffscreenCanvas(Math.max(1, Math.ceil(region.width / scale)), Math.max(1, Math.ceil(region.height / scale)));
        const miniContext = mini.getContext("2d");
        if (!miniContext) throw new Error("Pixelation is not supported by this browser.");
        miniContext.drawImage(canvas, region.x, region.y, region.width, region.height, 0, 0, mini.width, mini.height);
        context.save();
        context.beginPath();
        context.rect(region.x, region.y, region.width, region.height);
        context.clip();
        context.imageSmoothingEnabled = false;
        context.drawImage(mini, region.x, region.y, region.width, region.height);
        context.restore();
      }
    }

    if (tool === "watermark") {
      context.save();
      const fontSize = Math.max(16, Math.round(canvasWidth * Math.max(1, Math.min(settings.watermarkSize, 40)) / 100));
      context.font = `700 ${fontSize}px Arial, sans-serif`;
      context.textAlign = "right";
      context.fillStyle = `rgba(255,255,255,${Math.max(0, Math.min(settings.watermarkOpacity, 100)) / 100})`;
      context.shadowColor = "rgba(0,0,0,.45)";
      context.shadowBlur = 4;
      const x = canvasWidth * Math.max(0, Math.min(settings.watermarkX, 100)) / 100;
      const y = canvasHeight * Math.max(0, Math.min(settings.watermarkY, 100)) / 100;
      context.fillText(settings.watermark, x, y, canvasWidth - fontSize * 2);
      context.restore();
    }

    if (tool === "meme") {
      const fontSize = memeTextPixelSize(canvasWidth, settings.memeFontSize);
      const topX = canvasWidth * Math.max(0, Math.min(settings.memeTopX, 100)) / 100;
      const topY = canvasHeight * Math.max(0, Math.min(settings.memeTopY, 100)) / 100;
      const bottomX = canvasWidth * Math.max(0, Math.min(settings.memeBottomX, 100)) / 100;
      const bottomY = canvasHeight * Math.max(0, Math.min(settings.memeBottomY, 100)) / 100;
      drawText(context, settings.topText, topX, topY, canvasWidth * 0.92, fontSize);
      drawText(context, settings.bottomText, bottomX, bottomY, canvasWidth * 0.92, fontSize);
    }

    const quality = Math.max(0.1, Math.min(1, settings.quality / 100));
    let blob: Blob;
    if (type === "image/gif") {
      const imageData = context.getImageData(0, 0, canvasWidth, canvasHeight);
      blob = encodeGif(imageData.data, canvasWidth, canvasHeight, settings.quality);
    } else if (type === "image/svg+xml") {
      const embeddedType = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
      const embeddedBlob = await canvas.convertToBlob({ type: embeddedType, quality });
      if (embeddedBlob.type !== embeddedType) {
        throw new Error(`This browser cannot encode the ${embeddedType === "image/jpeg" ? "JPEG" : "PNG"} image required for SVG export.`);
      }
      blob = createSvgImage(await blobToDataUrl(embeddedBlob), canvasWidth, canvasHeight);
    } else {
      blob = await canvas.convertToBlob({ type, quality });
      if (blob.type !== type) {
        throw new Error(`This browser cannot encode ${type.replace("image/", "").toUpperCase()}. Choose a format supported by your browser.`);
      }
    }
    if (blob.size === 0 || blob.type !== type) throw new Error("The browser created an invalid output file. Try another format.");
    const baseName = file.name.replace(/\.[^.]+$/, "");
    return { id, ok: true, blob, width: canvasWidth, height: canvasHeight, name: `${baseName}.${extension(blob.type)}` };
  } catch (error) {
    return { id, ok: false, error: error instanceof Error ? error.message : "The image could not be processed." };
  } finally {
    bitmap?.close();
  }
}
