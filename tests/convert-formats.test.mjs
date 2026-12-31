import assert from "node:assert/strict";
import test from "node:test";
import { encodeGif } from "../features/image-tools/encode-formats.ts";

test("GIF encoding writes dimensions, selected palette depth, and transparency metadata", async () => {
  const pixels = new Uint8ClampedArray([
    240, 30, 20, 255,
    0, 0, 0, 0
  ]);
  const gif = encodeGif(pixels, 2, 1, 100);
  const bytes = new Uint8Array(await gif.arrayBuffer());

  assert.equal(gif.type, "image/gif");
  assert.equal(new TextDecoder().decode(bytes.subarray(0, 6)), "GIF89a");
  assert.equal(bytes[6], 2);
  assert.equal(bytes[8], 1);
  assert.equal(bytes[10] & 0b111, 7);
  const graphicControlExtension = 13 + 256 * 3;
  assert.equal(bytes[graphicControlExtension + 3] & 1, 1);
  assert.equal(bytes.at(-1), 0x3b);
});

test("GIF quality adjusts the indexed color depth and invalid pixel dimensions fail", async () => {
  const pixels = new Uint8ClampedArray(16);
  const lowQuality = encodeGif(pixels, 2, 2, 10);
  const highQuality = encodeGif(pixels, 2, 2, 100);

  const lowBytes = new Uint8Array(await lowQuality.arrayBuffer());
  const highBytes = new Uint8Array(await highQuality.arrayBuffer());
  assert.equal(lowBytes[10] & 0b111, 3);
  assert.equal(highBytes[10] & 0b111, 7);
  assert.notEqual(lowQuality.size, highQuality.size);
  assert.throws(() => encodeGif(new Uint8ClampedArray(4), 2, 2, 80), /pixel data does not match/);
});
