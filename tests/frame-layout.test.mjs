import assert from "node:assert/strict";
import test from "node:test";
import { getFrameLayout } from "../lib/tools.ts";

test("no frame preserves the image dimensions", () => {
  assert.deepEqual(getFrameLayout(320, 240, "none", 4, 0), {
    padding: 0,
    bottomPadding: 0,
    width: 320,
    height: 240,
    radius: 0
  });
});

test("frame thickness adds a balanced border and polaroid adds extra lower space", () => {
  const classic = getFrameLayout(320, 240, "classic", 4, 0);
  const polaroid = getFrameLayout(320, 240, "polaroid", 4, 0);
  assert.equal(classic.padding, 10);
  assert.deepEqual([classic.width, classic.height], [340, 260]);
  assert.deepEqual([polaroid.width, polaroid.height], [340, 270]);
});

test("rounded preset uses a rounded image edge when no custom radius is set", () => {
  const rounded = getFrameLayout(320, 240, "rounded", 4, 0);
  assert.equal(rounded.radius, 24);
});
