// Tests for `core/bed.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_bed.mjs`

import { bedPaths, expectedRenderPath } from "../../core/bed.mjs";
import { describe, test } from "node:test";
import { LIMIT } from "../test-helpers/tools.mjs";
import { MEDIA, PATHS } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import path from "node:path";

const recipe = path.join(MEDIA.recipeFolder, `${MEDIA.stem}.scd`);
const work = path.join(PATHS.root, "render", "bed-check", MEDIA.stem);
const audio = path.join(PATHS.root, "public", "audio");

describe("bedPaths", () => {
  test(
    "works in render/bed-check/<recipe>/ and writes public/audio/",
    LIMIT,
    () =>
      assert.deepEqual(
        bedPaths({ name: null, projectPath: PATHS.root, recipe }, () => false),
        {
          stem: MEDIA.stem,
          work,
          copy: path.join(work, `${MEDIA.stem}.scd`),
          raw: path.join(work, "rendered", `${MEDIA.stem}.wav`),
          listen: path.join(work, `${MEDIA.stem}_x3.wav`),
          output: path.join(audio, `${MEDIA.stem}.wav`),
        },
      ),
  );
  test("names the bed after `name` when one is given", LIMIT, () =>
    assert.equal(
      bedPaths(
        { name: MEDIA.otherName, projectPath: PATHS.root, recipe },
        () => false,
      ).output,
      path.join(audio, `${MEDIA.otherName}.wav`),
    ),
  );
  test("never overwrites an earlier bed", LIMIT, () =>
    assert.equal(
      bedPaths(
        { name: null, projectPath: PATHS.root, recipe },
        (file) => file === path.join(audio, `${MEDIA.stem}.wav`),
      ).output,
      path.join(audio, `${MEDIA.stem}_v2.wav`),
    ),
  );
});

describe("expectedRenderPath", () => {
  test("is rendered/<recipe>.wav", LIMIT, () =>
    assert.equal(expectedRenderPath(MEDIA.stem), `rendered/${MEDIA.stem}.wav`),
  );
});
