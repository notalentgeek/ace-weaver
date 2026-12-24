// Builds invented SuperCollider-like renders for the bed tests: a sine for the
// loop, and a quieter copy of it after the loop, the ringing a recipe leaves.

import { encodeWav } from "../../core/wav.mjs";
import { MEDIA, SPEC } from "./fixture_values.mjs";

const LOOP_SAMPLES = SPEC.BED_LOOP_SECONDS * SPEC.BED_SAMPLE_RATE;

/** Return a stereo WAV buffer of `seconds` of a sine of `hz`. */
export function toneWav({
  hz = MEDIA.tone.wholeHz,
  seconds = SPEC.BED_LOOP_SECONDS + SPEC.BED_TAIL_SECONDS,
  tailLevel = 0,
  bits = 24,
  rate = SPEC.BED_SAMPLE_RATE,
} = {}) {
  const n = Math.round(seconds * rate);
  const ch = new Int32Array(n);
  for (let i = 0; i < n; i += 1) {
    const level = i < LOOP_SAMPLES ? 1 : tailLevel;
    ch[i] = Math.round(
      level * MEDIA.tone.amplitude * Math.sin((2 * Math.PI * hz * i) / rate),
    );
  }

  return encodeWav({
    format: { bits, sampleRate: rate },
    channels: [ch, Int32Array.from(ch)],
  });
}
