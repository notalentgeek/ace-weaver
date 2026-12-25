// Reads image clips from disk and lets `core/image_frames.mjs` decide from the
// bytes whether each one is a still or an animation.

import { AceWeaverError } from "../errors.mjs";
import { ERROR, PROBLEM } from "../log_strings.mjs";
import {
  formatName,
  frameDelays,
  imageKind,
  playedSeconds,
} from "../core/image_frames.mjs";
import { readBytes } from "../adapters/file_system.mjs";
import { readDuration } from "../core/clip_name.mjs";
import { splitName } from "../helpers/file_name.mjs";
import path from "node:path";

/**
 * Return the delay of every frame of an image file, in milliseconds.
 *
 * Raises `AceWeaverError` for bytes that aren't a readable file of the format
 * the extension names, such as a JPEG renamed to `.gif`.
 */
export function readFrameDelays(file) {
  const { extension } = splitName(path.basename(file));
  const delays = frameDelays(new Uint8Array(readBytes(file)), extension);
  if (delays === null) {
    throw new AceWeaverError(ERROR.badImage(file, formatName(extension)));
  }

  return delays;
}

/**
 * Return the kind of each image among `names` in `folder`, keyed by name, for
 * the `kinds` of `parseClipName()`. A name not in `imageExtensions` is left
 * out, so it reads as a video.
 */
export function readImageKinds(folder, names, imageExtensions) {
  const kinds = {};
  for (const name of names) {
    const { extension } = splitName(name);
    if (imageExtensions.includes(extension)) {
      const delays = readFrameDelays(path.join(folder, name));
      kinds[name] = imageKind(extension, delays);
    }
  }

  return kinds;
}

/**
 * Return how long an image clip shows, in seconds. An animation plays its own
 * frames, counted the way a browser plays them. A still shows for the seconds
 * its name gives after the fit, such as 5 in `3-1-mc-fill-5-logo.png`.
 *
 * `kit` holds the Kit's short-delay values, from `readKitValues()`. A still
 * whose name gives no whole number raises `AceWeaverError`, which only a scene
 * file edited by hand can cause.
 */
export function imageSeconds(file, kit) {
  const name = path.basename(file);
  const { extension, stem } = splitName(name);
  const delays = readFrameDelays(file);
  const kind = imageKind(extension, delays);
  if (kind.kind === "animated") {
    return playedSeconds(delays, kit);
  }

  const duration = readDuration(name, stem.split("-").slice(4), kind);
  if (typeof duration === "string") {
    throw new AceWeaverError(
      ERROR.badClipNames([PROBLEM.atPlaceLine(name, duration)]),
    );
  }

  return duration.seconds;
}
