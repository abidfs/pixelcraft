# Technical roadmap

This roadmap describes implementation work for the current Pixelcraft architecture; it does not imply that these capabilities are already present.

## Current baseline and assumptions

- Pixelcraft is a Next.js 15 App Router application built with `output: "export"`. Available tools have explicit static routes under `/tools/`; there is no application server or API at runtime.
- `ImageWorkspaceProvider` in `features/image-tools/workspace-context.tsx` owns the in-memory file queue, settings, and one dedicated worker. `processAll` processes queued images sequentially with one settings snapshot. Results are local `Blob`s; `downloadAll` starts separate downloads.
- `workers/image-worker.ts` is a thin message adapter. `features/image-tools/process-image.ts` uses `createImageBitmap` and `OffscreenCanvas` for processing. Requests/results currently report completion or failure, not progress or cancellation.
- Background removal and AI upscaling are catalogued but unavailable; no inference runtime or model weights are installed. HTML-to-image is also unavailable and is outside this roadmap.
- The site has no account flow, OAuth client, cloud connector, server-side processing, or provider SDK. Current privacy copy describes local-only processing.
- **Batch scope:** multi-file selection and sequential processing already work. The batch work below means job controls, resilient results, and scalable output—not adding multi-file input from scratch.

## Recommended sequencing

1. **Foundation:** formalize worker job/result types and define progress, cancellation, and per-item error semantics. Keep image `File`/`Blob` data in the browser. Add deterministic worker test seams before introducing models or concurrency.
2. **Batch management:** improve the existing sequential queue first. Establish bounded resource use and export behavior that AI features can reuse.
3. **Local AI:** evaluate model licensing, browser support, download size, and quality; add a lazy-loaded inference runtime. Implement background removal first, then reuse the runtime/loading and error patterns for upscale.
4. **Cloud storage:** this work is independent of AI, but changes the local-only privacy promise. Treat it as a separate opt-in integration with a reviewed consent and disclosure flow.

## 1. Background removal

**MVP.** Implement a one-image foreground-segmentation flow that runs locally and exports a transparent PNG. Keep `remove-bg` unavailable until a model is licensed, packaged/served, and verified on supported browsers; then enable its route.

**Recommended implementation.**

- Benchmark candidate models for edge quality, download size, inference memory, and license. Do not select a model or claim quality until those checks are complete.
- Add an AI feature boundary (for example, `features/image-tools/ai/`) for model loading, preprocessing, inference, and alpha-mask postprocessing. Extend the worker protocol with a discriminated operation payload rather than adding model-specific fields to the shared `Settings` object.
- Run inference in a dedicated worker. Normalize input dimensions for the model, map the predicted mask back to source dimensions, and composite alpha with `OffscreenCanvas`. Preserve the original dimensions for the first release.
- Load versioned, integrity-checked model assets on demand. Prefer same-origin static assets compatible with `output: "export"`; if a third-party asset host is chosen, document that model bytes—not user images—are fetched from it.

**Security and privacy.** Keep image pixels and masks in the browser; never send them to a model API. Verify model provenance, license, and checksums. Bound input dimensions and memory use, release `ImageBitmap`/canvas resources, and provide a clear model-download notice and retry path. Do not enable a server fallback.

**UX.** Show model download/readiness and inference progress, an explicit unavailable/unsupported state, and a before/after preview over a transparency checkerboard. Make transparent PNG the default output. Offer a simple mask/edge refinement control only after the automatic result is reliable; do not block the MVP on a full manual mask editor.

**Tests.** Unit-test dimension scaling, mask normalization, alpha bounds, and output type. Test the worker with a deterministic stub model so CI needs no network or large weight files. Add Playwright coverage for route state, preview, transparent pixels in the exported PNG, unsupported-model messaging, and errors. Manually benchmark real model weights on representative browsers/devices.

**Dependencies.** Requires model/license selection and an inference-runtime decision; `onnxruntime-web` is a candidate, not an existing dependency. Background removal is the first consumer of the shared AI runtime described under upscale.

**Milestones.** (1) Model evaluation and worker contract, (2) local transparent-PNG MVP, (3) quality and device benchmarking, (4) optional refinement controls.

