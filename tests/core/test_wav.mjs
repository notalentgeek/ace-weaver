// Tests for `core/wav.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_wav.mjs`

import {
  checkFormat,
  encodeWav,
  parseWav,
  readChunks,
} from "../../core/wav.mjs";
import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import { LIMIT } from "../test-helpers/tools.mjs";
import { SPEC } from "../test-helpers/fixture_values.mjs";
import { toneWav } from "../test-helpers/tone.mjs";
import assert from "node:assert/strict";

const format = { bits: 24, sampleRate: SPEC.BED_SAMPLE_RATE };

describe("parseWav", () => {
  for (const bits of [16, 24, 32]) {
    test(`a ${bits}-bit file reads back sample for sample`, LIMIT, () => {
      const top = 2 ** (bits - 1);
      const ch = Int32Array.from([0, 1, -1, top - 1, -top]);
      const back = parseWav(
        encodeWav({ format: { ...format, bits }, channels: [ch] }),
      );
      assert.deepEqual([...back.channels[0]], [...ch]);
      assert.equal(back.format.sampleRate, SPEC.BED_SAMPLE_RATE);
    });
  }
});

describe("readChunks", () => {
  test("finds the fmt fields and the data bytes", LIMIT, () => {
    const { format: read, data } = readChunks(toneWav({ seconds: 0.01 }));
    assert.equal(read.sampleRate, SPEC.BED_SAMPLE_RATE);
    assert.ok(data.length > 0);
  });
  test("refuses a file that isn't a WAV", LIMIT, () =>
    assert.throws(
      () => readChunks(Buffer.from("not a wav file at all, nope")),
      says(ERROR.bedNotWav),
    ),
  );
  test("refuses a WAV with no data chunk", LIMIT, () =>
    assert.throws(
      () => readChunks(toneWav({ seconds: 0.01 }).subarray(0, 36)),
      says(ERROR.bedNoChunks),
    ),
  );
});

describe("checkFormat", () => {
  test("accepts integer PCM at 16, 24, or 32 bits", LIMIT, () =>
    assert.doesNotThrow(() => checkFormat({ tag: 1, bits: 24 })),
  );
  test("refuses a format that isn't integer PCM", LIMIT, () =>
    // Format tag 3 is IEEE float.
    assert.throws(
      () => checkFormat({ tag: 3, bits: 32 }),
      says(ERROR.bedNotPcm),
    ),
  );
  test("refuses 8-bit samples", LIMIT, () =>
    assert.throws(() => checkFormat({ tag: 1, bits: 8 }), says(ERROR.bedBits)),
  );
});

describe("encodeWav", () => {
  test("writes a 44-byte header and 3 bytes per 24-bit sample", LIMIT, () => {
    const ch = Int32Array.from([1, 2, 3]);
    assert.equal(encodeWav({ format, channels: [ch] }).length, 44 + 3 * 3);
  });
});
