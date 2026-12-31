import assert from "node:assert/strict";
import test from "node:test";
import { mapCaptureCrop } from "../features/html-to-image/capture-crop.ts";

test("capture crop maps CSS viewport coordinates to a higher resolution browser-tab frame", () => {
  assert.deepEqual(
    mapCaptureCrop(
      { x: 120, y: 80, width: 600, height: 400 },
      { width: 1200, height: 800 },
      { width: 2400, height: 1600 }
    ),
    { x: 240, y: 160, width: 1200, height: 800 }
  );
});

test("capture crop clips the visible iframe portion to the browser viewport", () => {
  assert.deepEqual(
    mapCaptureCrop(
      { x: -50, y: 700, width: 600, height: 300 },
      { width: 1200, height: 800 },
      { width: 1200, height: 800 }
    ),
    { x: 0, y: 700, width: 550, height: 100 }
  );
});

test("capture crop rejects empty, out-of-view, or invalid frame geometry", () => {
  assert.equal(mapCaptureCrop({ x: 0, y: 0, width: 0, height: 10 }, { width: 100, height: 100 }, { width: 100, height: 100 }), null);
  assert.equal(mapCaptureCrop({ x: 100, y: 100, width: 20, height: 20 }, { width: 100, height: 100 }, { width: 100, height: 100 }), null);
  assert.equal(mapCaptureCrop({ x: 0, y: 0, width: 10, height: 10 }, { width: 0, height: 100 }, { width: 100, height: 100 }), null);
});