**Acceptance criteria.** A user can process a supported local image without network requests containing image data, see a usable transparent preview, and download a PNG with correct alpha and dimensions. Model failure, unsupported hardware, and oversized inputs produce explicit recoverable errors; the tool remains unavailable until these checks pass.

## 2. Batch-processing enhancement

**MVP.** Retain the existing sequential execution as the safe default. Add a job summary with completed/failed/pending counts, retry for failed items, and a defined cancel action. A retry should not discard successful outputs from earlier items.

**Recommended implementation.**

- Move job orchestration out of the React context into a small client-side job controller; keep the context responsible for exposing queue state/actions to routes. Give each run and item a stable ID and snapshot settings at run start.
- Extend worker responses with typed progress and cancellation/error outcomes. Because canvas work may not yield to a cancel message, support terminating and recreating the worker to stop an active item; mark that item cancelled and leave unstarted items queued.
- Add bounded concurrency only after profiling. Start with one worker; if parallelism is justified, cap the pool (for example, two workers) and account for image dimensions and available memory. Never start an unbounded worker per file.
- Add a ZIP download for completed outputs, with collision-safe filenames and a useful fallback to individual saves. `fflate` is a possible small client-side dependency if a native ZIP solution is not selected.
- Explicitly document that jobs and files are in-memory and are not resumable after a page reload in the first release.

**Security and privacy.** Files remain local. Validate image types and dimensions before dispatch, bound queued bytes and simultaneous decodes, revoke object URLs on removal/clear, and release worker/canvas resources on completion or cancellation. Do not persist image contents in browser storage.

**UX.** Show per-item status and aggregate progress, allow removal before processing, retry failed items, and make cancellation semantics clear (including whether the current item was stopped). Preserve successful outputs after a partial failure. Provide one predictable “Download ZIP” action; retain individual download links.

**Tests.** Unit-test job transitions, settings snapshots, cancellation, partial failure, retry, and filename collisions. Test worker message ordering and worker recreation. Extend deterministic Playwright fixtures to cover a multi-file run, one simulated failure, retry, cancellation, and ZIP contents; keep tests offline.

**Dependencies.** No dependency is needed for the sequential MVP. Add a ZIP library only when the bundle milestone starts.

**Milestones.** (1) Job state and progress protocol, (2) cancel/retry and partial-result behavior, (3) ZIP export, (4) benchmarked bounded concurrency. This is a prerequisite for safely exposing AI tools to multiple queued files.

**Acceptance criteria.** A multi-file job reports accurate per-item and aggregate state; a failure does not erase successful outputs; users can cancel, retry, and save results deterministically. Memory use is bounded by documented queue/worker limits, and all behavior is verifiable with local fixtures.

## 3. AI upscaling

**MVP.** Implement a single-image upscale path for one supported input and one fixed factor (recommend starting with 2×). Export the enlarged image locally and enforce maximum output dimensions/bytes. Enable the route only after the model and browser support are verified. Do not offer arbitrary factors or batch AI inference until memory and quality are measured.

**Recommended implementation.**

- Reuse the AI runtime, model manifest/versioning, lazy loading, worker lifecycle, and progress/error protocol established for background removal. Evaluate upscaling models separately; segmentation weights are not interchangeable with super-resolution weights.
- Select a model using license, visual quality, model size, browser support, and device-memory benchmarks. Prefer WebGPU when available only if a tested fallback (such as WASM) meets the supported-device policy; otherwise show a clear unsupported state.
- Implement tiled inference with overlap and edge blending for large inputs. Validate dimensions before allocation and after inference. Keep the source image intact for the preview and make the output dimensions explicit before processing.
- Add a tool-specific settings type for factor/model choice rather than expanding unrelated fields in `Settings`.

**Security and privacy.** Inference stays on-device. Verify model source, version, and license; bound allocations; avoid logging image data; and make any model download visible. Do not silently fall back to a hosted AI service.

**UX.** Show factor, expected output dimensions, model readiness/download, estimated resource limits where measurable, progress, and an explicit failure/unsupported state. Compare source and output in the existing editor patterns and let users download the enlarged result without overwriting the original.

