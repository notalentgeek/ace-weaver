// Steps of `ace-weaver enumerate`

import {
  assertDirectory,
  listFileNames,
  renameAll,
} from "../adapters/file_system.mjs";
import {
  CLIP_EXTENSIONS_FILE,
  readClipExtensions,
} from "../adapters/data/clip_extensions.mjs";
import { COLLATOR } from "../helpers/sort_orders.mjs";
import { ERROR } from "../log_strings.mjs";
import { FOLDER, RESULT } from "../strings.mjs";
import {
  knownShotTypes,
  labelInstructions,
  planEnumerate,
} from "../core/clip_name.mjs";
import { publicPath } from "../project_paths.mjs";
import { readAllowedValues } from "../adapters/project/allowed_values.mjs";
import { readProject } from "../adapters/project/project.mjs";
import { readShotTypes, SETTINGS_FILE } from "../adapters/settings.mjs";
import { UsageError } from "../errors.mjs";
import path from "node:path";

/**
 * Run `ace-weaver enumerate`: plan, then rename unless `dryRun` is set.
 *
 * Renames go through temporary names first, so `2-.mp4` can become `1-.mp4`
 * while another clip becomes `2-.mp4` without one overwriting the other.
 */
export function runEnumerate({
  dryRun,
  projectPath,
  settingsFile = SETTINGS_FILE,
  clipExtensionsFile = CLIP_EXTENSIONS_FILE,
}) {
  if (projectPath === undefined) {
    throw new UsageError(ERROR.needsProjectFolder("enumerate"));
  }
  const clipsPath = publicPath(projectPath, "clips");
  assertDirectory(clipsPath, FOLDER.clips);
  const { image, video } = readClipExtensions(clipExtensionsFile);
  const catalog = readShotTypes(settingsFile);

  // Read before any rename, so a bad project file changes nothing.
  const { sport, extra_shot_types: extras } = readProject(projectPath);
  const { layouts } = readAllowedValues(path.join(projectPath, "remotion"));

  const names = listFileNames(clipsPath);
  const plan = planEnumerate(names, [...video, ...image]);
  const changing = plan.renames.filter((r) => r.from !== r.to);

  if (!dryRun) {
    renameAll(clipsPath, changing);
  }

  const lines = [
    ...plan.renames.map((r) =>
      r.from === r.to
        ? RESULT.enumerateKept(r.to)
        : RESULT.enumerateRenamed(dryRun, r.from, r.to),
    ),
    ...plan.skipped.map((name) => RESULT.enumerateSkipped(name)),
  ];
  const known = knownShotTypes(catalog, sport, extras).sort(COLLATOR.compare);

  return {
    plan,
    lines,
    instructions: labelInstructions({
      layouts: layouts.filter((l) => l !== "sign-off"),
      sport,
      known,
    }),
  };
}
