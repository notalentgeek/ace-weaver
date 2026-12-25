// Tests for `controllers/image_kinds.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_image_kinds.mjs`

import { AceWeaverError } from "../../errors.mjs";
import { describe, test } from "node:test";
import { gifBytes, pngBytes, webpBytes } from "../test-helpers/images.mjs";
import { IMAGES, KIT_SPEC } from "../test-helpers/fixture_values.mjs";
import {
  imageSeconds,
  readFrameDelays,
  readImageKinds,
} from "../../controllers/image_kinds.mjs";
import { LIMIT, tempDir } from "../test-helpers/tools.mjs";
import { playedSeconds } from "../../core/image_frames.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const { files } = IMAGES;

// Write each file into a new folder, and return the folder.
function folderWith(contents) {
  const folder = tempDir();
  for (const [name, bytes] of Object.entries(contents)) {
    fs.writeFileSync(path.join(folder, name), bytes);
  }

  return folder;
}

describe("readFrameDelays", () => {
  test("reads the delays of an image file", LIMIT, () => {
    const folder = folderWith({ [files.gif]: gifBytes(IMAGES.delays.gif) });
    assert.deepEqual(
      readFrameDelays(path.join(folder, files.gif)),
      IMAGES.delays.gif,
    );
  });
  test("refuses a file whose bytes don't match its extension", LIMIT, () => {
    const folder = folderWith({ [files.gif]: pngBytes() });
    assert.throws(
      () => readFrameDelays(path.join(folder, files.gif)),
      (error) =>
        error instanceof AceWeaverError && /readable GIF/.test(error.message),
    );
  });
});

describe("readImageKinds", () => {
  test("keys each image by name, and leaves videos out", LIMIT, () => {
    const contents = {
      [files.still]: pngBytes(),
      [files.animated]: webpBytes(IMAGES.delays.webp),
      [files.video]: Uint8Array.from([0]),
    };
    const folder = folderWith(contents);
    assert.deepEqual(
      readImageKinds(folder, Object.keys(contents), IMAGES.extensions),
      {
        [files.still]: IMAGES.kinds.stillPng,
        [files.animated]: IMAGES.kinds.animatedWebp,
      },
    );
  });
});

describe("imageSeconds", () => {
  test("reads a still's seconds from its name", LIMIT, () => {
    const folder = folderWith({ [IMAGES.still.name]: pngBytes() });
    assert.equal(
      imageSeconds(path.join(folder, IMAGES.still.name), KIT_SPEC),
      IMAGES.still.seconds,
    );
  });
  test("plays an animation's own frames", LIMIT, () => {
    const { name } = IMAGES.animated;
    const folder = folderWith({ [name]: webpBytes(IMAGES.delays.webp) });
    assert.equal(
      imageSeconds(path.join(folder, name), KIT_SPEC),
      playedSeconds(IMAGES.delays.webp, KIT_SPEC),
    );
  });
  test("refuses a still whose name gives no seconds", LIMIT, () => {
    const [{ name }] = IMAGES.refused;
    const folder = folderWith({ [name]: gifBytes([0]) });
    assert.throws(
      () => imageSeconds(path.join(folder, name), KIT_SPEC),
      (error) =>
        error instanceof AceWeaverError && /no duration/.test(error.message),
    );
  });
});
