# Pixelcraft

Pixelcraft is a static-exportable image-tools site. The initial implementation handles image files entirely in the browser: selected `File` objects are sent to a dedicated Web Worker, processed with `ImageBitmap` and `OffscreenCanvas`, and returned as local `Blob` downloads. There is no image upload API, account flow, or server-side processing path.

## Implemented tools

- Compress and convert to JPEG, PNG, or WebP
- Resize with optional aspect-ratio preservation
- Crop by percentage-based rectangle
- Rotate and flip
- Add a text watermark
- Apply blur or pixelation to a selectable region (full image by default)
- Adjust brightness, contrast, and saturation
- Add top and bottom meme captions
- Edit HTML/CSS with a sandboxed live preview and export a JPG or SVG
- Preview a webpage URL directly in a sandboxed browser frame
- Batch processing for image tools

Background removal and AI upscaling require a local model that is not included and remain explicitly disabled. HTML previews disable scripts, forms, and external assets. Webpage URLs are loaded only after user submission, directly in the browser, and are never fetched by the server; common local hostnames and private/reserved IP literals are rejected. A user-initiated browser-tab screen capture can save the visible URL preview as a JPG; browser permission is required and capture data stays local. Cross-origin URL previews cannot be exported as SVG; JPG/SVG export remains available for HTML editor content.

## Development

```sh
npm install
npm run dev
```

Use the Node.js version pinned in `.nvmrc`. `npm run build` creates the static site in `out/`. Serve that directory from any static host. The site uses system fonts and makes no runtime requests for image processing or model assets.

## Architecture and coding standards

- Keep route entries in `app/` as server components. The root route is the categorized tool directory; each enabled tool has its own static `/tools/<tool-id>` page and page-specific title/description metadata. Privacy and credits have dedicated routes. Do not create routes for catalog entries that are unavailable.
- Organize reusable UI by atomic design: `components/atoms` for single controls, `components/molecules` for composed controls, and `components/organisms` for complete workspace sections. Keep route composition in `app/`, not in shared controls.
- Keep image queue and settings state in `features/image-tools/workspace-context.tsx` so navigation between tool routes does not discard the current batch. Keep image processing in `features/image-tools/`; `workers/image-worker.ts` is only the worker message adapter.
- Use `ToolId`, `Settings`, and the tool catalog as the source of truth. Add a new tool to the catalog, provide its settings and local processor, then add its explicit route, SEO metadata, and deterministic browser coverage. Do not expose routes for unavailable tools. The HTML-to-image workspace is a dedicated browser-only route and does not use the image batch processor.
- Prefer typed props and small, single-purpose components. Share behavior through existing controls and processing helpers instead of duplicating handlers or image logic. Preserve local-only processing; do not add an upload or server fallback.
- Before submitting changes, run the checks that cover the affected layer:

  ```sh
  npm test
  npx tsc --noEmit
  npm run lint
  npm run test:e2e
  npm run build
  ```

## End-to-end tests

Install the Playwright Chromium browser once, then run the browser suite:

```sh
npx playwright install chromium
npm run test:e2e
```

The suite generates its own deterministic PNG fixtures and starts (or reuses) the local app on port 3000. It does not use external services.
