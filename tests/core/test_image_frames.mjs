// Tests for `core/image_frames.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/core/test_image_frames.mjs`

import { describe, test } from "node:test";
import {
  formatName,
  frameDelays,
  gifDelays,
  imageKind,
  playedSeconds,
  pngDelays,
  webpDelays,
} from "../../core/image_frames.mjs";
import { gifBytes, pngBytes, webpBytes } from "../test-helpers/images.mjs";
import { IMAGES, KIT_SPEC } from "../test-helpers/fixture_values.mjs";
import { LIMIT } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";

const { delays } = IMAGES;
const NOT_AN_IMAGE = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

describe("formatName", () => {
  test("names each image extension as a message writes it", LIMIT, () => {
    assert.deepEqual(IMAGES.extensions.map(formatName), IMAGES.formats);
  });
});

describe("imageKind", () => {
  test("calls one frame a still and more an animation", LIMIT, () => {
    assert.deepEqual(imageKind("gif", [0]), IMAGES.kinds.stillGif);
    assert.deepEqual(imageKind("webp", delays.webp), IMAGES.kinds.animatedWebp);
  });
});

describe("frameDelays", () => {
  test("reads each format by its extension", LIMIT, () => {
    assert.deepEqual(frameDelays(gifBytes(delays.gif), "gif"), delays.gif);
    assert.deepEqual(frameDelays(pngBytes(delays.png), "png"), delays.png);
    assert.deepEqual(frameDelays(webpBytes(delays.webp), "webp"), delays.webp);
  });
  test("gives a JPEG one frame without reading it", LIMIT, () => {
    assert.deepEqual(frameDelays(NOT_AN_IMAGE, "jpg"), [0]);
  });
});

describe("playedSeconds", () => {
  test("adds the delays as seconds", LIMIT, () => {
    assert.equal(playedSeconds(delays.png, KIT_SPEC), 0.15);
  });
  test("counts a delay of 10 ms or less as 100 ms", LIMIT, () => {
    assert.equal(
      playedSeconds(IMAGES.shortDelays, KIT_SPEC),
      IMAGES.shortSeconds,
    );
  });
});

describe("gifDelays", () => {
  test("reads one delay per frame, past a block it skips", LIMIT, () => {
    assert.deepEqual(gifDelays(gifBytes(delays.gif)), delays.gif);
  });
  test("reads a one-frame GIF as one frame", LIMIT, () => {
    assert.deepEqual(gifDelays(gifBytes([0])), [0]);
  });
  test("refuses bytes that aren't a GIF", LIMIT, () => {
    assert.equal(gifDelays(NOT_AN_IMAGE), null);
  });
  test("refuses a GIF cut off before its end", LIMIT, () => {
    const whole = gifBytes(delays.gif);
    assert.equal(gifDelays(whole.subarray(0, whole.length - 8)), null);
  });
});

describe("pngDelays", () => {
  test("reads one delay per frame of an animated PNG", LIMIT, () => {
    assert.deepEqual(pngDelays(pngBytes(delays.png)), delays.png);
  });
  test("reads a PNG without `acTL` as a still", LIMIT, () => {
    assert.deepEqual(pngDelays(pngBytes()), [0]);
  });
  test("refuses bytes that aren't a PNG", LIMIT, () => {
    assert.equal(pngDelays(NOT_AN_IMAGE), null);
  });
  test("refuses a PNG cut off inside a chunk", LIMIT, () => {
    assert.equal(pngDelays(pngBytes(delays.png).subarray(0, 40)), null);
  });
});

describe("webpDelays", () => {
  test("reads one delay per frame, past every pad byte", LIMIT, () => {
    assert.deepEqual(webpDelays(webpBytes(delays.webp)), delays.webp);
  });
  test("reads a WebP without `ANMF` as a still", LIMIT, () => {
    assert.deepEqual(webpDelays(webpBytes()), [0]);
  });
  test("refuses bytes that aren't a WebP", LIMIT, () => {
    assert.equal(webpDelays(NOT_AN_IMAGE), null);
  });
  test("refuses a WebP cut off inside a chunk", LIMIT, () => {
    assert.equal(webpDelays(webpBytes(delays.webp).subarray(0, 30)), null);
  });
});
