export type CaptureRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CaptureViewport = {
  width: number;
  height: number;
};

export function mapCaptureCrop(
  iframeRect: CaptureRect,
  viewport: CaptureViewport,
  video: CaptureViewport
): CaptureRect | null {
  if (
    !Number.isFinite(viewport.width)
    || !Number.isFinite(viewport.height)
    || !Number.isFinite(video.width)
    || !Number.isFinite(video.height)
    || viewport.width <= 0
    || viewport.height <= 0
    || video.width <= 0
    || video.height <= 0
  ) {
    return null;
  }

  const left = Math.max(0, iframeRect.x);
  const top = Math.max(0, iframeRect.y);
  const right = Math.min(viewport.width, iframeRect.x + iframeRect.width);
  const bottom = Math.min(viewport.height, iframeRect.y + iframeRect.height);
  if (right <= left || bottom <= top) return null;

  const scaleX = video.width / viewport.width;
  const scaleY = video.height / viewport.height;
  const x = Math.floor(left * scaleX);
  const y = Math.floor(top * scaleY);
  const rightPx = Math.min(video.width, Math.ceil(right * scaleX));
  const bottomPx = Math.min(video.height, Math.ceil(bottom * scaleY));
  if (rightPx <= x || bottomPx <= y) return null;

  return {
    x,
    y,
    width: rightPx - x,
    height: bottomPx - y
  };
}
