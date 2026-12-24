// Runs a Processing sketch headless: the options of `processing cli`, the
// virtual screen `xvfb-run` gives it, and the variables a sketch reads to
// render frames instead of opening a window.

import { AceWeaverError } from "../errors.mjs";
import { ERROR } from "../log_strings.mjs";
import {
  FRAME_HEIGHT,
  FRAME_WIDTH,
  PROCESSING_TIMEOUT_SECONDS,
} from "../values.mjs";
import { runProgram } from "./program.mjs";

/**
 * Return the arguments of `xvfb-run` that run `sketch` headless. Processing
 * builds the sketch into `build`. The screen matches the portrait frame every
 * sketch sets with `size()`.
 */
export function processingArgs(sketch, build) {
  return [
    "-a",
    `--server-args=-screen 0 ${FRAME_WIDTH}x${FRAME_HEIGHT}x24`,
    "processing",
    "cli",
    `--sketch=${sketch}`,
    `--output=${build}`,
    "--force",
    "--run",
  ];
}

/**
 * Return the variables a sketch reads in headless mode: how many frames to
 * write, the folder for `frame_####.png`, and the rate its clock runs at.
 */
export function processingEnv({ fps, frames, folder }) {
  return {
    RENDER_FRAMES: String(frames),
    RENDER_OUTPUT: folder,
    RENDER_FPS: String(fps),
  };
}

/** Run the sketch until it has written its frames, or throw. */
export function runSketch({ build, folder, fps, frames, sketch }) {
  const result = runProgram("xvfb-run", processingArgs(sketch, build), {
    env: { ...process.env, ...processingEnv({ fps, frames, folder }) },
    timeoutSeconds: PROCESSING_TIMEOUT_SECONDS,
  });
  if (result.status !== 0) {
    throw new AceWeaverError(ERROR.processingFailed(sketch, result.reason));
  }
}
