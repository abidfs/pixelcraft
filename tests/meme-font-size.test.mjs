import assert from "node:assert/strict";
import test from "node:test";
import { memeTextPixelSize } from "../lib/tools.ts";

test("meme caption size increases on small images without a fixed minimum masking changes", () => {
  assert.equal(memeTextPixelSize(160, 9), 14);
  assert.equal(memeTextPixelSize(160, 10), 16);
});

test("meme caption size remains capped for large settings", () => {
  assert.equal(memeTextPixelSize(1600, 40), 72);
});
