// Tests for `core/background.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_background.mjs`

import {
  backgroundFrames,
  backgroundSeconds,
  countFrameFiles,
} from "../../core/background.mjs";
import { describe, test } from "node:test";
import { LIMIT } from "../test-helpers/tools.mjs";
import { MEDIA, SPEC } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";

describe("backgroundSeconds", () => {
  test("rounds the longest deliverable up to the next whole step", LIMIT, () =>
    assert.equal(
      backgroundSeconds(MEDIA.deliverableSeconds),
      MEDIA.backgroundSeconds,
    ),
  );
  test("keeps a length that is already a whole step", LIMIT, () =>
    assert.equal(backgroundSeconds(MEDIA.wholeSeconds), MEDIA.wholeSeconds[0]),
  );
});

describe("backgroundFrames", () => {
  test("is the seconds times the frame rate", LIMIT, () =>
    assert.equal(
      backgroundFrames(MEDIA.backgroundSeconds, SPEC.BACKGROUND_FPS),
      MEDIA.backgroundSeconds * SPEC.BACKGROUND_FPS,
    ),
  );
  test("is never 0", LIMIT, () =>
    assert.equal(backgroundFrames(0, SPEC.BACKGROUND_FPS), 1),
  );
});

describe("countFrameFiles", () => {
  test("counts only the frame_<n>.png files", LIMIT, () =>
    assert.equal(countFrameFiles(MEDIA.frameNames), 2),
  );
});
