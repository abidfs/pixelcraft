/// <reference lib="webworker" />

import { processImageRequest, type ImageWorkerRequest } from "../features/image-tools/process-image";

const context: DedicatedWorkerGlobalScope = self as DedicatedWorkerGlobalScope;

context.addEventListener("message", async (event: MessageEvent<ImageWorkerRequest>) => {
  context.postMessage(await processImageRequest(event.data));
});

export {};
