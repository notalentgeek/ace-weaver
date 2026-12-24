// The steps of `ace-weaver background`, which renders a Processing sketch to
// an mp4 in `public/backgrounds/`.

import { AceWeaverError } from "../errors.mjs";
import { BACKGROUND_FPS } from "../values.mjs";
import { BACKGROUND_FRAMES_FOLDER, publicPath } from "../project_paths.mjs";
import {
  backgroundFrames,
  backgroundSeconds,
  countFrameFiles,
} from "../core/background.mjs";
import { ERROR } from "../log_strings.mjs";
import {
  exists,
  listFileNames,
  makeFolder,
  remove,
} from "../adapters/file_system.mjs";
import { freePath } from "../helpers/free_path.mjs";
import { readDeliverables } from "../adapters/project/scene.mjs";
import { readProject } from "../adapters/project/project.mjs";
import { RESULT } from "../strings.mjs";
import { runSketch } from "../adapters/processing.mjs";
import { stitchFrames, stitchFramesArgs } from "../adapters/ffmpeg.mjs";
import path from "node:path";

/**
 * Run `ace-weaver background`. `seconds` is `null` for the longest deliverable
 * rounded up, and `name` is `null` for the sketch folder's name. `draw` and
 * `stitch` run Processing and FFmpeg; a test passes its own. Returns the lines
 * to print.
 */
export function runBackground({
  draw = runSketch,
  dryRun,
  name,
  projectPath,
  seconds,
  sketch,
  stitch = stitchFrames,
}) {
  checkSketch(sketch);
  const length = seconds ?? backgroundSeconds(deliverableSeconds(projectPath));
  const output = freePath(
    publicPath(projectPath, "backgrounds"),
    name ?? path.basename(sketch),
    ".mp4",
    exists,
  );
  const plan = RESULT.backgroundPlan(sketch, length, BACKGROUND_FPS, output);
  if (dryRun) {
    return [plan, RESULT.dryRun];
  }
  const frames = drawFrames({ draw, projectPath, seconds: length, sketch });
  try {
    makeFolder(path.dirname(output));
    stitch(
      projectPath,
      stitchFramesArgs({ folder: frames.folder, fps: BACKGROUND_FPS, output }),
    );
  } finally {
    remove(frames.root);
  }

  return [plan, RESULT.frameCount(frames.count), RESULT.backgroundDone(output)];
}

/**
 * Throw an `AceWeaverError` unless `sketch` holds the `.pde` named after its
 * folder, which Processing requires.
 */
export function checkSketch(sketch) {
  const pde = `${path.basename(sketch)}.pde`;
  if (!exists(path.join(sketch, pde))) {
    throw new AceWeaverError(ERROR.noSketch(sketch, pde));
  }
}

/** Return the length of each deliverable in seconds. */
export function deliverableSeconds(projectPath) {
  const { fps } = readProject(projectPath);

  return readDeliverables(projectPath).map((d) => d.totalFrames / fps);
}

/**
 * Draw the sketch's frames into a fresh folder under `render/`, and return
 * the folder and the frame count. Throws when the sketch wrote none, which
 * means it doesn't read the headless variables.
 */
export function drawFrames({ draw, projectPath, seconds, sketch }) {
  const root = path.join(projectPath, BACKGROUND_FRAMES_FOLDER);
  const folder = path.join(root, "frames");
  remove(root);
  makeFolder(folder);
  draw({
    build: path.join(root, "build"),
    folder,
    fps: BACKGROUND_FPS,
    frames: backgroundFrames(seconds, BACKGROUND_FPS),
    sketch: path.resolve(sketch),
  });
  const count = countFrameFiles(listFileNames(folder));
  if (count === 0) {
    remove(root);

    throw new AceWeaverError(ERROR.noFrames);
  }

  return { count, folder, root };
}
