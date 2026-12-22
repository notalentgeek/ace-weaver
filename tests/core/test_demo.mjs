// Tests for `core/demo.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_demo.mjs`

import { ALLOWED_VALUES, LIMIT } from "../test-helpers/tools.mjs";
import { DEMO_BACKGROUND, DEMO_BED, demoPlan } from "../../core/demo.mjs";
import {
  DERIVED,
  LISTS,
  SPEC,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const allowed = JSON.parse(fs.readFileSync(ALLOWED_VALUES, "utf8"));

function plan(sport) {
  return demoPlan({
    catalog: LISTS.shotTypes,
    allowed,
    fps: SPEC.DEFAULT_FPS,
    sport,
    venue: STANDARD.venue,
    compositionDate: STANDARD.compactDate,
  });
}

describe("demoPlan", () => {
  test("names the background and the bed the scene file reads", LIMIT, () => {
    const { timeline, files } = plan(STANDARD.sport);
    assert.equal(timeline.background, DEMO_BACKGROUND);
    assert.equal(timeline.bed, DEMO_BED);
    assert.ok(
      files.includes(`public/${DEMO_BACKGROUND}`) &&
        files.includes(`public/${DEMO_BED}`),
    );
  });
  test(
    "writes every clip once, and the deliverable named after the project",
    LIMIT,
    () => {
      const { names, files } = plan(STANDARD.sport);
      assert.equal(new Set(names).size, names.length);
      for (const name of names) {
        assert.ok(files.includes(`public/clips/${name}`));
      }
      assert.ok(files.includes(`remotion/src/${DERIVED.compId}.tsx`));
    },
  );
  test("a sport no list holds takes the universal shot types", LIMIT, () => {
    for (const name of plan(UNLISTED.sport).names) {
      assert.ok(
        LISTS.shotTypes.universal.some((type) => name.endsWith(`-${type}.mp4`)),
        name,
      );
    }
  });
});
