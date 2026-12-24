// Tests for `core/bed_loop.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_bed_loop.mjs`
//
// The renders are invented sine waves built in memory. A sine with a whole
// number of cycles in 30 s loops cleanly; one with a fractional count ends
// mid-swing, which is the click the join check exists to catch.

import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import {
  foldBed,
  foldChannel,
  joinCheck,
  joinLine,
  lengthLine,
  LOOP_SAMPLES,
  repeatThree,
  TAIL_SAMPLES,
} from "../../core/bed_loop.mjs";
import { MEDIA, SPEC } from "../test-helpers/fixture_values.mjs";
import { parseWav } from "../../core/wav.mjs";
import { toneWav } from "../test-helpers/tone.mjs";
import assert from "node:assert/strict";

// Folding 35 s of stereo audio takes about a second.
const LIMIT = { timeout: 30_000 };

describe("foldChannel", () => {
  const loop = 4;
  const tail = 2;
  test("adds the tail onto the start and cuts to the loop", LIMIT, () =>
    assert.deepEqual(
      [
        ...foldChannel(Int32Array.from([1, 2, 3, 4, 10, 20, 99]), {
          loop,
          tail,
          bits: 24,
        }),
      ],
      [11, 22, 3, 4],
    ),
  );
  test("a render shorter than loop plus tail is refused", LIMIT, () =>
    assert.throws(
      () =>
        foldChannel(new Int32Array(loop + tail - 1), { loop, tail, bits: 24 }),
      says(ERROR.bedTooShort(loop + tail - 1, loop + tail)),
    ),
  );
  test("a sum past full scale is refused, at either end", LIMIT, () => {
    const top = 2 ** 15 - 1;
    assert.throws(
      () =>
        foldChannel(Int32Array.from([top, 0, 0, 0, 1, 0]), {
          loop,
          tail,
          bits: 16,
        }),
      says(ERROR.bedClips(0)),
    );
    assert.throws(
      () =>
        foldChannel(Int32Array.from([0, -top - 1, 0, 0, 0, -1]), {
          loop,
          tail,
          bits: 16,
        }),
      says(ERROR.bedClips(1)),
    );
  });
});

describe("joinCheck", () => {
  test("a sine with whole cycles joins inside its own steps", LIMIT, () => {
    const { channels } = parseWav(toneWav({ seconds: SPEC.BED_LOOP_SECONDS }));
    assert.equal(joinCheck(channels).pass, true);
  });
  test("a sine that ends mid-swing is a click", LIMIT, () => {
    const { channels } = parseWav(
      toneWav({ hz: MEDIA.tone.brokenHz, seconds: SPEC.BED_LOOP_SECONDS }),
    );
    const result = joinCheck(channels);
    assert.equal(result.pass, false);
    assert.ok(result.join > result.limit);
  });
});

describe("lengthLine", () => {
  test("names the loop's length when the bed is one loop", LIMIT, () =>
    assert.equal(
      lengthLine([new Int32Array(LOOP_SAMPLES)]),
      RESULT.bedLength(
        LOOP_SAMPLES,
        SPEC.BED_LOOP_SECONDS,
        SPEC.BED_SAMPLE_RATE,
      ),
    ),
  );
  test("refuses a bed of any other length", LIMIT, () =>
    assert.throws(
      () => lengthLine([new Int32Array(LOOP_SAMPLES - 1)]),
      says(ERROR.bedLength(LOOP_SAMPLES - 1, LOOP_SAMPLES)),
    ),
  );
});

describe("joinLine", () => {
  test("names the join when it is smooth", LIMIT, () => {
    const { channels } = parseWav(toneWav({ seconds: SPEC.BED_LOOP_SECONDS }));
    assert.match(joinLine(channels), says(RESULT.bedJoin));
  });
  test("refuses a click", LIMIT, () => {
    const { channels } = parseWav(
      toneWav({ hz: MEDIA.tone.brokenHz, seconds: SPEC.BED_LOOP_SECONDS }),
    );
    assert.throws(() => joinLine(channels), says(ERROR.bedClick));
  });
});

describe("repeatThree", () => {
  test("repeats each channel three times, exactly", LIMIT, () => {
    const [ch] = repeatThree([Int32Array.from([1, 2])]);
    assert.deepEqual([...ch], [1, 2, 1, 2, 1, 2]);
  });
});

describe("foldBed", () => {
  test(
    "a clean render folds to exactly one loop and passes both checks",
    LIMIT,
    () => {
      const { bed, lines } = foldBed(toneWav({ tailLevel: 0.5 }));
      assert.equal(parseWav(bed).channels[0].length, LOOP_SAMPLES);
      assert.equal(lines.length, 2);
    },
  );
  test("the fold adds the ringing onto the start", LIMIT, () => {
    const render = toneWav({ tailLevel: 0.5 });
    const raw = parseWav(render).channels[0];
    const bed = parseWav(foldBed(render).bed).channels[0];
    const i = TAIL_SAMPLES - 1;
    assert.equal(bed[i], raw[i] + raw[LOOP_SAMPLES + i]);
    assert.equal(bed[TAIL_SAMPLES], raw[TAIL_SAMPLES]);
  });
  test("the listening file is three loops", LIMIT, () =>
    assert.equal(
      parseWav(foldBed(toneWav()).listen).channels[0].length,
      3 * LOOP_SAMPLES,
    ),
  );
  test("a render ending mid-swing fails the join check", LIMIT, () =>
    assert.throws(
      () => foldBed(toneWav({ hz: MEDIA.tone.brokenHz })),
      says(ERROR.bedClick),
    ),
  );
  test("a render shorter than the loop and its tail is refused", LIMIT, () =>
    assert.throws(
      () => foldBed(toneWav({ seconds: SPEC.BED_LOOP_SECONDS })),
      says(ERROR.bedTooShort),
    ),
  );
  test("a render at another sample rate is refused", LIMIT, () =>
    assert.throws(
      () => foldBed(toneWav({ seconds: 1, rate: 48_000 })),
      says(ERROR.bedRate(48_000, SPEC.BED_SAMPLE_RATE)),
    ),
  );
});
