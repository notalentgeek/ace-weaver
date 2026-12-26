// Tests for `core/fingerprint.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_fingerprint.mjs`

import { batchFingerprint } from "../../core/fingerprint.mjs";
import {
  CLIPS,
  DERIVED,
  SCRATCH,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { LIMIT } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";

// Two body scenes take one batch each, and the sign-off takes a third batch.
const SIZE = SPEC.BATCH_SECONDS * SPEC.DEFAULT_FPS;
const [FIRST, SECOND, THIRD] = [0, 1, 2].map((i) => ({
  start: i * SIZE,
  count: SIZE,
}));

/** Return which of the three batches a change gives another code. */
function touched(changes) {
  return [FIRST, SECOND, THIRD].map((job) => code(job) !== code(job, changes));
}

function code(job, changes = {}) {
  return batchFingerprint({
    job,
    margin: 0,
    shared: SCRATCH.sharedCode,
    signOff: STANDARD.signOffText,
    stamps: () => SCRATCH.stamp,
    timeline: timeline(),
    ...changes,
  });
}

function edited(edit) {
  const copy = timeline();
  edit(copy);

  return { timeline: copy };
}

function timeline() {
  return {
    title: { ...DERIVED.title },
    background: SCRATCH.background,
    bed: SCRATCH.bedPath,
    scenes: [
      scene(1, "1", [{ clip_path: CLIPS.standard, anchor: "mc" }]),
      scene(2, "1", [{ clip_path: CLIPS.second, anchor: "mc" }]),
      scene(3, "sign-off", []),
    ],
  };
}

function scene(index, layout, tiles) {
  return {
    scene_index: index,
    layout,
    comp_start_frame: (index - 1) * SIZE,
    comp_end_frame: index * SIZE,
    tiles,
  };
}

describe("batchFingerprint", () => {
  test("stays the same while nothing changes", LIMIT, () => {
    assert.deepEqual(touched({}), [false, false, false]);
  });
  test(
    "a changed anchor or clip touches only the batch that shows it",
    LIMIT,
    () => {
      assert.deepEqual(
        touched(edited((t) => (t.scenes[1].tiles[0].anchor = "lc"))),
        [false, true, false],
      );
      assert.deepEqual(
        touched({
          stamps: (file) => (file === CLIPS.second ? "new" : "stamp"),
        }),
        [false, true, false],
      );
    },
  );
  test("a changed sign-off touches only the last batch", LIMIT, () => {
    assert.deepEqual(touched({ signOff: "sam" }), [false, false, true]);
    assert.equal(
      code(SECOND, { margin: 1 }),
      code(SECOND, { margin: 1, signOff: "sam" }),
    );
  });
  test(
    "a changed Kit, title, bed, or length touches every batch",
    LIMIT,
    () => {
      const all = [true, true, true];
      assert.deepEqual(touched({ shared: "new kit" }), all);
      assert.deepEqual(
        touched(edited((t) => (t.title.word_a = "SQUASH"))),
        all,
      );
      assert.deepEqual(touched(edited((t) => (t.bed = null))), all);
      assert.deepEqual(
        touched(edited((t) => (t.scenes[2].comp_end_frame += 1))),
        all,
      );
    },
  );
  test("a scene that slides into a batch counts for it", LIMIT, () => {
    const change = edited((t) => (t.scenes[1].tiles[0].anchor = "lc"));
    assert.notEqual(
      code(FIRST, { margin: 1 }),
      code(FIRST, { margin: 1, ...change }),
    );
  });
});
