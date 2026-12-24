// Decides how long a background renders and checks what the sketch wrote.

import { BACKGROUND_STEP_SECONDS } from "../values.mjs";

/**
 * Return the seconds a background renders: the longest deliverable, rounded up
 * to a whole `BACKGROUND_STEP_SECONDS`, so the background never ends before
 * the composition does.
 *
 * backgroundSeconds([74.1, 146.3]) -> 150
 */
export function backgroundSeconds(deliverableSeconds) {
  const longest = Math.max(...deliverableSeconds);

  return Math.ceil(longest / BACKGROUND_STEP_SECONDS) * BACKGROUND_STEP_SECONDS;
}

/** Return the frames `seconds` take at `fps`, never fewer than 1. */
export function backgroundFrames(seconds, fps) {
  return Math.max(1, Math.round(seconds * fps));
}

/** Return how many of the file names are frames a sketch wrote. */
export function countFrameFiles(names) {
  return names.filter((name) => /^frame_\d+\.png$/.test(name)).length;
}
