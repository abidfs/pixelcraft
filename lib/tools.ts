export type ToolId =
  | "compress"
  | "resize"
  | "crop"
  | "convert"
  | "remove-bg"
  | "rotate"
  | "watermark"
  | "blur"
  | "edit"
  | "meme"
  | "html-to-image"
  | "upscale";

export type FramePreset = "none" | "classic" | "polaroid" | "double" | "film" | "rounded";
export type StickerKind = "heart" | "star" | "sparkle" | "smile" | "flower" | "text";

export type EditorSticker = {
  id: string;
  kind: StickerKind;
  x: number;
  y: number;
  size: number;
  rotation: number;
  text: string;
  color: string;
};

export type FrameLayout = {
  padding: number;
  bottomPadding: number;
  width: number;
  height: number;
  radius: number;
};

export function getFrameLayout(
  width: number,
  height: number,
  preset: FramePreset,
  thickness: number,
  cornerRadius: number
): FrameLayout {
  const shortestSide = Math.max(1, Math.min(width, height));
  const padding = preset === "none"
    ? 0
    : Math.max(2, Math.round(shortestSide * Math.max(1, Math.min(thickness, 12)) / 100));
  const bottomPadding = preset === "polaroid" ? padding * 2 : padding;
  const radiusPercent = preset === "rounded" && cornerRadius === 0
    ? 10
    : Math.max(0, Math.min(cornerRadius, 30));
  const radius = Math.min(shortestSide / 2, shortestSide * radiusPercent / 100);
  return {
    padding,
    bottomPadding,
    width: width + padding * 2,
    height: height + padding + bottomPadding,
    radius
  };
}

export type ToolDefinition = {
  id: ToolId;
  name: string;
  short: string;
  description: string;
  icon: string;
  available: boolean;
  category: "Essentials" | "Creative" | "Advanced";
};

export const tools: ToolDefinition[] = [
  { id: "compress", name: "Compress image", short: "Smaller files, same moment.", description: "Reduce file size with a browser-native encoder.", icon: "↘", available: true, category: "Essentials" },
  { id: "resize", name: "Resize image", short: "Get the dimensions just right.", description: "Resize images by exact dimensions or scale.", icon: "↗", available: true, category: "Essentials" },
  { id: "crop", name: "Crop image", short: "Keep what matters in frame.", description: "Crop by setting a rectangle in percentages.", icon: "⌗", available: true, category: "Essentials" },
  { id: "convert", name: "Convert format", short: "JPEG to PNG, WebP, GIF, or SVG.", description: "Convert JPG and JPEG images to PNG, WebP, GIF, SVG, or JPEG in your browser.", icon: "⇄", available: true, category: "Essentials" },
  { id: "remove-bg", name: "Remove background", short: "Make the subject stand out.", description: "Local AI background removal model is not bundled yet.", icon: "◌", available: false, category: "Advanced" },
  { id: "rotate", name: "Rotate & flip", short: "Turn it around.", description: "Rotate or mirror your image locally.", icon: "⟳", available: true, category: "Essentials" },
  { id: "watermark", name: "Add watermark", short: "Make it unmistakably yours.", description: "Place a text watermark on your image.", icon: "T", available: true, category: "Creative" },
  { id: "blur", name: "Blur / pixelate", short: "Soften or conceal details.", description: "Apply blur or pixelation to a selected image region.", icon: "▦", available: true, category: "Creative" },
  { id: "edit", name: "Photo editor", short: "A little more light, a little more life.", description: "Adjust color, add frames, stickers, and text overlays.", icon: "☼", available: true, category: "Creative" },
  { id: "meme", name: "Meme maker", short: "A picture is worth a punchline.", description: "Add classic caption text to your image.", icon: "Aa", available: true, category: "Creative" },
  { id: "html-to-image", name: "HTML to image", short: "Capture a design as an image.", description: "Preview HTML or a webpage in a sandboxed browser frame and export HTML locally as JPG or SVG.", icon: "▣", available: true, category: "Advanced" },
  { id: "upscale", name: "AI upscaler", short: "Bring a little more detail.", description: "Local AI upscaling model is not bundled yet.", icon: "✳", available: false, category: "Advanced" }
];

export function getToolDefinition(id: string): ToolDefinition | undefined {
  return tools.find((tool) => tool.id === id);
}

export function getToolPath(id: ToolId): string {
  return `/tools/${id}`;
}

export type Settings = {
  quality: number;
  format: "image/jpeg" | "image/png" | "image/webp" | "image/gif" | "image/svg+xml";
  backgroundColor: string;
  width: number;
  height: number;
  keepAspect: boolean;
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
  watermark: string;
  watermarkOpacity: number;
  watermarkX: number;
  watermarkY: number;
  watermarkSize: number;
  effect: "blur" | "pixelate";
  strength: number;
  effectX: number;
  effectY: number;
  effectWidth: number;
  effectHeight: number;
  brightness: number;
  contrast: number;
  saturation: number;
  frame: FramePreset;
  frameThickness: number;
  frameColor: string;
  cornerRadius: number;
  stickers: EditorSticker[];
  selectedStickerId: string | null;
  topText: string;
  bottomText: string;
  memeTopX: number;
  memeTopY: number;
  memeBottomX: number;
  memeBottomY: number;
  memeFontSize: number;
};

export const defaultSettings: Settings = {
  quality: 82,
  format: "image/webp",
  backgroundColor: "#ffffff",
  width: 1200,
  height: 800,
  keepAspect: true,
  cropX: 10,
  cropY: 10,
  cropWidth: 80,
  cropHeight: 80,
  rotation: 90,
  flipX: false,
  flipY: false,
  watermark: "PIXELCRAFT",
  watermarkOpacity: 55,
  watermarkX: 92,
  watermarkY: 88,
  watermarkSize: 4.2,
  effect: "blur",
  strength: 8,
  effectX: 0,
  effectY: 0,
  effectWidth: 100,
  effectHeight: 100,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  frame: "none",
  frameThickness: 4,
  frameColor: "#ffffff",
  cornerRadius: 0,
  stickers: [],
  selectedStickerId: null,
  topText: "WHEN YOU FINALLY",
  bottomText: "SHIP THE FEATURE",
  memeTopX: 50,
  memeTopY: 12,
  memeBottomX: 50,
  memeBottomY: 94,
  memeFontSize: 9,
};

export function memeTextPixelSize(imageWidth: number, sizePercent: number): number {
  const width = Number.isFinite(imageWidth) ? Math.max(1, imageWidth) : 1;
  const percent = Number.isFinite(sizePercent) ? Math.max(1, Math.min(sizePercent, 40)) : 1;
  return Math.max(1, Math.min(72, Math.round(width * percent / 100)));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
