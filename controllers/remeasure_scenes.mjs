// Measures every clip again and updates the frame numbers of the scene files,
// for `ace-weaver retime` and at the start of every render.

import { AceWeaverError } from "../errors.mjs";
import { clipFrames, retimeTimeline } from "../core/timeline.mjs";
import { ERROR } from "../log_strings.mjs";
import { imageSeconds } from "./image_kinds.mjs";
import { jsonText } from "../adapters/json_file.mjs";
import { probeClip } from "../adapters/ffmpeg.mjs";
import { publicPath } from "../project_paths.mjs";
import { readClipExtensions } from "../adapters/project/clip_extensions.mjs";
import {
  readDeliverables,
  readScene,
  writeScene,
} from "../adapters/project/scene.mjs";
import { readKitValues } from "../adapters/project/kit_values.mjs";
import { readProject } from "../adapters/project/project.mjs";
import { splitName } from "../helpers/file_name.mjs";
import path from "node:path";

/**
 * Run `ace-weaver retime`: measure every clip again and rewrite the frame
 * fields of every rendered scene file, the step `ace-weaver render` runs before
 * each render. A person runs it after reordering or splitting scenes, so nobody
 * works out frame numbers by hand. Returns the scene files written, or that
 * would be under a dry run. `measure(clipPath)` replaces the measuring.
 */
export function runRetime({ dryRun, measure, projectPath }) {
  const deliverables = readDeliverables(projectPath);
  const { fps } = readProject(projectPath);

  return remeasureScenes({
    projectPath,
    deliverables,
    fps,
    measure: measure ?? clipMeasurer(projectPath, fps),
    dryRun,
  });
}

/**
 * Measure every clip the rendered scene files name, once each, and write each
 * scene file whose frame fields changed, unless `dryRun` is set.
 * `measure(clipPath)` returns a clip's frames; the real one is
 * `clipMeasurer()`. Returns the scene files that changed.
 */
export function remeasureScenes({
  deliverables,
  dryRun = false,
  fps,
  measure,
  projectPath,
}) {
  const measured = new Map();
  const framesOf = (clipPath) => {
    if (!measured.has(clipPath)) {
      measured.set(clipPath, measure(clipPath));
    }

    return measured.get(clipPath);
  };
  const changed = [];
  for (const { scenePath } of deliverables) {
    const before = readScene(projectPath, scenePath);
    const after = retimeTimeline(before, framesOf, fps);
    if (jsonText(after) === jsonText(before)) {
      continue;
    }
    if (!dryRun) {
      writeScene(projectPath, scenePath, after);
    }
    changed.push(scenePath);
  }

  return changed;
}

/**
 * Return the function that measures one clip's frames: a video with the
 * project's `ffprobe`, and an image by `imageSeconds()`, because `ffprobe`
 * can't read an animated WebP and a still has no length of its own.
 */
export function clipMeasurer(
  projectPath,
  fps,
  imageExtensions = readClipExtensions(path.join(projectPath, "remotion"))
    .image,
) {
  return (clipPath) => {
    const file = publicPath(projectPath, clipPath);
    const isImage = imageExtensions.includes(splitName(clipPath).extension);
    const seconds = isImage
      ? imageSeconds(file, imageKit(projectPath))
      : probeClip(projectPath, file).seconds;

    return clipFrames(seconds, fps);
  };
}

/**
 * Return the project Kit's short-delay values, which an animation's length is
 * counted with. A Kit older than images has none and can't draw an image clip,
 * so it raises `AceWeaverError`.
 */
export function imageKit(projectPath) {
  const kit = readKitValues(projectPath);
  if (
    typeof kit?.SHORT_DELAY_MS !== "number" ||
    typeof kit?.SHORT_DELAY_PLAYED_MS !== "number"
  ) {
    throw new AceWeaverError(ERROR.kitWithoutImages(projectPath));
  }

  return kit;
}
