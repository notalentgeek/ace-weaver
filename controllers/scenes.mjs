// Steps of `ace-weaver scenes`

import { AceWeaverError, UsageError } from "../errors.mjs";
import {
  anchorCodes,
  knownShotTypes,
  parseClipNames,
} from "../core/clip_name.mjs";
import {
  assertDirectory,
  exists,
  listFileNames,
  renameCase,
  writeText,
} from "../adapters/file_system.mjs";
import { buildTimeline } from "../core/timeline.mjs";
import {
  CLIP_EXTENSIONS_FILE,
  readClipExtensions,
} from "../adapters/data/clip_extensions.mjs";
import { clipMeasurer } from "./remeasure_scenes.mjs";
import { compIdFor, titleFor } from "../core/project_name.mjs";
import { ERROR } from "../log_strings.mjs";
import { FOLDER } from "../strings.mjs";
import { jsonText } from "../adapters/json_file.mjs";
import { noKeyboard } from "../adapters/terminal.mjs";
import { offerShotTypes } from "./list_offer.mjs";
import { publicPath } from "../project_paths.mjs";
import { readAllowedValues } from "../adapters/project/allowed_values.mjs";
import { readImageKinds } from "./image_kinds.mjs";
import { readProject } from "../adapters/project/project.mjs";
import { readScenePrompt } from "../adapters/data/scene_prompt.mjs";
import { readShotTypes, SETTINGS_FILE } from "../adapters/settings.mjs";
import { scenePrompt } from "../core/scene_prompt.mjs";
import { splitName } from "../helpers/file_name.mjs";
import path from "node:path";

/**
 * Run `ace-weaver scenes`: check every name, then measure, rename, and write.
 *
 * Every check runs before the first change, so a bad name leaves the folder
 * exactly as it was. `measure` takes a clip path relative to the project and
 * returns its frames; tests replace `clipMeasurer()` with it.
 */
export function runScenes({
  ask = noKeyboard,
  dryRun,
  force,
  measure,
  projectPath,
  settingsFile = SETTINGS_FILE,
  clipExtensionsFile = CLIP_EXTENSIONS_FILE,
}) {
  if (projectPath === undefined) {
    throw new UsageError(ERROR.needsProjectFolder("scenes"));
  }
  const clipsPath = publicPath(projectPath, "clips");
  assertDirectory(clipsPath, FOLDER.clips);
  const scenePath = publicPath(projectPath, "scenes", "scenes.json");
  if (exists(scenePath) && !force) {
    throw new AceWeaverError(ERROR.sceneFileExists(scenePath));
  }
  const project = readProject(projectPath);
  const { sport, venue } = project;
  const { image, video } = readClipExtensions(clipExtensionsFile);
  const catalog = readShotTypes(settingsFile);
  const allowed = readAllowedValues(path.join(projectPath, "remotion"));

  // A sport `settings.json` doesn't list was kept out of it at
  // `ace-weaver new`, so the project has only the universal shot types and its
  // own extras.
  const sportListed = sport in catalog.sports;
  const known = knownShotTypes(catalog, sport, project.extra_shot_types);
  const names = listFileNames(clipsPath).filter(
    (name) =>
      [...video, ...image].includes(splitName(name).extension) &&
      !name.endsWith("-last.png"),
  );
  const parsed = parseClipNames(names, {
    layouts: allowed.layouts,
    anchors: anchorCodes(allowed),
    fits: allowed.tile_fits,
    kinds: readImageKinds(clipsPath, names, image),
    known,
  });
  const fps = project.fps;
  const measureFrames = measure ?? clipMeasurer(projectPath, fps, image);

  // Measured under the current name, before any rename.
  const clips = parsed.map((clip) => ({
    ...clip,
    frames: measureFrames(path.join("clips", clip.name)),
    path: `clips/${clip.clean}`,
  }));
  const timeline = buildTimeline({
    clips,
    fps,
    compId: compIdFor(sport, venue, project.date.replaceAll("-", "")),
    title: titleFor(sport, venue),
  });

  // Asked only once every check has passed, so a run that stops changes neither
  // the project nor the lists.
  const lines = offerShotTypes({
    parsed,
    known,
    sport,
    sportListed,
    project,
    projectPath,
    ask,
    dryRun,
    settingsFile,
  });
  const text = jsonText(timeline);
  const renames = clips.filter((c) => c.name !== c.clean);
  if (!dryRun) {
    for (const clip of renames) {
      renameCase(clipsPath, clip.name, clip.clean);
    }
    writeText(scenePath, text);
  }

  const prompt = scenePrompt(readScenePrompt(), { fps, sceneText: text });

  return { timeline, text, renames, scenePath, fps, lines, prompt };
}
