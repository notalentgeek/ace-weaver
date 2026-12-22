// Reads and writes a project's `project.json`, the one home of its name and
// frame rate.

import { AceWeaverError } from "../../errors.mjs";
import { ERROR } from "../../log_strings.mjs";
import {
  inPublic,
  PROJECT_FILE,
  PROJECT_KEYS,
  publicPath,
} from "../../project_paths.mjs";
import { readJson, writeJson } from "../json_file.mjs";
import fs from "node:fs";

/** Return whether the folder holds a `project.json`. */
export function isProject(projectPath) {
  return fs.existsSync(publicPath(projectPath, PROJECT_FILE));
}

/**
 * Return `cwd` when it is a project `ace-weaver new` made, or raise
 * `AceWeaverError`. Every project command runs on the current folder, so this
 * comes first.
 */
export function projectFolder(cwd) {
  if (!isProject(cwd)) {
    throw new AceWeaverError(ERROR.notAProject(cwd, inPublic(PROJECT_FILE)));
  }

  return cwd;
}

/**
 * Read a project's `project.json`, the one home of its name and frame rate. A
 * file an older `ace-weaver` wrote lacks the name keys, so it is refused with
 * every missing key named rather than read half-filled.
 */
export function readProject(projectPath) {
  const file = publicPath(projectPath, PROJECT_FILE);
  const settings = readProjectUnchecked(projectPath);
  const missing = PROJECT_KEYS.filter((key) => !(key in settings));
  if (missing.length > 0) {
    throw new AceWeaverError(ERROR.keysMissing(file, missing, PROJECT_KEYS));
  }

  return settings;
}

/** Read `project.json` as it is, for a caller that checks the keys itself. */
export function readProjectUnchecked(projectPath) {
  return readJson(publicPath(projectPath, PROJECT_FILE));
}

/** Write a project's settings to its `project.json`. */
export function writeProject(projectPath, settings) {
  writeJson(publicPath(projectPath, PROJECT_FILE), settings);
}
