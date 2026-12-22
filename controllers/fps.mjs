// Steps of `ace-weaver fps`

import { AceWeaverError } from "../errors.mjs";
import { assertDirectory, listFileNames } from "../adapters/file_system.mjs";
import { autoFps } from "../core/timeline.mjs";
import { ERROR } from "../log_strings.mjs";
import { FOLDER } from "../strings.mjs";
import { inPublic, PROJECT_FILE, publicPath } from "../project_paths.mjs";
import {
  isProject,
  readProjectUnchecked,
  writeProject,
} from "../adapters/project/project.mjs";
import { parseFps } from "../core/command_line.mjs";
import { probeClip } from "../adapters/ffmpeg.mjs";
import {
  readVideoExtensions,
  VIDEO_EXTENSIONS_FILE,
} from "../adapters/data/video_extensions.mjs";
import { splitName } from "../helpers/file_name.mjs";
import path from "node:path";

/**
 * Run `ace-weaver fps` in `cwd`: print the rate, or set it.
 *
 * Only the `fps` key of `project.json` changes; every other key stays. `probe`
 * returns a clip's rate; tests replace the `ffprobe` call with it.
 */
export function runFps({
  cwd,
  dryRun,
  probe,
  value,
  videoExtensionsFile = VIDEO_EXTENSIONS_FILE,
}) {
  if (!isProject(cwd)) {
    throw new AceWeaverError(ERROR.notAProject(cwd, inPublic(PROJECT_FILE)));
  }
  const settings = readProjectUnchecked(cwd);
  if (value === undefined) {
    return { before: settings.fps, after: settings.fps, changed: false };
  }
  let after;
  if (value === "auto") {
    const extensions = readVideoExtensions(videoExtensionsFile);
    const clipsPath = publicPath(cwd, "clips");
    assertDirectory(clipsPath, FOLDER.clips);
    const names = listFileNames(clipsPath).filter((name) =>
      extensions.includes(splitName(name).extension),
    );
    const readRate = probe ?? ((clip) => probeClip(cwd, clip).frameRate);
    after = autoFps(names.map((name) => readRate(path.join(clipsPath, name))));
  } else {
    after = parseFps(value);
  }
  const changed = after !== settings.fps;
  if (changed && !dryRun) {
    writeProject(cwd, { ...settings, fps: after });
  }

  return { before: settings.fps, after, changed };
}
