// Turns a 35 s SuperCollider render into a 30 s bed that loops with no click.
// The recipe renders the loop plus 5 s for its reverb and echo to ring out.
// The last 5 s are added on top of the first 5 s, and the file is cut to
// exactly 30 s, so the start already holds the ringing the previous loop
// would leave.

import { AceWeaverError } from "../errors.mjs";
import {
  BED_JOIN_PERCENTILE,
  BED_LOOP_SECONDS,
  BED_SAMPLE_RATE,
  BED_TAIL_SECONDS,
} from "../values.mjs";
import { encodeWav, parseWav } from "./wav.mjs";
import { ERROR } from "../log_strings.mjs";
import { RESULT } from "../strings.mjs";

export const LOOP_SAMPLES = BED_LOOP_SECONDS * BED_SAMPLE_RATE;
export const TAIL_SAMPLES = BED_TAIL_SECONDS * BED_SAMPLE_RATE;

/**
 * Fold a render and check it. Returns the bed and the 90 s listening file as
 * WAV buffers, and the check lines to print. Writes nothing itself.
 */
export function foldBed(render) {
  const { format, channels } = parseWav(render);
  if (format.sampleRate !== BED_SAMPLE_RATE) {
    throw new AceWeaverError(ERROR.bedRate(format.sampleRate, BED_SAMPLE_RATE));
  }
  const folded = channels.map((ch) =>
    foldChannel(ch, {
      loop: LOOP_SAMPLES,
      tail: TAIL_SAMPLES,
      bits: format.bits,
    }),
  );

  return {
    bed: encodeWav({ format, channels: folded }),
    listen: encodeWav({ format, channels: repeatThree(folded) }),
    lines: [lengthLine(folded), joinLine(folded)],
  };
}

/** Return the length check line, or throw when the bed isn't one loop. */
export function lengthLine(channels) {
  if (channels[0].length !== LOOP_SAMPLES) {
    throw new AceWeaverError(ERROR.bedLength(channels[0].length, LOOP_SAMPLES));
  }

  return RESULT.bedLength(LOOP_SAMPLES, BED_LOOP_SECONDS, BED_SAMPLE_RATE);
}

/** Return the join check line, or throw when the join is a click. */
export function joinLine(channels) {
  const { join, limit, pass } = joinCheck(channels);
  const percent = BED_JOIN_PERCENTILE * 100;
  if (!pass) {
    throw new AceWeaverError(ERROR.bedClick(join, percent, limit));
  }

  return RESULT.bedJoin(join, percent, limit);
}

/**
 * Fold one channel: the first `loop` samples, with the `tail` samples after
 * them added onto the start. Throws when a sum leaves the range of `bits`,
 * because a clipped sample at the start of every loop is a click.
 */
export function foldChannel(samples, { loop, tail, bits }) {
  if (samples.length < loop + tail) {
    throw new AceWeaverError(ERROR.bedTooShort(samples.length, loop + tail));
  }
  const max = 2 ** (bits - 1) - 1;
  const min = -(2 ** (bits - 1));
  const out = Int32Array.from(samples.subarray(0, loop));
  for (let i = 0; i < tail; i += 1) {
    const sum = out[i] + samples[loop + i];
    if (sum > max || sum < min) {
      throw new AceWeaverError(ERROR.bedClips(i));
    }
    out[i] = sum;
  }

  return out;
}

/**
 * Compare the join, the step from the last sample back to the first, with the
 * bed's own sample-to-sample steps. The steps of every channel count together.
 */
export function joinCheck(channels, percentile = BED_JOIN_PERCENTILE) {
  const n = channels[0].length;
  const steps = new Float64Array(channels.length * (n - 1));
  let k = 0;
  let join = 0;
  for (const ch of channels) {
    for (let i = 1; i < n; i += 1) {
      steps[k++] = Math.abs(ch[i] - ch[i - 1]);
    }
    join = Math.max(join, Math.abs(ch[0] - ch[n - 1]));
  }
  steps.sort();
  const limit =
    steps[Math.min(steps.length - 1, Math.floor(percentile * steps.length))];

  return { join, limit, pass: join <= limit };
}

/** Return three copies of each channel back to back. */
export function repeatThree(channels) {
  return channels.map((ch) => {
    const out = new Int32Array(ch.length * 3);
    for (let r = 0; r < 3; r += 1) {
      out.set(ch, r * ch.length);
    }

    return out;
  });
}