**Tests.** Unit-test dimension limits, tiling coordinates, overlap blending, and output metadata. Use a deterministic inference stub for worker and Playwright tests that assert output dimensions and download behavior without model downloads. Keep a separate manual benchmark matrix for real models and representative GPU/WASM devices.

**Dependencies.** Depends on the shared AI runtime and worker contract from background removal. `onnxruntime-web` is a candidate only; model assets and any WebGPU/WASM backend must be evaluated before adoption.

**Milestones.** (1) Model/device evaluation, (2) single-image 2× path, (3) tiled large-image support and quality tuning, (4) optional additional factors after memory testing.

**Acceptance criteria.** On explicitly supported browsers, a local image is enlarged at the advertised factor and exported with correct dimensions, without sending image bytes off-device. Oversized inputs and unavailable runtimes fail clearly before unsafe allocation; the original remains available and unchanged.

## 4. Cloud storage: Google Drive and Dropbox

**MVP.** Add explicit user-triggered import and export for both providers, using a shared connector interface and provider-specific implementations. Import selected files into the existing local `File` queue; export only the chosen processed output to a user-selected destination. Do not add automatic sync, background uploads, or account-required processing.

**Recommended implementation.**

- Define a narrow client-side connector contract for authorization, file selection, download-to-`Blob`, upload of a selected output, disconnect, and normalized provider errors. Keep provider SDK calls outside the worker; only local `File`/`Blob` data enters image processing.
- Implement one provider end-to-end first, then use its tested contract for the second. For Google Drive, evaluate Google’s supported browser OAuth and Picker flows with the narrowest practical scope (for example, `drive.file`). For Dropbox, evaluate its supported browser OAuth/Chooser or SDK flows and minimum content scopes. Verify current vendor requirements, quotas, app verification, redirect URI rules, and CORS behavior before selecting the exact flow.
- With the current static export, use a provider-supported public-client authorization flow; do not embed a client secret or create a server endpoint as a hidden requirement. Keep short-lived access tokens in memory only for the MVP, handle expiry by reauthorization, and avoid storing refresh tokens in localStorage/IndexedDB.
- Configure exact production/development origins and redirect URIs through environment/build-time public client IDs. Keep credentials out of Git and ensure test/build output does not expose secrets. If secure long-lived refresh or shared account management later requires a backend, treat that as a separately scoped architecture change.
- Require explicit destination selection and overwrite confirmation. Transfer only the selected file/output, show upload/download progress, and never upload the original automatically after processing.

**Security and privacy.** OAuth state/nonce and PKCE should be used where supported by the chosen provider flow; validate callbacks and exact redirect origins. Never ship client secrets, log tokens, or put tokens in URLs. Request the least privilege needed, keep tokens ephemeral, support disconnect/revoke guidance, and handle provider errors without exposing credentials. A provider SDK/Picker introduces external runtime requests and must be included in the privacy and CSP review.

**UX.** Make cloud actions opt-in and separate from local upload/download. Before the first transfer, explain what leaves the device and which provider receives it. Replace or qualify “100% on-device” copy so it remains accurate: processing is local, while cloud transfer occurs only on request. Show provider/account state, selected filename, destination, progress, cancellation where supported, and actionable auth/quota/network errors. Preserve the current local-file path without requiring sign-in.

**Tests.** Unit-test provider adapters against mocked APIs and normalized errors. Playwright-test file selection, permission denial, expiry, progress, overwrite confirmation, and output association using network mocks; CI must not need provider credentials or external calls. Add a documented manual smoke test against dedicated sandbox/test accounts before release.

**Dependencies.** Requires Google and Dropbox developer-app registration, privacy-policy/disclosure review, and exact origin/redirect configuration. No provider integration currently exists. Candidate dependencies are the providers’ maintained browser SDKs or direct browser API calls; choose only after checking bundle size, support, and OAuth compatibility.

**Milestones.** (1) Threat model, scopes, app registration, and connector contract, (2) import/export for first provider, (3) second-provider parity, (4) privacy/CSP review and manual sandbox verification.

**Acceptance criteria.** Drive and Dropbox can each import a user-selected supported image into the existing local queue and save a user-selected processed output to the chosen provider location. No transfer occurs without an explicit user action; denial, expiry, and network failure leave local processing usable. No client secret or persistent access token is present in the client bundle or browser storage.
