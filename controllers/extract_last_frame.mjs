// Steps of `ace-weaver extract-last-frame`

import { AceWeaverError } from "../errors.mjs";
import {
  assertDirectory,
  exists,
  listFileNames,
} from "../adapters/file_system.mjs";
import { ERROR } from "../log_strings.mjs";
import { extractLastFrame } from "../adapters/ffmpeg.mjs";
import { FFMPEG, publicPath } from "../project_paths.mjs";
import { FOLDER } from "../strings.mjs";
import { lastFrameName } from "../core/clip_name.mjs";
import { NUMBERED_ORDER } from "../helpers/sort_orders.mjs";
import {
  readVideoExtensions,
  VIDEO_EXTENSIONS_FILE,
} from "../adapters/data/video_extensions.mjs";
import { splitName } from "../helpers/file_name.mjs";
import path from "node:path";

/**
 * Run `ace-weaver extract-last-frame` on a project: one PNG per video in
 * `clips/`.
 *
 * Uses the project's own `ffmpeg-static`, and stops with the install command
 * when it is missing. `clips` limits it to those files, as a scene file names
 * them, so a broken clip no scene uses can't stop a render. `extract` runs one
 * extraction; tests replace it.
 */
export function runExtractLastFrame({
  clips = null,
  dryRun,
  extract,
  projectPath,
  videoExtensionsFile = VIDEO_EXTENSIONS_FILE,
}) {
  const clipsPath = publicPath(projectPath, "clips");
  assertDirectory(clipsPath, FOLDER.clips);
  const extensions = readVideoExtensions(videoExtensionsFile);
  const names = listFileNames(clipsPath)
    .filter((name) => extensions.includes(splitName(name).extension))
    .filter((name) => clips === null || clips.includes(`clips/${name}`))
    .sort(NUMBERED_ORDER.compare);
  const ffmpeg = path.join(projectPath, FFMPEG);
  if (!dryRun && extract === undefined && !exists(ffmpeg)) {
    throw new AceWeaverError(
      ERROR.packagesMissing(ffmpeg, path.join(projectPath, "remotion")),
    );
  }
  const runOne =
    extract ?? ((clip, png) => extractLastFrame(ffmpeg, clip, png));
  const pairs = names.map((name) => ({ clip: name, png: lastFrameName(name) }));
  if (!dryRun) {
    for (const { clip, png } of pairs) {
      runOne(path.join(clipsPath, clip), path.join(clipsPath, png));
    }
  }

  return pairs;
}
