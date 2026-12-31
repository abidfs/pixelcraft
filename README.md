# Pixelcraft

Pixelcraft is a static-exportable image-tools site. The initial implementation handles image files entirely in the browser: selected `File` objects are sent to a dedicated Web Worker, processed with `ImageBitmap` and `OffscreenCanvas`, and returned as local `Blob` downloads. There is no image upload API, account flow, or server-side processing path.

## Implemented tools

- Compress and convert to JPEG, PNG, or WebP
- Resize with optional aspect-ratio preservation
- Crop by percentage-based rectangle
- Rotate and flip
- Add a text watermark
- Apply full-image blur or pixelation
- Adjust brightness, contrast, and saturation
- Add top and bottom meme captions
- Batch processing for all supported tools

Background removal and AI upscaling require a local model that is not included. HTML-to-image rendering is also not wired up. These tools are explicitly disabled; they do not fall back to a server. Blur/pixelate currently affects the full image and does not detect faces or provide a selectable region.

## Development

```sh
npm install
npm run dev
```

Use Node.js 20.9 or newer. `npm run build` creates the static site in `out/`. Serve that directory from any static host. The site uses system fonts and makes no runtime requests for image processing or model assets.
